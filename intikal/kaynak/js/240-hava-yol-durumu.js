// ===== Hava ve yol durumu: Open-Meteo modeli (anahtarsız) + en yakın meydanın ölçümü (METAR) =====
// Ana ekrandaki #hava kutusu: özet düğmesi (dokununca ayrıntı ve elle yağış seçimi) + "Yolda" satırı (790).
// Kutunun metin hâli (#hava data-metin) durum görseline ve sohbete gider; biçimi v220 ile aynı tutulur.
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
// Kutunun durumu: hata = ilk alım başarısız (gösterilecek veri yok); no = son isteğin sırası (geç gelen eski yanıt yok sayılır)
const HVK = { hata: false, no: 0 };
// Hava bilgisinin "güncel değil" sayıldığı yaş
const HAVA_ESKI = 15 * 60000;
// Elle seçilen yağış (3 saat geçerli; süresi dolunca null)
function yagisElle() {
  const o = store.get('it_yagis');
  return o && Date.now() - o.t < 3 * 3600e3 ? o.v : null;
}
// Şu an yağış var mı (elle seçim önceliklidir)
function yagisVar(h) {
  const e = yagisElle();
  if (e) return e !== 'Yok';
  return h.kar > 0 || h.y > 0 || [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99, 71, 73, 75, 77, 85, 86].includes(h.c);
}
// Yağışın metni (kucuk: cümle içinde küçük harfle)
function yagisYaz(h, kucuk) {
  const e = yagisElle();
  if (e) return kucuk ? e.toLocaleLowerCase('tr-TR') : e;
  if (h.desc && /Savrulan kar/.test(h.desc) && !(h.kar > 0)) return kucuk ? 'savrulan kar' : 'Savrulan kar';
  if (h.kar > 0 || [71, 73, 75, 77, 85, 86].includes(h.c))
    return (kucuk ? 'kar' : 'Kar') + (h.kar > 0 && !h.olcum ? ' (' + ondalik(h.kar) + ' cm)' : '');
  if (yagisVar(h)) return (kucuk ? 'yağmurlu' : 'Yağmurlu') + (h.y >= 0.1 && !h.olcum ? ' (' + ondalik(h.y) + ' mm)' : '');
  return kucuk ? 'yok' : 'Yok';
}
// Yol durumu: hava, sıcaklık ve görüşten çıkarılan zemin uyarıları ("Normal" ya da virgülle ayrılmış liste)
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
// Görüş mesafesinin metni
const gorusYaz = g =>
  g == null ? '–' : g >= 10000 ? '10 km üzeri' : g >= 1000 ? ondalik(g / 1000, g < 3000 ? 1 : 0) + ' km' : Math.round(g) + ' m';
