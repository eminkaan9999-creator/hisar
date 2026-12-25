// ===== Hız ihlali kaydı (kanıtlı, sunucuda saklanır, sürücü silemez) =====
// Araç telefonu (konvoya araç olarak katılan ya da intikali yürüten) azami hızı aşarsa:
// sürücüye sesli uyarı, 20 sn sürerse komutanlara bildirim, her ihlal ölçüm noktalarıyla sunucuya yazılır.
// Kanıt: telefonun GPS hızı + bağımsız kontrol (konumlar arası mesafe ÷ süre) + konum doğruluğu + uyarı saatleri.
// Kayıt biçimi, kuyruk (it_hzKuyruk) ve bilgi notu metni (hzKanit / hzNot) eski sürümlerle birebir aynıdır.

// Hız sınırını doğrular: 20–200 arası tam sayı döner, değilse null (sunucudan ya da telefondan gelen bozuk değer kullanılmaz)
function hzLimGecerli(x) {
  const v = Math.round(+x);
  return v >= 20 && v <= 200 ? v : null;
}
const HIK = {
  w: null,
  B: [],
  ac: null,
  lim: hzLimGecerli(store.get('it_hzLim')) || 80,
  limT: 0,
  ust0: 0,
  alt0: 0,
  uyT: 0,
  uyN: 0,
  yazT: 0,
  kuyruk: Array.isArray(store.get('it_hzKuyruk')) ? store.get('it_hzKuyruk') : [],
  // komutanlara henüz gitmemiş bildirimler: kayıt kimliği → 'bas' (ihlal başladı) | 'son' (ihlal sona erdi)
  bil: (() => {
    const b = store.get('it_hzBil');
    return b && typeof b === 'object' && !Array.isArray(b) ? b : {};
  })(),
  L: [],
  yuk: null,
  okundu: false,
  hata: false,
  sonT: '',
  tamT: 0,
  ayar: null,
  limAc: false /* sınır alanı açık (kurucu "Değiştir"e bastı) */,
  sm: null /* toplu silmede seçili kayıtların kimlikleri (Set); null = seçim kipi kapalı */,
  siliyor: 0 /* toplu silme sürüyor: silinecek kayıt sayısı */,
  silIzin: false /* sunucu, onay yetkilisi komutanın da silmesine izin veriyor (hzSilSor) */,
  goruldu: +store.get('it_hzGor') || 0
};
const HZ_AYAR = 'hayar000000';
// yinelenen sesli uyarının aralığı: ilk uyarıdan sonra 1, sonra 3, sonra her 5 dakikada bir
const HZ_UYARI_ARA = [60000, 180000, 300000];
// Satır kimliği: 6 karakter saniye zamanı + 4 rastgele karakter (36'lık taban; aynı anda açılan kayıtlar çakışmasın)
const hzId = () =>
  Math.floor(Date.now() / 1000)
    .toString(36)
    .padStart(6, '0')
    .slice(-6) + Array.from(crypto.getRandomValues(new Uint8Array(4)), b => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join('');
// Hız ihlallerini görebilen hesap: kurucu ya da yetkili
const hzYetkili = () => {
  const h = store.get('it_hesap');
  return !!(h && (h.kurucu || h.yetkili));
};
// Kaydı silebilen hesap yalnız komutandır: kurucu; sunucu izin veriyorsa onay yetkilisi de (sürücü listeyi de göremez)
const hzSilebilir = () => kurucuMu() || (hzYetkili() && HIK.silIzin);
// Onay yetkilisi için sunucuya sessizce sorulur; sunucu yalnız kurucuya izin veriyorsa silme düğmeleri görünmez
async function hzSilSor() {
  if (kurucuMu() || !hzYetkili()) return;
  const k = await pushKimlik(),
    h = store.get('it_hesap'),
    o = store.get('it_oturum');
  if (!k || !h || !o) return;
  try {
    const r = await msjIstek(SB + '/functions/v1/konum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, sil: 1, kurucu: 1, c: h.c, oturum: o, hizYetki: 1 })
    });
    HIK.silIzin = !!(await r.json()).hizSil;
  } catch (_) {}
}
// Bu telefon araç olarak konvoyda ya da intikali yürütüyorsa hız izlenir
function hzAktif() {
  return (typeof AR !== 'undefined' && AR.w != null) || watchId != null;
}
// Süreyi "N sn" / "N dk M sn" diye yazar (bilgi notu biçimi; değişmez)
function hzSure(ms) {
  const s = Math.round(ms / 1000);
  return s < 60 ? s + ' sn' : Math.floor(s / 60) + ' dk' + (s % 60 ? ' ' + (s % 60) + ' sn' : '');
}
// Zamanı SS:DD:ss diye yazar (bilgi notu biçimi; değişmez)
function hzSaat(t) {
  const d = new Date(t),
    p = n => String(n).padStart(2, '0');
  return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
// Sunucudaki sınır satırını okur (5 dakikada bir); satırın kimin yazdığı da saklanır
async function hzLimitOku() {
  if (Date.now() - HIK.limT < 5 * 60000) return;
  HIK.limT = Date.now();
  try {
    const o = await satirOku(HZ_AYAR);
    if (o) hzAyarAl(o);
  } catch (_) {}
}
// Sınır satırını benimser: geçerli değilse sınır değişmez, yalnız kim/ne zaman bilgisi saklanır
function hzAyarAl(o) {
  const v = hzLimGecerli(o.lim);
  if (v) {
    HIK.lim = v;
    store.set('it_hzLim', v);
  }
  HIK.ayar = { lim: v, t: +o.t || 0, ad: typeof o.ad === 'string' ? o.ad.slice(0, 80) : '' };
}
// Araç etkinken konum izlenir; etkinlik bitince izleme durur, süren ihlal kapanır
function hzWatch() {
  const a = hzAktif();
  if (a && HIK.w == null) {
    hzLimitOku();
    try {
      HIK.w = konumIzle(hzFix);
    } catch (_) {}
  } else if (!a && HIK.w != null) {
    try {
      konumBirak(HIK.w);
    } catch (_) {}
    HIK.w = null;
    if (HIK.ac) hzBitir();
  }
}
// Her konumda: ölçümü belleğe al (5 dk), doğruluğu 40 m'den iyi olanla hızı değerlendir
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
  yolTipiGuncelle(ll).catch(() => {}); /* sınır, bulunulan yolunkidir (640; en sık 5 sn'de bir bakar) */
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
// Geçerli sınır: konvoy sınırı (HIK.lim) ile bulunulan yolun yol tipine göre yasal sınırının (640 hizSiniri; yol tipi
// bilinmiyorsa null) küçüğü — paneldeki hız göstergesi de aynı sınırı gösterir. h verilmezse 640'tan okunur.
function hzSinir(h) {
  if (h === undefined)
    try {
      h = hizSiniri();
    } catch (_) {
      h = null;
    }
  return HIK.lim > 0 && h && h.v > 0 ? Math.min(h.v, HIK.lim) : HIK.lim;
}
// Süren ihlal: kapanmamış ve son 5 dakikada ölçülmüş (uygulaması kapanan telefonun kaydı listede hep "Sürüyor" kalıyordu, v259)
const hzSuruyor = A => !A.bitti && Date.now() - (+A.son || 0) < 5 * 60000;
// Hızı geçerli sınırla karşılaştırır. Eşik sınır + 3 km/sa: 8 sn aşılırsa sesli uyarı (1 → 3 → 5 dk arayla yinelenir);
// 20 sn aşılır ve bu sürenin bağımsız ortalaması da eşiğin üstündeyse kayıt açılır (kayda o anki geçerli sınır yazılır).
// 3 sn eşiğin altında kalınca aşım sayacı sıfırlanır; 20 sn altında kalınca kayıt kapanır; 60 sn altında kalınca uyarı
// aralığı baştan başlar.
function hzDegerlendir(x, v) {
  const lim = hzSinir(),
    esik = lim + 3,
    ust = v > esik,
    now = x.t;
  // yarım dakikadan uzun konumsuz kalındı (telefon kilitliydi): arada ne olduğu bilinmez, süren ihlal son ölçümde biter. 40 saniyelik ihlal
  // komutana "60 dk 41 sn" diye gidiyordu (v259)
  if (HIK.degT && now - HIK.degT > 30000) {
    if (HIK.ac) hzBitir();
    HIK.ust0 = HIK.alt0 = HIK.uyBek = 0;
  }
  HIK.degT = now;
  if (ust) {
    HIK.alt0 = 0;
    if (!HIK.ust0) HIK.ust0 = now;
    const ara = HIK.uyN ? HZ_UYARI_ARA[Math.min(HIK.uyN - 1, HZ_UYARI_ARA.length - 1)] : 0;
    if (now - HIK.ust0 >= 8000 && now - HIK.uyT >= ara) {
      HIK.uyT = now;
      HIK.uyN++;
      try {
        soyle('Dikkat. Hız sınırı ' + lim + '. Şimdiki hız ' + Math.round(v) + '. Yavaşlayın, bu ihlal kayda geçiyor.');
      } catch (_) {}
      toast('Hız sınırı ' + lim + ' km/sa · hızınız ' + Math.round(v) + ' km/sa · kayda geçiyor');
      if (HIK.ac) HIK.ac.uy.push(now);
      else HIK.uyBek = now;
    }
    if (!HIK.ac && now - HIK.ust0 >= 20000) {
      const k = hzMesafe(HIK.ust0, now);
      if (k.n >= 5 && k.v > esik) hzAc(HIK.ust0, now, lim);
    }
  } else {
    if (!HIK.alt0) HIK.alt0 = now;
    if (now - HIK.alt0 >= 3000) HIK.ust0 = 0;
    if (now - HIK.alt0 >= 60000 && !HIK.ac) {
      HIK.uyN = 0;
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
// İhlal kaydını açar (aşımın başından beri ölçülen noktalarla), sunucuya yazar, komutanlara bildirir; lim: aşılan
// geçerli sınır (kayıt biçimi aynı: tek sayı)
function hzAc(t0, now, lim) {
  const tk = watchId != null,
    e = store.get('it_arac') || {},
    // yürüten telefonda araç, seçilen araçtır (531): eskiden katıldığı aracın komutanı ve telefonu yazılıyordu (v259)
    b = tk ? aracim() : e,
    a = { tip: b.tip, kom: b.kom, tel: tk && b.i !== -2 ? (N().arac && b.i >= 0 && (N().arac[b.i] || {}).tel) || '' : e.tel },
    k = kimBilgi(),
    pl = nbPk(kendiPlaka());
  // aynı araçta konvoya katılmış telefon varsa kaydı o tutar: aynı ihlal iki kayıt, dört bildirim oluyordu (v259)
  if (tk && pl && AR.L.some(o => nbPk(o.plaka) === pl && o.tur !== 'kisi' && !o._ia && Date.now() - o.t < 60000)) return;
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
    lim: lim > 0 ? lim : HIK.lim,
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
  hzBilKoy(HIK.ac.id, 'bas');
  hzYaz();
}
// Kaydın bağımsız özeti: yol, süre, mesafe ÷ süre ortalaması, GPS ortalaması, ortanca doğruluk, ölçüm sayısı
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
// İhlali kapatır: son hâli kuyruğa ve sunucuya, özet bildirimi komutanlara
function hzBitir() {
  const A = HIK.ac;
  if (!A) return;
  HIK.ac = null;
  HIK.ust0 = 0;
  store.del('it_hzAcik');
  hzKapat(A);
  hzKuyrukGonder();
}
// Kaydı son ölçümünde kapatıp kuyruğa koyar
function hzKapat(A) {
  A.bit = A.son;
  A.bitti = 1;
  hzBilKoy(A.id, 'son');
  hzKuyrukKoy(A);
}
// Uygulama ihlal sürerken kapandıysa kayıt açılışta son ölçümünde kapanır (it_hzAcik: süren kaydın telefondaki kopyası)
function hzYarimKapat() {
  const A = store.get('it_hzAcik');
  store.del('it_hzAcik');
  [A].concat(HIK.kuyruk.filter(r => !r.bitti && (!A || r.id !== A.id))).forEach(r => r && r.id && hzKapat(r));
}
// Komutanlara gidecek bildirimi kaydın kimliğiyle bekletir (kayıt sunucuya ulaşınca gönderilir, bkz. hzBildir);
// kuyrukta kaydı kalmamış eski bekleyenler bu arada silinir
function hzBilKoy(id, tur) {
  const K = new Set(HIK.kuyruk.map(r => r.id).concat(id, HIK.ac ? HIK.ac.id : []));
  for (const k of Object.keys(HIK.bil)) if (!K.has(k)) delete HIK.bil[k];
  HIK.bil[id] = tur;
  store.set('it_hzBil', HIK.bil);
}
// Kayıt sunucuya ulaştı: bekleyen komutan bildirimini gönderir. Böylece çekim yokken başlayan ya da biten ihlalin bildirimi
// kaybolmaz, çekim gelince kaydıyla birlikte gider. Biten kayıt için yalnız "sona erdi" gider (açılış bildirimi gitmediyse de).
function hzBildir(r) {
  const tur = HIK.bil[r.id];
  if (!tur || (tur === 'son' && !r.bitti)) return;
  delete HIK.bil[r.id];
  store.set('it_hzBil', HIK.bil);
  if (tur === 'bas')
    pushHedef(
      '🚨 ' + r.plaka + ' hız sınırını aşıyor: ' + Math.round(r.max) + ' km/s (sınır ' + r.lim + ')' + (r.yer ? ' · ' + r.yer : ''),
      { yonetici: 1 },
      'HİSAR – Hız ihlali'
    );
  else {
    const o = hzOzet(r);
    pushHedef(
      '🚨 ' +
        r.plaka +
        ' hız ihlali sona erdi · ' +
        hzSure(r.bit - r.bas) +
        ' · en yüksek ' +
        r.max +
        ' km/s (sınır ' +
        r.lim +
        ') · ' +
        ondalik(o.m / 1000) +
        ' km',
      { yonetici: 1 },
      'HİSAR – Hız ihlali kaydı'
    );
  }
}
// Süren ihlalin anlık kopyasını kuyruğa koyup gönderir (30 sn'de bir)
async function hzYaz() {
  const A = HIK.ac;
  HIK.yazT = Date.now();
  if (!A) return;
  hzKuyrukKoy(JSON.parse(JSON.stringify(A)));
  store.set('it_hzAcik', A);
  await hzKuyrukGonder();
}
// Kaydı telefondaki kuyruğa koyar (aynı kimliğin eskisinin yerine; en çok 30 kayıt)
function hzKuyrukKoy(rec) {
  HIK.kuyruk = HIK.kuyruk.filter(r => r.id !== rec.id);
  HIK.kuyruk.push(rec);
  if (HIK.kuyruk.length > 30) HIK.kuyruk = HIK.kuyruk.slice(-30);
  store.set('it_hzKuyruk', HIK.kuyruk);
}
// çekim yoksa kayıt telefonda bekler, çekim gelince kendiliğinden gönderilir
async function hzKuyrukGonder() {
  if (HIK.gonderiyor) return void (HIK.yeniden = 1);
  if (!HIK.kuyruk.length) return;
  HIK.gonderiyor = true;
  try {
    let hata = false;
    do {
      HIK.yeniden = 0;
      for (const r of HIK.kuyruk.slice()) {
        const rec = Object.assign({}, r, { oz: hzOzet(r) });
        if (!(await satirYaz('h' + r.id, rec))) {
          hata = true;
          break;
        }
        HIK.kuyruk = HIK.kuyruk.filter(x => x !== r);
        store.set('it_hzKuyruk', HIK.kuyruk);
        hzBildir(r);
      }
      // gönderim sürerken kuyruğa yeni kayıt girdiyse (ör. ihlal bu arada bitti) beklemeden o da gönderilir
    } while (!hata && HIK.yeniden && HIK.kuyruk.length);
  } finally {
    HIK.gonderiyor = false;
  }
}
setInterval(() => {
  try {
    hzWatch();
  } catch (_) {}
}, 5000);
// sınır 5 dakikada bir okunur; gönderilmeyi bekleyen ihlal varken 30 sn'de bir denenir
agIsi(
  () => (HIK.kuyruk.length ? 30000 : HIK.w != null || pencereAcikMi('ovHz') ? 5 * 60000 : 0),
  () => {
    hzLimitOku();
    hzKuyrukGonder();
  }
);
setTimeout(() => {
  try {
    hzYarimKapat();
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
// Kayıtları okur. Süren okuma varsa onun sonucu beklenir: "Yeniden dene" arkadaki okumaya denk gelince liste "yükleniyor"da kalmasın
function hzOku(tam) {
  return (HIK.yuk = HIK.yuk || hzOkuYap(tam).finally(() => (HIK.yuk = null)));
}
// İlk okumada, pencere açılınca ve 10 dakikada bir tamamı; arada yalnız son okumadan sonra değişenler
async function hzOkuYap(tam) {
  try {
    const k = await pushKimlik();
    if (!k) return HIK.L;
    const tamOku = tam || !HIK.sonT || Date.now() - HIK.tamT > 10 * 60000;
    const r = await fetch(
      SB +
        '/rest/v1/konum?select=veri,t&kanal=like.' +
        k.kanal +
        MSJ_EK +
        'h*' +
        (tamOku ? '' : '&t=gt.' + encodeURIComponent(HIK.sonT)) +
        '&order=t.desc&limit=100',
      { headers: { apikey: SBK, Authorization: 'Bearer ' + SBK }, cache: 'no-store' }
    );
    if (!r.ok) throw new Error('okunamadı');
    const X = await r.json(),
      L_ = tamOku ? [] : HIK.L.slice();
    let sonT = tamOku ? '' : HIK.sonT;
    for (const x of Array.isArray(X) ? X : []) {
      if (typeof x.t === 'string' && x.t > sonT) sonT = x.t;
      try {
        const o = await coz(x.veri);
        if (o && o.id && Array.isArray(o.P)) {
          const i = L_.findIndex(a => a.id === o.id);
          if (i >= 0) L_[i] = o;
          else L_.push(o);
        } else if (o && !o.id && o.lim != null) hzAyarAl(o);
      } catch (_) {}
    }
    L_.sort((a, b) => (+b.bas || 0) - (+a.bas || 0));
    HIK.L = L_;
    HIK.sonT = sonT;
    if (tamOku) HIK.tamT = Date.now();
    HIK.okundu = true;
    HIK.hata = false;
    return L_;
  } catch (_) {
    HIK.hata = true;
    return HIK.L;
  }
}
// Kanıt maddeleri (bilgi notunun OLAY ÖZETİ bölümü; metin eski sürümlerle birebir aynı kalmalı)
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
      ondalik(o.m / 1000, 2) +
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
      (hzSuruyor(A) ? ' · DEVAM EDİYOR' : '')
  );
  // uyarı verilmeden açılan kayıtta "uyarı verildi" yazılmaz; uyarı saatlerini tutmayan eski kayıtlarda yazar
  if (!A.uy || A.uy.length)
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
// Kayıttan bilgi notu metni (paylaşılan belge; eski sürümlerle birebir aynı dizgi)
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
    '. Konum izi: ' +
    (GUV ? hzIzLink(A).split('/').join(' → ') : 'https://www.google.com/maps/dir/' + hzIzLink(A)) + // güvenli mod: yalnız koordinat
    '\n\nArz ederim.'
  );
}
// Konum izinin harita bağlantısı için en çok 9 noktalık yol (bilgi notu biçimi; değişmez)
function hzIzLink(A) {
  const P = A.P || [];
  if (!P.length) return '';
  const k = Math.max(1, Math.ceil(P.length / 8)),
    S = P.filter((_, i) => i % k === 0);
  if (S[S.length - 1] !== P[P.length - 1]) S.push(P[P.length - 1]);
  return S.map(p => p[0].toFixed(5) + ',' + p[1].toFixed(5)).join('/');
}
// Başka telefondan gelen sayıyı HTML'e güvenle yazar: tam sayı değilse "–"
function hzSayi(x) {
  const n = Math.round(+x);
  return x != null && x !== '' && isFinite(n) ? String(n) : '–';
}
// Hızın sınıra göre tonu: sınır + 3'e kadar olumlu, + 15'e kadar uyarı, üstü tehlike
function hzTon(v, lim) {
  return v <= lim + 3 ? 'olumlu' : v <= lim + 15 ? 'uyari' : 'tehlike';
}
// Hız ihlalleri penceresini açar (yalnız kurucu ve yetkili hesaplar): sınır ayarı ve kayıt listesi
async function hzEkranAc() {
  if (!hzYetkili()) {
    toast('Hız ihlallerini yalnız kurucu ve yetkili hesaplar görür');
    return;
  }
  const ov = formPencereKur({
    id: 'ovHz',
    tur: 'tam',
    baslik: 'Hız ihlalleri',
    dinle: {
      click: hzTik,
      'pencere:kapandi': () => {
        HIK.sm = null;
        HIK.limAc = false;
      },
      keydown: e => {
        if (e.key === 'Enter' && e.target.id === 'hzLimI') {
          e.preventDefault();
          hzLimKaydet();
        }
      },
      input: e => {
        if (e.target.id === 'hzLimI') hzLimHata('');
      }
    }
  });
  const g = ov.querySelector('.p-govde');
  if (!$('hzListe')) g.innerHTML = '<div class="yigin ferah"><div id="hzAyar"></div><div id="hzListe"></div></div>';
  hzAyarCiz();
  hzListeCiz();
  pencereAc(ov);
  await Promise.all([hzOku(true), hzSilSor()]);
  hzAyarCiz();
  hzListeCiz();
}
// Hız ihlalleri penceresindeki dokunuşlar (tek dinleyici)
function hzTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'lim-kaydet') hzLimKaydet();
  else if (is === 'lim-ac') {
    HIK.limAc = true;
    hzAyarCiz();
    const i = $('hzLimI');
    i.focus();
    i.select();
  } else if (is === 'toplu') {
    HIK.sm = new Set(HIK.L.map(a => String(a.id)));
    hzAyarCiz();
    hzListeCiz();
    $('ovHz').querySelector('.p-govde').scrollTop = 0;
  } else if (is === 'toplu-birak') hzSecimBirak();
  else if (is === 'hepsi') {
    HIK.sm = new Set(HIK.sm && HIK.sm.size === HIK.L.length ? [] : HIK.L.map(a => String(a.id)));
    hzListeCiz();
  } else if (is === 'isaret') {
    const id = b.dataset.id;
    if (!HIK.sm.delete(id)) HIK.sm.add(id);
    hzListeCiz();
  } else if (is === 'toplu-sil') hzTopluSil();
  else if (is === 'yenile') {
    HIK.hata = false;
    hzListeCiz();
    hzOku(true).then(hzListeCiz);
  } else if (is === 'ihlal') {
    const A = HIK.L.find(a => String(a.id) === b.dataset.id);
    if (A) hzDetay(A);
  }
}
// Sınır ayarı tek satırdır; kurucu "Değiştir"le alanı açar (bütün araçlara gider), yetkili yalnız görür; son değiştiren de yazılır
function hzAyarCiz() {
  const el = $('hzAyar');
  if (!el) return;
  const ay = HIK.ayar,
    son =
      ay && ay.ad
        ? 'Son değiştiren: ' +
          ay.ad +
          (ay.t
            ? ' · ' + new Date(ay.t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
            : '')
        : '';
  gizle(el, !!HIK.sm);
  if (kurucuMu() && HIK.limAc) {
    if (!$('hzLimI')) {
      el._yz = undefined;
      el.innerHTML =
        '<div class="alan"><label class="alan-ad" for="hzLimI">Azami hız <small>(km/sa)</small></label>' +
        '<div class="sira"><input class="girdi esnek" id="hzLimI" type="number" inputmode="numeric" min="20" max="200" step="1" enterkeyhint="done" autocomplete="off" aria-describedby="hzLimNot hzLimHata">' +
        '<button type="button" class="dugme ana" id="hzLimK" data-is="lim-kaydet">Kaydet</button></div>' +
        '<span class="alan-hata" id="hzLimHata" hidden></span>' +
        '<span class="alan-not" id="hzLimNot">Bütün araçlara gider. Yolun yasal sınırı daha düşükse o geçerlidir.</span></div>';
    }
    const i = $('hzLimI');
    if (document.activeElement !== i) i.value = HIK.lim;
  } else
    htmlYaz(
      el,
      '<div class="liste"><div class="satir"><span class="satir-ik">' +
        ik('hiz') +
        '</span><span class="satir-govde"><span class="satir-ad">Azami hız <span class="hz-lim">' +
        HIK.lim +
        ' km/sa</span></span>' +
        (son ? '<span class="satir-alt">' + esc(son) + '</span>' : '') +
        '</span>' +
        (kurucuMu() ? '<button type="button" class="dugme sessiz kucuk" data-is="lim-ac">Değiştir</button>' : '') +
        '</div></div>'
    );
}
// Sınır alanının hata iletisi ('' → gizlenir)
function hzLimHata(t) {
  const h = $('hzLimHata'),
    i = $('hzLimI');
  if (!h || !i) return;
  yaz(h, t);
  gizle(h, !t);
  if (t) i.setAttribute('aria-invalid', 'true');
  else i.removeAttribute('aria-invalid');
}
// Kurucunun yazdığı sınırı doğrular, sunucuya yazar ve sohbete bildirir (araçlar 5 dk içinde benimser)
async function hzLimKaydet() {
  const i = $('hzLimI'),
    b = $('hzLimK');
  if (!i || !b || b.disabled) return;
  const v = Math.round(+i.value);
  if (!i.value.trim() || !(v >= 20 && v <= 200)) {
    hzLimHata('20 ile 200 arasında bir değer yazın.');
    i.focus();
    return;
  }
  hzLimHata('');
  b.disabled = true;
  sinifYaz(b, 'yukleniyor', true);
  b.setAttribute('aria-busy', 'true');
  const ad = kimBilgi().ad || '';
  let ok = false;
  try {
    ok = await satirYaz(HZ_AYAR, { lim: v, t: Date.now(), ad });
  } catch (_) {}
  b.disabled = false;
  sinifYaz(b, 'yukleniyor', false);
  b.removeAttribute('aria-busy');
  if (!ok) {
    hzLimHata('Kaydedilemedi. Bağlantıyı kontrol edip yeniden deneyin.');
    return;
  }
  HIK.lim = v;
  store.set('it_hzLim', v);
  HIK.limT = 0;
  HIK.ayar = { lim: v, t: Date.now(), ad };
  HIK.limAc = false;
  hzAyarCiz();
  // sohbet iletisi önce gider (onun "Mesaj gönderildi" bildirimi bu sonucun üstüne yazmasın)
  let ileti = false;
  try {
    ileti = await msjGonder('Azami hız ' + v + ' km/sa olarak belirlendi.', '');
  } catch (_) {}
  toast('Azami hız ' + v + ' km/sa olarak bütün araçlara gönderildi' + (ileti ? '' : ' (sohbete yazılamadı)'));
}
// Kısa bölümleri " · " ile birleştirir (kaçışlanmış); satır yalnız ayraçlarda kırılır: tarih-saat grubu, süre, "sınır 80 km/sa"
// gibi bölümler bölünmez
function hzBolumler(L) {
  return L.map(s => esc(s).replace(/ /g, '&nbsp;')).join(' · ');
}
// Kayıt satırı: en yüksek hız ve sınır (tonlu kutu), plaka, tarih, süre ve yer. Toplu silmede satır işaretlenir, ayrıntı açılmaz
function hzSatir(A) {
  const lim = +A.lim,
    sec = HIK.sm ? HIK.sm.has(String(A.id)) : null;
  return (
    '<button type="button" class="satir" data-is="' +
    (sec == null ? 'ihlal"' : 'isaret" role="checkbox" aria-checked="' + sec + '"') +
    ' data-id="' +
    esc(A.id) +
    '">' +
    (sec == null ? '' : '<i class="tik"></i>') +
    '<span class="ihlal-hiz ' +
    hzTon(+A.max, lim) +
    '"><b>' +
    hzSayi(A.max) +
    '</b><small>sınır ' +
    hzSayi(A.lim) +
    '</small></span><span class="satir-govde"><span class="satir-ad kes">' +
    esc(A.plaka || 'Araç') +
    '</span><span class="satir-alt kes">' +
    hzBolumler([dtgNot(A.bas), hzSure((A.bit || A.son) - A.bas)]) +
    '</span>' +
    (A.yer ? '<span class="satir-alt kes">' + esc(A.yer) + '</span>' : '') +
    '</span>' +
    (hzSuruyor(A) ? '<span class="etiket uyari">Sürüyor</span>' : '') +
    (sec == null ? ik('ileri', 'satir-ok') : '') +
    '</button>'
  );
}
// Kayıt listesini çizer (yükleniyor, hata ve boş durumları dâhil); açıkken görülen en son kaydı işaretler
function hzListeCiz() {
  const el = $('hzListe');
  if (!el) return;
  const L_ = HIK.L;
  if (HIK.sm) {
    // liste arkada yenilenirken seçim de güncel kalır
    if (!L_.length || !hzSilebilir()) HIK.sm = null;
    else for (const id of HIK.sm) if (!L_.some(a => String(a.id) === id)) HIK.sm.delete(id);
  }
  let h;
  if (!L_.length)
    h = !HIK.okundu
      ? HIK.hata
        ? '<div class="bos-durum">' +
          ik('wifi-yok') +
          '<b>Kayıtlar alınamadı</b><span>Bağlantıyı kontrol edin; liste kendiliğinden yeniden denenir.</span><button type="button" class="dugme" data-is="yenile">' +
          ik('yenile') +
          'Yeniden dene</button></div>'
        : '<div class="bos-durum" role="status"><span class="donen"></span><span>Kayıtlar yükleniyor…</span></div>'
      : '<div class="bos-durum">' +
        ik('hiz') +
        "<b>Kayıtlı hız ihlali yok</b><span>Bir araç sınırı 3 km/sa'ten fazla, 20 saniyeden uzun aşarsa kayıt burada görünür.</span></div>";
  else
    h =
      (HIK.hata
        ? '<div class="bildiri uyari" role="status">' +
          ik('uyari') +
          '<div>Liste yenilenemedi; son okunan kayıtlar gösteriliyor.</div></div>'
        : '') +
      (hzSilebilir()
        ? '<div class="bolum-bas"><h3>Kayıtlar</h3>' +
          (HIK.sm
            ? '<button type="button" class="dugme sessiz kucuk" data-is="hepsi">' +
              (HIK.sm.size === L_.length ? 'Seçimi kaldır' : 'Tümünü seç') +
              '</button>'
            : '<button type="button" class="dugme sessiz kucuk ihlal-toplu" data-is="toplu">' + ik('cop') + 'Toplu sil</button>') +
          '</div>'
        : '') +
      '<div class="liste' +
      (L_.length > 30 ? ' uzun' : '') +
      '">' +
      L_.map(hzSatir).join('') +
      '</div>';
  htmlYaz(el, h);
  const ov = $('ovHz');
  if (ov) {
    const b = ov.querySelector('.p-baslik'),
      n = HIK.sm ? HIK.sm.size : 0;
    htmlYaz(
      b,
      HIK.sm
        ? 'Toplu sil<small>' + n + ' kayıt seçili</small>'
        : 'Hız ihlalleri' + (L_.length ? '<small>' + L_.length + ' kayıt</small>' : '')
    );
    const alt = !HIK.sm
      ? ''
      : '<button type="button" class="dugme" data-is="toplu-birak"' +
        (HIK.siliyor ? ' disabled' : '') +
        '>Vazgeç</button><button type="button" class="dugme tehlike' +
        (HIK.siliyor ? ' yukleniyor" aria-busy="true' : '') +
        '" data-is="toplu-sil"' +
        (n && !HIK.siliyor ? '' : ' disabled') +
        '>' +
        ik('cop') +
        (n === L_.length ? 'Hepsini sil' : n + ' kaydı sil') +
        '</button>';
    if (ov._alt !== alt) {
      ov._alt = alt;
      pencereKur('ovHz', { alt });
    }
    if (pencereAcikMi(ov)) {
      const mx = Math.max(0, ...L_.map(a => +a.son || +a.bas || 0));
      if (mx > HIK.goruldu) {
        HIK.goruldu = mx;
        store.set('it_hzGor', mx);
      }
    }
  }
  hzRozet();
}
// Toplu silme kipini kapatır
function hzSecimBirak() {
  HIK.sm = null;
  hzAyarCiz();
  hzListeCiz();
}
/* Toplu silme (v256): "Toplu sil" bütün kayıtları seçili açar, istenmeyenin işareti kaldırılır, tek onayla silinir. Sunucu her satırı ayrı
   siler (4'ü birden). Sınır ayarı (HZ_AYAR) aynı ön ekle durur ama listeye girmez, silinmez. Liste en çok 100 kayıt okur: hepsi seçiliyse
   kalanlar da okunup silinir. Çekim kesilirse silinenler listeden düşer, kalanlar seçili kalır. */
async function hzTopluSil() {
  const S = HIK.sm,
    hepsi = !!S && S.size === HIK.L.length;
  if (!S || !S.size || HIK.siliyor || !hzSilebilir()) return;
  const n = S.size;
  if (
    !(await onay(
      hepsi ? 'Bütün hız ihlali kayıtları silinsin mi?' : n + ' hız ihlali kaydı silinsin mi?',
      'Bütün telefonlardan silinir; geri alınamaz.',
      {
        evet: 'Sil',
        tehlike: true
      }
    ))
  )
    return;
  HIK.siliyor = n;
  hzListeCiz();
  let kesildi = false,
    sira = [...S];
  const silinen = new Set(); // süren ihlalin kaydını aracın telefonu yeniden yazabilir: aynı kayıt ikinci kez silinmez, döngü biter
  try {
    while (sira.length && !kesildi) {
      const isci = async () => {
        while (sira.length && !kesildi) {
          const id = sira.shift();
          if (await kurucuSil({ ek: MSJ_EK + 'h' + id }, true)) {
            silinen.add(id);
            HIK.L = HIK.L.filter(x => String(x.id) !== id);
            hzListeCiz();
          } else kesildi = true;
        }
      };
      await Promise.all([isci(), isci(), isci(), isci()]);
      if (hepsi && !kesildi) {
        const L = await hzOku(true);
        if (HIK.hata) break;
        sira = L.map(a => String(a.id)).filter(id => !silinen.has(id));
        if (HIK.sm) HIK.sm = new Set(sira);
      }
    }
  } finally {
    HIK.siliyor = 0;
  }
  if (!kesildi) HIK.sm = null;
  hzAyarCiz();
  hzListeCiz();
  toast(
    kesildi
      ? (silinen.size ? silinen.size + ' kayıt silindi, kalanlar silinemedi. ' : 'Kayıtlar silinemedi. ') +
          'Bağlantıyı kontrol edip yeniden deneyin.'
      : silinen.size === 1
        ? 'Kayıt silindi'
        : silinen.size + ' kayıt silindi'
  );
}
// Kaydın ayrıntısı: haritada renkli iz, üç sayı, açılınca kanıtlar ve bütün ölçümler; bilgi notu olarak paylaşılır, komutan silebilir
function hzDetay(A) {
  const ov = formPencereKur({
    id: 'ovHzD',
    tur: 'tam',
    baslik: '',
    dinle: { click: hzDetayTik, 'pencere:kapandi': hzHaritaKapat }
  });
  if (!ov.querySelector('.p-ek'))
    ov.querySelector('.p-kapat').insertAdjacentHTML(
      'beforebegin',
      '<div class="p-ek"><button type="button" class="dugme-ik tehlike" data-is="sil" aria-label="Kaydı sil">' +
        ik('cop') +
        '</button></div>'
    );
  HIK.sec = A;
  gizle(ov.querySelector('.p-ek'), !hzSilebilir());
  const h = ov.querySelector('.p-baslik');
  htmlYaz(
    h,
    '<span class="kes-2">' +
      esc(A.plaka || 'Araç') +
      '</span><small>' +
      hzBolumler([dtgNot(A.bas), 'en yüksek ' + hzSayi(A.max) + ' km/sa'].concat(hzSuruyor(A) ? ['sürüyor'] : [])) +
      '</small>'
  );
  let K = [];
  try {
    K = hzKanit(A);
  } catch (_) {}
  const P = Array.isArray(A.P) ? A.P : [],
    sn = Math.max(0, Math.round(((+A.son || 0) - (+A.bas || 0)) / 1000));
  ov.querySelector('.p-govde').innerHTML =
    '<div class="yigin">' +
    (P.length ? '<div class="ihlal-harita" id="hzHarita" role="img" aria-label="İhlal boyunca izlenen yol"></div>' : '') +
    '<div class="izgara-3">' +
    [
      ['tehlike', hzSayi(A.max), 'km/sa', 'En yüksek'],
      ['', hzSayi(A.lim), 'km/sa', 'Sınır'],
      sn < 120 ? ['', sn, 'sn', 'Süre'] : ['', Math.round(sn / 60), 'dk', 'Süre']
    ]
      .map(
        x =>
          '<div class="istatistik ' +
          x[0] +
          '"><b>' +
          x[1] +
          '<small>' +
          x[2] +
          '</small></b><span class="dipnot">' +
          x[3] +
          '</span></div>'
      )
      .join('') +
    '</div>' +
    // maddeler bilgi notundakiyle aynı; ekranda birim "km/sa" yazılır (paylaşılan metin v220'deki gibi "km/s" kalır)
    '<details class="acilir"><summary>Kanıtlar</summary><div class="acilir-ic"><ol class="adimlar">' +
    K.map(s => '<li>' + birimBagla(s.replace(/ km\/s\b/g, ' km/sa')) + '</li>').join('') +
    '</ol></div></details><details class="acilir"><summary>Bütün ölçümler (' +
    P.length +
    ')</summary><div class="acilir-ic"><div class="tablo-kap"><table class="tablo ihlal-tablo"><thead><tr><th>Saat</th><th class="sayi">GPS</th><th class="sayi">Mesafe ÷ süre</th><th class="sayi">Doğruluk</th></tr></thead><tbody>' +
    P.map(
      p =>
        '<tr><td class="sayi">' +
        esc(hzSaat(p[2])) +
        '</td><td class="sayi">' +
        hzSayi(p[5]) +
        '</td><td class="sayi">' +
        hzSayi(p[6]) +
        '</td><td class="sayi">±' +
        hzSayi(p[4]) +
        ' m</td></tr>'
    ).join('') +
    '</tbody></table></div><p class="dipnot ub-2">Hızlar km/sa. "Mesafe ÷ süre": iki konum arasındaki yoldan hesaplanan hız.</p></div></details></div>';
  pencereKur('ovHzD', {
    alt: '<button type="button" class="dugme ana tam" data-is="paylas">' + ik('paylas') + 'Bilgi notu olarak paylaş</button>'
  });
  pencereAc(ov);
  hzHaritaKapat();
  if (P.length)
    setTimeout(() => {
      if (HIK.sec === A && pencereAcikMi(ov)) hzHaritaKur(A, P);
    }, 60);
}
// Ayrıntı penceresindeki dokunuşlar: paylaş, sil
async function hzDetayTik(e) {
  const b = e.target.closest('[data-is]'),
    A = HIK.sec;
  if (!b || !A) return;
  if (b.dataset.is === 'paylas') paylas(hzNot(A));
  else if (b.dataset.is === 'sil' && hzSilebilir()) {
    if (
      !(await onay('Hız ihlali kaydı silinsin mi?', (A.plaka || 'Araç') + ' kaydı kalıcı olarak silinir; geri alınamaz.', {
        evet: 'Sil',
        tehlike: true
      }))
    )
      return;
    const j = await kurucuSil({ ek: MSJ_EK + 'h' + A.id });
    if (!j) {
      toast('Kayıt silinemedi. Bağlantıyı kontrol edip yeniden deneyin.');
      return;
    }
    HIK.L = HIK.L.filter(x => x.id !== A.id);
    pencereKapat('ovHzD');
    hzListeCiz();
    toast('Kayıt silindi');
  }
}
// İhlal izini küçük haritaya çizer: parçalar hıza göre tonlu, başlangıç / bitiş / en yüksek hız işaretli. Etiket haritanın
// içine doğru açılır (sağ yarıdaki noktanın etiketi sola); birbirine çok yakın işaretlerde en yüksek hız ayrıca yazılmaz
function hzHaritaKur(A, P) {
  try {
    const m = L.map('hzHarita', { zoomControl: false, attributionControl: false, bounceAtZoomLimits: false });
    kenarTut(m.getContainer());
    HIK.mp = m;
    if (!GUV) L.tileLayer(KAYNAK[0].u, { maxZoom: 19 }).addTo(m); // güvenli modda dış karo yok: yalnız iz çizilir
    const lim = +A.lim,
      ll = p => [+p[0], +p[1]];
    for (let i = 1; i < P.length; i++)
      L.polyline([ll(P[i - 1]), ll(P[i])], { weight: 6, opacity: 0.95, className: 'ihlal-iz ' + hzTon(+P[i][3], lim) }).addTo(m);
    m.invalidateSize();
    m.fitBounds(L.latLngBounds(P.map(ll)), { padding: [40, 40], maxZoom: 16 });
    const W = m.getSize().x,
      nk = p => m.latLngToContainerPoint(p),
      yakin = (a, b) => nk(a).distanceTo(nk(b)) < 44,
      et = (p, sinif, ad, deger, sol) =>
        L.marker(p, {
          icon: L.divIcon({
            className: '',
            iconSize: [0, 0],
            html:
              '<div class="isaret ' +
              sinif +
              (sol ? ' sol' : '') +
              '"><i></i><span class="isaret-ad"><em>' +
              ad +
              '</em>' +
              esc(deger) +
              '</span></div>'
          }),
          interactive: false
        }).addTo(m);
    const bas = ll(P[0]),
      bit = ll(P[P.length - 1]),
      bitSol = nk(bit).x > W / 2,
      basSol = yakin(bas, bit) ? !bitSol : nk(bas).x > W / 2;
    et(bas, 'gec', 'Başlangıç', hzSaat(P[0][2]), basSol);
    et(bit, 'varis', 'Bitiş', hzSaat(P[P.length - 1][2]), bitSol);
    if (Array.isArray(A.maxLL) && !yakin(ll(A.maxLL), bas) && !yakin(ll(A.maxLL), bit))
      et(ll(A.maxLL), 'bur', 'En yüksek', hzSayi(A.max) + ' km/sa', nk(ll(A.maxLL)).x > W / 2);
  } catch (_) {}
}
// Küçük haritayı kaldırır (ayrıntı penceresi kapanınca)
function hzHaritaKapat() {
  try {
    if (HIK.mp) HIK.mp.remove();
  } catch (_) {}
  HIK.mp = null;
}
// Menüdeki "Hız ihlalleri" satırı yalnız yetkiliye görünür; görülmemiş kayıt sayısı rozette
function hzRozet() {
  const y = hzYetkili();
  gizle($('bHz'), !y);
  rozetYaz('bHz', y ? HIK.L.filter(a => (+a.son || +a.bas || 0) > HIK.goruldu).length : 0);
}
// Menü satırı açılışta hemen doğru görünür (yetkili hesap ilk saniyeden görür); kayıtlar 6 sn sonra okunur
hzRozet();
setTimeout(async () => {
  try {
    hzRozet();
    if (hzYetkili()) {
      await hzOku();
      hzRozet();
    }
  } catch (_) {}
}, 6000);
/* Dakikada bir, öbür okumalarla birlikte (000 agIsi): yetki değiştiyse satır görünür/gizlenir; yetkiliyse kayıtlar yenilenir. Uygulama öne
   gelince hemen okunur: pencere güncel listeyle açılır, yeni kayıt sonradan araya girmez. Toplu silerken okunmaz: seçilen satırlar yerinde
   kalır (v264) */
agIsi(agAra(60000, 120000), async () => {
  try {
    if (hzYetkili() && !HIK.sm) {
      await hzOku();
      if (pencereAcikMi('ovHz') && !HIK.sm) hzListeCiz();
    }
    hzRozet();
  } catch (_) {}
});
// Hesaba giriş ya da hesaptan çıkış (hesap penceresi kapanınca / açılınca) menü satırını hemen düzeltir
['pencere:acildi', 'pencere:kapandi'].forEach(ad =>
  document.addEventListener(ad, e => {
    if (e.target && e.target.id === 'ovHesap') hzRozet();
  })
);
