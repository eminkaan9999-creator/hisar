/* ===== Güvenli modda hava ve yol durumu (v228): Türkiye geneli hava tablosu =====
   Telefon hava servisine konum göndermez. Kendi sunucumuz (havatr uç işlevi) bütün Türkiye'nin havasını (≈55 km aralıklı 382 nokta:
   anlık + 24 saat tahmin) ve bütün meydan ölçümlerini (METAR) 90 dakikada bir tek seferde çeker; telefon tablonun tamamını indirir ve
   kendi konumuna, güzergâh noktalarına en yakın değerleri kendi içinde seçer. İstek hiçbir konum taşımaz.
   Tablo telefonda saklanır (it_havaTR): çekmeyen yerde son bilinen hava kullanılır (3 saatten eskiyse kullanılmaz). */
const HTR = { j: null, al: 0, yuk: null };
function htrTaze(j) {
  return !!(j && j.p && j.c && Date.now() - j.t < 3 * 3600e3);
}
async function havaTablo() {
  if (!HTR.j) {
    try {
      const s = store.get('it_havaTR');
      if (s && s.p) {
        HTR.j = s;
        HTR.al = s.al || 0;
      }
    } catch (_) {}
  }
  if (HTR.j && Date.now() - HTR.al < 25 * 60000) return htrTaze(HTR.j) ? HTR.j : null;
  if (!HTR.yuk)
    HTR.yuk = (async () => {
      try {
        const ac = new AbortController(),
          zt = setTimeout(() => ac.abort(), 15000),
          r = await fetch(SB + '/functions/v1/havatr', {
            headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
            signal: ac.signal
          }).finally(() => clearTimeout(zt));
        if (r.ok) {
          const j = await r.json();
          if (j && j.p && j.c) {
            j.al = Date.now();
            HTR.j = j;
            HTR.al = j.al;
            try {
              store.set('it_havaTR', j);
            } catch (_) {}
          }
        }
      } catch (_) {}
      HTR.yuk = null;
    })();
  await HTR.yuk;
  return htrTaze(HTR.j) ? HTR.j : null;
}
// tablodaki en yakın noktanın sırası
function htrEn(j, ll) {
  let b = -1,
    bd = 1e15;
  const P = j.p;
  for (let i = 0; i < P.length; i++) {
    const d = (P[i][0] - ll[0]) ** 2 + ((P[i][1] - ll[1]) * 0.78) ** 2;
    if (d < bd) {
      bd = d;
      b = i;
    }
  }
  return b;
}
// anlık hava: havaGetir'in beklediği biçim {c, t, y, kar, g, r}
function htrAnlik(j, ll) {
  const i = htrEn(j, ll),
    c = (i >= 0 && j.c[i]) || [];
  return { c: c[0], t: c[1], y: c[2] || 0, kar: c[3] || 0, g: c[4], r: c[5] || 0 };
}
// saatlik tahmin: hzcGetir'in beklediği Open-Meteo "hourly" biçimi
function htrSaatlik(j, ll) {
  const i = htrEn(j, ll),
    h = (i >= 0 && j.hs[i]) || [[], [], [], [], []];
  return {
    time: h[0].map((_, k) => j.h0 + k * 3600),
    weather_code: h[0],
    temperature_2m: h[1],
    precipitation: h[2],
    snowfall: h[3],
    visibility: h[4]
  };
}
// en yakın meydan ölçümü: metarEkle'nin beklediği biçim (hava uç işlevinin yanıtı gibi)
function htrMeydan(j, ll) {
  let en = null,
    ed = 1e12;
  for (const m of j.m || []) {
    if (!isFinite(+m.lat) || !isFinite(+m.lon)) continue;
    const d = hav(ll, [+m.lat, +m.lon]);
    if (d < ed) {
      ed = d;
      en = m;
    }
  }
  if (!en) return null;
  return {
    ist: en.ist,
    ad: en.ad,
    lat: en.lat,
    lon: en.lon,
    mesafe_km: Math.round(ed / 1000),
    yas_dk: Math.round((Date.now() - en.obs) / 60000),
    sicaklik: en.sicaklik,
    gorus_m: en.gorus_m,
    hadise: en.hadise
  };
}
