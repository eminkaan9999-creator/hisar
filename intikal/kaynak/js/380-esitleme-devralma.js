// ===== Yedek kaynak: ana takip telefonu durmuş/kopmuşsa, konvoydaki araç telefonlarının konumuyla ilerleme sürer =====
setInterval(() => {
  try {
    if (watchId != null || !CS.izle || typeof AR === 'undefined' || !AR.L || !AR.L.length || !R.length) return;
    const durgun = !CS.yayinT || Date.now() - CS.yayinT > 3 * 60000 || !(CS.yayinSp > 1.5);
    if (!durgun) return;
    let en = null;
    AR.L.forEach(o => {
      if (!o.ll || !o.t || Date.now() - o.t > 2 * 60000 || !(o.sp > 3) || o.tur === 'kisi' || o.tur === 'bagimsiz')
        return; /* yaya ve bağımsız araç konvoyun yerine geçmesin */
      const r = project(o.ll);
      if (r.off > 3000 || r.d <= prog + 200) return;
      if (!en || r.d > en.d) en = { d: r.d, o };
    });
    if (!en) return;
    CS.yedekT = Date.now();
    prog = en.d;
    lastFix = en.o.ll;
    lastFixT = en.o.t;
    speed = en.o.sp;
    CS.taban = { p: en.d, t: en.o.t, sp: en.o.sp };
    for (let k = 1; k < last(); k++)
      if (!gecilen.has(k) && prog > WPD[k] + YAKIN) {
        gecilen.add(k);
        logEv(k, 'gec', Date.now());
      }
    RC.cizgi = '';
    render(false);
    try {
      kmtYaz();
    } catch (_) {}
    if (!CS.yedekUy) {
      CS.yedekUy = 1;
      toast('Konvoy konumu araç telefonundan alınıyor (' + (en.o.plaka || en.o.ad || 'araç') + ')');
    }
  } catch (_) {}
}, 10000);
// ===== Otomatik devralma: konvoyu izleyen telefon otobüsle hareket ediyorsa, yayın yapan telefon duruyorsa takibi bu telefon alır =====
const OD = { w: null, ll: null, sp: 0, t: 0, hizT: 0 };
async function odIzinVar() {
  try {
    const r = await navigator.permissions.query({ name: 'geolocation' });
    return r.state === 'granted';
  } catch (_) {
    return !!store.get('it_konumIzin');
  }
}
async function odKontrol() {
  try {
    if (watchId != null || !CS.izle || !(CFG && CFG.c) || !hesapVar()) {
      if (OD.w != null) {
        navigator.geolocation.clearWatch(OD.w);
        OD.w = null;
      }
      return;
    }
    if (OD.w == null) {
      if (!(await odIzinVar())) return;
      OD.w = navigator.geolocation.watchPosition(
        p => {
          const ll = [p.coords.latitude, p.coords.longitude],
            t = p.timestamp || Date.now();
          let sp = p.coords.speed > 0 ? p.coords.speed : 0;
          if (OD.ll && t - OD.t > 1500) {
            const v = hav(OD.ll, ll) / ((t - OD.t) / 1000);
            if (v < 60 && v > sp) sp = v;
          }
          OD.ll = ll;
          OD.t = t;
          OD.sp = sp;
          if (OD.sp > 8) {
            if (!OD.hizT) OD.hizT = t;
          } else if (OD.sp < 3) OD.hizT = 0;
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 }
      );
      return;
    }
    if (!OD.ll || Date.now() - OD.t > 60000 || !OD.hizT || Date.now() - OD.hizT < 90000) return;
    const r = project(OD.ll);
    if (r.off > 3000) return;
    const b = CS.taban || {},
      uzakHiz = b.sp || 0,
      uzakEski = !b.t || Date.now() - b.t > 3 * 60000;
    if (!(uzakEski || uzakHiz < 2)) return;
    if (r.d < prog + 1500) return;
    navigator.geolocation.clearWatch(OD.w);
    OD.w = null;
    OD.hizT = 0;
    if (store.get('it_izle')) {
      try {
        store.set('it_izle', 0);
      } catch (_) {}
    }
    await startStop();
    toast('🚛 Konvoy takibi bu telefona geçti (otobüsle hareket ediyorsunuz)');
    soyle('Konvoy takibi bu telefona geçti.');
  } catch (_) {}
}
setInterval(odKontrol, 15000);
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('#bYolaTasi')) {
    e.preventDefault();
    yolaTasi();
  }
});
function noktaDugme() {
  try {
    const yb = $('bYolaTasi'),
      h_ = noktaHedef();
    if (yb) yb.hidden = !(watchId != null && offRoute && h_ && h_.k !== last() && !yolMola());
    if (yb && h_) yb.textContent = '📍 ' + kod(h_.k) + ' ' + ad(h_.k) + ' noktasını bulunduğumuz yola taşı';
  } catch (_) {}
  const b = $('bNokta'),
    mv = $('bMolaVer');
  if (watchId == null) {
    b.hidden = true;
    mv.hidden = true;
    return;
  }
  const ym = yolMola();
  if (ym) {
    mv.hidden = true;
    b.hidden = false;
    b.classList.add('cik', 'mola');
    b.innerHTML = '<span class="nb"><small>Moladasınız</small><strong>' + esc(yolMolaYer(ym)) + '</strong></span><em>Mola bitti</em>';
    return;
  }
  const h = noktaHedef();
  if (!h) {
    b.hidden = true;
    mv.hidden = true;
    return;
  }
  mv.hidden = false;
  const son = h.k === last(),
    ml = false,
    mb = false;
  b.hidden = false;
  b.classList.remove('mola');
  b.classList.add('cik');
  b.classList.toggle('mola', !!mb);
  const ust = mb ? 'Moladasınız' : ml ? 'Sıradaki mola noktası' : 'Sıradaki kontrol noktası';
  const dg = son ? 'Varıldı' : mb ? 'Mola bitti' : ml ? 'Mola başladı' : 'Geçildi';
  let ve = '';
  try {
    const e = eta(h.k);
    if (e && isFinite(e) && !mb) ve = '<span class="nokEta">~' + hm(e) + '</span>';
  } catch (_) {}
  b.innerHTML =
    '<span class="nb"><small>' + ust + ve + '</small><strong>' + esc(kod(h.k) + ' ' + ad(h.k)) + '</strong></span><em>' + dg + '</em>';
}
async function noktaBas() {
  const ym = yolMola();
  if (ym) {
    const now = Date.now();
    if (!(await onay('Mola bitişi', 'Mola bitişi ve hareket saati ' + hm(now) + ' olarak yazılsın mı?'))) return;
    ym.bit = now;
    IT.push({ id: 'me' + ym.ts, ts: now, key: '', txt: molaBitCumle(ym) });
    saveProg();
    setTimeout(() => yayinla(true), 300);
    bildirimGonder('Mola saat ' + saatEk(now) + ' tamamlandı, konvoy hareket etti.', 4);
    $('bNot').classList.add('yeni');
    toast('Mola sonu bilgi notuna eklendi');
    render(false);
    noktaDugme();
    return;
  }
  const h = noktaHedef();
  if (!h) return;
  const now = Date.now(),
    son = h.k === last(),
    ml = false,
    mb = false;
  if (ml && !mb) {
    if (
      !(await onay(
        kod(h.k) + ' ' + ad(h.k),
        'Mola başlangıcı saat ' + hm(now) + ' olarak yazılsın mı? Mola için ayrı bilgi notu hazırlanır.'
      ))
    )
      return;
  } else if (
    !(await onay(
      kod(h.k) + ' ' + ad(h.k),
      (son ? 'Varış' : mb ? 'Mola bitişi ve hareket' : 'Geçiş') + ' saati ' + hm(now) + ' olarak yazılsın mı?'
    ))
  )
    return;
  for (let x = 1; x < h.k; x++)
    if (!gecilen.has(x)) {
      gecilen.add(x);
      const g = gecisZamani(x, prog, now);
      logEv(x, 'gec', g.ts, g.yk);
    }
  if (!mb && lastFix && !offRoute) {
    CFG.po = CFG.po || {};
    CFG.po[ORD[h.k]] = lastFix.slice();
    store.set('it_cfg', CFG);
    WPD[h.k] = Math.max(prog, WPD[h.k - 1] || 0);
    pins[h.k].setLatLng(pointAt(WPD[h.k]));
    RC.hat = '';
  }
  if (ml && !mb) {
    EV.push({ k: h.k, t: 'mb', ts: now });
    prog = Math.max(prog, WPD[h.k]);
    saveProg();
    setTimeout(() => yayinla(true), 300);
    bildirimGonder(kod(h.k) + ' (' + ad(h.k) + ') saat ' + saatEk(now) + ' mola ve ikmal maksadıyla giriş yapıldı.', 4);
    $('bNot').classList.add('yeni');
    CS.notTur = 'mola';
    CS.molaK = h.k;
    toast('Mola bilgi notu hazır: Bilgi Notu → Mola Notu');
  } else {
    gecilen.add(h.k);
    if (son) logEv(h.k, 'var', now);
    else {
      logEv(h.k, 'gec', now);
      prog = Math.max(prog, WPD[h.k] + YAKIN + 1);
    }
    if (mb) {
      CS.notTur = 'mola';
      CS.molaK = h.k;
      $('bNot').classList.add('yeni');
      toast('Mola bilgi notu güncellendi');
    }
  }
  maddeTazele();
  saveProg();
  render(false);
  noktaDugme();
  yayinla(true);
}
function yolMolaCumle(e) {
  const y = yolMolaYer(e);
  return e.yer ? y + ' mevkiinde' : y.replace(/arası$/, 'arasında');
}
function yolMolaYer(e) {
  if (e.yer) return e.yer;
  const k = e.k;
  return (k > 0 ? ad(k - 1) + ' – ' : '') + ad(k) + ' arası';
}
async function yolMolaBaslat() {
  if (yolMola()) return;
  setTimeout(() => {
    try {
      const k = kurallar();
      if (k && k.mola) kuralGoster('☕ Molada alınacak tedbirler', k.mola);
    } catch (_) {}
  }, 800);
  const now = Date.now();
  let n = -1;
  for (let k = 1; k < ORD.length; k++)
    if (!gecilen.has(k)) {
      n = k;
      break;
    }
  if (n < 0) return;
  if (!(await onay('Mola', 'Mola başlangıcı saat ' + hm(now) + ' olarak yazılsın mı? Mola için ayrı bilgi notu hazırlanır.'))) return;
  const e = { k: n, t: 'mx', ts: now };
  if (lastFix) e.ll = lastFix.slice();
  CS.sonMola = e;
  {
    let yk = -1,
      yd = 1e12;
    ORD.forEach((pi, k) => {
      const d = Math.abs(WPD[k] - prog);
      if (d < yd) {
        yd = d;
        yk = k;
      }
    });
    if (yd < 3000 && yk >= 0) {
      e.yer = kod(yk) + ' (' + ad(yk) + (bir(yk) ? ' – ' + bir(yk) : '') + ')';
    }
  }
  EV.push(e);
  saveProg();
  setTimeout(() => yayinla(true), 300);
  bildirimGonder('Konvoy saat ' + saatEk(now) + ' ' + yolMolaCumle(e) + ' mola vermiştir.', 4);
  IT.push({ id: 'mb' + now, ts: now, key: '', txt: molaBasCumle(e) });
  saveProg();
  ilceBul(e);
  $('bNot').classList.add('yeni');
  toast('Mola bilgi notuna eklendi');
  render(false);
  noktaDugme();
}
function molaYerKisa(e) {
  return e.ilce || ad(e.k - 1) + ' – ' + ad(e.k) + ' arası';
}
function molaBasCumle(e) {
  return (
    'Saat ' +
    saatEk(e.ts) +
    ' ' +
    (e.ilce ? e.ilce + ' mevkiinde' : yolMolaCumle(e)) +
    ' yemek ve ihtiyaç molası verilmiştir. İntikal devam ettiğinde bilgi verilecektir.'
  );
}
function molaBitCumle(e) {
  const dk = e.bit && e.ts ? Math.max(1, Math.round((e.bit - e.ts) / 60000)) : 0;
  return (
    molaYerKisa(e) +
    (dk ? ' ' + dk + ' dakika süren' : '') +
    ' mola sona ermiştir. Saat ' +
    saatEk(e.bit) +
    ' intikale tekrar başlanmıştır.'
  );
}
async function ilceBul(e) {
  if (!e.ll) return;
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=tr&lat=' + e.ll[0] + '&lon=' + e.ll[1]
    );
    const j = await r.json(),
      a = j.address || {};
    const ad_ = a.town || a.city || a.county || a.municipality || a.village;
    if (!ad_) return;
    e.ilce = ad_.replace(/ (İlçesi|Merkez)$/, '');
    const it = IT.find(x => x.id === 'mb' + e.ts);
    if (it && !it.el) it.txt = molaBasCumle(e);
    const it2 = IT.find(x => x.id === 'me' + e.ts);
    if (it2 && !it2.el) it2.txt = molaBitCumle(e);
    saveProg();
    notYaz();
  } catch (_) {}
}
function molaListesi() {
  return EV.filter(e => e.t === 'mb' || e.t === 'mx').sort((a, b) => a.ts - b.ts);
}
function molaId(e) {
  return e.t === 'mx' ? 'x' + e.ts : e.k;
}
function molaMetni(id) {
  nbGoc();
  const n = nbV(),
    G = yon === 'G';
  let mb, c, yer, k;
  if (typeof id === 'string' && id[0] === 'x') {
    mb = EV.find(e => e.t === 'mx' && 'x' + e.ts === id);
    if (!mb) return '';
    k = mb.k;
    c = mb.bit ? { ts: mb.bit } : null;
    yer = yolMolaYer(mb);
  } else {
    k = id;
    mb = molaBas(k);
    if (!mb) return '';
    c = EV.find(e => e.k === k && e.t === 'gec');
    yer = kod(k) + ' (' + ad(k) + (bir(k) ? ' – ' + bir(k) : '') + ')';
  }
  let s =
    'Komutanım,\n\nOLAY;\n' +
    (nbOlayHer() || 'İntikal') +
    ' – Mola ve İkmal\n\nOLAY YERİ;\n' +
    yer +
    '\n\nOLAY TARİHİ;\n' +
    dtg(mb.ts) +
    '\n\nOLAY ÖZETİ;\n1. Konvoy, ' +
    (mb.t === 'mx'
      ? 'mola ve ikmal maksadıyla saat ' + saatEk(mb.ts) + ' ' + yolMolaCumle(mb) + ' mola vermiştir.'
      : 'mola ve ikmal maksadıyla saat ' + saatEk(mb.ts) + ' ' + yer + ' mola noktasına giriş yapmıştır.');
  if (c) {
    const dk = Math.max(0, Math.round((c.ts - mb.ts) / 60000)),
      sx = mb.t === 'mx' ? k : ORD.findIndex((pi, i) => i > k && !gecilen.has(i));
    s +=
      '\n\n' +
      (mb.t === 'mx' ? '2. Mola ve ikmal faaliyetleri tamamlanmış olup' : '2. Mola ve ikmal faaliyetleri tamamlanmış olup') +
      ' konvoy saat ' +
      saatEk(c.ts) +
      ' ' +
      (sx > 0 ? kod(sx) + ' (' + ad(sx) + ') istikametine ' : '') +
      'hareket etmiştir.';
  } else s += '\n\n2. Personel ihtiyaç molası ve araç ikmal faaliyetleri devam etmektedir.';
  const blok = (b, v) => {
    if (v && v.trim()) s += '\n\n' + b + ';\n' + v.trim();
  };
  blok('Konvoy Beyanı', nbBeyanHer());
  {
    const h = HAVA && HAVA.l[0];
    s +=
      '\n\nHava Durumu; ' +
      (h ? (h.desc || WMO[h.c] || '–') + ', ' + Math.round(h.t) + '°C' : '') +
      '\nYağış: ' +
      (h ? yagisYaz(h) : '') +
      '\nGörüş Mesafesi: ' +
      (h ? gorusYaz(h.g) : '') +
      '\nYol durumu: ' +
      (h ? yolDurumu(h) : '') +
      '\n\nGerekli intikal emniyet tedbirleri alınmış olup intikale devam edilmektedir.';
  }
  {
    const B = komutanBolumleri();
    if (B) B.forEach(b => blok(b[0], b[1]));
    else {
      blok('Konvoy Komutanı', n.kk || (n.k || '') + (n.tel ? '\nTelefon: ' + n.tel : ''));
      blok('Araç Komutanı', n.ak);
    }
  }
  return s + '\n\nArz ederim.';
}
function aktifMetin() {
  if (CS.notTur === 'mola') {
    const L = molaListesi();
    if (L.length) {
      const id = L.some(e => molaId(e) === CS.molaK) ? CS.molaK : molaId(L[L.length - 1]);
      CS.molaK = id;
      return molaMetni(id);
    }
    CS.notTur = 'intikal';
  }
  return notMetni();
}
function notSekme() {
  const L = [],
    el = $('notSek');
  if (!L.length) {
    el.hidden = true;
    CS.notTur = 'intikal';
    return;
  }
  el.hidden = false;
  el.innerHTML =
    '<button data-t="intikal" class="' +
    (CS.notTur !== 'mola' ? 'on' : '') +
    '">İntikal Notu</button>' +
    L.map(
      e =>
        '<button data-t="mola" data-k="' +
        molaId(e) +
        '" class="' +
        (CS.notTur === 'mola' && CS.molaK === molaId(e) ? 'on' : '') +
        '">Mola · ' +
        esc(e.t === 'mx' ? hm(e.ts) : ad(e.k)) +
        '</button>'
    ).join('');
  el.querySelectorAll('button').forEach(
    b =>
      (b.onclick = () => {
        CS.notTur = b.dataset.t;
        if (b.dataset.k) CS.molaK = /^\d+$/.test(b.dataset.k) ? +b.dataset.k : b.dataset.k;
        nAdimAyar(1);
        notSekme();
        notYaz();
      })
  );
}
