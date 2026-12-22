// ---- Görsel katman: göstergeler, şerit saatleri, hava ikonları, geçiş efekti, gece görüşü ----
// Gösterge sayısını eski değerden yeni değere 0,7 sn'de yumuşakça sayarak yazar (arka plandaysa doğrudan)
function sayac(el, hedef, birim, ond) {
  if (!el) return;
  const eski = parseFloat(el.dataset.v);
  el.dataset.v = hedef;
  if (!isFinite(eski) || Math.abs(eski - hedef) < 0.05 || document.hidden) {
    el.textContent = hedef.toFixed(ond || 0) + birim;
    return;
  }
  const t0 = performance.now(),
    sure = 700;
  const ad = () => {
    const r = Math.min(1, (performance.now() - t0) / sure),
      e = 1 - Math.pow(1 - r, 3);
    el.textContent = (eski + (hedef - eski) * e).toFixed(ond || 0) + birim;
    if (r < 1 && el.dataset.v == hedef) requestAnimationFrame(ad);
  };
  requestAnimationFrame(ad);
}
// Metreyi km gösterimine çevirir: 10 km'ye kadar bir ondalık
function kmSay(m) {
  return m < 10000 ? [Math.round(m / 100) / 10, 1] : [Math.round(m / 1000), 0];
}
// t0'dan bu yana verilen molaların toplam süresi (ms)
function molaSuresi(t0, now) {
  let m = 0;
  EV.forEach(e => {
    if (e.t === 'mx' && e.ts >= t0) {
      m += Math.max(0, (e.bit || now) - e.ts);
    }
  });
  return m;
}
// Varış tahmininde kullanılan ortalama hız (m/sn): intikalin geneli ve son 8 dakika harmanlanır, 18–25 m/sn arasında tutulur
function ortHiz() {
  const now = Date.now();
  const ev0 = EV.find(e => e.k === 0 && e.t === 'gec');
  const t0 = dtgZaman(yon === 'G' ? N().tG : N().tD) || (ev0 && ev0.ts);
  let genel = null;
  if (t0 && now > t0 + 20 * 60000 && prog > 5000) {
    const sur = (now - t0 - molaSuresi(t0, now)) / 1000;
    if (sur > 600) {
      const v = prog / sur;
      if (v > 3 && v < 33) genel = Math.min(25, Math.max(15, v));
    }
  }
  let son = null;
  const Z = CS.hizIz || [];
  if (Z.length > 1) {
    const a = Z[0],
      b = Z[Z.length - 1];
    if (b.t - a.t > 8 * 60000) {
      const v = (b.p - a.p) / ((b.t - a.t) / 1000);
      if (v > 6 && v < 33) son = Math.min(27, Math.max(12, v));
    }
  }
  let v = genel && son ? son * 0.6 + genel * 0.4 : son || genel || (speed != null && speed > 12 ? speed : 22.2);
  return Math.min(25, Math.max(18, v));
}
// Gerçek iz (geçilen yol) ve gerçek kalan yol çizgisi
const TR = { y: null, l: [] };
// İz noktalarını zamana göre sıralar; birbirine çok yakın ya da kısa aralıklı noktaları ayıklar
function izDuzenle(L_) {
  const A = L_.filter(p => p && isFinite(p[0]) && isFinite(p[1])).sort((a, b) => (a[2] || 0) - (b[2] || 0)),
    O = [];
  for (const p of A) {
    const s_ = O[O.length - 1];
    if (s_ && (p[2] || 0) === (s_[2] || 0) && hav(s_, p) < 50) continue;
    if (s_ && hav(s_, p) < 150 && (p[2] || 0) - (s_[2] || 0) < 5 * 60000) continue;
    O.push(p);
  }
  return O;
}
// Bu yönün kayıtlı izini (bir kez) belleğe alır
function izYukle() {
  if (TR.y === yon) return;
  TR.y = yon;
  TR.l = izDuzenle(store.get('it_iz_' + yon) || []);
}
// Başka telefondan gelen iz noktalarını kendi izine katar ve saklar
function izBirlestir(P) {
  izYukle();
  TR.l = izDuzenle(TR.l.concat(P.map(p => [+(+p[0]).toFixed(5), +(+p[1]).toFixed(5), p[2]])));
  if (TR.l.length > 4000) TR.l = TR.l.filter((x, j) => j % 2 === 0 || j > TR.l.length - 500);
  store.set('it_iz_' + yon, TR.l);
  RC.cizgi = '';
}
// Yeni konumu ize ekler (150 m'den yakınsa eklemez; her 5 noktada bir saklar)
function izEkle(ll) {
  if (!ll || !isFinite(ll[0])) return;
  izYukle();
  const L_ = TR.l,
    s_ = L_[L_.length - 1];
  if (s_ && hav(s_, ll) < 150) return;
  if (s_ && hav(s_, ll) > 30000) {
    /* büyük sıçrama: çizgiyi kopar */
  }
  L_.push([+ll[0].toFixed(5), +ll[1].toFixed(5), lastFixT || Date.now()]);
  if (L_.length > 4000) TR.l = L_.filter((x, j) => j % 2 === 0 || j > L_.length - 500);
  if (L_.length % 5 === 0) store.set('it_iz_' + yon, TR.l);
}
// Şehir içinde kalan nokta: iz noktaya 12 km'den fazla yaklaşmamış olsa bile, otobüs noktayı geride bıraktıysa geçildi say
function izdenGecis() {
  if (watchId == null || !lastFix || yolMola() || !R.length) return;
  izYukle();
  const son = R[R.length - 1];
  for (let k = 1; k < last(); k++) {
    if (gecilen.has(k)) continue;
    const pk = pointAt(WPD[k]),
      pd = [+PTS[ORD[k]][4], +PTS[ORD[k]][5]];
    let bd = 1e12,
      bt = null;
    TR.l.forEach(t => {
      const d = Math.min(hav(t, pk), hav(t, pd));
      if (d < bd) {
        bd = d;
        bt = t[2];
      }
    });
    const pn = k + 1 <= last() ? [+PTS[ORD[k + 1]][4], +PTS[ORD[k + 1]][5]] : son,
      ileri = hav(lastFix, pn) < Math.min(hav(pd, pn), hav(pk, pn)) - 3000;
    if ((bd < 12000 && hav(lastFix, son) < Math.min(hav(pk, son), hav(pd, son)) - 4000) || (bd < 25000 && ileri)) {
      for (let x = 1; x <= k; x++)
        if (!gecilen.has(x)) {
          gecilen.add(x);
          logEv(x, 'gec', x === k && bt ? bt : lastFixT || Date.now());
        }
      prog = Math.max(prog, WPD[k] + YAKIN + 1);
      saveProg();
      render(false);
      yayinla(true);
    }
    break;
  }
}
// Geçilen yol (gerçek iz) ve kalan yol (canlı yol tarifi ya da güzergâh) çizgilerinin noktaları
function cizgiler(i, here) {
  izYukle();
  const bp = lastFix || here;
  let pa, re;
  if (TR.l.length >= 2) {
    const r0 = project(TR.l[0]);
    pa = R.slice(0, idxAt(r0.d) + 1).concat(TR.l, [bp]);
  } else pa = R.slice(0, i + 1).concat([here]);
  if (KC.geo && KC.geo.length > 1 && Date.now() - KC.t < 20 * 60000) {
    let bj = 0,
      bd = 1e12;
    for (let j = 0; j < KC.geo.length; j++) {
      const d = hav(bp, KC.geo[j]);
      if (d < bd) {
        bd = d;
        bj = j;
      }
    }
    re = bd < 3000 ? [bp].concat(KC.geo.slice(bj + 1)) : [here].concat(R.slice(i + 1));
  } else re = [bp].concat(R.slice(i + 1));
  return [pa, re];
}
// Canlı kalan yol: bulunulan konumdan varış noktasına gerçek karayolu mesafesi (Google ile aynı mantık)
// Başarısızlıkta 1 dk'dan başlayıp 10 dk'ya kadar uzayan bekleme (R3-19: hata hâlinde 20 sn'de bir yeniden istenmez)
const KC = { d: null, dur: null, p0: 0, t: 0, yuk: false, dene: 0, sonraT: 0 };
// Kalan yolu ve süreyi yol tarifi sunucusundan alır (3 dk'da bir; hata olursa geri çekilerek)
async function kalanCanliGetir() {
  /* güvenli modda yol servisine konum gitmez (001): kalan yol güzergâh üzerinden hesaplanır */
  if (GUV || KC.yuk || !lastFix || !R.length) return;
  if (Date.now() - KC.t < 180000 || Date.now() < KC.sonraT || navigator.onLine === false) return;
  KC.yuk = true;
  let ok = false;
  const ac = new AbortController(),
    zs = setTimeout(() => ac.abort(), 15000);
  try {
    const b = R[R.length - 1];
    let ara = '';
    for (let k = 0; k < last(); k++) {
      if (gecilen.has(k) || WPD[k] < prog - 1000) continue;
      const q = PTS[ORD[k]];
      if (/kulu/i.test(String(q[2] || ''))) continue;
      ara += ';' + +q[5] + ',' + +q[4];
    }
    const r = await fetch(
      'https://router.project-osrm.org/route/v1/driving/' +
        lastFix[1] +
        ',' +
        lastFix[0] +
        ara +
        ';' +
        b[1] +
        ',' +
        b[0] +
        '?overview=simplified&geometries=geojson',
      { signal: ac.signal }
    );
    const j = r.ok ? await r.json() : {};
    if (j.routes && j.routes[0]) {
      ok = true;
      KC.d = j.routes[0].distance;
      KC.dur = j.routes[0].duration;
      try {
        KC.geo = j.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
      } catch (_) {
        KC.geo = null;
      }
      KC.p0 = prog;
      KC.t = Date.now();
      render(false);
      if (watchId != null) yayinla(true);
    }
  } catch (e) {}
  clearTimeout(zs);
  if (ok) KC.dene = 0;
  else {
    KC.dene = Math.min(KC.dene + 1, 5);
    KC.sonraT = Date.now() + Math.min(10 * 60000, 60000 * 2 ** (KC.dene - 1));
  }
  KC.yuk = false;
}
setInterval(() => {
  if ((watchId != null || CS.izle) && !document.hidden) kalanCanliGetir();
}, 20000);
// Kalan yol (m): uzaktan izlerken yayıncının bildirdiği, yoksa canlı yol tarifi, o da yoksa güzergâh
function kalanYol(total) {
  if (watchId == null && CS.izle && CS.uzakKK && Date.now() - CS.uzakKK.t < 30 * 60000)
    return Math.max(0, CS.uzakKK.d - (prog - CS.uzakKK.p));
  if (KC.d != null && Date.now() - KC.t < 20 * 60000) return Math.max(0, KC.d - (prog - KC.p0));
  return Math.max(0, total - prog);
}
// k noktasına tahmini varış zamanı (düzeltilmiş)
function eta(k) {
  if (watchId == null && CS.izle && CS.uzakKK && CS.uzakKK.va && k === last() && Date.now() - CS.uzakKK.t < 30 * 60000) return CS.uzakKK.va;
  const h = etaHam(k);
  try {
    return etaDuzelt(h);
  } catch (_) {
    return h;
  }
}
// k noktasına ham varış tahmini: canlı yol tarifinin süresi ya da ortalama hız
function etaHam(k) {
  const total = CUM[CUM.length - 1],
    kal = Math.max(1, total - prog),
    hedef = Math.max(0, WPD[k] - prog);
  if (KC.d != null && KC.dur && Date.now() - KC.t < 20 * 60000) {
    const kalGercek = kalanYol(total),
      kalSure = KC.dur * 1.1 * (kalGercek / Math.max(1, KC.d));
    return Date.now() + kalSure * (hedef / kal) * 1000;
  }
  return Date.now() + (hedef / ortHiz()) * 1000;
}
// Paneldeki göstergeler (sıradaki nokta, kalan yol, hız), varış saati, yaklaşma uyarısı ve şerit saatleri
let bantYol = null; // sıradaki noktaya kalan yol (m): gostergeYaz hesaplar, sürüş bandı gösterir
function gostergeYaz(n, bitti, total) {
  bantYol = null;
  const kb = $('kBacak'),
    genislik = w => {
      if (kb._w !== w) {
        kb._w = w;
        kb.style.width = w;
      }
    },
    ibre = t => {
      const e = $('kIbre');
      if (e && e._t !== t) {
        e._t = t;
        e.style.transform = t;
      }
    };
  if (n >= 0 && !bitti && watchId != null && KC.d != null && Date.now() - KC.t < 20 * 60000) {
    const total_ = CUM[CUM.length - 1],
      planKal = total_ - WPD[n];
    if (kalanYol(total_) < planKal - 5000) {
      $('kSonraki').textContent = 'Geride kaldı';
      $('kSonraki').dataset.v = '';
      genislik('100%');
      if (!CS.gerideUy || CS.gerideUy !== n) {
        CS.gerideUy = n;
        toast(ad(n) + " noktası güzergâh dışında kaldı. Geçildi'ye basın ya da noktayı yola taşıyın.");
        soyle(ad(n) + ' kontrol noktası geride kaldı. Geçildi düğmesine basın.', 'geride' + n, 60);
      }
      n = -2;
    }
  }
  if (n >= 0 && !bitti) {
    /* Kalan yol güzergah üzerinden okunur (v248; önceden kuş uçuşu × 1,15 idi: Konvoy durumu 42 km derken bant 31 km yazıyordu). Rota
       dışında ya da yol verisi yokken kuş uçuşu × 1,15; yol hiçbir zaman kuş uçuşundan kısa yazılmaz (nokta geride kaldıysa oraya
       uzaklık). İzleyen yayıncıyla aynı hesabı kullanır: son yayından beri kendiliğinden ilerletilen yol kuş uçuşundan düşülür */
    const pdn = noktaYeri(n),
      izler = watchId == null && CS.izle && CS.taban,
      kus = lastFix && (watchId != null || izler) ? Math.max(0, hav(lastFix, pdn) - (izler ? Math.max(0, prog - CS.taban.p) : 0)) : 0,
      yolda_ = Math.max(0, WPD[n] - prog);
    bantYol = Math.min(kus && (offRoute || ROUTE.src === 'düz') ? kus * 1.15 : Math.max(yolda_, kus), kalanYol(total));
    const [v, o] = kmSay(bantYol);
    sayac($('kSonraki'), v, ' km', o);
    const p0 = WPD[n - 1] || 0,
      bl = WPD[n] - p0;
    genislik((bl > 0 ? Math.min(100, Math.max(0, ((prog - p0) / bl) * 100)) : 0).toFixed(1) + '%');
  } else if (n !== -2) {
    $('kSonraki').textContent = bitti ? 'Varıldı' : '–';
    $('kSonraki').dataset.v = '';
    genislik('100%');
  }
  {
    const [v, o] = kmSay(kalanYol(total));
    sayac($('kKalan'), v, ' km', o);
    $('kHalka').setAttribute('stroke-dasharray', (total ? (prog / total) * 100 : 0).toFixed(1) + ' 100');
  }
  if (speed != null) {
    const kh = Math.round(speed * 3.6);
    sayac($('kHiz'), kh, ' km/sa', 0);
    const r = Math.min(1, kh / 120);
    $('kHizYay').setAttribute('stroke-dasharray', (r * 100).toFixed(1) + ' 100');
    ibre('rotate(' + (-90 + r * 180).toFixed(1) + 'deg)');
  } else {
    $('kHiz').textContent = '–';
    $('kHiz').dataset.v = '';
    $('kHizYay').setAttribute('stroke-dasharray', '0 100');
    ibre('rotate(-90deg)');
  }
  if (!bitti && prog > 0 && !offRoute && !yolMola()) {
    $('alt').textContent +=
      ($('alt').textContent ? ' · ' : '') +
      'Varış ~' +
      hm(eta(last())) +
      (() => {
        try {
          const pm = watchId != null ? etaPay(last()) : 0;
          return pm ? ' (±' + pm + ' dk)' : '';
        } catch (_) {
          return '';
        }
      })();
  }
  // yaklaşma
  const b = $('bNokta'),
    yk = !yolMola() && n >= 0 && !bitti && watchId != null && WPD[n] - prog < 2000;
  b.classList.toggle('yakin', yk);
  if (yk && CS.yakinK !== n) {
    CS.yakinK = n;
    try {
      titret([120, 80, 120]);
    } catch (e) {}
    toast(kod(n) + ' ' + ad(n) + ' noktasına 2 km kaldı');
  }
  bantYaz(n, bitti);
  hatYaz(total);
}
// İzlenen konvoyun yayını 5 dakikadır gelmiyor mu
function yayinKesik() {
  return watchId == null && !!CS.izle && !!CS.taban && Date.now() - CS.taban.t > 5 * 60000;
}
/* Sürüş bandı (v248; yolda ve izlerken üstte): sıradaki noktaya kalan yol, adı ve tahmini saati; molada, varışta ve nokta geride
   kaldığında durumu yazar. n: sıradaki nokta (-2: geride kaldı, -1: yok) */
