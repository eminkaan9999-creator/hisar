// ===== Arama ve kategoriler (Google Haritalar gibi) =====
POI_TUR.yer = ['📍', 'Yer', '#3b8bff', 9];
const KAT = [
  ['⛽', 'Benzinlik', ['fuel']],
  ['🍽️', 'Restoran', ['restaurant', 'fast_food', 'food_court']],
  ['🏨', 'Otel', ['hotel', 'motel', 'guest_house']],
  ['🛣️', 'Dinlenme', ['services', 'rest_area']],
  ['☕', 'Kafe', ['cafe', 'bakery']],
  ['🛒', 'Market', ['supermarket']],
  ['🛍️', 'AVM', ['mall']],
  ['🏥', 'Hastane', ['hospital', 'clinic']],
  ['💊', 'Eczane', ['pharmacy']],
  ['🕌', 'Cami', ['place_of_worship']],
  ['🚻', 'WC', ['toilets']],
  ['🏧', 'ATM', ['atm', 'bank']],
  ['🚓', 'Polis', ['police']],
  ['🔧', 'Tamir', ['car_repair', 'tyres']],
  ['🔌', 'Şarj', ['charging_station']]
];
function katCipler(el, kaynak) {
  el.innerHTML = KAT.map((k, i) => '<button class="katC" data-k="' + i + '"><span>' + k[0] + '</span>' + k[1] + '</button>').join('');
  el.querySelectorAll('.katC').forEach(b => (b.onclick = () => katAc(+b.dataset.k, kaynak)));
}
const KS = { ref: null, i: 0, sek: 'ileri' };
async function katAc(i, kaynak) {
  const k = KAT[i];
  KS.i = i;
  KS.kaynak = kaynak;
  const ref =
    lastFix ||
    (() => {
      try {
        const c = map.getCenter();
        return [c.lat, c.lng];
      } catch (_) {
        return null;
      }
    })();
  KS.ref = ref;
  $('ovMenu').classList.remove('open');
  $('ovAra').classList.remove('open');
  $('katBas').innerHTML =
    k[0] + ' ' + k[1] + (kaynak === 'yt' ? ' <small style="font-size:13px;color:#9fb4d0">· yol tarifine durak</small>' : '');
  $('katListe').innerHTML = '<p class="small">Aranıyor…</p>';
  $('ovKat').classList.add('open');
  katCiz();
  if (ref) {
    const a = Math.floor(ref[0] * 10),
      o = Math.floor(ref[1] * 10),
      K = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) K.push(a + x + '_' + (o + y));
    const eksik = K.filter(q => !POI.v[q]);
    if (eksik.length) {
      try {
        const r = await fetch(SB + '/functions/v1/osm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
          body: JSON.stringify({ k: eksik, ll: ref, tur: 'poi' })
        });
        const j = await r.json();
        if (j && j.v) {
          Object.assign(POI.v, j.v);
          poiSakla();
        }
        if (j && j.bekleyen) {
          KS.bek = j.bekleyen;
          clearTimeout(KS.t);
          KS.t = setTimeout(() => {
            if ($('ovKat').classList.contains('open')) katAc(KS.i, KS.kaynak);
          }, 15000);
        } else KS.bek = 0;
      } catch (_) {}
    }
  }
  katCiz();
}
function katVeri() {
  const k = KAT[KS.i],
    ref = KS.ref,
    gor = new Set(),
    L_ = [];
  const ekle = p => {
    const kk = p.ll[0] + ',' + p.ll[1];
    if (gor.has(kk)) return;
    gor.add(kk);
    L_.push(p);
  };
  POI.L.forEach(p => {
    if (k[2].includes(p.tur)) ekle(p);
  });
  if (ref) {
    const a = Math.floor(ref[0] * 10),
      o = Math.floor(ref[1] * 10);
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        (POI.v[a + x + '_' + (o + y)] || []).forEach(n => {
          if (k[2].includes(n[2]))
            ekle({ ll: [n[0], n[1]], tur: n[2], ad: n[3], marka: n[4], mutfak: n[5], saat: n[6], tel: n[7], cami: n[8] });
        });
  }
  L_.forEach(p => {
    if (p.d == null) {
      try {
        const r_ = project(p.ll);
        p.d = r_.d;
        p.off = r_.off;
      } catch (_) {
        p.d = 0;
        p.off = 1e9;
      }
    }
    p.uz = ref ? hav(ref, p.ll) : 0;
  });
  return L_;
}
function katCiz() {
  const L_ = katVeri(),
    k = KAT[KS.i];
  let liste;
  if (KS.sek === 'ileri')
    liste = L_.filter(p => p.off < (k[2].some(t => POI_TUR[t] && POI_TUR[t][3] === 1) ? 2500 : 1000) && p.d > prog + 100)
      .sort((a, b) => a.d - b.d)
      .slice(0, 30);
  else
    liste = L_.slice()
      .sort((a, b) => a.uz - b.uz)
      .slice(0, 30);
  $('katSek')
    .querySelectorAll('button')
    .forEach(b => b.classList.toggle('on', b.dataset.s === KS.sek));
  $('katListe').innerHTML = liste.length
    ? liste
        .map((p, i) => {
          const t = POI_TUR[p.tur] || POI_TUR.yer,
            ileri = p.d - prog;
          const ust =
            KS.sek === 'ileri'
              ? kmYaz(ileri) + ' ileride' + (p.off > 60 ? ' · yoldan ' + kmYaz(p.off) : ' · yol kenarında')
              : kmYaz(p.uz) + ' uzakta';
          const varis = KS.sek === 'ileri' && ileri > 500 ? ' · ~' + hm(Date.now() + (ileri / ortHiz()) * 1000) : '';
          return (
            '<button class="katS" data-i="' +
            i +
            '"><span class="katI" style="--c:' +
            t[2] +
            '">' +
            t[0] +
            '</span><div><b>' +
            esc(p.ad || p.marka || t[1]) +
            '</b><small>' +
            esc(ust + varis) +
            '</small>' +
            (p.marka && p.ad && p.marka !== p.ad ? '<small>' + esc(p.marka) + '</small>' : '') +
            (p.saat ? '<small>🕒 ' + esc(p.saat) + '</small>' : '') +
            '</div><em>›</em></button>'
          );
        })
        .join('')
    : '<p class="small" style="padding:10px 0">' +
      (KS.bek
        ? 'Bu bölgenin verisi sunucuda yükleniyor, birkaç saniye içinde yenilenecek…'
        : KS.sek === 'ileri'
          ? 'Güzergahta ileride kayıtlı yer bulunamadı. "Yakınımda" sekmesine bakın.'
          : 'Yakında kayıtlı yer bulunamadı.') +
      '</p>';
  $('katListe')
    .querySelectorAll('.katS')
    .forEach(
      b =>
        (b.onclick = () => {
          const p = liste[+b.dataset.i];
          $('ovKat').classList.remove('open');
          try {
            map.setView(p.ll, Math.max(map.getZoom(), 15));
          } catch (_) {}
          poiDetay(p);
        })
    );
}
// menüdeki arama kutusu: seçilen yer için ayrıntı + yol tarifi
function menuAraKur() {
  yerAra($('mAra'), $('mAraSon'), (ll, ad) => {
    $('ovMenu').classList.remove('open');
    $('ovAra').classList.remove('open');
    try {
      map.setView(ll, 15);
    } catch (_) {}
    poiDetay({ ll, tur: 'yer', ad });
  });
}
