// ---- Hava ve yol durumu (Open-Meteo, anahtarsız) ----
const WMO = {
  0: 'Açık',
  1: 'Az bulutlu',
  2: 'Parçalı bulutlu',
  3: 'Kapalı',
  45: 'Sisli',
  48: 'Kırağılı sis',
  51: 'Hafif çisenti',
  53: 'Çisenti',
  55: 'Yoğun çisenti',
  56: 'Donan çisenti',
  57: 'Donan çisenti',
  61: 'Hafif yağmurlu',
  63: 'Yağmurlu',
  65: 'Kuvvetli yağmurlu',
  66: 'Donan yağmur',
  67: 'Donan yağmur',
  71: 'Hafif karlı',
  73: 'Karlı',
  75: 'Yoğun karlı',
  77: 'Kar taneli',
  80: 'Hafif sağanak',
  81: 'Sağanak',
  82: 'Kuvvetli sağanak',
  85: 'Kar sağanağı',
  86: 'Yoğun kar sağanağı',
  95: 'Gök gürültülü fırtına',
  96: 'Dolulu fırtına',
  99: 'Dolulu fırtına'
};
let HAVA = null,
  havaT = 0;
function yagisElle() {
  const o = store.get('it_yagis');
  return o && Date.now() - o.t < 3 * 3600e3 ? o.v : null;
}
function yagisVar(h) {
  const e = yagisElle();
  if (e) return e !== 'Yok';
  return h.kar > 0 || h.y > 0 || [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99, 71, 73, 75, 77, 85, 86].includes(h.c);
}
function yagisYaz(h, kucuk) {
  const e = yagisElle();
  if (e) return kucuk ? e.toLocaleLowerCase('tr-TR') : e;
  if (h.desc && /Savrulan kar/.test(h.desc) && !(h.kar > 0)) return kucuk ? 'savrulan kar' : 'Savrulan kar';
  if (h.kar > 0 || [71, 73, 75, 77, 85, 86].includes(h.c))
    return (kucuk ? 'kar' : 'Kar') + (h.kar > 0 && !h.olcum ? ' (' + h.kar.toFixed(1) + ' cm)' : '');
  if (yagisVar(h)) return (kucuk ? 'yağmurlu' : 'Yağmurlu') + (h.y >= 0.1 && !h.olcum ? ' (' + h.y.toFixed(1) + ' mm)' : '');
  return kucuk ? 'yok' : 'Yok';
}
function yolDurumu(h) {
  h = Object.assign({}, h);
  if (yagisVar(h) && !(h.y > 0)) h.y = 0.5;
  if (yagisElle() === 'Karlı') h.kar = Math.max(h.kar || 0, 0.5);
  const r = [],
    c = h.c;
  if ([71, 73, 75, 77, 85, 86].includes(c) || h.kar > 0) r.push('Kar – kaygan zemin');
  if ([56, 57, 66, 67, 48].includes(c) || (h.t <= 1 && (h.y > 0 || (h.g != null && h.g < 1000)))) r.push('Buzlanma riski');
  else if (h.t <= 2) r.push('Gizli buzlanma ihtimali');
  if (h.g != null && h.g < 1000) r.push('Sis – görüş çok kısıtlı');
  else if (h.g != null && h.g < 3000) r.push('Görüş azalmış');
  if (h.y > 0 && !r.some(x => x.startsWith('Kar') || x.startsWith('Buzlanma'))) r.unshift('Islak zemin');
  if (h.r >= 50) r.push('Kuvvetli rüzgâr');
  return r.length ? r.join(', ') : 'Normal';
}
const gorusYaz = g =>
  g == null ? '–' : g >= 10000 ? '10 km üzeri' : g >= 1000 ? (g / 1000).toFixed(g < 3000 ? 1 : 0) + ' km' : Math.round(g) + ' m';