function bantYaz(n, bitti) {
  const m = !bitti && yolMola();
  let buyuk = '–',
    ad_ = '',
    saat = '',
    simge = 'bayrak';
  if (bitti) {
    buyuk = 'Varıldı';
    ad_ = kod(last()) + ' ' + ad(last());
    simge = 'damali-bayrak';
  } else if (m) {
    buyuk = 'Molada';
    ad_ = 'Başlangıç ' + hm(m.ts);
    simge = 'kahve';
  } else if (yayinKesik()) {
    // kalan yol ve varış saati uydurulmaz, son konumun saati yazılır
    buyuk = 'Konum yok';
    ad_ = 'Son konum ' + hm(CS.taban.t) + ' · ' + onceYaz(CS.taban.t);
    simge = 'uyari';
  } else if (n >= 0) {
    if (bantYol != null) buyuk = bantYol < 950 ? Math.max(0, Math.round(bantYol / 50) * 50) + ' m' : km(bantYol);
    ad_ = kod(n) + ' ' + ad(n);
    const e = eta(n);
    if (e && isFinite(e)) saat = '~' + hm(e);
  } else if (n === -2) buyuk = 'Geride kaldı';
  if (offRoute && !m && !bitti) simge = 'uyari';
  sinifYaz(document.body, 'molada', !!m);
  yaz($('ybKm'), buyuk);
  yaz($('ybAd'), ad_.trim());
  yaz($('ybSaat'), saat);
  const u = $('yolBant').querySelector('.yol-bant-ik use'),
    h = '#i-' + simge;
  if (u.getAttribute('href') !== h) u.setAttribute('href', h);
}
// Şerit genişliği gözlemciden okunur: her çizimde düzen hesaplatılmaz (zorunlu yerleşim yok). Şerit gizliyken w 0'dır; görününce
// gözlemci bildirir ve saatler o an yazılır
const HAT = { w: 0, son: 0 };
try {
  new ResizeObserver(e => {
    const w = Math.round(e[0].contentRect.width);
    if (w && w !== HAT.w) {
      HAT.w = w;
      RC.saat = '';
      RC.hava = '';
      if (HAT.son) hatYaz(HAT.son);
    }
  }).observe($('hat'));
} catch (_) {}
// Güzergâh şeridinin saatleri: geçilenlerin geçiş saati, bulunulan nokta ve sonrakilerin tahmini varışı; konum --x oranıyla (CSS)
function hatYaz(total) {
  HAT.son = total;
  if (!HAT.w && !window.ResizeObserver) HAT.w = $('hat').clientWidth;
  const W = HAT.w - 44;
  if (W <= 0 || !total) return;
  const px = k => 22 + (W * WPD[k]) / total;
  const S = [];
  let son = -99;
  ORD.forEach((pi, k) => {
    const s = st(k);
    let t = '',
      c = '';
    if (gecilen.has(k)) {
      t = noktaSaati(k);
      c = 'g';
    } else if (s === 'bur') {
      t = 'şimdi';
      c = 'v';
    } else if (prog > 0 || watchId != null || CS.izle) t = '~' + hm(eta(k));
    if (!t) return;
    const x = px(k);
    if (x - son < 34 && k !== last()) return;
    if (k === last() && x - son < 34) S.pop();
    son = x;
    // uçtaki saatler şeridin kenarına yaslanır (kırpılmasın)
    S.push([(x - 22) / W, (c + (k ? (k === last() ? ' son' : '') : ' ilk')).trim(), t]);
  });
  const anah = S.map(a => a[0].toFixed(4) + a[1] + a[2]).join('|');
  if (anah !== RC.saat) {
    RC.saat = anah;
    $('hatSaat').replaceChildren(
      ...S.map(([o, c, t]) => {
        const e = document.createElement('span');
        e.className = 'hrt-saat' + (c ? ' ' + c : '');
        e.style.setProperty('--x', o.toFixed(4));
        e.textContent = t;
        return e;
      })
    );
  }
  /* şeritte hava: kutu gizliyken (tasarımda kapalı) hesaplanmaz */
  const hh = $('hatHava');
  if (HAVAN && hh && !hh.hidden) {
    const H = [];
    let sn = -99;
    ORD.forEach((pi, k) => {
      const w = HAVAN.l[pi];
      if (!w) return;
      const x = px(k);
      if (x - sn < 34) return;
      sn = x;
      H.push([(x - 22) / W, havaSimge(w), Math.round(w.t) + '°']); /* simge adı: 240 havaSimge (kod w.c) */
    });
    const ah = H.map(a => a[0].toFixed(4) + a[1] + a[2]).join('|');
    if (ah !== RC.hava) {
      RC.hava = ah;
      hh.replaceChildren(
        ...H.map(([o, s, t]) => {
          const e = document.createElement('span');
          e.className = 'hrt-saat';
          e.style.setProperty('--x', o.toFixed(4));
          e.innerHTML = (s ? ik(s) : '') + esc(t);
          return e;
        })
      );
    }
  }
}
let HAVAN = null;
// Güzergâh noktalarının anlık havası (şeritte gösterilir; şerit havası gizliyken istenmez)
async function havaNoktalar() {
  if (!PTS || !PTS.length) return;
  const hh = $('hatHava');
  if (!hh || hh.hidden) return;
  if (GUV) {
    /* güvenli mod: konum göndermeden Türkiye geneli tablodan (235) */
    const j = await havaTablo();
    if (!j) return;
    HAVAN = { y: yon, l: PTS.map(p => htrAnlik(j, [+p[4], +p[5]])) };
    RC.hava = '';
    render(false);
    return;
  }
  try {
    const u =
      'https://api.open-meteo.com/v1/forecast?latitude=' +
      PTS.map(p => (+p[4]).toFixed(3)).join(',') +
      '&longitude=' +
      PTS.map(p => (+p[5]).toFixed(3)).join(',') +
      '&current=temperature_2m,weather_code&timezone=auto';
    const j = await (await fetch(u)).json();
    const arr = Array.isArray(j) ? j : [j];
    HAVAN = { y: yon, l: arr.map(d => ({ c: (d.current || {}).weather_code, t: (d.current || {}).temperature_2m })) };
    RC.hava = '';
    render(false);
  } catch (e) {}
}
setTimeout(havaNoktalar, 2500);
setInterval(havaNoktalar, 30 * 60000);
const GSK = { l: [], t: 0 };
// Nokta geçilince ekranda kısa kart, titreşim, ses ve (birden çok geçiş birikirse tek) sesli duyuru
function gecisEfekt(k) {
  const a = $('gecAnim');
  yaz($('gecYazi'), kod(k) + ' ' + ad(k) + ' geçildi');
  /* canlandırma iki kare sonra yeniden başlatılır (zorunlu yerleşim okuması yok) */
  a.classList.remove('on');
  requestAnimationFrame(() => requestAnimationFrame(() => a.classList.add('on')));
  try {
    titret([60, 40, 60, 40, 160]);
  } catch (e) {}
  GSK.l.push(k);
  clearTimeout(GSK.t);
  GSK.t = setTimeout(() => {
    const l = GSK.l.splice(0);
    if (!l.length) return;
    const s = l[l.length - 1];
    soyle(l.length === 1 ? ad(s) + ' kontrol noktası geçildi' : l.length + ' kontrol noktası geçildi. Son nokta ' + ad(s), 'gec' + s, 600);
  }, 1200);
  sesCal(
    [660, 880, 1320].map((f, i) => [f, i * 0.12, 0.14]),
    0.12
  );
  clearTimeout(CS.gecT);
  CS.gecT = setTimeout(() => a.classList.remove('on'), 2500);
}
// Eski 3B görünümünün kalıntısı: açık kalmış kayıt bir kez kapatılır
try {
  if (store.get('it_3b')) store.set('it_3b', 0);
} catch (e) {}
// ---- Gece görüşü: haritayı değiştirmez, yalnız karartır (body.gg; bkz. 40-harita.css) ----
// Güneşin ufka göre yüksekliği (derece) — gece görüşünün "otomatik" kipi için
function gunesAcisi(lat, lng, t) {
  const d = new Date(t),
    gun = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5,
    saat = d.getUTCHours() + d.getUTCMinutes() / 60;
  const g = ((2 * Math.PI) / 365) * (gun - 1 + (saat - 12) / 24),
    dek = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g),
    ed = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)),
    ts = saat * 60 + ed + 4 * lng,
    ha = ((ts / 4 - 180) * Math.PI) / 180,
    la = (lat * Math.PI) / 180;
  return (Math.asin(Math.sin(la) * Math.sin(dek) + Math.cos(la) * Math.cos(dek) * Math.cos(ha)) * 180) / Math.PI;
}
// Gece görüşü kipini uygular: açık / kapalı / otomatik (güneş ufkun 3° altındaysa); menüde durumu yazar.
// sessiz: bildirim gösterilmez (gün batımında harita değişimiyle tek bildirim: 030). Gece görüşü bu çağrıda açıldıysa true döner
function ggUygula(sessiz) {
  const m = store.get('it_gg') || 'oto';
  menuDurum('bGG', m === 'oto' ? 'Otomatik' : m === 'acik' ? 'Açık' : 'Kapalı', m === 'acik' ? 'olumlu' : '');
  let gece = false;
  if (m === 'acik') gece = true;
  else if (m === 'oto' && R.length) {
    const ll = lastFix || pointAt(prog);
    gece = gunesAcisi(ll[0], ll[1], Date.now()) < -3;
  }
  let acildi = false;
  if (gece !== document.body.classList.contains('gg')) {
    document.body.classList.toggle('gg', gece);
    acildi = gece;
    if (gece && CS.ggIlk && sessiz !== true) toast('Gece görüşü modu açıldı');
  }
  CS.ggIlk = true;
  return acildi;
}
$('bGG').onclick = () => {
  const m = store.get('it_gg') || 'oto',
    y = m === 'oto' ? 'acik' : m === 'acik' ? 'kapali' : 'oto';
  store.set('it_gg', y);
  ggUygula();
};
setInterval(ggUygula, 5 * 60000);
setTimeout(ggUygula, 1200);
