// ===== Güzergahta hava: her kontrol noktasına tahmini varış saatindeki hava =====
// Ana ekranda #hava kutusunun "Yolda" satırı (#hvYol); dokununca nokta nokta liste (ovHvz).
// ham: noktaların saatlik tahmini; L: varış saatine denk gelen tahmin ({k, ts, c, t, y, kar, g, risk}); yuk: alım sürüyor;
// ns: güzergah her değiştiğinde artar (eski güzergah için gelen yanıt yok sayılır)
const HZC = { t: 0, key: '', ham: null, L: null, yuk: false, ns: 0 };
// Önümüzdeki noktaların havası, yalnız intikal sürerken ya da izlenirken: durdurulan intikalin ve geçmiş saatlerin uyarısı kalmaz (v259: saatler
// önce durdurulan intikal için "yolda dikkat: saat 03.13 civarı" deniyordu)
function hzcYol() {
  return watchId != null || CS.izle ? (HZC.L || []).filter(x => !gecilen.has(x.k) && x.ts > Date.now() - 30 * 60000) : [];
}
// Noktadaki riskin adı (yoksa boş)
function hzcRisk(x) {
  const c = x.c;
  if (x.kar > 0 || (c >= 71 && c <= 77) || c === 85 || c === 86) return 'Kar riski';
  if (c === 56 || c === 57 || c === 66 || c === 67 || (x.t != null && x.t <= 1 && x.y > 0)) return 'Buzlanma riski';
  if (c === 45 || c === 48 || (x.g != null && x.g < 1000)) return 'Sis riski';
  if (x.t != null && x.t <= -2) return 'Buzlanma riski';
  return '';
}
// Güzergah değişti: eski noktalara ait tahmin bırakılır (yenisi bir sonraki alımda gelir)
function hzcSifirla() {
  HZC.ns++;
  HZC.t = 0;
  HZC.key = '';
  HZC.ham = null;
  HZC.L = null;
  hzcCiz();
}
// Tahmini alır (yalnız intikal sürerken ya da izlenirken; 30 dakikada bir, noktalar değişince hemen); zorla: beklemeden
async function hzcGetir(zorla) {
  /* güvenli modda (001) tahmin, konum göndermeden Türkiye geneli tablodan gelir (235) */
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
    if (HZC.yuk) return;
    const ll = s.map(k => [+PTS[ORD[k]][4], +PTS[ORD[k]][5]]);
    const u =
      'https://api.open-meteo.com/v1/forecast?latitude=' +
      ll.map(x => x[0].toFixed(3)).join(',') +
      '&longitude=' +
      ll.map(x => x[1].toFixed(3)).join(',') +
      '&hourly=temperature_2m,precipitation,snowfall,weather_code,visibility&forecast_days=3&timeformat=unixtime&timezone=auto';
    const ns = HZC.ns;
    HZC.yuk = true;
    if (pencereAcikMi('ovHvz')) hzcListe();
    let j;
    try {
      if (GUV) {
        const tb = await havaTablo();
        if (!tb) throw new Error('hava tablosu yok');
        j = ll.map(x => ({ hourly: htrSaatlik(tb, x) }));
      } else j = await gzrGetir(u, 15000);
    } finally {
      HZC.yuk = false;
    }
    const arr = Array.isArray(j) ? j : [j];
    if (ns !== HZC.ns || key !== yon + ':' + s.join(',')) {
      if (pencereAcikMi('ovHvz')) hzcListe();
      return;
    }
    if (arr.length && arr[0].hourly) {
      HZC.ham = arr.map((d, i) => ({ k: s[i], h: d.hourly }));
      HZC.key = key;
      HZC.t = Date.now();
    }
    hzcHesap();
  } catch (e) {
    // bağlantı yok: eldeki tahmin yeni varış saatlerine göre eşlenir
    if (HZC.ham && HZC.key.split(':')[0] === yon) hzcHesap();
    else if (pencereAcikMi('ovHvz')) hzcListe();
  }
}
// Her noktaya tahmini varış saatine en yakın saatin tahminini eşler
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
// Noktanın varış anındaki hava simgesi (gece de hesaba katılır)
function hzcSimge(x, sinif) {
  const pi = ORD[x.k];
  const ll = PTS[pi] ? [PTS[pi][4], PTS[pi][5]] : null;
  return havaIk(havaSimge(x, havaGeceMi(ll, x.ts), false), sinif);
}
// Yapraktaki yol havası satırı: ilk riskli nokta (risk etikette), yoksa varış noktasının havası (v257: varış saati süre satırındadır, yazılmaz)
function hzcCiz() {
  havaIskelet();
  const el = $('hvYol');
  if (!el) return;
  const L = hzcYol();
  if (!L.length) {
    gizle(el, true);
    if (pencereAcikMi('ovHvz')) hzcListe();
    return;
  }
  const r = L.find(x => x.risk),
    s = r || L[L.length - 1];
  htmlYaz(
    el,
    hzcSimge(s, 'hava-yol-ik') +
      '<span class="hava-yol-m kes">' +
      // tablo 24 saatliktir: varış daha ötedeyse son bilinen noktanın adı yazar, "varışta" denmez
      (r
        ? esc(ad(s.k) + ' · ' + saatGun(s.ts))
        : 'Yolda hava uygun · ' + (s.k === last() ? 'varışta ' : esc(ad(s.k)) + ' ') + havaDerece(s.t)) +
      '</span>' +
      (r ? '<span class="etiket uyari">' + esc(r.risk) + '</span>' : '') +
      ik('ileri', 'satir-ok')
  );
  gizle(el, false);
  if (pencereAcikMi('ovHvz')) hzcListe();
}
// Penceredeki nokta nokta liste
function hzcListe() {
  const el = $('hzT');
  if (!el) return;
  const L = hzcYol(),
    izliyor = watchId != null || CS.izle;
  htmlYaz(
    el,
    L.length
      ? '<div class="liste">' +
          L.map(
            x =>
              '<div class="satir"><span class="satir-ik ' +
              (x.risk ? 'uyari' : 'bilgi') +
              '">' +
              hzcSimge(x) +
              '</span><span class="satir-govde"><span class="satir-ad kes">' +
              esc(kod(x.k) + ' ' + ad(x.k)) +
              '</span><span class="satir-alt">' +
              esc(
                (WMO[x.c] || '–') +
                  ' · Yağış ' +
                  (x.y > 0 ? x.y.toFixed(1).replace('.', ',') + ' mm' : 'yok') +
                  (x.kar > 0 ? ' · Kar ' + x.kar.toFixed(1).replace('.', ',') + ' cm' : '') +
                  ' · Görüş ' +
                  gorusYaz(x.g)
              ) +
              '</span>' +
              (x.risk ? '<span><span class="etiket uyari">' + esc(x.risk) + '</span></span>' : '') +
              '</span><span class="satir-yan"><b class="hava-saat">' +
              saatGun(x.ts) +
              '</b><span>' +
              havaDerece(x.t) +
              '</span></span></div>'
          ).join('') +
          '</div>'
      : !izliyor
        ? '<div class="bos-durum">' +
          ik('rota') +
          '<b>İntikal başlayınca görünür</b>Her kontrol noktasına tahmini varış saatindeki hava, intikal sürerken ya da izlenirken burada listelenir.</div>'
        : HZC.yuk
          ? '<div class="bos-durum"><span class="donen"></span><b>Tahmin alınıyor…</b></div>'
          : '<div class="bos-durum">' +
            ik('bulut-yok') +
            '<b>Tahmin henüz alınamadı.</b>Bağlantı gelince kendiliğinden yenilenir.<button type="button" class="dugme" data-is="hzcYenile">' +
            ik('yenile') +
            '<span>Yeniden dene</span></button></div>'
  );
  yaz($('hzAlt'), 'Her noktaya tahmini varış saatindeki hava' + (HZC.t ? ' · Güncelleme ' + hm(HZC.t) : ''));
}
// Güzergahta hava penceresini açar (bir kez kurulur)
function hzcAc() {
  const ov = pencereKur('ovHvz', { tur: 'alt', baslik: 'Güzergahta hava' });
  if (!ov._hz) {
    ov._hz = 1;
    ov.querySelector('.p-govde').innerHTML = '<p class="dipnot" id="hzAlt"></p><div class="ub-3" id="hzT"></div>';
    ov.addEventListener('click', e => {
      if (e.target.closest('[data-is=hzcYenile]')) hzcGetir(true);
    });
  }
  hzcListe();
  pencereAc(ov);
  hzcGetir(false);
}
setTimeout(() => hzcGetir(false), 4000);
