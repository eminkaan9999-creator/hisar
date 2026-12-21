// ===== Yol tipi ve hız sınırı göstergesi (#hizTab), araç sınıfı (#ovHizS), emniyet kuralları (#ovKural), sürüş süresi =====
// Geçerli sınır: araç sınıfının o yol tipindeki sınırı (yoldaki levha daha düşükse o), konvoyun hız sınırı (HIK.lim) daha
// düşükse o. Yol tipi haritadan (Nominatim) tahmin edilir. Kural dosyası kurucunun yüklediği üçüncü taraf verisidir:
// içindeki her yazı esc() ile, her sayı sayıya çevrilerek yazılır.

// Karayolları Trafik Yönetmeliği genel sınırları: [yerleşim yeri içi, bölünmemiş yol, bölünmüş yol, otoyol]
const SIVIL_HIZ = {
  'Otomobil': [50, 90, 110, 120],
  'Minibüs/Otobüs': [50, 80, 90, 100],
  'Kamyonet': [50, 80, 85, 95],
  'Panelvan': [50, 85, 100, 110],
  'Kamyon': [50, 80, 85, 90]
};
const YOL_AD = ['Yerleşim yeri içi', 'Bölünmemiş yol', 'Bölünmüş yol', 'Otoyol'];
// kural: sunucudaki kural dosyası (650 yazar) · yol: son bulunan yol tipi · surus: sürüş süresi sayaçları (it_surus)
const KRL = {
  kural: null,
  yol: null,
  yolT: 0,
  yolLL: null,
  kayitT: 0,
  surus: store.get('it_surus') || { dev: 0, top: [], son: 0, dur0: 0, uy: {} },
  geceUy: 0
};
// Geçerli kural dosyası (yoksa son görülen; o da yoksa null)
function kurallar() {
  return KRL.kural || store.get('it_kuralOnb') || null;
}
// Sınıf → [4 yol tipi] sınır tablosu (kural dosyasındakiler genel tabloya eklenir)
function hizTablo() {
  const k = kurallar(),
    t = k && k.hiz && k.hiz.tablo;
  return Object.assign({}, SIVIL_HIZ, t && typeof t === 'object' ? t : {});
}
// Telefonun araç sınıfı: seçilen, yoksa konvoy, yoksa araç türünden tahmin
function benimSinif() {
  const s = store.get('it_hizSinif'),
    T = hizTablo();
  if (s && T[s]) return s;
  if (watchId != null && T['Konvoy']) return 'Konvoy';
  const sn = aracSinif((store.get('it_arac') || {}).tip || '');
  if (
    ['tank', 'zpt', 'ttza', 'topcu', 'kamyon', 'unimog', 'tanker', 'cekici', 'kurtarici', 'hafif', 'ambulans'].includes(sn) &&
    T['Münferit taktik tekerlekli araç']
  )
    return 'Münferit taktik tekerlekli araç';
  if (sn === 'kamyon' || sn === 'tanker' || sn === 'cekici') return 'Kamyon';
  if (sn === 'kamyonet' && T['Kamyonet']) return 'Kamyonet';
  if (sn === 'panelvan' && T['Panelvan']) return 'Panelvan';
  if (sn === 'binek' || sn === 'hafif') return 'Otomobil';
  return 'Minibüs/Otobüs';
}
// Bulunulan yolun tipini haritadan öğrenir (400 m'de ya da 5 dk'da bir; en sık 45 sn'de bir; 10 sn zaman aşımı)
async function yolTipiGuncelle(ll) {
  if (GUV) return yolTipiYerel(ll); /* güvenli mod (001): adres servisine konum gitmez; yol tipi kendi haritamızdan */
  if (!ll || navigator.onLine === false) return;
  if (KRL.yolLL && hav(KRL.yolLL, ll) < 400 && Date.now() - KRL.yolT < 5 * 60000) return;
  if (Date.now() - KRL.yolT < 45000) return;
  KRL.yolT = Date.now();
  KRL.yolLL = ll.slice();
  const ac = new AbortController(),
    zt = setTimeout(() => ac.abort(), 10000);
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&extratags=1&addressdetails=1&accept-language=tr&lat=' +
        (+ll[0]).toFixed(5) +
        '&lon=' +
        (+ll[1]).toFixed(5),
      { signal: ac.signal }
    );
    const j = await r.json();
    const tip = j.category === 'highway' || j.class === 'highway' ? String(j.type || '') : '';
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
    const ms = parseInt(e.maxspeed, 10);
    KRL.yol = {
      i,
      ad: String(j.name || a.road || '').slice(0, 60),
      tip,
      ms: isFinite(ms) && ms >= 5 && ms <= 200 ? ms : null,
      t: Date.now()
    };
    hizCiz();
  } catch (_) {
  } finally {
    clearTimeout(zt);
  }
}
/* Güvenli modda yol tipi kendi haritamızdan bulunur (OpenMapTiles "transportation" katmanı, ekrandaki çizim haritanın aracın çevresinde
   çizdiği yollar; adres servisine hiçbir şey gitmez): otoyol → Otoyol; ana yol (trunk) ya da tek yönlü birincil yol → Bölünmüş yol;
   ara yol ve servis yolu → Yerleşim yeri içi; kalanı Bölünmemiş yol. En sık 5 sn'de bir; araç 60 m'den az yer değiştirdiyse 30 sn'de bir.
   Çizim harita kapalıysa, araç ekranda değilse ya da 35 m içinde yol yoksa son bulunan kalır. */
