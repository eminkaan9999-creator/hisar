/* ===== Güzergâhta hava: her kontrol noktasına tahmini varış saatindeki hava ===== */
const HZC = { t: 0, key: '', ham: null, L: null };
function hzcRisk(x) {
  const c = x.c;
  if (x.kar > 0 || (c >= 71 && c <= 77) || c === 85 || c === 86) return 'Kar riski';
  if (c === 56 || c === 57 || c === 66 || c === 67 || (x.t != null && x.t <= 1 && x.y > 0)) return 'Buzlanma riski';
  if (c === 45 || c === 48 || (x.g != null && x.g < 1000)) return 'Sis riski';
  if (x.t != null && x.t <= -2) return 'Buzlanma riski';
  return '';
}
async function hzcGetir(zorla) {
  try {
    if (!R.length || !WPD.length || !(watchId != null || CS.izle)) {
      hzcCiz();
      return;
    }
    const ks = [];
    for (let k = 0; k < WPD.length; k++) if (!gecilen.has(k) && WPD[k] > prog - 50) ks.push(k);
    if (!ks.length) {
      HZC.L = [];
      hzcCiz();
      return;
    }
    let s = ks;
    if (s.length > 14) {
      const st = (ks.length - 1) / 13;
      s = [...Array(14)].map((_, i) => ks[Math.round(i * st)]).filter((v, i, a) => a.indexOf(v) === i);
    }
    const key = yon + ':' + s.join(',');
    if (
      !zorla &&
      HZC.key &&
      HZC.key.split(':')[0] === yon &&
      s.every(k => (HZC.ham || []).some(x => x.k === k)) &&
      Date.now() - HZC.t < 30 * 60000
    ) {
      hzcHesap();
      return;
    }
    const ll = s.map(k => [+PTS[ORD[k]][4], +PTS[ORD[k]][5]]);
    const u =
      'https://api.open-meteo.com/v1/forecast?latitude=' +
      ll.map(x => x[0].toFixed(3)).join(',') +
      '&longitude=' +
      ll.map(x => x[1].toFixed(3)).join(',') +
      '&hourly=temperature_2m,precipitation,snowfall,weather_code,visibility&forecast_days=3&timeformat=unixtime&timezone=auto';
    const j = await (await fetch(u)).json();
    const arr = Array.isArray(j) ? j : [j];
    if (!arr.length || !arr[0].hourly) return;
    HZC.ham = arr.map((d, i) => ({ k: s[i], h: d.hourly }));
    HZC.key = key;
    HZC.t = Date.now();
    hzcHesap();
  } catch (e) {}
}
function hzcHesap() {
  if (!HZC.ham) return;
  HZC.L = HZC.ham
    .filter(x => !gecilen.has(x.k) && WPD[x.k] > prog - 50)
    .map(x => {
      const ts = eta(x.k),
        H = x.h,
        T = H.time || [];
      let bi = -1,
        bd = 1e15;
      T.forEach((t, i) => {
        const d = Math.abs(t * 1000 - ts);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      });
      if (bi < 0 || bd > 2 * 3600e3) return null;
      const o = {
        k: x.k,
        ts,
        c: (H.weather_code || [])[bi],
        t: (H.temperature_2m || [])[bi],
        y: (H.precipitation || [])[bi] || 0,
        kar: (H.snowfall || [])[bi] || 0,
        g: (H.visibility || [])[bi]
      };
      o.risk = hzcRisk(o);
      return o;
    })
    .filter(Boolean);
  hzcCiz();
}
function hzcCiz() {
  let el = $('hvYol');
  if (!el) {
    el = document.createElement('div');
    el.id = 'hvYol';
    el.className = 'hvYol';
    el.hidden = true;
    el.onclick = hzcAc;
    const h = $('hava');
    if (!h) return;
    h.after(el);
  }
  const L = HZC.L || [];
  if (!L.length || !(watchId != null || CS.izle)) {
    el.hidden = true;
    return;
  }
  const r = L.find(x => x.risk),
    s = r || L[L.length - 1],
    ik = havaIkon(s.c);
  el.hidden = false;
  el.classList.toggle('risk', !!r);
  el.innerHTML =
    '<span class="hyE">YOLDA</span><span class="hyM">' +
    (r
      ? '<b>' + hm(s.ts) + ' ' + esc(ad(s.k)) + ' ' + ik + ' ' + Math.round(s.t) + '°C</b> · ' + esc(r.risk)
      : 'Hava uygun · Varış ' + hm(s.ts) + ' ' + esc(ad(s.k)) + ' ' + ik + ' ' + Math.round(s.t) + '°C') +
    '</span><em>›</em>';
  if ($('ovHvz') && $('ovHvz').classList.contains('open')) hzcListe();
}
function hzcListe() {
  const L = HZC.L || [],
    el = $('hzT');
  if (!el) return;
  el.innerHTML = L.length
    ? L.map(x => {
        const cl = x.risk === 'Sis riski' ? 'sis' : x.risk ? 'r' : '';
        return (
          '<div class="hzS ' +
          cl +
          '"><div class="hzSaat">' +
          hm(x.ts) +
          '</div><div class="hzCiz"><i></i></div><div class="hzK"><div class="hzU"><b>' +
          esc(kod(x.k) + ' ' + ad(x.k)) +
          '</b><span>' +
          havaIkon(x.c) +
          '</span><strong>' +
          Math.round(x.t) +
          '°</strong></div>' +
          '<small>' +
          esc(WMO[x.c] || '–') +
          ' · Yağış ' +
          (x.y > 0 ? x.y.toFixed(1).replace('.', ',') + ' mm' : 'yok') +
          (x.kar > 0 ? ' · Kar ' + x.kar.toFixed(1).replace('.', ',') + ' cm' : '') +
          ' · Görüş ' +
          esc(gorusYaz(x.g)) +
          '</small>' +
          (x.risk ? '<span class="hzR">' + esc(x.risk) + '</span>' : '') +
          '</div></div>'
        );
      }).join('')
    : '<p class="small">Tahmin henüz alınamadı.</p>';
  const a = $('hzAlt');
  if (a) a.textContent = 'Her noktaya tahmini varış saatindeki hava · Güncelleme ' + (HZC.t ? hm(HZC.t) : '–');
}
function hzcAc() {
  let o = $('ovHvz');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovHvz';
    o.innerHTML =
      '<div class="sheet menu"><div class="mbas"><h2>🌤️ Güzergâhta hava</h2><button class="mx" aria-label="Kapat">✕</button></div><p class="small" id="hzAlt" style="margin:0 0 6px;color:#9fb0c6"></p><div class="hzT" id="hzT"></div></div>';
    o.querySelector('.mx').onclick = () => o.classList.remove('open');
    o.onclick = e => {
      if (e.target === o) o.classList.remove('open');
    };
    document.body.appendChild(o);
  }
  hzcListe();
  o.classList.add('open');
  hzcGetir(false);
}
setTimeout(() => hzcGetir(false), 4000);
setInterval(() => {
  if (!document.hidden) hzcGetir(false);
}, 60000);
