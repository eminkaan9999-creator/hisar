// ===== Tüm Türkiye haritası (çevrimdışı) =====
const TR_SINIR = [
  [26.0, 40.6],
  [26.6, 41.8],
  [28.0, 42.1],
  [29.2, 41.3],
  [31.2, 41.2],
  [33.5, 42.1],
  [35.2, 42.1],
  [38.3, 41.1],
  [40.2, 41.1],
  [41.6, 41.6],
  [43.4, 41.3],
  [43.8, 40.1],
  [44.8, 39.7],
  [44.5, 38.4],
  [44.9, 37.2],
  [42.3, 37.0],
  [40.5, 37.0],
  [38.0, 36.7],
  [36.6, 36.7],
  [36.1, 35.8],
  [35.8, 36.6],
  [34.5, 36.1],
  [32.6, 36.0],
  [30.5, 36.2],
  [29.2, 36.6],
  [27.3, 36.9],
  [26.2, 38.2],
  [26.0, 39.5]
];
function trIcinde(lon, lat) {
  let ic = false;
  for (let i = 0, j = TR_SINIR.length - 1; i < TR_SINIR.length; j = i++) {
    const [xi, yi] = TR_SINIR[i],
      [xj, yj] = TR_SINIR[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) ic = !ic;
  }
  return ic;
}
function trKarolar(z0, z1) {
  const L_ = [];
  const n2l = (x, z) => (x / 2 ** z) * 360 - 180,
    n2a = (y, z) => {
      const n = Math.PI - (2 * Math.PI * y) / 2 ** z;
      return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    };
  const tx = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z),
    ty = (lat, z) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
    };
  for (let z = z0; z <= z1; z++) {
    const x0 = tx(25.5, z),
      x1 = tx(45.0, z),
      y0 = ty(42.3, z),
      y1 = ty(35.7, z),
      pay = 0.25;
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const w = n2l(x, z),
          e = n2l(x + 1, z),
          nn = n2a(y, z),
          s = n2a(y + 1, z),
          cx = (w + e) / 2,
          cy = (nn + s) / 2;
        if (
          z <= 7 ||
          [
            [cx, cy],
            [w, nn],
            [e, nn],
            [w, s],
            [e, s],
            [cx - pay, cy],
            [cx + pay, cy],
            [cx, cy - pay],
            [cx, cy + pay]
          ].some(p => trIcinde(p[0], p[1]))
        )
          L_.push([z, x, y]);
      }
  }
  return L_;
}
const IND = { dur: false, calisiyor: false };
// İnecek harita türleri: otomatik indirmeyle aynı sıra (seçilmediyse hepsi, önce o an kullanılan; bkz. 460 otoSira)
function indSecim() {
  return otoSira();
}
function trKatlar() {
  const sec = indSecim(),
    K = [];
  ['uydu', 'harita', 'gece'].forEach(a => {
    if (sec.includes(a)) K.push(...(STIL[a] && STIL[a].vk ? STIL[a] : STIL[stilEtkin(a)]).K);
  });
  return K.length ? K : ALTLIK.uydu.slice();
}
function indirAc() {
  $('ovMenu').classList.remove('open');
  {
    const sec = indSecim();
    $('indKat')
      .querySelectorAll('button')
      .forEach(b => {
        b.classList.toggle('on', sec.includes(b.dataset.k));
        b.onclick = () => {
          let v = indSecim().slice();
          v = v.includes(b.dataset.k) ? v.filter(x => x !== b.dataset.k) : v.concat(b.dataset.k);
          if (!v.length) return;
          store.set('it_indKat', v);
          indirAc();
          setTimeout(otoIndir, 1500);
        };
      });
  }
  const a = trKarolar(5, 10).length,
    b = trKarolar(11, 11).length,
    k = trKatlar().length;
  $('indTrY').textContent = 'Yaklaşık ' + Math.round(a * k * 0.012) + ' MB · ' + (a * k).toLocaleString('tr-TR') + ' parça';
  $('indTrD').textContent = 'Ek olarak yaklaşık ' + Math.round(b * k * 0.014) + ' MB · ' + (b * k).toLocaleString('tr-TR') + ' parça';
  $('indDur').hidden = !IND.calisiyor;
  otoYaz();
  $('ovIndir').classList.add('open');
}
async function trIndir(detay) {
  if (IND.calisiyor) {
    toast('İndirme zaten sürüyor');
    return;
  }
  const kKoy = karoKoy;
  try {
    (await navigator.storage) && navigator.storage.persist && navigator.storage.persist();
  } catch (_) {}
  const kar = detay ? trKarolar(5, 11) : trKarolar(5, 10),
    katlar = trKatlar(detay),
    urls = [];
  kar.forEach(([z, x, y]) => katlar.forEach(u => urls.push(u.replace('{z}', z).replace('{x}', x).replace('{y}', y))));
  if (
    !confirm(
      'Tüm Türkiye haritası ' +
        (detay ? '(detaylı, yakınlaştırma 11)' : '(yollar, yakınlaştırma 10)') +
        ' indirilecek: ' +
        urls.length.toLocaleString('tr-TR') +
        ' parça.\n\nWi-Fi ve şarj önerilir. Yarıda kalırsa tekrar bastığınızda kaldığı yerden devam eder. Başlansın mı?'
    )
  )
    return;
  IND.calisiyor = true;
  IND.dur = false;
  $('indDur').hidden = false;
  $('indDurum').textContent = 'Hazırlanıyor…';
  const inmis = new Set();
  let i = 0,
    tamam = 0,
    var_ = 0,
    hata = 0;
  const t0 = Date.now();
  const yaz = () => {
    const n = tamam + var_ + hata,
      y = Math.round((n / urls.length) * 100);
    $('indDurum').textContent =
      '%' +
      y +
      ' · ' +
      n.toLocaleString('tr-TR') +
      ' / ' +
      urls.length.toLocaleString('tr-TR') +
      (var_ ? ' · ' + var_.toLocaleString('tr-TR') + ' zaten vardı' : '') +
      (hata ? ' · ' + hata + ' hata' : '');
    $('indBar').style.width = y + '%';
    const b = $('bIndir');
    if (b) b.lastChild.textContent = 'Harita indiriliyor %' + y;
  };
  const isci = async () => {
    while (i < urls.length && !IND.dur) {
      const u = urls[i++];
      if (inmis.has(u)) {
        var_++;
        continue;
      }
      try {
        const r = await fetch(u, { mode: 'cors' });
        if (r.ok) {
          tamam++;
          await kKoy(u, r);
        } else hata++;
      } catch (e) {
        hata++;
      }
      if ((tamam + var_ + hata) % 40 === 0) yaz();
    }
  };
  await Promise.all(Array.from({ length: 16 }, isci));
  yaz();
  IND.calisiyor = false;
  $('indDur').hidden = true;
  const b = $('bIndir');
  if (b) b.lastChild.textContent = 'Haritayı çevrimdışı indir';
  if (IND.dur) {
    toast('İndirme durduruldu; tekrar basınca kaldığı yerden devam eder');
    return;
  }
  store.set('it_trIndir', { t: Date.now(), detay: !!detay });
  toast(
    hata > urls.length * 0.1
      ? 'Bazı parçalar inmedi (' + hata + '). Bağlantı varken tekrar basın, eksikler tamamlanır.'
      : 'Tüm Türkiye haritası indirildi (' + Math.round((Date.now() - t0) / 60000) + ' dk)'
  );
}