let YOL_KAT = null;
function yolTipiYerel(ll) {
  const m = VK.m;
  if (!ll || !m || !VK.acik || !VK.hazir || Date.now() - KRL.yolT < 5000) return;
  if (KRL.yolLL && hav(KRL.yolLL, ll) < 60 && Date.now() - KRL.yolT < 30000) return;
  let en = null;
  try {
    if (!YOL_KAT || YOL_KAT.m !== m || YOL_KAT.s !== VK.stil)
      YOL_KAT = {
        m,
        s: VK.stil,
        L: m
          .getStyle()
          .layers.filter(l => l['source-layer'] === 'transportation' && l.type === 'line')
          .map(l => l.id)
      };
    const n = m.project([+ll[1], +ll[0]]),
      c = m.getCanvas(),
      w = c.clientWidth,
      h = c.clientHeight;
    if (!YOL_KAT.L.length || !(n.x >= 0 && n.y >= 0 && n.x <= w && n.y <= h)) return;
    const F = m.queryRenderedFeatures(
        [
          [n.x - 40, n.y - 40],
          [n.x + 40, n.y + 40]
        ],
        { layers: YOL_KAT.L }
      ),
      cos = Math.cos((ll[0] * Math.PI) / 180),
      K = 111320,
      px = ll[1] * cos * K,
      py = ll[0] * K;
    for (const f of F) {
      const g = f.geometry,
        sinif = f.properties && f.properties.class;
      if (!g || !sinif || /rail|transit|ferry|path|track|aerialway|pier|bridge/.test(sinif)) continue;
      const hatlar = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      for (const hat of hatlar)
        for (let i = 0; i + 1 < hat.length; i++) {
          const ax = hat[i][0] * cos * K,
            ay = hat[i][1] * K,
            dx = hat[i + 1][0] * cos * K - ax,
            dy = hat[i + 1][1] * K - ay,
            L2 = dx * dx + dy * dy,
            t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0,
            d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
          if (!en || d < en.d) en = { d, p: f.properties };
        }
    }
  } catch (_) {
    return;
  }
  KRL.yolT = Date.now();
  KRL.yolLL = ll.slice();
  if (!en || en.d > 35) return;
  const sinif = String(en.p.class),
    i =
      sinif === 'motorway'
        ? 3
        : sinif === 'trunk' || (sinif === 'primary' && +en.p.oneway === 1)
          ? 2
          : /^(minor|service)$/.test(sinif)
            ? 0
            : 1;
  KRL.yol = { i, ad: '', tip: sinif, ms: null, t: Date.now() };
  hizCiz();
}
// Geçerli hız sınırı: {v, sinif, yol, kaynak: 'yol' | 'konvoy', tablo (sınıfın o yoldaki sınırı)}; bilinmiyorsa null
function hizSiniri() {
  const T = hizTablo(),
    s = benimSinif(),
    row = T[s];
  let v = null,
    tablo = null,
    kaynak = '';
  if (KRL.yol && Array.isArray(row)) {
    tablo = +row[KRL.yol.i];
    v = KRL.yol.ms && (!isFinite(tablo) || KRL.yol.ms < tablo) ? KRL.yol.ms : tablo;
    kaynak = 'yol';
  }
  try {
    if (hzAktif() && HIK.lim > 0 && (!(v > 0) || HIK.lim < v)) {
      v = HIK.lim;
      kaynak = 'konvoy';
    }
  } catch (_) {}
  if (!(v > 0)) return null;
  return { v, sinif: s, yol: KRL.yol ? YOL_AD[KRL.yol.i] : '', kaynak, tablo };
}
// Takip ya da araç katılımı sürüyor mu (gösterge ve sürüş süresi yalnız o zaman)
function hizAktifMi() {
  try {
    return watchId != null || AR.w != null;
  } catch (_) {
    return watchId != null;
  }
}
// Panel içindeki hız sınırı göstergesi: levha, yol tipi, araç sınıfı; aşımda kırmızı ve "yavaşlayın" yazısı
function hizCiz() {
  const el = $('hizTab');
  if (!el) return;
  const h = hizAktifMi() ? hizSiniri() : null;
  gizle(el, !h);
  if (!h) return;
  let sp = 0;
  try {
    sp = Math.round(((watchId != null ? speed : AR.sp) || 0) * 3.6);
  } catch (_) {}
  const as = sp > h.v + 3,
    v = Math.round(+h.v) || '–';
  const ad = h.kaynak === 'konvoy' ? 'Konvoy hız sınırı' : 'Hız sınırı · ' + h.yol;
  const alt = as ? 'Hızınız ' + sp + ' km/sa · yavaşlayın' : h.sinif + (KRL.yol && KRL.yol.ad ? ' · ' + KRL.yol.ad : '');
  htmlYaz(
    el,
    '<button type="button" class="hiz-tab' +
      (as ? ' hiz-asim' : '') +
      '" data-is="hizSinif" aria-label="' +
      esc(ad + ': ' + v + ' km/sa. ' + alt + '. Araç sınıfını değiştir') +
      '"><span class="hiz-levha"><b>' +
      v +
      '</b></span><span class="hiz-govde"><span class="hiz-ad kes">' +
      esc(ad) +
      '</span><span class="hiz-alt kes">' +
      esc(alt) +
      '</span></span>' +
      ik('ileri', 'hiz-ok') +
      '</button>'
  );
}
// Pencere başlığını ekran okuyucuya bağlar (pencereKur başlığa kimlik vermez)
function hizPencereBasligi(ov) {
  const h = ov.querySelector('.p-baslik');
  h.id = ov.id + 'Baslik';
  ov.querySelector('.sheet').setAttribute('aria-labelledby', h.id);
}
// Araç sınıfı penceresi: geçerli sınır, yol tipi, sınıf listesi (seçilince it_hizSinif'e yazılır; "Otomatik" kaydı siler)
function hizSinifSec() {
  const T = hizTablo(),
    k = kurallar(),
    S = Object.keys(T),
    sec = store.get('it_hizSinif'),
    benim = benimSinif(),
    h = hizSiniri();
  const sat = (ikon, deger, etiket) =>
    '<div class="satir sikisik"><span class="satir-ik">' +
    ik(ikon) +
    '</span><span class="satir-govde"><span class="satir-ad">' +
    esc(deger) +
    '</span><span class="satir-alt">' +
    etiket +
    '</span></span></div>';
  let durum = '';
  if (h)
    durum += sat(
      'hiz',
      (Math.round(+h.v) || '–') + ' km/sa',
      h.kaynak === 'konvoy' ? 'Geçerli sınır (konvoyun hız sınırı)' : 'Geçerli sınır'
    );
  if (KRL.yol) durum += sat('tabela', YOL_AD[KRL.yol.i] + (KRL.yol.ad ? ' · ' + KRL.yol.ad : ''), 'Yol tipi (haritadan tahmini)');
  try {
    if (hzAktif() && HIK.lim > 0) durum += sat('konvoy', Math.round(+HIK.lim) + ' km/sa', 'Konvoyun hız sınırı');
  } catch (_) {}
  const secim = (no, ad_, alt, on) =>
    '<button type="button" class="satir' +
    (on ? ' secili' : '') +
    '" data-is="sinif" data-no="' +
    no +
    '" aria-pressed="' +
    on +
    '"><span class="satir-govde"><span class="satir-ad">' +
    ad_ +
    '</span><span class="satir-alt">' +
    alt +
    '</span></span>' +
    (on ? ik('onay', 'ton-yazi vurgu') : '') +
    '</button>';
  const sutun = ((k && k.hiz && Array.isArray(k.hiz.sutun) && k.hiz.sutun) || YOL_AD).map(x => esc(String(x))).join(' / ');
  const govde =
    '<p class="aciklama">Yol tipi haritadan kendiliğinden bulunur (tahminidir). Sınır, araç sınıfınıza ve yol tipine göre seçilir; konvoyun hız sınırı daha düşükse o geçerlidir.</p>' +
    (k
      ? ''
      : '<div class="bildiri uyari ub-3">' +
        ik('uyari') +
        '<div>Askeri konvoy hız sınırları için kurucunun kural dosyasını yüklemesi gerekir (Yönetim → Kontrol formları).</div></div>') +
    (durum ? '<div class="liste ub-4">' + durum + '</div>' : '') +
    '<h3 class="bolum-bas">Araç sınıfı</h3><div class="liste">' +
    secim('-1', 'Otomatik', 'Araç türünden: ' + esc(benim), !sec || !T[sec]) +
    S.map((x, i) =>
      secim(i, esc(x), esc((Array.isArray(T[x]) ? T[x] : []).map(n => Math.round(+n) || '–').join(' / ')) + ' km/sa', sec === x && !!T[sec])
    ).join('') +
    '</div><p class="dipnot ub-3">Sıra: ' +
    sutun +
    '.' +
    (k && k.hiz && k.hiz.not ? ' ' + esc(String(k.hiz.not)) : '') +
    '</p>';
  const ov = pencereKur('ovHizS', { tur: 'alt', baslik: 'Hız sınırı', govde, alt: '' });
  hizPencereBasligi(ov);
  ov._siniflar = S;
  if (!ov._bagli) {
    ov._bagli = 1;
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-is="sinif"]');
      if (!b) return;
      const no = +b.dataset.no,
        ad_ = no < 0 ? null : ov._siniflar[no];
      store.set('it_hizSinif', ad_);
      pencereKapat(ov);
      hizCiz();
      toast('Araç sınıfı: ' + (ad_ || 'otomatik (' + benimSinif() + ')'));
    });
  }
  pencereAc(ov);
  yerBasaAl(ov);
}
// Sürüş süresini sayar (devamlı ve son 24 saat), sınıra yaklaşınca ve aşınca uyarır; gece intikalini hatırlatır;
// ekran açıkken yol tipini günceller. 10 sn'de bir çalışır.
function kuralTick() {
  try {
    if (!hizAktifMi()) {
      hizCiz(); // takip bitince gösterge gizlenir
      return;
    }
    const tk = watchId != null,
      ll = tk ? lastFix : AR.ll,
      sp = ((tk ? speed : AR.sp) || 0) * 3.6;
    if (!ll) return;
    if (!document.hidden) {
      yolTipiGuncelle(ll);
      hizCiz();
    }
    const pl = kendiPlaka();
    const k = kurallar(),
      S = KRL.surus,
      now = Date.now();
    const dt = S.son ? Math.min(60, (now - S.son) / 1000) : 0;
    S.son = now;
    const molada = typeof yolMola === 'function' && yolMola();
    if (sp > 8 && !molada) {
      S.dev += dt;
      S.dur0 = 0;
      // dakikalık kutulara toplanır: 24 saat en çok 1440 kayıt
      const son = S.top[S.top.length - 1];
      if (son && now - son[0] < 60000) son[1] += dt;
      else S.top.push([now, dt]);
    } else {
      if (!S.dur0) S.dur0 = now;
      if (now - S.dur0 > 15 * 60000 || (molada && now - S.dur0 > 10 * 60000)) {
        S.dev = 0;
        S.uy = {};
      }
    }
    S.top = S.top.filter(x => now - x[0] < 24 * 3600e3);
    if (S.top.length > 3000) S.top = S.top.slice(-3000);
    let yaz_ = now - KRL.kayitT > 60000;
    if (k && k.surus) {
      const dev = S.dev / 60,
        top = S.top.reduce((a, x) => a + x[1], 0) / 60,
        D = +k.surus.devamliDk || 270,
        T = +k.surus.toplamDk || 540;
      if (dev > D - 30 && !S.uy.d1) {
        S.uy.d1 = 1;
        yaz_ = true;
        soyle('Dikkat. Devamlı sürüş süresi dolmak üzere. Otuz dakika içinde mola verin.');
        toast('Devamlı sürüş ' + Math.round(dev) + ' dk · sınır ' + D + ' dk. Mola planlayın.');
      }
      if (dev > D && !S.uy.d2) {
        S.uy.d2 = 1;
        yaz_ = true;
        soyle('Dikkat. Sürücü devamlı sürüş süresini aştı. Mola verin.');
        toast('Devamlı sürüş sınırı aşıldı (' + Math.round((dev / 60) * 10) / 10 + ' saat)');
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
        yaz_ = true;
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
    if (yaz_) {
      KRL.kayitT = now;
      store.set('it_surus', S);
    }
    // gece intikali hatırlatması
    if (k && k.gece && sp > 8) {
      const s_ = new Date().getHours();
      if ((s_ >= 18 || s_ < 6) && now - KRL.geceUy > 6 * 3600e3) {
        KRL.geceUy = now;
        kuralGoster('Gece intikali', k.gece);
        soyle('Gece intikali. Mesafeyi koruyun, gereksiz telsiz görüşmesi yapmayın.');
      }
    }
  } catch (_) {}
}
// Kısa kural listesi penceresi (molada, gece intikali…); başlığın başındaki simge atılır
function kuralGoster(baslik, L) {
  const ov = pencereKur('ovKural', {
    tur: 'alt',
    baslik: String(baslik || 'Kurallar').replace(/^[^\p{L}\p{N}]+/u, ''),
    govde: '<ul class="hiz-maddeler">' + (Array.isArray(L) ? L : []).map(x => '<li>' + esc(String(x)) + '</li>').join('') + '</ul>',
    alt: '<button type="button" class="dugme ana" data-kapat>Anlaşıldı</button>'
  });
  hizPencereBasligi(ov);
  pencereAc(ov);
  yerBasaAl(ov);
}
// Birlik kural dosyası yüklenmemişse genel emniyet tedbirleri gösterilir (bilgi amaçlı; hız uyarısı vermez)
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
// İntikal emniyet kuralları penceresi: hız tablosu, sürüş süresi, seyir/mola/gece tedbirleri
function kurallarAc() {
  const kk = kurallar(),
    genel = !kk,
    k = kk || KURAL_GENEL,
    hz = k.hiz && typeof k.hiz === 'object' ? k.hiz : null;
  const T = (hz && hz.tablo && typeof hz.tablo === 'object' && hz.tablo) || {};
  const sutun = (hz && Array.isArray(hz.sutun) && hz.sutun) || YOL_AD;
  const benim = benimSinif();
  const madde = L => '<ul class="hiz-maddeler">' + L.map(y => '<li>' + esc(String(y)) + '</li>').join('') + '</ul>';
  const govde =
    (genel
      ? '<div class="bildiri uyari">' +
        ik('uyari') +
        '<div>Birlik kural dosyası yüklenmedi; genel tedbirler gösteriliyor (kurucu: Yönetim → Kontrol formları).</div></div>'
      : '') +
    '<h3 class="bolum-bas' +
    (genel ? ' ub-4' : '') +
    '">' +
    esc(String((hz && hz.ad) || 'Hız sınırları')) +
    '</h3><div class="tablo-kap"><table class="tablo hiz-tablo"><thead><tr><th>Sınıf</th>' +
    sutun.map(x => '<th class="sayi">' + esc(String(x)) + '</th>').join('') +
    '</tr></thead><tbody>' +
    Object.keys(T)
      .map(x => {
        // kullanıcının araç sınıfının satırı vurgulu
        const v = x === benim ? ' vurgu' : '';
        return (
          '<tr' +
          (v ? ' class="hiz-benim" aria-current="true"' : '') +
          '><td' +
          (v ? ' class="vurgu"' : '') +
          '>' +
          esc(x).replace(/\//g, '/<wbr>') +
          '</td>' +
          (Array.isArray(T[x]) ? T[x] : []).map(n => '<td class="sayi' + v + '">' + esc(String(Math.round(+n) || '–')) + '</td>').join('') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table></div>' +
    (hz && hz.not ? '<p class="dipnot ub-2">' + esc(String(hz.not)) + '</p>' : '') +
    '<div class="sira iki-uc ub-2"><span class="dipnot kes">Araç sınıfınız: ' +
    esc(benim) +
    '</span><button type="button" class="dugme sessiz kucuk" data-is="hizSinif">Değiştir</button></div>' +
    (k.surus && k.surus.metin ? '<h3 class="bolum-bas">Sürüş süresi</h3><p class="aciklama">' + esc(String(k.surus.metin)) + '</p>' : '') +
    [
      ['Seyir', k.seyir],
      ['Molada', k.mola],
      ['Gece intikali', k.gece]
    ]
      .filter(x => Array.isArray(x[1]) && x[1].length)
      .map(x => '<h3 class="bolum-bas">' + x[0] + '</h3>' + madde(x[1]))
      .join('');
  const ov = pencereKur('ovKural', { tur: 'alt', baslik: 'İntikal emniyet kuralları', govde, alt: '' });
  hizPencereBasligi(ov);
  if (!ov._bagli) {
    ov._bagli = 1;
    ov.addEventListener('click', e => {
      if (!e.target.closest('[data-is="hizSinif"]')) return;
      pencereKapat(ov);
      hizSinifSec();
    });
  }
  pencereAc(ov);
  yerBasaAl(ov);
}
// İntikal güzergahının kalan kontrol noktaları için sesli yol tarifi (yol bulununca yönlendirme kendiliğinden başlar)
function intikalYon() {
  if (R.length < 2) {
    toast('Güzergah yok');
    return;
  }
  const L_ = [];
  for (let k = 1; k < WPD.length; k++) {
    if (gecilen.has(k) || WPD[k] <= prog) continue;
    const p = PTS[ORD[k]];
    if (p) L_.push({ ad: (kod(k) + ' ' + ad(k)).slice(0, 80), ll: [+p[4], +p[5]] });
  }
  if (!L_.length) {
    toast('Kalan kontrol noktası yok');
    return;
  }
  if (YT.nav) ytNavDur();
  YT.n = [{ ad: 'Konumunuz', ben: 1 }].concat(L_.slice(0, 20));
  YT.hepsi = false;
  YT.oto = 1;
  ytAc();
}
// Sayfa kapanırken sürüş süresi kaydı yazılır (10 sn'lik sayaç her seferinde yazmaz)
window.addEventListener('pagehide', () => {
  try {
    if (KRL.surus.son) store.set('it_surus', KRL.surus);
  } catch (_) {}
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && KRL.surus.son) store.set('it_surus', KRL.surus);
});
// Kurallar, sürüş süresi ve hız sınırı göstergesi 10 sn'de bir (gösterge yalnız ekran açıkken yazılır)
setInterval(kuralTick, 10000);