function havaCumle(h) {
  return (
    (WMO[h.c] || '–') +
    ', ' +
    Math.round(h.t) +
    '°C, ' +
    (h.y > 0 ? 'yağış ' + h.y.toFixed(1) + ' mm' : 'yağış yok') +
    ', görüş ' +
    gorusYaz(h.g) +
    ', yol durumu: ' +
    yolDurumu(h).toLowerCase()
  );
}
function havaYerleri() {
  const here = lastFix && !offRoute ? lastFix : pointAt(prog);
  const cy = (() => {
    let b = 0,
      bd = 1e12;
    ORD.forEach((pi, k) => {
      const d = Math.abs(WPD[k] - prog);
      if (d < bd) {
        bd = d;
        b = k;
      }
    });
    return b;
  })();
  const L = [{ ad: 'Bulunulan yer (' + ad(cy) + ' civarı)', ll: here }];
  let n = 0;
  for (let k = 0; k < WPD.length && n < 3; k++) {
    if (!gecilen.has(k) && WPD[k] > prog + YAKIN) {
      L.push({ ad: kod(k) + ' ' + ad(k), ll: [+PTS[ORD[k]][4], +PTS[ORD[k]][5]] });
      n++;
    }
  }
  return L;
}
async function havaGetir(zorla) {
  if (!R.length) return;
  const yer = havaYerleri();
  const yd_ = HAVA && HAVA.ll && yer[0].ll ? hav(HAVA.ll, yer[0].ll) : 0;
  if (!zorla && Date.now() - havaT < 4.5 * 60000 && !(yd_ > 8000 && Date.now() - havaT > 60000)) return;
  havaT = Date.now();
  try {
    const u =
      'https://api.open-meteo.com/v1/forecast?latitude=' +
      yer.map(y => y.ll[0].toFixed(3)).join(',') +
      '&longitude=' +
      yer.map(y => y.ll[1].toFixed(3)).join(',') +
      '&current=temperature_2m,precipitation,rain,showers,snowfall,weather_code,visibility,wind_speed_10m&minutely_15=precipitation&past_minutely_15=4&forecast_minutely_15=2&timezone=auto';
    const j = await (await fetch(u)).json();
    const arr = Array.isArray(j) ? j : [j];
    HAVA = {
      t: Date.now(),
      ll: yer[0].ll && yer[0].ll.slice(),
      l: arr.map((d, i) => {
        const c = d.current || {},
          m = ((d.minutely_15 || {}).precipitation || []).filter(x => x != null),
          ym = Math.max(c.precipitation || 0, (c.rain || 0) + (c.showers || 0), m.length ? Math.max(...m) : 0);
        return {
          ad: yer[i].ad,
          c: c.weather_code,
          t: c.temperature_2m,
          y: ym,
          kar: c.snowfall || 0,
          g: c.visibility,
          r: c.wind_speed_10m || 0
        };
      })
    };
    havaCiz();
  } catch (e) {
    if (!HAVA) $('hava').textContent = 'Hava durumu alınamadı';
    havaT = Date.now() - 3 * 60000;
  }
  try {
    await metarEkle(yer[0].ll);
  } catch (e) {}
}
// Anlık gözlem: en yakın meydan meteoroloji istasyonunun ölçümü (METAR)
const HADISE = null;
const MET = { t: 0, m: null, ll: null };
async function metarEkle(ll) {
  if (!ll || !HAVA || !HAVA.l[0]) return;
  // meydan ölçümü 30 dakikada bir (ya da 60 km'den fazla yer değişince) çekilir
  if (!MET.m || Date.now() - MET.t > 30 * 60000 || (MET.ll && hav(MET.ll, ll) > 60000)) {
    try {
      const r = await fetch(SB + '/functions/v1/hava?lat=' + ll[0].toFixed(3) + '&lon=' + ll[1].toFixed(3), {
        headers: { apikey: SBK, Authorization: 'Bearer ' + SBK }
      });
      if (r.ok) {
        const j = await r.json();
        if (j && j.ist) {
          MET.m = j;
          MET.t = Date.now();
          MET.ll = ll.slice();
        }
      }
    } catch (_) {}
  }
  const m = MET.m;
  if (!m || !m.ist) return;
  const yas = m.yas_dk + Math.round((Date.now() - MET.t) / 60000);
  if (yas > 150) return;
  const uzak = m.lat != null ? hav(ll, [m.lat, m.lon]) : m.mesafe_km * 1000;
  HAVA.l[0].meydan = {
    ad: (m.ad || m.ist).replace(/\s*(Arpt|Intl|Airport).*$/i, '') + ' meydanı',
    km: Math.round(uzak / 1000),
    yas,
    t: m.sicaklik,
    g: m.gorus_m,
    hd: m.hadise
  };
  if (uzak > 30000 || yas > 90) {
    havaCiz();
    return;
  }
  const tam = uzak <= 15000 && yas <= 75;
  const h = HAVA.l[0],
    ad = [];
  let kod = null,
    yag = 0,
    kar = 0;
  const ekle = (t, c) => {
    if (!ad.includes(t)) ad.push(t);
    if (kod == null || c > kod) kod = c;
  };
  (m.hadise || '')
    .split(/\s+/)
    .filter(Boolean)
    .forEach(tk => {
      const sid = tk[0] === '+' ? 'k' : tk[0] === '-' ? 'h' : '';
      const x = tk.replace(/^[+-]/, '').replace(/^VC/, '');
      if (/TS/.test(x)) ekle('Gök gürültülü sağanak', 95);
      if (/^FZ(RA|DZ)/.test(x)) {
        ekle('Donan yağmur', 66);
        yag = 1;
      } else if (/^(BL|DR)SN/.test(x)) ekle('Savrulan kar', 71);
      else if (/^(SH)?SN/.test(x) || /RASN|SNRA/.test(x)) {
        ekle(sid === 'k' ? 'Yoğun kar yağışlı' : sid === 'h' ? 'Hafif kar yağışlı' : 'Kar yağışlı', sid === 'k' ? 75 : 73);
        kar = 1;
      } else if (/^(SH)?(RA|DZ)/.test(x)) {
        ekle(
          sid === 'k' ? 'Kuvvetli yağmurlu' : sid === 'h' ? 'Hafif yağmurlu' : /^SH/.test(x) ? 'Sağanak yağmurlu' : 'Yağmurlu',
          sid === 'k' ? 65 : sid === 'h' ? 61 : 63
        );
        yag = 1;
      } else if (/^(GR|GS|PL|SG)/.test(x)) ekle('Dolu/buz taneli', 77);
      if (x === 'FZFG') ekle('Donan sis', 48);
      else if (x === 'FG' || /^(BC|MI|PR)FG/.test(x)) ekle('Sisli', 45);
      else if (x === 'BR') ekle('Puslu', 45);
      else if (/^(HZ|FU|DU|SA)$/.test(x)) ekle('Puslu/tozlu', 45);
    });
  if (tam && m.sicaklik != null) h.t = m.sicaklik;
  if (tam && m.gorus_m != null) h.g = m.gorus_m;
  if (kod != null) h.c = kod;
  else if (tam) {
    const cl = m.bulut || '';
    h.c = /OVC/.test(cl) ? 3 : /BKN/.test(cl) ? 2 : /SCT|FEW/.test(cl) ? 1 : /CAVOK|NSC|SKC|CLR/.test(m.ham || '') ? 0 : h.c;
  }
  if (tam) {
    h.y = yag ? Math.max(h.y || 0, 0.3) : 0;
    h.kar = kar ? Math.max(h.kar || 0, 0.3) : 0;
  } else {
    if (yag) h.y = Math.max(h.y || 0, 0.3);
    if (kar) h.kar = Math.max(h.kar || 0, 0.3);
  }
  if (ad.length) h.desc = ad.join(', ');
  if (!tam) {
    havaCiz();
    try {
      if ($('ovNot').classList.contains('open')) notYaz();
    } catch (_) {}
    return;
  }
  h.olcum = { ad: (m.ad || m.ist).replace(/\s*(Arpt|Intl|Airport).*$/i, '') + ' meydanı', yas, km: Math.round(uzak / 1000) };
  havaCiz();
  try {
    if ($('ovNot').classList.contains('open')) notYaz();
  } catch (_) {}
}
function havaCiz() {
  if (!HAVA) return;
  setTimeout(durKontrol, 0);
  const h = HAVA.l[0],
    yd = yolDurumu(h);
  $('hava').title = 'Dokun: yağışı elle seç';
  $('hava').dataset.k = h.olcum ? '1' : '';
  const ik = yagisElle() === 'Karlı' ? '❄️' : yagisVar(h) && !(h.c >= 51) ? '🌧️' : havaIkon(h.c),
    yg = yagisYaz(h, true),
    gr = gorusYaz(h.g),
    gk = h.g != null && h.g < 1000;
  // ana bilgiler satırı (kaymadan, iki satıra sığar): hava · görüş · yol durumu · yağış
  const ust =
    '<div class="hvUst"><span class="hik">' +
    ik +
    '</span><b>' +
    esc(h.desc || WMO[h.c] || '–') +
    ' ' +
    Math.round(h.t) +
    '°C</b>' +
    '<span class="hvC' +
    (gk ? ' uy' : '') +
    '">Görüş ' +
    esc(gr) +
    '</span>' +
    '<span class="hvC' +
    (yd === 'Normal' ? '' : ' uy') +
    '">Yol: ' +
    esc(yd) +
    '</span>' +
    (/yok/i.test(yg) ? '' : '<span class="hvC">Yağış: ' + yg + '</span>') +
    '</div>';
  const alt =
    (h.olcum
      ? '<small class="olc">Ölçüm: ' + esc(h.olcum.ad) + ', ' + h.olcum.yas + ' dk önce</small> · '
      : h.meydan
        ? '<small>' +
          esc(h.meydan.ad) +
          ' (' +
          h.meydan.km +
          ' km): ' +
          Math.round(h.meydan.t) +
          '°C, görüş ' +
          esc(gorusYaz(h.meydan.g)) +
          (/SN/.test(h.meydan.hd || '') ? ', kar' : '') +
          (/FG/.test(h.meydan.hd || '') ? ', sis' : '') +
          (/RA|DZ/.test(h.meydan.hd || '') ? ', yağmur' : '') +
          '</small> · '
        : '') +
    (HAVA.l[1] ? esc(HAVA.l[1].ad) + ': ' + esc(WMO[HAVA.l[1].c] || '–') + ' ' + Math.round(HAVA.l[1].t) + '°C · ' : '') +
    '<small>Kontrol ' +
    hm(HAVA.t) +
    '</small>';
  $('hava').innerHTML = ust + '<div class="hvAlt">' + alt + '</div>';
  try {
    const tmp = document.createElement('div');
    tmp.innerHTML = alt;
    $('hava').dataset.metin =
      ik +
      ' ' +
      (h.desc || WMO[h.c] || '–') +
      ' ' +
      Math.round(h.t) +
      '°C · Görüş ' +
      gr +
      ' · Yol: ' +
      yd +
      (/yok/i.test(yg) ? '' : ' · Yağış: ' + yg.replace(/<[^>]+>/g, '')) +
      '\n' +
      tmp.textContent;
  } catch (_) {}
}
setInterval(() => havaGetir(false), 60000);
