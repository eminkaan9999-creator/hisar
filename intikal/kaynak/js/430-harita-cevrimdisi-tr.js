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
// Nokta Türkiye sınır çokgeninin içinde mi (ışın sayma)
function trIcinde(lon, lat) {
  let ic = false;
  for (let i = 0, j = TR_SINIR.length - 1; i < TR_SINIR.length; j = i++) {
    const [xi, yi] = TR_SINIR[i],
      [xj, yj] = TR_SINIR[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) ic = !ic;
  }
  return ic;
}
/* her yakınlık kademesinin Türkiye karo listesi bir kez hesaplanır (açılışta ve her indirme turunda yeniden hesaplanmaz) */
const TRK = {};
// Bir kademenin Türkiye karolarını sütun sütun üretir: her sütundan sonra durulabilir (uzun hesap boşta, parça parça yapılır)
function* trKademe(z, L_) {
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
  const x0 = tx(25.5, z),
    x1 = tx(45.0, z),
    y0 = ty(42.3, z),
    y1 = ty(35.7, z),
    pay = 0.25;
  for (let x = x0; x <= x1; x++) {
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
    yield;
  }
}
// Türkiye karoları [z, x, y], yakınlık z0–z1 (kademe listeleri bellekte tutulur)
function trKarolar(z0, z1) {
  let L_ = [];
  for (let z = z0; z <= z1; z++) {
    if (!TRK[z]) {
      const l = [],
        g = trKademe(z, l);
      while (!g.next().done);
      TRK[z] = l;
    }
    L_ = L_.concat(TRK[z]);
  }
  return L_;
}
// Aynı liste, ekranı kilitlemeden: hesap boşta ve 8 ms'lik dilimlerle yapılır
async function trKarolarBekle(z0, z1) {
  for (let z = z0; z <= z1; z++) {
    if (TRK[z]) continue;
    const l = [],
      g = trKademe(z, l);
    let t0 = performance.now();
    while (!g.next().done)
      if (performance.now() - t0 > 8) {
        await otoBos();
        t0 = performance.now();
      }
    if (!TRK[z]) TRK[z] = l;
  }
  return trKarolar(z0, z1);
}
const IND = { dur: false, calisiyor: false };
// İnecek harita türleri: otomatik indirmeyle aynı sıra (seçilmediyse hepsi, önce o an kullanılan; bkz. 460 otoSira)
function indSecim() {
  return otoSira();
}
// Elle Türkiye indirmesinde kullanılan karo adresleri (seçili türlerin)
function trKatlar() {
  const sec = indSecim(),
    K = [];
  // telefon haritayı kendi çiziyorsa: kendi haritamız, uydu için bir de görüntü (460 otoK)
  if (cizimVar()) return [TR_TABAN + '{z}/{x}/{y}.pbf'].concat(sec.includes('uydu') ? otoK('uydu') : []);
  ['uydu', 'harita', 'gece'].forEach(a => {
    if (sec.includes(a)) K.push(...(STIL[a] && STIL[a].vk ? STIL[a] : STIL[stilEtkin(a)]).K);
  });
  return K.length ? K : ALTLIK.uydu.slice();
}
// Çevrimdışı harita penceresini açar: tür seçimi, boyutlar (boşta hesaplanır) ve indirme durumu
function indirAc() {
  const sec = indSecim();
  $('indKat')
    .querySelectorAll('button[data-k]')
    .forEach(b => {
      const on = sec.includes(b.dataset.k);
      sinifYaz(b, 'on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  gizle($('indDur'), !IND.calisiyor);
  otoYaz();
  pencereAc('ovIndir');
  if (!GUV) indBoyutYaz(); /* güvenli modda elle indirme yok (yalnız kendi sitemizin otomatik paketi) */
}
// Türkiye indirmesinin yaklaşık boyutunu yazar (karo listesi ilk açılışta boşta hesaplanır)
async function indBoyutYaz() {
  try {
    const a = (await trKarolarBekle(5, 10)).length,
      b = (await trKarolarBekle(11, 11)).length,
      k = trKatlar().length;
    yaz($('indTrY'), 'Yaklaşık ' + Math.round(a * k * 0.012) + ' MB · ' + (a * k).toLocaleString('tr-TR') + ' parça');
    yaz($('indTrD'), 'Ek olarak yaklaşık ' + Math.round(b * k * 0.014) + ' MB · ' + (b * k).toLocaleString('tr-TR') + ' parça');
  } catch (_) {}
}
/* tür çiplerine tek dinleyici: seçim saklanır, otomatik indirme yeni seçimle 1,5 sn sonra sürer */
$('indKat').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]');
  if (!b) return;
  let v = indSecim().slice();
  v = v.includes(b.dataset.k) ? v.filter(x => x !== b.dataset.k) : v.concat(b.dataset.k);
  if (!v.length) return;
  store.set('it_indKat', v);
  indirAc();
  setTimeout(otoIndir, 1500);
});
// Elle Türkiye indirmesinin ilerlemesini pencereye ve menüye yazar
function trIndirYaz(n, top, var_, hata) {
  const y = top ? Math.round((n / top) * 100) : 0;
  yaz(
    $('indDurum'),
    '%' +
      y +
      ' · ' +
      n.toLocaleString('tr-TR') +
      ' / ' +
      top.toLocaleString('tr-TR') +
      (var_ ? ' · ' + var_.toLocaleString('tr-TR') + ' zaten vardı' : '') +
      (hata ? ' · ' + hata + ' parça inemedi' : '')
  );
  const bar = $('indBar'),
    o = (y / 100).toFixed(2);
  if (bar._o !== o) {
    bar._o = o;
    bar.style.setProperty('--oran', o);
    bar.parentNode.setAttribute('aria-valuenow', y);
  }
  menuDurum('bIndir', '%' + y, 'bilgi');
}
// Elle indirmenin işçileri (Türkiye ya da güzergâh): telefonda olan parça yeniden istenmez; yer dolunca ya da "Durdur"a basılınca durur.
// İlerleme pencerede ve menüde görünür; altı işçi, her istekten önce tarayıcının boş anı beklenir (ekran takılmasın).
async function indCalistir(urls) {
  IND.calisiyor = true;
  IND.dur = false;
  gizle($('indDur'), false);
  yaz($('indDurum'), 'Hazırlanıyor…');
  let i = 0,
    tamam = 0,
    var_ = 0,
    hata = 0,
    dolu = false;
  const isci = async () => {
    while (i < urls.length && !IND.dur && !dolu) {
      const u = urls[i++];
      if (await otoVar(u)) var_++;
      else
        try {
          await otoBos();
          const r = await otoGetir(u);
          if (r.ok) {
            if (await karoKoy(u, r)) tamam++;
            else dolu = true;
          } else if (await dosyaYok(u, r)) tamam++;
          else hata++;
        } catch (e) {
          hata++;
        }
      if ((tamam + var_ + hata) % 40 === 0) trIndirYaz(tamam + var_ + hata, urls.length, var_, hata);
    }
  };
  try {
    await Promise.all(Array.from({ length: 6 }, isci));
  } finally {
    trIndirYaz(tamam + var_ + hata, urls.length, var_, hata);
    IND.calisiyor = false;
    gizle($('indDur'), true);
    otoYaz();
  }
  return { tamam, var_, hata, dolu, dur: IND.dur };
}
// Tüm Türkiye haritasını hemen indirir (kullanıcı isteği): telefonda olan parça yeniden istenmez, yarıda kalırsa kaldığı yerden sürer
async function trIndir(detay) {
  if (IND.calisiyor) {
    toast('İndirme zaten sürüyor');
    return;
  }
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {});
  } catch (_) {}
  const kar = await trKarolarBekle(5, detay ? 11 : 10),
    katlar = trKatlar(),
    urls = [];
  kar.forEach(([z, x, y]) => katlar.forEach(u => urls.push(u.replace('{z}', z).replace('{x}', x).replace('{y}', y))));
  if (
    !(await onay(
      'Tüm Türkiye haritası indirilsin mi?',
      (detay ? 'Detaylı (yakınlaştırma 11)' : 'Yollar (yakınlaştırma 10)') +
        ': ' +
        urls.length.toLocaleString('tr-TR') +
        ' parça. Wi-Fi ve şarj önerilir. Telefonda olan parçalar yeniden inmez; yarıda kalırsa yeniden bastığınızda kaldığı yerden sürer.'
    ))
  )
    return;
  const t0 = Date.now(),
    s = await indCalistir(urls);
  if (s.dolu) {
    toast('Telefonda yer kalmadı: Türkiye haritası tamamlanamadı. Yer açıp yeniden deneyin.');
    return;
  }
  if (s.dur) {
    toast('İndirme durduruldu; yeniden basınca kaldığı yerden sürer');
    return;
  }
  if (s.hata) {
    toast(s.hata + ' parça inemedi. Bağlantı varken yeniden basın, yalnız eksikler iner.');
    return;
  }
  store.set('it_trIndir', { t: Date.now(), detay: !!detay });
  toast('Tüm Türkiye haritası indirildi (' + Math.max(1, Math.round((Date.now() - t0) / 60000)) + ' dk)');
}
// Güzergâh boyunca haritayı hemen indirir: v220'deki gibi yakınlaştırma 5–12, yolun iki yanında birer parça; ilerlemeli ve durdurulabilir
async function rotaIndir() {
  if (IND.calisiyor) {
    toast('İndirme zaten sürüyor');
    return;
  }
  if (!ROUTE || !ROUTE.G || ROUTE.G.length < 2) {
    toast('Önce güzergah kurulmalı');
    return;
  }
  const katlar = trKatlar(),
    tx = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z),
    ty = (lat, z) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
    },
    set = new Set();
  for (let z = 5; z <= 12; z++) {
    let son = null;
    const ekle = (lat, lng) => {
      const x = tx(lng, z),
        y = ty(lat, z);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) set.add(z + '/' + (x + dx) + '/' + (y + dy));
    };
    ROUTE.G.forEach(ll => {
      if (son) {
        const n = Math.ceil(hav(son, ll) / 2000);
        for (let j = 1; j <= n; j++) ekle(son[0] + ((ll[0] - son[0]) * j) / n, son[1] + ((ll[1] - son[1]) * j) / n);
      } else ekle(ll[0], ll[1]);
      son = ll;
    });
  }
  const urls = [];
  set.forEach(k => {
    const [z, x, y] = k.split('/');
    katlar.forEach(u => {
      if (/openstreetmap|World_Street_Map/.test(u) && +z > 11) return;
      urls.push(u.replace('{z}', z).replace('{x}', x).replace('{y}', y));
    });
  });
  if (
    !(await onay(
      'Haritayı çevrimdışı indir',
      'Güzergah boyunca ' +
        urls.length.toLocaleString('tr-TR') +
        ' harita parçası (yaklaşık ' +
        Math.max(1, Math.round(urls.length * 0.025)) +
        ' MB) indirilecek. Telefonda olan parçalar yeniden inmez. Mümkünse Wi-Fi kullanın. Başlansın mı?'
    ))
  )
    return;
  const s = await indCalistir(urls);
  if (s.dolu) toast('Telefonda yer kalmadı: güzergah haritası tamamlanamadı. Yer açıp yeniden deneyin.');
  else if (s.dur) toast('İndirme durduruldu; yeniden basınca kaldığı yerden sürer');
  else if (s.hata > urls.length * 0.2)
    toast('İndirme yarım kaldı (' + (s.tamam + s.var_) + '/' + urls.length + '). Bağlantı varken yeniden basın, yalnız eksikler iner.');
  else {
    store.set('it_indir', Date.now());
    toast(
      s.hata
        ? 'Harita indirildi; ' + s.hata + ' parça inemedi, yeniden basınca yalnız eksikler iner.'
        : 'Harita indirildi. Çekmeyen yerlerde de görünür.'
    );
  }
}