// Sıcaklığın metni (değer yoksa çizgi)
function havaDerece(t) {
  return t == null || !isFinite(t) ? '–' : Math.round(t) + '°C';
}
// Havanın tek cümlelik özeti (bilgi notu ve sesli asistan kullanır)
function havaCumle(h) {
  return (
    (WMO[h.c] || '–') +
    ', ' +
    Math.round(h.t) +
    '°C, ' +
    (h.y > 0 ? 'yağış ' + ondalik(h.y) + ' mm' : 'yağış yok') +
    ', görüş ' +
    gorusYaz(h.g) +
    ', yol durumu: ' +
    yolDurumu(h).toLocaleLowerCase('tr-TR')
  );
}
// Havası sorulan yerler: bulunulan yer + geçilmemiş ilk üç kontrol noktası. Yürüyen ya da izlenen intikal yokken bulunulan yer telefonun
// kendi yeridir; o bilinmiyorsa çıkış yerinin havası kendi adıyla yazılır (başka şehirdeki telefonda "Bulunulan yer" diyordu, v259)
function havaYerleri() {
  const surer = watchId != null || CS.izle,
    ben = surer ? null : AR.w != null && AR.ll ? AR.ll : GM.ll && Date.now() - GM.t < 30 * 60000 ? GM.ll : null,
    uzak = !surer && (ben ? !R.length || hav(ben, aracYeri()) > 5000 : prog <= 0 && !lastFix);
  const here = uzak && ben ? ben : aracYeri();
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
  const yer = uzak ? ben && ilceAdi(ben, 25000) : ad(cy);
  const L = [{ ad: uzak && !ben ? 'Çıkış yeri (' + ad(0) + ')' : 'Bulunulan yer' + (yer ? ' (' + yer + ' civarı)' : ''), ll: here }];
  // ekrandan kalkmış eski güzergahın (155) noktaları "ileride" değildir
  let n = gzGizli() ? 3 : 0;
  for (let k = 0; k < WPD.length && n < 3; k++) {
    if (!gecilen.has(k) && WPD[k] > prog + YAKIN) {
      L.push({ ad: kod(k) + ' ' + ad(k), ll: [+PTS[ORD[k]][4], +PTS[ORD[k]][5]] });
      n++;
    }
  }
  return L;
}
// Havasına bakılacak yer yok: güzergah silinmiş (155), telefonun yeri de bilinmiyor
function havaYersiz() {
  if (R.length) return false;
  try {
    return !(GM.ll && Date.now() - GM.t < 30 * 60000);
  } catch (_) {
    return false; // açılışta GM (280) daha yok
  }
}
// Havayı alır (en çok 4,5 dakikada bir; 8 km'den fazla yer değişince dakikada bir); zorla: beklemeden
// Nota ve görsele bu kadar eski hava yazılmaz (ana ekran 15 dakikadan sonra "Güncel değil" der)
const HAVA_NOT_ESKI = 3 * 3600e3;
async function havaGetir(zorla) {
  // güvenli modda (001) hava, konum göndermeden Türkiye geneli tablodan gelir (235)
  if (havaYersiz()) {
    havaYaz();
    return;
  }
  const yer = havaYerleri();
  const yd_ = HAVA && HAVA.ll && yer[0].ll ? hav(HAVA.ll, yer[0].ll) : 0;
  if (!zorla && Date.now() - havaT < 4.5 * 60000 && !(yd_ > 8000 && Date.now() - havaT > 60000)) return;
  havaT = Date.now();
  const no = ++HVK.no;
  if (!HAVA && HVK.hata) {
    HVK.hata = false;
    havaYaz();
  }
  if (GUV) {
    const j = await havaTablo();
    if (no !== HVK.no) return;
    if (!j) {
      HVK.hata = !HAVA;
      havaT = Date.now() - 3 * 60000;
      havaCiz();
      return;
    }
    // t: bilginin alındığı an (bağlantı yokken saklı tablonun; v258'de her okumada "şimdi" yazılıyor, saatler önceki kar tehlike uyarısını
    // 15 dakikada bir yeniden açıyordu); k: modelin saati
    HAVA = {
      t: Date.now() - HTR.al < 30 * 60000 ? Date.now() : HTR.al,
      k: j.t,
      ll: yer[0].ll && yer[0].ll.slice(),
      l: yer.map(y => Object.assign({ ad: y.ad }, htrAnlik(j, y.ll)))
    };
    HVK.hata = false;
    havaCiz();
    try {
      await metarEkle(yer[0].ll);
    } catch (e) {}
    return;
  }
  try {
    const u =
      'https://api.open-meteo.com/v1/forecast?latitude=' +
      yer.map(y => y.ll[0].toFixed(3)).join(',') +
      '&longitude=' +
      yer.map(y => y.ll[1].toFixed(3)).join(',') +
      '&current=temperature_2m,precipitation,rain,showers,snowfall,weather_code,visibility,wind_speed_10m&minutely_15=precipitation&past_minutely_15=4&forecast_minutely_15=2&timezone=auto';
    const j = await gzrGetir(u, 15000);
    if (no !== HVK.no) return;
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
    HVK.hata = false;
    havaCiz();
  } catch (e) {
    if (no !== HVK.no) return;
    HVK.hata = !HAVA;
    havaT = Date.now() - 3 * 60000;
    havaCiz();
  }
  try {
    await metarEkle(yer[0].ll);
  } catch (e) {}
}
// Anlık gözlem: en yakın meydan meteoroloji istasyonunun ölçümü (METAR)
const MET = { t: 0, m: null, ll: null };
// Sunucudan gelen değeri sayıya çevirir (sayı değilse null): metin olarak gelen değer ekrana kaçışsız yazılmasın
function havaSayi(v) {
  return v == null || v === '' || !isFinite(+v) ? null : +v;
}
// Meydan ölçümünü alır (30 dakikada bir ya da 60 km'den fazla yer değişince) ve yakınsa modelin yerine geçirir
async function metarEkle(ll) {
  if (!ll || !HAVA || !HAVA.l[0]) return;
  if (!MET.m || Date.now() - MET.t > 30 * 60000 || (MET.ll && hav(MET.ll, ll) > 60000)) {
    if (GUV) {
      /* güvenli mod: en yakın meydan, konum göndermeden Türkiye geneli tablodan (235) */
      const j = await havaTablo(),
        y = j && htrMeydan(j, ll);
      if (y) {
        MET.m = y;
        MET.t = Date.now();
        MET.ll = ll.slice();
      }
    } else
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
  const yas = Math.round(+m.yas_dk) + Math.round((Date.now() - MET.t) / 60000);
  if (!isFinite(yas) || yas > 150) return;
  const mlat = havaSayi(m.lat),
    mlon = havaSayi(m.lon);
  const uzak = mlat != null && mlon != null ? hav(ll, [mlat, mlon]) : (havaSayi(m.mesafe_km) || 0) * 1000;
  const mAd = String(m.ad || m.ist).replace(/\s*(Arpt|Intl|Airport).*$/i, '') + ' meydanı',
    mT = havaSayi(m.sicaklik),
    mG = havaSayi(m.gorus_m),
    hd = typeof m.hadise === 'string' ? m.hadise : '';
  HAVA.l[0].meydan = { ad: mAd, km: Math.round(uzak / 1000), yas, t: mT, g: mG, hd };
  if (uzak > 30000 || yas > 90) {
    havaCiz();
    return;
  }
  const tam = uzak <= 15000 && yas <= 75;
  const h = HAVA.l[0],
    adlar = [];
  let kd = null,
    yag = 0,
    kar = 0;
  const ekle = (t, c) => {
    if (!adlar.includes(t)) adlar.push(t);
    if (kd == null || c > kd) kd = c;
  };
  hd.split(/\s+/)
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
  if (tam && mT != null) h.t = mT;
  if (tam && mG != null) h.g = mG;
  if (kd != null) h.c = kd;
  else if (tam) {
    const cl = String(m.bulut || '');
    h.c = /OVC/.test(cl) ? 3 : /BKN/.test(cl) ? 2 : /SCT|FEW/.test(cl) ? 1 : /CAVOK|NSC|SKC|CLR/.test(String(m.ham || '')) ? 0 : h.c;
  }
  if (tam) {
    h.y = yag ? Math.max(h.y || 0, 0.3) : 0;
    h.kar = kar ? Math.max(h.kar || 0, 0.3) : 0;
  } else {
    if (yag) h.y = Math.max(h.y || 0, 0.3);
    if (kar) h.kar = Math.max(h.kar || 0, 0.3);
  }
  if (adlar.length) h.desc = adlar.join(', ');
  if (tam) h.olcum = { ad: mAd, yas, km: Math.round(uzak / 1000) };
  havaCiz();
  if (pencereAcikMi('ovNot')) notYaz();
}
// Hava değişti ya da yenisi alınamadı (eskiyen uyarı kalkar): durdurma uyarısını denetler ve kutuyu yazar
function havaCiz() {
  if (HAVA) setTimeout(durKontrol, 0);
  havaYaz();
}
// Görsel ve sohbet metni için hava simgesi (v220 ile aynı; ekranda sprite simge kullanılır)
function havaEmoji(c) {
  if (c == null) return '';
  if (c === 0) return '☀️';
  if (c <= 2) return '🌤️';
  if (c === 3) return '☁️';
  if (c === 45 || c === 48) return '🌫️';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return '❄️';
  if (c >= 95) return '⛈️';
  if (c >= 51) return '🌧️';
  return '☁️';
}
// Verilen yerde verilen anda güneş batmış mı
function havaGeceMi(ll, t) {
  try {
    return !!ll && gunesAcisi(+ll[0], +ll[1], t) < -0.833;
  } catch (_) {
    return false;
  }
}
// Ekrandaki hava simgesinin adı; burasi: bulunulan yer (elle seçilen yağış yalnız ona uygulanır)
// Renkli hava simgesi (html/006 h-…): simge adı havaSimge'den; renkli karşılığı yoksa çizgi simge
const HAVA_RENK = ['gunes', 'ay', 'gunes-bulut', 'bulut', 'yagmur', 'kar', 'firtina', 'sis'];
function havaIk(ad, sinif) {
  return HAVA_RENK.includes(ad)
    ? '<svg class="hava-renk' + (sinif ? ' ' + sinif : '') + '" viewBox="0 0 48 48" aria-hidden="true"><use href="#h-' + ad + '"/></svg>'
    : ik(ad, sinif);
}
function havaSimge(h, gece, burasi) {
  const c = h.c;
  if (burasi && yagisElle() === 'Karlı') return 'kar';
  if (burasi && yagisVar(h) && !(c >= 51)) return 'yagmur';
  if (c == null) return 'termometre';
  if (c === 0) return gece ? 'ay' : 'gunes';
  if (c <= 2) return gece ? 'bulut' : 'gunes-bulut';
  if (c === 3) return 'bulut';
  if (c === 45 || c === 48) return 'sis';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'kar';
  if (c >= 95) return 'firtina';
  if (c >= 51) return 'yagmur';
  return 'bulut';
}
// Kutunun metin hâlinin ikinci satırı: ölçüm ya da meydan, sıradaki nokta, kontrol saati
function havaAltParcalar() {
  const h = HAVA.l[0],
    md = h.meydan,
    L = [];
  if (h.olcum) L.push('Ölçüm: ' + h.olcum.ad + ', ' + h.olcum.yas + ' dk önce');
  else if (md)
    L.push(
      md.ad +
        ' (' +
        md.km +
        ' km): ' +
        (md.t != null ? Math.round(md.t) + '°C, ' : '') +
        'görüş ' +
        gorusYaz(md.g) +
        (/SN/.test(md.hd) ? ', kar' : '') +
        (/FG/.test(md.hd) ? ', sis' : '') +
        (/RA|DZ/.test(md.hd) ? ', yağmur' : '')
    );
  const s = HAVA.l[1];
  if (s) L.push(s.ad + ': ' + (WMO[s.c] || '–') + ' ' + havaDerece(s.t));
  L.push('Kontrol ' + hm(HAVA.t));
  return L;
}
// #hava kutusunun iskeleti (bir kez kurulur): özet satırı + "Yolda" satırı
function havaIskelet() {
  const el = $('hava');
  if (!el) return null;
  if (!el._hv) {
    el.innerHTML =
      '<div class="liste"><button type="button" class="satir hava-ozet" aria-haspopup="dialog"></button>' +
      '<button type="button" class="satir sikisik hava-yol" id="hvYol" data-is="hzc" aria-haspopup="dialog" hidden></button></div>';
    el._hv = { ozet: el.firstElementChild.firstElementChild };
  }
  return el._hv;
}
// Ana ekrandaki hava kutusunu yazar (yalnız değişen parça DOM'a yazılır)
function havaYaz() {
  const el = $('hava'),
    kap = havaIskelet();
  if (!kap) return;
  const oz = kap.ozet;
  let html,
    metin,
    is = '';
  if (!HAVA || !HAVA.l || !HAVA.l[0]) {
    const bekler = !HVK.hata && havaYersiz(); // dönen halka durmaz: konum gelince alınır
    metin = HVK.hata ? 'Hava durumu alınamadı' : bekler ? 'Hava durumu için konum bekleniyor' : 'Hava durumu alınıyor…';
    html = HVK.hata
      ? '<span class="satir-ik uyari">' +
        ik('bulut-yok') +
        '</span><span class="satir-govde"><span class="satir-ad">Hava durumu alınamadı</span><span class="satir-alt">Bağlantı gelince yeniden denenir. Şimdi denemek için dokunun.</span></span>' +
        ik('yenile', 'satir-ok')
      : '<span class="satir-ik">' +
        (bekler ? ik('bulut-yok') : '<span class="donen"></span>') +
        '</span><span class="satir-govde"><span class="satir-ad">' +
        metin +
        '</span></span>';
    if (HVK.hata) is = 'havaYenile';
  } else {
    const h = HAVA.l[0],
      e = yagisElle(),
      yd = yolDurumu(h),
      yg = yagisYaz(h, true),
      gr = gorusYaz(h.g),
      gk = h.g != null && h.g < 1000,
      eski = Date.now() - HAVA.t > HAVA_ESKI,
      bas = (h.desc || WMO[h.c] || '–') + ' ' + havaDerece(h.t),
      ikE = e === 'Karlı' ? '❄️' : yagisVar(h) && !(h.c >= 51) ? '🌧️' : havaEmoji(h.c);
    metin =
      ikE +
      ' ' +
      bas +
      ' · Görüş ' +
      gr +
      ' · Yol: ' +
      yd +
      (/yok/i.test(yg) ? '' : ' · Yağış: ' + yg) +
      '\n' +
      havaAltParcalar().join(' · ');
    // sıradaki noktaların havası ayrıntıda ve "Yolda" satırında; ölçüm yeri ve kontrol saati de ayrıntıdadır, burada yalnız bilgi eskiyse yazar
    html =
      '<span class="satir-ik ' +
      (gk || yd !== 'Normal' ? 'uyari' : 'bilgi') +
      '">' +
      havaIk(havaSimge(h, havaGeceMi(HAVA.ll, Date.now()), true)) +
      '</span><span class="satir-govde"><span class="satir-ad">' +
      esc(bas) +
      '</span><span class="satir-alt"><span' +
      (gk ? ' class="ton-yazi uyari"' : '') +
      '>Görüş ' +
      esc(gr) +
      '</span> · <span' +
      (yd !== 'Normal' ? ' class="ton-yazi uyari"' : '') +
      '>Yol: ' +
      esc(yd) +
      '</span>' +
      (e || !/yok/i.test(yg) ? ' · <span>Yağış' + (e ? ' (elle)' : '') + ': ' + esc(yg) + '</span>' : '') +
      '</span>' +
      (eski ? '<span class="satir-alt"><span class="ton-yazi uyari">Güncel değil</span> · Kontrol ' + hm(HAVA.t) + '</span>' : '') +
      '</span>' +
      ik('ileri', 'satir-ok');
    is = 'havaAyrinti';
  }
  htmlYaz(oz, html);
  if ((oz.dataset.is || '') !== is) {
    if (is) oz.dataset.is = is;
    else delete oz.dataset.is;
  }
  if (el.dataset.metin !== metin) el.dataset.metin = metin;
  havaCipYaz();
  if (pencereAcikMi('ovHava')) havaAyrintiYaz();
}
// Haritanın sol üstündeki küçük hava düğmesi (v257; yola çıkmadan görünür, 31): simge ve derece. İki saatten eski bilgi yazılmaz
function havaCipYaz() {
  const b = $('havaCip'),
    h = HAVA && HAVA.l && HAVA.l[0],
    var_ = !!h && h.t != null && Date.now() - HAVA.t < 2 * 3600e3;
  gizle(b, !var_);
  if (!var_) return;
  htmlYaz(b, havaIk(havaSimge(h, havaGeceMi(HAVA.ll, Date.now()), true)) + '<span>' + esc(havaDerece(h.t)) + '</span>');
  const ad = 'Hava: ' + (h.desc || WMO[h.c] || '') + ' ' + havaDerece(h.t);
  if (b.getAttribute('aria-label') !== ad) b.setAttribute('aria-label', ad);
}
// Elle yağış seçenekleri: [kayıt değeri, düğme adı]
const YAGIS_SEC = [
  [null, 'Otomatik'],
  ['Yağmurlu', 'Yağmurlu'],
  ['Karlı', 'Karlı'],
  ['Yok', 'Yok']
];
// Hava ayrıntısı penceresi: bulunulan yer, yol durumu, elle yağış seçimi, ilerideki noktalar
function havaAyrintiAc() {
  if (!HAVA || !HAVA.l || !HAVA.l[0]) return;
  const ov = pencereKur('ovHava', { tur: 'alt', baslik: 'Hava ve yol durumu' });
  if (!ov._hv) {
    ov._hv = 1;
    ov.querySelector('.p-govde').innerHTML = '<div class="yigin" id="hvAy"></div>';
    ov.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.yagis != null) havaYagisSec(YAGIS_SEC[+b.dataset.yagis][0]);
      else if (b.dataset.is === 'hzc') {
        pencereKapat(ov);
        hzcAc();
      }
    });
  }
  havaAyrintiYaz();
  pencereAc(ov);
}
// Ayrıntı penceresinin içini yazar
function havaAyrintiYaz() {
  const el = $('hvAy');
  if (!el || !HAVA || !HAVA.l || !HAVA.l[0]) return;
  const h = HAVA.l[0],
    e = yagisElle(),
    o = e ? store.get('it_yagis') : null,
    yd = yolDurumu(h),
    gk = h.g != null && h.g < 1000,
    ton = gk || yd !== 'Normal' ? 'uyari' : '',
    eski = Date.now() - HAVA.t > HAVA_ESKI,
    gece = havaGeceMi(HAVA.ll, Date.now()),
    md = h.meydan,
    ileri = HAVA.l.slice(1);
  const kaynak = h.olcum
    ? 'Ölçüm: ' + h.olcum.ad + ' (' + h.olcum.km + ' km), ' + h.olcum.yas + ' dk önce. '
    : md && md.km <= 30
      ? 'Yakın meydan: ' + md.ad + ' (' + md.km + ' km), görüş ' + gorusYaz(md.g) + '. '
      : '';
  htmlYaz(
    el,
    '<section class="kart' +
      (ton ? ' ' + ton : '') +
      '"><div class="kart-bas"><span class="satir-ik ' +
      (ton || 'bilgi') +
      '">' +
      havaIk(havaSimge(h, gece, true)) +
      '</span><h3 class="kart-ad">' +
      esc((h.desc || WMO[h.c] || '–') + ' ' + havaDerece(h.t)) +
      '<small>' +
      esc(h.ad || 'Bulunulan yer') +
      '</small></h3></div><dl class="veri"><div><dt>Görüş</dt><dd' +
      (gk ? ' class="ton-yazi uyari"' : '') +
      '>' +
      esc(gorusYaz(h.g)) +
      '</dd></div><div><dt>Yağış</dt><dd>' +
      esc(yagisYaz(h)) +
      '</dd></div><div><dt>Rüzgâr</dt><dd>' +
      Math.round(+h.r || 0) +
      ' km/sa</dd></div></dl></section>' +
      '<div class="bildiri ' +
      (yd === 'Normal' ? 'olumlu' : 'uyari') +
      '">' +
      ik(yd === 'Normal' ? 'onay' : 'uyari') +
      '<div><b>Yol durumu:</b> ' +
      esc(yd === 'Normal' ? 'normal' : yd.toLocaleLowerCase('tr-TR')) +
      '</div></div>' +
      '<p class="dipnot">' +
      esc(kaynak + 'Open-Meteo hava modeli, saat ' + hm(HAVA.k || HAVA.t) + '.') +
      (eski ? ' <span class="ton-yazi uyari">Güncel değil; bağlantı gelince yenilenir.</span>' : '') +
      '</p><div><h3 class="bolum-bas">Yağış</h3><div class="bolumlu" role="group" aria-label="Yağış durumu">' +
      YAGIS_SEC.map(
        ([v, a], i) =>
          '<button type="button" data-yagis="' +
          i +
          '"' +
          (v === e ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') +
          '>' +
          a +
          '</button>'
      ).join('') +
      '</div><p class="dipnot ub-2">' +
      (o
        ? 'Elle seçildi · bitiş saati ' + hm(o.t + 3 * 3600e3) + '. Sonra servisin ölçümüne dönülür.'
        : 'Servis yağışı göremezse elle seçin. Seçim bilgi notunun hava bölümüne yazılır ve 3 saat geçerlidir.') +
      '</p></div>' +
      (ileri.length
        ? '<div><h3 class="bolum-bas">İlerideki noktalar</h3><div class="liste">' +
          ileri
            .map(
              p =>
                '<div class="satir sikisik"><span class="satir-ik">' +
                havaIk(havaSimge(p, gece, false)) +
                '</span><span class="satir-govde"><span class="satir-ad kes">' +
                esc(p.ad) +
                '</span><span class="satir-alt">' +
                esc((WMO[p.c] || '–') + ' · Görüş ' + gorusYaz(p.g)) +
                '</span></span><span class="satir-deger">' +
                havaDerece(p.t) +
                '</span></div>'
            )
            .join('') +
          '</div></div>'
        : '') +
      (watchId != null || CS.izle
        ? '<button type="button" class="dugme tam" data-is="hzc">' + ik('rota') + '<span>Varış saatine göre güzergahta hava</span></button>'
        : '')
  );
}
// Elle yağış seçimini kaydeder (null: otomatik) ve havayı yeniden değerlendirir
function havaYagisSec(v) {
  if (v === yagisElle()) return;
  store.set('it_yagis', v ? { v, t: Date.now() } : null);
  toast(v ? 'Yağış elle: ' + v + ' (3 saat geçerli)' : 'Yağış: otomatik');
  havaCiz();
  if (pencereAcikMi('ovNot')) notYaz();
}
// Tek arka plan zamanlayıcısı: hava (gizliyken de: durdurma uyarısı ekran kapalıyken de çalışsın); görünürken
// kutunun "güncel değil" durumu, gün ışığı ve güzergahta hava
setInterval(() => {
  havaGetir(false);
  if (document.hidden) return;
  havaYaz();
  gunIsikGuncel();
  hzcGetir(false);
}, 60000);
havaYaz();
