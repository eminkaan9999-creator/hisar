// ===== Güzergahta hava: her kontrol noktasına tahmini varış saatindeki hava =====
// Ana ekranda #hava kutusunun "Yolda" satırı (#hvYol); dokununca nokta nokta liste (ovHvz).
// ham: saatlik tahminler (noktalarınki {k, h}, noktaların arasındaki yolunki {m: güzergahın metresi, ll, h}); yol: ham alınırkenki yol boyu (km);
// L: geçiş saatine denk gelen tahmin ({k, ts, c, t, y, kar, g, risk}; aradaki riskte m ve ara: ilçesi, hzcHesap); yuk: alım sürüyor;
// ns: güzergah her değiştiğinde artar (eski güzergah için gelen yanıt yok sayılır)
const HZC = { t: 0, key: '', ham: null, L: null, yuk: false, ns: 0, yol: 0 };
// Yolun boyu (km); yolu daha bilinmeyen güzergahta 0: düz çizginin üstündeki yerlere bakılmaz
const hzcYolBoyu = () => (ROUTE.src === 'yol' ? Math.round(WPD[last()] / 1000) : 0);
// Riskler hafiften ağıra
const HZC_RISK = ['', 'Sis riski', 'Buzlanma riski', 'Kar riski'];
// Önümüzdeki noktaların havası, yalnız intikal sürerken ya da izlenirken: durdurulan intikalin ve geçmiş saatlerin uyarısı kalmaz (v259: saatler
// önce durdurulan intikal için "yolda dikkat: saat 03.13 civarı" deniyordu)
function hzcYol() {
  return watchId != null || CS.izle ? (HZC.L || []).filter(x => !gecilen.has(x.k) && !(x.m <= prog) && x.ts > Date.now() - 30 * 60000) : [];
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
    const key = yon + ':' + s.join(','),
      top = WPD[last()],
      yol = hzcYolBoyu();
    if (
      !zorla &&
      HZC.key &&
      HZC.key.split(':')[0] === yon &&
      HZC.yol === yol &&
      s.every(k => (HZC.ham || []).some(x => x.k === k)) &&
      Date.now() - HZC.t < 30 * 60000
    ) {
      hzcHesap();
      return;
    }
    if (HZC.yuk) return;
    // noktaların arası: yolun her 20 km'si, dış servisten en çok 14 yer
    const adim = GUV ? 20000 : Math.max(20000, (top - prog) / 14),
      ara = [];
    for (let m = adim * Math.ceil((prog + 1) / adim); yol && m < top; m += adim) ara.push({ m, ll: pointAt(m) });
    const ll = s.map(k => [+PTS[ORD[k]][4], +PTS[ORD[k]][5]]).concat(ara.map(x => x.ll));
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
      HZC.ham = arr.map((d, i) => Object.assign(i < s.length ? { k: s[i] } : ara[i - s.length], { h: d.hourly }));
      HZC.key = key;
      HZC.yol = yol;
      HZC.t = Date.now();
    }
    hzcHesap();
    if (yol !== hzcYolBoyu()) hzcGetir(false); // tahmin alınırken yol belli oldu
  } catch (e) {
    // bağlantı yok: eldeki tahmin yeni varış saatlerine göre eşlenir
    if (HZC.ham && HZC.key.split(':')[0] === yon) hzcHesap();
    else if (pencereAcikMi('ovHvz')) hzcListe();
  }
}
// Saatlik tahminin (H: Open-Meteo "hourly" biçimi) ts anına en yakın saati {ts, c, t, y, kar, g, risk}; 2 saatten uzaksa null
function hzcSaat(H, ts) {
  let bi = -1,
    bd = 1e15;
  (H.time || []).forEach((t, i) => {
    const d = Math.abs(t * 1000 - ts);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  });
  if (bi < 0 || bd > 2 * 3600e3) return null;
  const o = {
    ts,
    c: (H.weather_code || [])[bi],
    t: (H.temperature_2m || [])[bi],
    y: (H.precipitation || [])[bi] || 0,
    kar: (H.snowfall || [])[bi] || 0,
    g: (H.visibility || [])[bi]
  };
  o.risk = hzcRisk(o);
  return o;
}
/* Yola çıkmadan (v267): D yolunun (393 syDizin) her 20 km'sinde, t0'da çıkılıp sn saniyede gidilirse oradan geçilecek saatin en ağır riski
   ("Kar riski"), yoksa ''. Tahmin ülkenin tablosundandır (235): istek konum taşımaz. Tablonun saatlerinden sonrasına bakılmaz */
async function yolRiski(D, t0, sn) {
  const j = await havaTablo(),
    top = D.C[D.C.length - 1],
    n = Math.ceil(top / 20000) || 1;
  let en = 0;
  for (let i = 0; j && i <= n; i++) {
    const o = hzcSaat(htrSaatlik(j, syYer(D.G, D.C, (top * i) / n)), t0 + (sn * 1000 * i) / n);
    if (o) en = Math.max(en, HZC_RISK.indexOf(o.risk));
  }
  return HZC_RISK[en];
}
/* Her noktaya tahmini varış saatine en yakın saatin tahminini eşler. Aradaki yolun en ağır riski, iki ucundaki noktalarınkinden ağırsa
   ilçesinin adıyla kendi satırı olur (v267; k: ardından gelen nokta): noktalar yüz km arayla duruyorsa aradaki geçidin karı yazmıyor, yola
   çıkarken satırında "Kar riski" yazan yolda "hava uygun" deniyordu */
function hzcHesap() {
  if (!HZC.ham) return;
  const L = HZC.ham
      .filter(x => !x.ll && !gecilen.has(x.k) && WPD[x.k] > prog - 50)
      .map(x => {
        const o = hzcSaat(x.h, eta(x.k));
        return o && Object.assign(o, { k: x.k });
      })
      .filter(Boolean),
    agir = x => HZC_RISK.indexOf(x.risk),
    yer = x => (x.ara ? x.m : WPD[x.k]),
    E = {};
  for (const x of HZC.ham) {
    const k = x.m > prog ? WPD.findIndex(w => w > x.m) : 0,
      o = k > 0 && hzcSaat(x.h, eta(k) - yolSuresi(x.m, WPD[k]) * 1000);
    if (o && agir(o) > Math.max(E[k] ? agir(E[k]) : 0, ...L.filter(n => n.k === k || n.k === k - 1).map(agir)))
      E[k] = Object.assign(o, { k, m: x.m, ara: ilceAdi(x.ll) || ad(k) });
  }
  HZC.L = L.concat(Object.values(E)).sort((a, b) => yer(a) - yer(b));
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
        ? esc((s.ara ? s.ara + ' civarı' : ad(s.k)) + ' · ' + saatGun(s.ts))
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
              esc(x.ara ? x.ara + ' civarı' : kod(x.k) + ' ' + ad(x.k)) +
              '</span><span class="satir-alt">' +
              esc(
                (WMO[x.c] || '–') +
                  ' · Yağış ' +
                  (x.y > 0 ? ondalik(x.y) + ' mm' : 'yok') +
                  (x.kar > 0 ? ' · Kar ' + ondalik(x.kar) + ' cm' : '') +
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
  const ov = pencereKur('ovHvz', { tur: 'tam', baslik: 'Güzergahta hava' });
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
