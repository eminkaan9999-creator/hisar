// ===== Güzergah düzenleyici (#ovDz): durak listesi, durak arama, haritadan ekleme, harita iğnesini sürükleme, kaydetme =====
// Taslak (DZ.taslak) PTS biçimindedir: [gidişKodu, dönüşKodu, ad, açıklama, enlem, boylam, mola]; _id = noktanın eski sırası
// (ilerleme kayıtları yeni sıraya bununla taşınır), _yeniKonum = yeri değişti (izdüşüm önbelleği atılır).
// kirli: kaydedilmemiş değişiklik var; pv: taslağın dayandığı güzergah sürümü; surukle: harita iğneleri sürüklenebilir;
// sec: haritaya dokunarak durak ekleme kipi; ara: arama kutusunun "şimdi ara" işlevi; adCoz: ad soran pencerenin yanıtı.
const DZ = { taslak: null, kirli: false, pv: 0, surukle: false, sec: false, secSay: 0, ara: null, adCoz: null };

// Kodları sıraya göre yeniden yazar: uçlar YÇN/YBN, aradakiler YKN-1… (dönüş kodları ters sırayla)
function dzKodla(P) {
  const N = P.length;
  P.forEach((p, i) => {
    if (i === 0) {
      p[0] = 'YÇN';
      p[1] = 'YBN';
    } else if (i === N - 1) {
      p[0] = 'YBN';
      p[1] = 'YÇN';
    } else {
      p[0] = 'YKN-' + i;
      p[1] = 'YKN-' + (2 * N - 1 - i);
    }
  });
  return P;
}
// Güncel güzergahın düzenlenebilir kopyası (her nokta eski sırasını _id olarak taşır). Biten intikalin gecesi yenisine taşınmaz (252)
function dzKopya() {
  const eski = konakEski() || konakBitti();
  return PTS.map((p, i) => {
    const q = p.slice();
    if (eski && +q[6] === 2) q[6] = 0;
    q._id = i;
    return q;
  });
}

// ---- Sürüklenerek sıralanan durak listesi (düzenleyici ve plan düzenleyici ortak kullanır) ----
// L: [{ kod, ad, uc: true (yeri sabit uç durak), sil: silinebilir mi }] · on: data-is öneki (dzSil / plSil)
function gzrSatirlar(L, on) {
  return (
    '<div class="liste' +
    (L.length > 30 ? ' uzun' : '') +
    '">' +
    L.map((x, i) => {
      const kod = esc(x.kod || ''),
        ad = esc(x.ad || ''),
        kim = esc((x.kod ? x.kod + ' ' : '') + (x.ad || 'durak'));
      return (
        '<div class="satir gzr-satir" data-i="' +
        i +
        '">' +
        (x.uc
          ? '<span class="gzr-uc" aria-hidden="true">' + ik(/YBN/.test(x.kod || '') ? 'damali-bayrak' : 'bayrak') + '</span>'
          : '<button type="button" class="dugme-ik gzr-tutamak" aria-label="' +
            kim +
            ': sırasını değiştir (sürükleyin ya da ok tuşlarıyla taşıyın)">' +
            ik('tutamak') +
            '</button>') +
        '<label class="girdi-kap gzr-ad-kap"><span class="gzr-kod">' +
        kod +
        '</span><input class="girdi gzr-ad" data-i="' +
        i +
        '" value="' +
        ad +
        '" maxlength="80" autocomplete="off" enterkeyhint="done" aria-label="' +
        kim +
        ': durağın adı"></label>' +
        (x.sil
          ? '<button type="button" class="dugme-ik tehlike" data-is="' +
            on +
            'Sil" data-i="' +
            i +
            '" aria-label="' +
            kim +
            ': çıkar">' +
            ik('cop') +
            '</button>'
          : '<span class="gzr-bos" aria-hidden="true"></span>') +
        '</div>'
      );
    }).join('') +
    '</div>'
  );
}
/* "Konaklama" satırı (düzenleyici ve plan): aradaki noktalardan biri; sonraki varış saatlerine gece eklenir (252 konakliVaris).
   L: [{ kod, ad, kon }]. İki noktalı güzergahta satır yoktur */
function gzrKonakYaz(sel, L) {
  const A = L.slice(1, -1);
  gizle(sel.closest('.liste'), !A.length && sel.id !== 'dzKonak');
  gizle(sel.closest('.satir'), !A.length);
  htmlYaz(
    sel,
    '<option value="0">Yok</option>' +
      A.map((x, i) => '<option value="' + (i + 1) + '">' + esc(x.kod + ' ' + (x.ad || '')) + '</option>').join('')
  );
  sel.value = String(1 + A.findIndex(x => x.kon));
}
// "Konaklama" satırında i. nokta seçildi (0: Yok): satırda yazan ilk gece oraya geçer, güzergahta ikinci bir gece varsa o durur
function gzrKonakSec(P, i) {
  const ilk = P.findIndex((p, j) => j && +p[6] === 2);
  P.forEach((p, j) => (p[6] = i && j === i ? 2 : +p[6] === 2 && (!i || j === ilk) ? 0 : p[6]));
}
// Listeye tutamaktan sürükleyerek sıralama bağlar: sürüklerken yalnız transform değişir, sayfa kaymaz (tutamakta touch-action:none);
// pencere gövdesinin kenarına gelince liste kendiliğinden kayar; bırakınca tasi(eski, yeni) bir kez çağrılır. Ok tuşları da taşır.
function gzrSiralama(kap, tasi) {
  if (kap._gzrS) return;
  kap._gzrS = 1;
  let s = null;
  const bitir = uygula => {
    if (!s) return;
    const x = s;
    s = null;
    cancelAnimationFrame(x.raf);
    x.liste.classList.remove('gzr-suruk');
    x.el.classList.remove('gzr-tasinan');
    x.satirlar.forEach(r => r.style.removeProperty('--gzr-y'));
    if (uygula && x.i !== x.j) tasi(x.i, x.j);
  };
  const adim = () => {
    if (!s) return;
    const k = s.kaydir,
      b = k.getBoundingClientRect(),
      pay = 56;
    let hiz = 0;
    if (s.y < b.top + pay) hiz = -Math.ceil(((b.top + pay - s.y) / pay) * 12);
    else if (s.y > b.bottom - pay) hiz = Math.ceil(((s.y - b.bottom + pay) / pay) * 12);
    if (hiz) k.scrollTop += hiz;
    const K = s.kutular,
      i = s.i;
    let dy = s.y - s.y0 + (k.scrollTop - s.sk0);
    dy = Math.max(K[s.min].y - K[i].y, Math.min(K[s.max].y + K[s.max].h - K[i].y - K[i].h, dy));
    // satırın aşağıdaki kenarı komşunun ortasını geçince aşağı, yukarıdaki kenarı geçince yukarı yer değiştirir
    // (sınıra dek sürüklenen satır ilk ve son yere de ulaşır)
    const ust = K[i].y + dy,
      alt = ust + K[i].h;
    let j = i;
    while (j < s.max && alt > K[j + 1].y + K[j + 1].h / 2) j++;
    while (j > s.min && ust < K[j - 1].y + K[j - 1].h / 2) j--;
    s.j = j;
    const boy = K[i].h + 1;
    s.satirlar.forEach((r, n) => {
      const y = n === i ? dy : n > i && n <= j ? -boy : n < i && n >= j ? boy : 0;
      if (s.yer[n] !== y) {
        s.yer[n] = y;
        r.style.setProperty('--gzr-y', y + 'px');
      }
    });
    s.raf = requestAnimationFrame(adim);
  };
  kap.addEventListener('pointerdown', e => {
    const t = e.target.closest('.gzr-tutamak');
    if (!t || s || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = t.closest('.gzr-satir'),
      liste = el && el.parentElement;
    if (!liste) return;
    const satirlar = [...liste.children],
      tut = satirlar.map(r => !!r.querySelector('.gzr-tutamak')),
      i = satirlar.indexOf(el);
    e.preventDefault();
    s = {
      el,
      liste,
      satirlar,
      i,
      j: i,
      min: tut.indexOf(true),
      max: tut.lastIndexOf(true),
      kutular: satirlar.map(r => {
        const b = r.getBoundingClientRect();
        return { y: b.top, h: b.height };
      }),
      yer: satirlar.map(() => 0),
      y0: e.clientY,
      y: e.clientY,
      kaydir: kap.closest('.p-govde') || document.scrollingElement,
      sk0: 0,
      id: e.pointerId,
      raf: 0
    };
    s.sk0 = s.kaydir.scrollTop;
    try {
      t.setPointerCapture(e.pointerId);
    } catch (_) {}
    liste.classList.add('gzr-suruk');
    el.classList.add('gzr-tasinan');
    s.raf = requestAnimationFrame(adim);
  });
  kap.addEventListener('pointermove', e => {
    if (s && e.pointerId === s.id) s.y = e.clientY;
  });
  kap.addEventListener('pointerup', e => {
    if (s && e.pointerId === s.id) bitir(true);
  });
  kap.addEventListener('pointercancel', e => {
    if (s && e.pointerId === s.id) bitir(false);
  });
  kap.addEventListener('lostpointercapture', e => {
    if (s && e.pointerId === s.id) bitir(true);
  });
  kap.addEventListener('keydown', e => {
    const t = e.target.closest('.gzr-tutamak');
    if (!t || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const satirlar = [...t.closest('.gzr-satir').parentElement.children],
      tut = satirlar.map(r => !!r.querySelector('.gzr-tutamak')),
      i = satirlar.indexOf(t.closest('.gzr-satir')),
      j = i + (e.key === 'ArrowUp' ? -1 : 1);
    e.preventDefault();
    if (j < tut.indexOf(true) || j > tut.lastIndexOf(true)) return;
    tasi(i, j);
    const y = kap.querySelector('.gzr-satir[data-i="' + j + '"] .gzr-tutamak');
    if (y) y.focus();
  });
}

// ---- Düzenleyici ----
// Durak listesini taslaktan çizer (uçlar sabit; aradakiler sürüklenir, silinir)
function dzListe() {
  const P = DZ.taslak,
    N = P.length;
  $('dzListe').innerHTML = gzrSatirlar(
    P.map((p, i) => ({ kod: yon === 'G' ? p[0] : p[1], ad: p[2] || '', uc: i === 0 || i === N - 1, sil: i > 0 && i < N - 1 })),
    'dz'
  );
  gzrKonakYaz(
    $('dzKonak'),
    P.map(p => ({ kod: yon === 'G' ? p[0] : p[1], ad: p[2], kon: +p[6] === 2 }))
  );
  yaz($('dzSay'), N + ' durak');
}
// Taslak bildirisini yazar (null: gizler); bırak: "Bırak" düğmesi görünsün mü
function dzBildiri(html, birak) {
  gizle($('dzTaslak'), !html);
  if (!html) return;
  htmlYaz($('dzTaslakT'), html);
  gizle($('dzTaslakAt'), !birak);
}
// Düzenleyiciyi açar: kaydedilmemiş taslak aynı güzergaha dayanıyorsa geri getirilir (not: geri getirme bildirisinin yerine yazılacak HTML)
function dzAc(not) {
  if (PTS.length < 2) return plAc(); // güzergah silindi (155): yenisi Planlar'dan kurulur
  let bildiri = null;
  if (DZ.kirli && DZ.taslak && DZ.pv === CFG.pv) bildiri = 'geri';
  else {
    if (DZ.kirli && DZ.taslak) bildiri = 'uzak';
    DZ.taslak = dzKopya();
    DZ.kirli = false;
    DZ.pv = CFG.pv;
  }
  dzBildiri(
    bildiri === 'geri'
      ? typeof not === 'string'
        ? not
        : '<b>Kaydedilmemiş değişiklikler geri getirildi.</b> Kaydedin ya da bırakın.'
      : bildiri === 'uzak'
        ? '<b>Güzergah bu arada değişti.</b> Kaydedilmemiş değişiklikleriniz uygulanmadı; liste yenilendi.'
        : null,
    bildiri === 'geri'
  );
  dzListe();
  if (Date.now() - GZ.okunduT > 10000) gzOku(); // başka telefonda değişmiş olabilir: liste yenilenir
  gizle($('dzBasB'), !cikisDegisir()); // hareketten sonra çıkış noktası değişmez (392)
  gzSilDugme(); // 155
  if (DZ.ara) DZ.ara.temizle();
  menuDurum('dzSurB', DZ.surukle);
  pencereAc('ovDz');
}
// Yeni noktanın en az sapma getiren sırası (iki komşu arasına eklenince yol en az uzar). bas, son: bakılacak sıralar (verilmezse hepsi)
function dzYer(P, ll, bas = 1, son = P.length - 1) {
  let bi = bas,
    bm = 1e15;
  for (let i = bas; i <= son; i++) {
    const a = [+P[i - 1][4], +P[i - 1][5]],
      b = [+P[i][4], +P[i][5]];
    const m = hav(a, ll) + hav(ll, b) - hav(a, b);
    if (m < bm) {
      bm = m;
      bi = i;
    }
  }
  return bi;
}
// Yeni güzergah noktası (biçim: PTS satırı)
function dzYeniNokta(ll, ad) {
  return ['YKN', '', String(ad || 'Yeni nokta').slice(0, 80), '', +(+ll[0]).toFixed(5), +(+ll[1]).toFixed(5), 0];
}
// Taslağa durak ekler (en uygun sıraya) ve listeyi yeniler
function dzEkleTaslak(ll, ad) {
  if (!DZ.taslak) {
    DZ.taslak = dzKopya();
    DZ.pv = CFG.pv;
  }
  const P = DZ.taslak,
    i = dzYer(P, ll);
  P.splice(i, 0, dzYeniNokta(ll, ad));
  dzKodla(P);
  DZ.kirli = true;
  dzListe();
  const s = $('dzListe').querySelector('.gzr-satir[data-i="' + i + '"]');
  if (s && pencereAcikMi('ovDz')) s.scrollIntoView({ block: 'nearest' });
  toast((ad || 'Yeni nokta') + ' eklendi (' + (yon === 'G' ? P[i][0] : P[i][1]) + ')');
}
// Kaydedilmemiş taslağı bırakır, listeyi güncel güzergahtan yeniden kurar
function dzTaslakAt() {
  DZ.taslak = dzKopya();
  DZ.kirli = false;
  DZ.pv = CFG.pv;
  dzSakla();
  dzBildiri(null);
  dzListe();
}
/* Kaydedilmemiş değişiklikler telefonda da durur (it_dzTaslak, v269): iPhone arkada duran uygulamayı kapatınca düzenleyicide yapılanlar
   yitiyordu. Uygulama arkaya giderken yazılır, açılışta güzergah o günkü güzergahsa geri okunur (730 basla); düzenleyici açılınca söylenir */
function dzSakla() {
  if (!DZ.kirli || !DZ.taslak) return store.del('it_dzTaslak');
  store.set('it_dzTaslak', { pv: DZ.pv, n: DZ.taslak.map(p => ({ p: p.slice(0, 7), i: p._id, y: p._yeniKonum })) });
}
function dzGeriOku() {
  const K = store.get('it_dzTaslak');
  if (!K || K.pv !== CFG.pv || PTS.length < 2 || !Array.isArray(K.n) || K.n.length < 2) return store.del('it_dzTaslak');
  DZ.taslak = K.n.map(({ p, i, y }) => Object.assign(p, i == null ? {} : { _id: i }, y ? { _yeniKonum: y } : {}));
  DZ.kirli = true;
  DZ.pv = K.pv;
}
window.addEventListener('pagehide', dzSakla);
document.addEventListener('visibilitychange', () => document.hidden && dzSakla());

// ---- Yer arama (düzenleyici, plan, hızlı konvoy, yol tarifi ve menü araması ortak kullanır) ----
const YER_TUR = {
  city: 'Şehir',
  town: 'İlçe',
  village: 'Köy',
  hamlet: 'Mezra',
  suburb: 'Mahalle',
  quarter: 'Mahalle',
  isolated_dwelling: 'Yerleşim',
  locality: 'Mevki',
  county: 'İlçe',
  state: 'İl',
  province: 'İl',
  district: 'İlçe',
  municipality: 'Belde',
  fuel: 'Akaryakıt',
  services: 'Dinlenme tesisi',
  rest_area: 'Dinlenme alanı',
  military: 'Askeri bölge',
  barracks: 'Kışla',
  aerodrome: 'Havalimanı',
  station: 'İstasyon',
  bus_station: 'Otogar',
  hospital: 'Hastane',
  restaurant: 'Lokanta / Restoran',
  hotel: 'Otel',
  mall: 'AVM',
  fast_food: 'Fast food',
  cafe: 'Kafe',
  food_court: 'Yemek alanı',
  supermarket: 'Market',
  convenience: 'Bakkal',
  marketplace: 'Pazar',
  bakery: 'Fırın',
  pharmacy: 'Eczane',
  police: 'Karakol',
  parking: 'Otopark',
  toilets: 'WC',
  atm: 'ATM',
  bank: 'Banka',
  school: 'Okul',
  place_of_worship: 'Cami / ibadet yeri',
  motel: 'Motel',
  guest_house: 'Pansiyon',
  car_repair: 'Oto tamir',
  tyres: 'Lastikçi',
  charging_station: 'Şarj istasyonu',
  motorway: 'Otoyol',
  trunk: 'Devlet yolu',
  primary: 'Ana yol',
  secondary: 'İl yolu',
  tertiary: 'Yol',
  residential: 'Sokak / cadde',
  unclassified: 'Yol',
  living_street: 'Sokak',
  service: 'Servis yolu',
  motorway_junction: 'Kavşak / çıkış',
  bus_stop: 'Durak',
  university: 'Üniversite',
  clinic: 'Sağlık ocağı',
  doctors: 'Sağlık',
  dentist: 'Diş',
  park: 'Park',
  stadium: 'Stadyum',
  industrial: 'Sanayi',
  neighbourhood: 'Mahalle'
};
// Photon sonucunun alt satırı: tür · ilçe, il (dış servisten gelen düz metin; çizimde esc() ile kaçırılır)
function yerEtiket(pr) {
  const yazi = x => (typeof x === 'string' ? x : '');
  const ad = yazi(pr.name);
  const tur = YER_TUR[pr.osm_value] || YER_TUR[pr.type] || '';
  const ust = [
    yazi(pr.district) !== ad ? yazi(pr.district) : '',
    yazi(pr.county) !== ad ? yazi(pr.county) : '',
    yazi(pr.city) !== ad && pr.city !== pr.county ? yazi(pr.city) : '',
    yazi(pr.state) !== ad ? yazi(pr.state) : ''
  ].filter(Boolean);
  const u_ = [...new Set(ust)].join(', ');
  return (tur && u_ ? tur + ' · ' + u_ : tur || u_).slice(0, 120);
}
// Dış servisten JSON alır; ms içinde yanıt gelmezse vazgeçer (zayıf şebekede arama takılı kalmasın)
async function gzrGetir(url, ms) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const z = ac ? setTimeout(() => ac.abort(), ms || 8000) : 0;
  try {
    const r = await fetch(url, ac ? { signal: ac.signal } : undefined);
    if (!r.ok) throw new Error('yanıt ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(z);
  }
}
// Koordinatın yakınındaki yerleşimin adı (bulunamazsa null); alanlar: ters yer kaydındaki adres alanlarının öncelik sırası
async function yerAdi(ll, zoom, alanlar) {
  /* güvenli mod (001): adres servisine konum gitmez; ad telefonun içinde bulunur (484 yerAdiYerel). Bağlantı yokken ve servis yanıt
     vermeyince de öyle: noktanın adı koordinat ya da "Yeni nokta" kalmasın */
  const yerel = () => yerAdiYerel(ll, zoom >= 14 ? 5 : 15, zoom >= 14);
  if (GUV || navigator.onLine === false) return yerel();
  try {
    const j = await gzrGetir(
      'https://nominatim.openstreetmap.org/reverse?format=json&zoom=' + zoom + '&accept-language=tr&lat=' + ll[0] + '&lon=' + ll[1],
      8000
    );
    const a = (j && j.address) || {};
    for (const k of alanlar) if (typeof a[k] === 'string' && a[k].trim()) return a[k].trim().slice(0, 80);
  } catch (_) {}
  return yerel();
}
// Ağdan yer arar: önce Photon (harita merkezine yakın olanlar önce), sonuç yoksa Nominatim; ikisi de olmazsa null
async function yerAgdanAra(q) {
  let c = null;
  try {
    c = map.getCenter();
  } catch (_) {}
  let hata = 0;
  try {
    const j = await gzrGetir(
      'https://photon.komoot.io/api/?limit=8&bbox=25.5,35.7,45.0,42.3&q=' +
        encodeURIComponent(q) +
        (c ? '&lat=' + c.lat.toFixed(3) + '&lon=' + c.lng.toFixed(3) : '')
    );
    const L_ = ((j && j.features) || [])
      .filter(f => f && f.geometry && Array.isArray(f.geometry.coordinates) && f.properties)
      .map(f => ({
        ll: [+f.geometry.coordinates[1], +f.geometry.coordinates[0]],
        ad: String(f.properties.name || q).slice(0, 80),
        alt: yerEtiket(f.properties)
      }))
      .filter(x => isFinite(x.ll[0]) && isFinite(x.ll[1]));
    if (L_.length) return L_;
  } catch (_) {
    hata++;
  }
  try {
    const j = await gzrGetir(
      'https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=8&countrycodes=tr&accept-language=tr&q=' +
        encodeURIComponent(q)
    );
    return (Array.isArray(j) ? j : [])
      .map(x => {
        const a = x.address || {},
          yer = [a.town || a.county || a.city_district, a.province || a.state].filter(v => typeof v === 'string').join(', ');
        return {
          ll: [+x.lat, +x.lon],
          ad: String(x.name || String(x.display_name || q).split(',')[0]).slice(0, 80),
          alt: [YER_TUR[x.addresstype] || YER_TUR[x.type] || '', yer].filter(Boolean).join(' · ').slice(0, 120)
        };
      })
      .filter(x => isFinite(x.ll[0]) && isFinite(x.ll[1]));
  } catch (_) {
    hata++;
  }
  return hata === 2 ? null : [];
}
// Mesafenin ölçüleceği yer: araç (izlenen konvoy) ya da bu telefonun son konumu
function yerBaz() {
  try {
    return (GM && GM.ll) || lastFix || null;
  } catch (_) {
    return lastFix || null;
  }
}
// Arama sonucunun satırı (sonuç düğmesinin yrS sınıfı sınamalar ve eski kodlar için kancadır; biçimi yoktur)
function yerSatir(x, i, baz) {
  const gc = !!x.gc,
    kn = x.tur === 'kn' && !gc,
    arac = x.tur === 'arac';
  let km_ = '';
  if (!gc && baz && x.ll)
    try {
      const d = hav(baz, x.ll) / 1000;
      km_ = d < 1 ? Math.round(d * 1000) + ' m' : (d < 100 ? ondalik(d) : Math.round(d)) + ' km';
    } catch (_) {}
  const [sim, ton] = gc
    ? ['onay', 'olumlu']
    : kn
      ? ['bayrak', 'vurgu']
      : arac
        ? ['kamyon', 'bilgi']
        : x.tur === 'son'
          ? ['saat', '']
          : [x.ik || 'konum', ''];
  const alt = String(x.alt || '').replace(/^ · /, '');
  return (
    '<button type="button" class="satir sikisik yrS" data-yr-i="' +
    i +
    '"><span class="satir-ik' +
    (ton ? ' ' + ton : '') +
    '">' +
    ik(sim) +
    '</span><span class="satir-govde"><span class="satir-ad kes">' +
    esc(x.ad || '') +
    '</span>' +
    (alt ? '<span class="satir-alt kes">' + esc(alt) + '</span>' : '') +
    '</span>' +
    (km_ ? '<span class="satir-deger">' + km_ + '</span>' : '') +
    '</button>'
  );
}
// Sonuç kutusunu çizer: L içinde { bas } öğeleri bölüm başlığıdır; ust: listenin üstündeki durum satırı (HTML)
function yerCiz(d, L, baslik, ust) {
  const baz = yerBaz(),
    h = [];
  let acik = false;
  const kapa = () => {
    if (acik) h.push('</div>');
    acik = false;
  };
  if (ust) h.push(ust);
  if (baslik && L.length) h.push('<h3 class="bolum-bas">' + esc(baslik) + '</h3>');
  L.forEach((x, i) => {
    if (x.bas) {
      kapa();
      h.push('<h3 class="bolum-bas">' + esc(x.bas) + '</h3>');
      return;
    }
    if (!acik) h.push('<div class="liste">');
    acik = true;
    h.push(yerSatir(x, i, baz));
  });
  kapa();
  d.L = L;
  listeYaz(d.kutu, h.join(''));
}
// Durum satırı (aranıyor, bağlantı yok, sonuç yok…)
function yerDurum(metin, sim, donen) {
  return (
    '<p class="dipnot gzr-ara-durum">' +
    (donen ? '<span class="donen" aria-hidden="true"></span>' : ik(sim || 'bilgi')) +
    esc(metin) +
    '</p>'
  );
}
// Arama kutusu boşken gösterilen öneriler: son aramalar
// (menüdeki Ara ve yol tarifi kendi aramalarını kullanır: 520, 510; bu kutu düzenleyici, plan ve hızlı konvoy içindir)
function yerOneri(inp) {
  const d = inp._yr;
  if (!d) return;
  yerTemizDugme(inp);
  if (inp.value.trim()) return;
  d.no++;
  const L_ = (store.get('it_sonAra') || []).filter(x => x && x.ll && x.ad).map(x => Object.assign({}, x, { tur: 'son' }));
  if (L_.length) yerCiz(d, L_, 'Son aramalar');
  else yerBosalt(d);
}
// Sonuç kutusunu boşaltır
function yerBosalt(d) {
  d.L = [];
  if (d.kutu.firstChild) d.kutu.innerHTML = '';
}
// Temizle düğmesi (yalnız .girdi-kap içindeki kutularda; yazı varken görünür)
function yerTemizDugme(inp) {
  const d = inp._yr;
  if (d && d.temiz) gizle(d.temiz, !inp.value);
}
/* Yeri arar: bekletmeden (hemen) ya da yazma durunca; geç gelen eski yanıt yok sayılır. İki modda da önce telefonda (v261): kontrol noktaları,
   konvoy araçları, son seçilen yerler ve yer verisi (514 yaAra). Güvenli modda (001) ve bağlantı yokken aranan yer dışarıya gönderilmez; normal
   modda internetteki adresler alta eklenir */
async function yerBul(inp, hemen) {
  const d = inp._yr,
    q = inp.value.trim();
  if (!d) return;
  if (q.length < 2) {
    if (!q) yerOneri(inp);
    else {
      d.no++;
      d.son = '';
      yerBosalt(d);
    }
    return;
  }
  if (q === d.son && !hemen) return;
  d.son = q;
  const no = ++d.no,
    eski = () => no !== d.no || inp.value.trim() !== q,
    agYok = navigator.onLine === false,
    k = yerKucuk(q),
    Y = yerYerel(q).concat(
      (store.get('it_sonAra') || [])
        .filter(x => x && x.ll && x.ad && yerKucuk(x.ad).includes(k))
        .map(x => Object.assign({}, x, { tur: 'son' }))
    );
  let D = null, // telefondakiler
    U = GUV || agYok ? [] : null, // internettekiler
    E = [], // ekrana yazılanlar: yerleri değişmez (520 araKat)
    gec = false,
    hata = false;
  const ciz = () => {
    if (eski()) return;
    // telefonda yalnız benzeri varsa internetteki de beklenir (en çok 1,5 sn)
    if (U || gec || !(D && D.zayif)) E = araKat(D || [], U, E);
    // son seçilen yer aramada da çıkarsa bir kez yazılır
    const H = Y.concat(E.filter(x => !Y.some(y => yerKucuk(y.ad) === yerKucuk(x.ad) && hav(y.ll, x.ll) < 500)));
    if (H.length) return yerCiz(d, H);
    if (!D || !U) return yerCiz(d, [], '', yerDurum('Aranıyor…', '', true));
    if (hata || agYok) d.son = '';
    yerCiz(
      d,
      [],
      '',
      // bağlantı yokken normal modda internete sorulamamıştır, güvenli modda telefonda olmayan bölge kalmış olabilir (hata)
      agYok && (hata || !GUV)
        ? yerDurum('Bağlantı yok: telefonda kayıtlı yerlerde bulunamadı.', 'wifi-yok')
        : hata
          ? yerDurum('Arama yapılamadı. Bağlantıyı kontrol edip yeniden deneyin.', 'uyari')
          : yerDurum('Sonuç yok. Farklı yazmayı deneyin ya da yeri haritadan seçin.', 'ara')
    );
  };
  // ilk sonuçtan önce eski liste kısa bir süre durur
  setTimeout(() => D || ciz(), hemen ? 0 : 250);
  setTimeout(() => {
    gec = true;
    if (D && D.zayif && !U) ciz();
  }, 1500);
  await Promise.all([
    yaAra(q, hemen, eski)
      .catch(() => {
        hata = true;
        return [];
      })
      .then(x => {
        if (x.eksik && !x.length) hata = true;
        D = x;
        ciz();
      }),
    U ||
      (async () => {
        // yazma sürerken internete sorulmaz
        if (!hemen) await new Promise(coz => setTimeout(coz, 280));
        if (eski()) return;
        const x = await yerAgdanAra(q);
        if (!x) hata = true;
        U = x || [];
        ciz();
      })()
  ]);
}
// Sonuç kutusundaki dokunuşlar (tek dinleyici): sonuç seçimi
function yerKutuTik(e) {
  const kutu = e.currentTarget,
    inp = kutu._yrInp,
    d = inp && inp._yr;
  if (!d || d.kutu !== kutu) return;
  const b = e.target.closest('[data-yr-i]');
  const x = b && d.L[+b.dataset.yrI];
  if (!x || !x.ll) return;
  d.no++;
  d.son = '';
  inp.value = '';
  yerBosalt(d);
  yerTemizDugme(inp);
  yerSonEkle(x);
  try {
    inp.blur();
  } catch (_) {}
  if (d.sec) d.sec(x.ll, x.ad);
}
// Arama kutusunu bağlar (aynı kutuya ikinci kez bağlanırsa yalnız sonuç yeri ve seçim işlevi güncellenir).
// Dönen işlev "şimdi ara"dır; .temizle() sonuçları ve yazıyı siler.
function yerAra(inp, kutu, sec) {
  const bos = () => {};
  bos.temizle = bos;
  if (!inp || !kutu) return bos;
  let d = inp._yr;
  if (!d) {
    d = inp._yr = { no: 0, zm: 0, son: '', gc: false, L: [], temiz: null };
    const ara = () => {
      clearTimeout(d.zm);
      return yerBul(inp, true);
    };
    ara.temizle = () => {
      clearTimeout(d.zm);
      d.no++;
      d.son = '';
      inp.value = '';
      yerBosalt(d);
      yerTemizDugme(inp);
    };
    d.ara = ara;
    inp.addEventListener('input', () => {
      clearTimeout(d.zm);
      yerTemizDugme(inp);
      if (!inp.value.trim()) {
        d.son = '';
        yerOneri(inp);
        return;
      }
      d.zm = setTimeout(() => yerBul(inp, false), 120);
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        ara();
      }
    });
    inp.addEventListener('focus', () => yerOneri(inp));
    const kap = inp.parentElement;
    if (kap && kap.classList.contains('girdi-kap')) {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = 'dugme-ik';
      t.hidden = !inp.value;
      t.setAttribute('aria-label', 'Aramayı temizle');
      t.innerHTML = ik('kapat');
      kap.insertBefore(t, inp.nextSibling);
      t.addEventListener('click', () => {
        ara.temizle();
        inp.focus();
      });
      d.temiz = t;
    }
  }
  d.kutu = kutu;
  d.sec = sec;
  kutu._yrInp = inp;
  if (!kutu._yrB) {
    kutu._yrB = 1;
    kutu.addEventListener('click', yerKutuTik);
  }
  return d.ara;
}
// Aramada karşılaştırma için sadeleştirilmiş yazı (büyük/küçük harf, şapka ve noktasız ı farkı yok sayılır)
function yerKucuk(t) {
  return String(t || '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}
// Güzergahtaki kontrol noktaları ve konvoy araçları arasında arar (sesli asistanın yer araması kullanır: 770 asYerBul)
function yerYerel(q) {
  const k = yerKucuk(q),
    L_ = [];
  try {
    PTS.forEach((p, i) => {
      const ad = String(p[2] || '');
      if (k && !yerKucuk(ad).includes(k)) return;
      const j = ORD.indexOf(i);
      let gc = false;
      try {
        gc = j >= 0 && (gecilen.has(j) || (j < ORD.length - 1 && WPD[j] != null && prog > WPD[j] + 50));
      } catch (_) {}
      L_.push({ ll: [+p[4], +p[5]], ad, gc, alt: (j >= 0 ? kod(j) + ' · ' : '') + (gc ? 'Geçildi' : 'Kontrol noktası'), tur: 'kn' });
    });
  } catch (_) {}
  try {
    if (k && typeof AR !== 'undefined' && AR.L)
      AR.L.forEach(o => {
        if (o.ll && (yerKucuk(o.plaka).includes(k) || yerKucuk(o.ad).includes(k)))
          L_.push({ ll: o.ll, ad: o.plaka || o.ad || 'Araç', alt: 'Konvoy aracı', tur: 'arac' });
      });
  } catch (_) {}
  return k ? L_.slice(0, 5) : L_.slice(0, 12);
}
// Seçilen yeri son aramalara ekler (kontrol noktası ve araç eklenmez; en çok 6)
function yerSonEkle(x) {
  if (!x || !x.ll || x.tur === 'kn' || x.tur === 'arac') return;
  const L_ = (store.get('it_sonAra') || []).filter(y => y && y.ad !== x.ad);
  // kayıt biçimi v220 ile aynı ({ll, ad, alt, ik}); ik eski sürümün gösterdiği simgedir
  L_.unshift({ ll: x.ll, ad: x.ad, alt: x.alt, ik: '\u{1F558}' });
  store.set('it_sonAra', L_.slice(0, 6));
}

// ---- Ad soran pencere (prompt yerine) ----
// Durağın adını sorar: girilen adı döndürür (boşsa varsayılan), vazgeçilirse null
function gzrAdSor(baslik, aciklama, varsayilan, dugme) {
  const ov = pencereKur('ovGzrAd', { tur: 'orta', baslik });
  if (!ov._gzrAd) {
    ov._gzrAd = 1;
    pencereKur('ovGzrAd', {
      govde:
        '<div class="form"><p class="aciklama" id="gzrAdAc"></p><label class="alan"><span class="alan-ad">Durağın adı</span>' +
        '<input class="girdi" id="gzrAdGir" maxlength="80" autocomplete="off" enterkeyhint="done"></label></div>',
      alt: '<button type="button" class="dugme" data-kapat>Vazgeç</button><button type="button" class="dugme ana" id="gzrAdTamam">Ekle</button>'
    });
    const bitir = v => {
      const c = DZ.adCoz;
      DZ.adCoz = null;
      if (c) c(v);
    };
    $('gzrAdTamam').addEventListener('click', () => {
      const g = $('gzrAdGir');
      bitir(g.value.trim() || g.placeholder || 'Yeni nokta');
      pencereKapat(ov);
    });
    $('gzrAdGir').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        $('gzrAdTamam').click();
      }
    });
    ov.addEventListener('pencere:kapandi', () => bitir(null));
  }
  if (DZ.adCoz) DZ.adCoz(null);
  yaz($('gzrAdAc'), aciklama || '');
  gizle($('gzrAdAc'), !aciklama);
  yaz($('gzrAdTamam'), dugme || 'Ekle');
  const g = $('gzrAdGir');
  g.value = varsayilan || '';
  g.placeholder = varsayilan || 'Yeni nokta';
  pencereAc('ovGzrAd');
  setTimeout(() => {
    try {
      g.focus();
      g.select();
    } catch (_) {}
  }, 80);
  return new Promise(coz => (DZ.adCoz = coz));
}

// ---- Kaydetme ----
// Güzergah değişince ilerlemeyi (prog) yeni geometriye taşır: taze konum varsa onun, yoksa eski konumun izdüşümü; geçilmiş
// noktaların gerisine düşmez, geçilmemiş ilk noktayı kendiliğinden aşmaz (R2-03)
function gzrProgTasi(eskiLL) {
  if (!R.length || !CUM.length || !WPD.length) return;
  const taze = lastFix && lastFixT && Date.now() - lastFixT < 120000,
    ll = taze ? lastFix : eskiLL,
    son = CUM[CUM.length - 1];
  let alt = 0;
  gecilen.forEach(k => {
    if (WPD[k] != null) alt = Math.max(alt, WPD[k]);
  });
  const ilk = WPD.findIndex((d, k) => k > 0 && !gecilen.has(k)),
    ust = Math.max(alt, ilk > 0 ? Math.min(son, WPD[ilk] + YAKIN - 1) : son);
  let p = alt;
  if (ll) {
    const r = project(ll);
    if (r.off < 5000) p = r.d;
  }
  prog = Math.min(Math.max(p, alt), ust);
  saveProg();
  // takip, sonraki konumda sıçrama sınırına takılmadan yeni geometriye otursun (işlev çekirdekte tanımlıysa)
  try {
    if (watchId != null && typeof window.ilerlemeYenidenKur === 'function') window.ilerlemeYenidenKur();
  } catch (_) {}
}
/* Bir yönün kaydını (g: geçilenler, e: olaylar, it: not maddeleri) yeni nokta sırasına taşır. yeni[i]: eski listedeki i. noktanın yeni sırası
   (-1: çıkarıldı). Mola, sıradaki noktanın sırasını taşır: o durak çıkarılınca kalan ilk durağınki olur; önceden süren mola siliniyor, sonra
   ikinci kez yazılıyordu (v259) */
function gzrKayitTasi(y, yeni, n1, S) {
  const n0 = yeni.length,
    kPi = k => (y === 'G' ? k : n0 - 1 - k),
    yer = k => {
      const i = yeni[kPi(k)];
      return i == null || i < 0 ? -1 : y === 'G' ? i : n1 - 1 - i;
    };
  return {
    g: S.g.map(yer).filter(k => k >= 0),
    e: S.e
      .map(e => {
        let k = yer(e.k);
        if (e.t === 'mx') {
          for (let j = e.k + 1; k < 0 && j < n0; j++) k = yer(j);
          if (k < 0) k = n1 - 1;
        }
        return k < 0 ? null : Object.assign({}, e, { k });
      })
      .filter(Boolean),
    it: S.it.filter(it => {
      const m = it.key && /^(\d+)(.*)$/.exec(it.key);
      if (!m) return true;
      const k = yer(+m[1]);
      if (k < 0) return false;
      it.key = k + m[2];
      return true;
    })
  };
}
/* Elle yapılan değişikliği kaydeder (v259): önce güzergahın sunucudaki son hâli alınır; bu arada başka telefonda değiştiyse iki değişiklik
   birleştirilir. Önceden son kaydeden, öbürünün eklediği durağı kimseye söylemeden siliyordu. P: yeni liste (_id: bugünkü listedeki sıra);
   sec: dzKaydet'e geçer */
async function dzGuncelKaydet(P, sec) {
  const pv = CFG.pv,
    id = gzIid(),
    B = PTS.map(p => p.slice(0, 7));
  await gzSonHal();
  if (CFG.pv === pv) return dzKaydet(P, sec);
  const L_ = gzIid() === id ? gzBirlestir(B, P, gzEsle(PTS, B.map(gzYerler), B)) : null;
  if (!L_) {
    toast('Güzergah bu arada başka telefonda değişti; değişikliğiniz uygulanmadı');
    return false;
  }
  DZ.taslak = null;
  return dzKaydet(L_, { ...sec, birlesti: 1 });
}
// Taslağı güzergah yapar: ilerleme kayıtlarını yeni sıraya taşır, haritayı yeniden çizer; bu telefonda yapıldıysa (uzak değilse)
// bütün telefonlara gönderir. sec.uzak: başka telefondan gelen kaydın sürümü. sec.sessiz: gönderim beklenmez, bildirim yazılmaz (392).
// sec.sabit: haritanın görünüşü değişmez. sec.yeni: başka telefonda kurulan yeni intikal. sec.prog: güzergah gidilen yola uyarlandı (393),
// aracın yeni çizgideki yeri (m). sec.birles: başka telefonun değişikliğiyle birleştirildi (150); sec.birlesti: birleştirildiği yazılsın.
// sec.oto: değişikliği telefon kendiliğinden yaptı (392). sec.n: güzergahla giden bilgiler (CFG.n) içinde değişecek alanlar (252). sec.yazi: "Güzergah güncellendi" yerine yazılacak bildirim.
// P: her nokta bugünkü listedeki sırasını _id olarak taşır.
async function dzKaydet(P, sec) {
  sec = sec || {};
  P = P || DZ.taslak;
  if (!P || P.length < 2) return false;
  if (!sec.uzak && sec.prog == null && !sec.birles) gzTabanYaz(sec.oto); // gönderilemezse başka telefonun değişikliğiyle birleştirilir (150)
  // düzenleyicide kaydedilmemiş değişiklikler, güzergah başka yoldan değişince (başka telefon, YÇN'nin kendiliğinden taşınması, iğne
  // sürükleme) kaybolmaz: yeni listenin üstüne taşınır (v259)
  const taslak =
    !sec.yeni && DZ.kirli && DZ.taslak && DZ.taslak !== P && DZ.pv === CFG.pv
      ? gzBirlestir(
          PTS.map(p => p.slice(0, 7)),
          DZ.taslak,
          P
        )
      : null;
  const yol0 = sec.uzak || sec.prog != null ? '' : scTaslak(); // yürürlükteki yol (394)
  // yolda elle ya da başka telefondan değişen güzergahta da planlanan yolun uzunluğu saklanır (393: rapordaki yol farkı)
  if (sec.prog == null && !sec.yeni && watchId != null && gecilen.has(0) && !varisVar() && ROUTE && ROUTE.src === 'yol') syPlanYaz();
  const eskiLL = R.length && prog > 0 ? pointAt(prog) : null,
    cikis0 = PTS.length && ORD.length ? noktaYeri(0) : null,
    N0 = PTS.length,
    eskiYeni = new Array(N0).fill(-1);
  P.forEach((p, i) => {
    if (p._id != null && p._id < N0) eskiYeni[p._id] = i;
  });
  {
    const k = gzrKayitTasi(yon, eskiYeni, P.length, { g: [...gecilen], e: EV, it: IT });
    gecilen = new Set(k.g);
    EV = k.e;
    IT = k.it;
    // öbür yönün kaydı da (v259): dönüşte bir durak çıkarılınca gidişin saatleri yanlış noktalara kayıyordu
    const y = yon === 'G' ? 'D' : 'G',
      s = store.get('it_s_' + y);
    if (s && typeof s === 'object' && Array.isArray(s.g) && Array.isArray(s.e) && kayitRotasiUyar(s))
      kayitYaz('it_s_' + y, Object.assign(s, gzrKayitTasi(y, eskiYeni, P.length, { g: s.g, e: s.e, it: s.it || [] }), { gz: rotaImza(P) }));
  }
  const po = {};
  Object.keys(CFG.po || {}).forEach(pi => {
    const ni = eskiYeni[+pi];
    if (ni >= 0 && !P[ni]._yeniKonum) po[ni] = CFG.po[pi];
  });
  const gece = !sec.uzak && P.some(p => +p[6] === 2 && +((p._id != null && PTS[p._id]) || [])[6] !== 2);
  // elle değiştirilen güzergah eski değildir (155); öbür telefondan gelende yalnız ucu değiştiyse telefon taşımıştır (392)
  const elle = sec.uzak ? !gzUcFarki(P, PTS) : sec.prog == null && !sec.oto;
  PTS = P.map(p => p.slice(0, 7));
  CFG.p = PTS;
  if (sec.n) Object.assign((CFG.n = CFG.n || {}), sec.n);
  if (!sec.uzak) {
    konakKayitTazele(gece); // 252
    if (sec.prog == null) scYaz(0, yol0); // seçilen ya da gidilen yol yeni noktalara göre bölünür (394)
  }
  try {
    nbTuret(CFG.n);
  } catch (_) {}
  CFG.po = po;
  // kendiliğinden değişiklik (393) hangi sürümün üstüne yapıldı: gönderilemezse, sunucuda ondan yeni bir kayıt varsa o geçerlidir (150)
  const oto = sec.prog == null || sec.uzak ? 0 : gzBekliyor() ? GZ.oto : +CFG.pv || 1;
  CFG.pv = sec.uzak || gzSurum();
  store.del('it_gzSil'); // yeni güzergah (155)
  if (elle || sec.el) store.set('it_gzEl', Math.max(elle ? CFG.pv : 0, sec.el || 0));
  gzOtoYaz(oto);
  store.set('it_cfg', CFG);
  saveProg();
  if (!sec.uzak && sec.prog == null && !sec.birles) pencereKapat('ovDz');
  ROUTE = rotaHizli();
  RC.hat = '';
  RC.ikon = [];
  RC.cizgi = '';
  setupYon(true);
  if (sec.yeni || !cikis0 || hav(cikis0, noktaYeri(0)) > 10) ycnKoy(noktaYeri(0), sec.uzak ? 'uzak' : ''); // çıkış değişti (392)
  if (sec.prog == null) gzrProgTasi(eskiLL);
  else {
    prog = Math.min(sec.prog, CUM[CUM.length - 1]);
    saveProg();
  }
  try {
    maddeTazele();
  } catch (_) {}
  render(!sec.sabit);
  rotaArkadaTamamla();
  havaGetir(true);
  hzcSifirla();
  KC.t = 0;
  KC.d = null;
  yayinla(true);
  // düzenleyicinin taslağı: kaydedilmemiş değişiklikler yeni listeye taşındı ya da (taşınamadıysa) liste yenilendi
  const kirli = DZ.kirli && DZ.taslak !== P,
    acik = pencereAcikMi('ovDz');
  DZ.taslak = taslak || (acik ? dzKopya() : null);
  DZ.kirli = !!taslak;
  DZ.pv = CFG.pv;
  dzSakla();
  konakPlanYenile(); // 252
  if (acik) {
    dzListe();
    dzBildiri(
      (sec.uzak ? '<b>Güzergah başka telefonda değiştirildi.</b> ' : '<b>Güzergah güncellendi.</b> ') +
        (taslak
          ? 'Değişiklikleriniz yeni listeye taşındı; denetleyip kaydedin.'
          : kirli
            ? 'Kaydedilmemiş değişiklikleriniz uygulanamadı; liste yenilendi.'
            : 'Liste yenilendi.'),
      false
    );
  }
  if (sec.sessiz) gzYay(1).catch(() => {});
  else if (!sec.uzak) {
    const pv = CFG.pv,
      ok = await gzYay();
    // gönderilirken başka telefonun değişikliği geldiyse birleştirildiğini 150 yazdı
    if (CFG.pv === pv)
      toast(
        (sec.yazi || (sec.birlesti ? 'Başka telefondaki değişiklikle birleştirildi: ' : 'Güzergah güncellendi: ') + PTS.length + ' nokta') +
          (ok === null ? '' : ok ? ' · bütün telefonlara gönderildi' : ' · bağlantı gelince öbür telefonlara gönderilecek')
      );
  }
  return true;
}
// Düzenleyicideki "Kaydet": adları denetler, değişiklik yoksa yalnız yolu yeniden çizdirir, intikal sürüyorsa onay alır
async function dzKaydetDugme() {
  const P = DZ.taslak,
    b = $('dzKaydet');
  if (!P || P.length < 2 || b.disabled) return;
  const bos = P.findIndex(p => !String(p[2] || '').trim());
  if (bos >= 0) {
    toast('Her durağın bir adı olmalı');
    const g = $('dzListe').querySelector('.gzr-ad[data-i="' + bos + '"]');
    if (g) g.focus();
    return;
  }
  if (!DZ.kirli) {
    pencereKapat('ovDz');
    if (GZ.bekle) gzYay();
    rotaArkadaTamamla();
    toast('Güzergahta değişiklik yok');
    return;
  }
  P.forEach(p => (p[2] = String(p[2]).trim().slice(0, 80)));
  if (watchId != null) {
    const kalan = new Set(P.map(p => p._id));
    let gs = 0;
    gecilen.forEach(k => {
      if (!kalan.has(ORD[k])) gs++;
    });
    if (
      !(await onay(
        'İntikal sürüyor: güzergah değişsin mi?',
        'Yeni güzergah bütün telefonlara gönderilir; aracın ilerlemesi yeni güzergaha taşınır.' +
          (gs ? ' Çıkarılan ' + gs + ' geçilmiş durağın geçiş kaydı bilgi notundan da çıkar.' : ''),
        { evet: 'Güzergahı değiştir' }
      ))
    )
      return;
  }
  b.disabled = true;
  b.classList.add('yukleniyor');
  try {
    await dzGuncelKaydet(P);
  } finally {
    b.disabled = false;
    b.classList.remove('yukleniyor');
  }
}
// Bulunduğu yeri durak olarak ekleyip kaydeder (konum → yakındaki yerleşimin adı → ad sorusu)
function dzBurayaEkle() {
  const b = $('dzBuradaB'),
    alt = b.querySelector('span');
  if (b.disabled) return;
  if (!navigator.geolocation) {
    toast('Bu cihazda konum alınamıyor');
    return;
  }
  const eski = alt.textContent,
    bitti = () => {
      b.disabled = false;
      b.removeAttribute('aria-busy');
      yaz(alt, eski);
    };
  b.disabled = true;
  b.setAttribute('aria-busy', 'true');
  yaz(alt, 'Konum alınıyor…');
  // telefonun saatler önceki son konumu eklenmesin: taze konum beklenir (300 benimKonum)
  benimKonum(15000).then(async k => {
    if (!k) {
      bitti();
      toast('Konum alınamadı. Konum izni ve GPS açık mı?');
      return;
    }
    const ll = k.ll;
    yaz(alt, 'Yerin adı bulunuyor…');
    const ad = (await yerAdi(ll, 14, ['village', 'town', 'city', 'county'])) || 'Yeni nokta';
    bitti();
    const n = await gzrAdSor(
      'Bulunduğum yeri ekle',
      'Konumunuz ara nokta olarak en uygun sıraya eklenir ve kaydedilir.',
      ad,
      'Ekle ve kaydet'
    );
    if (n === null) return;
    dzEkleTaslak(ll, n);
    await dzGuncelKaydet(DZ.taslak);
  });
}

// ---- Harita kipleri: dokunarak durak ekleme, iğne sürükleme (üst bantla gösterilir) ----
// Üst bandı güncel kipe göre yazar (plan noktası seçme > durak ekleme > durak sürükleme)
function gzrBantTazele() {
  const b = $('plBant');
  let m = '';
  if (PL.ekle) m = (PL.bantMetin || '') + (PL.km ? ' · ' + PL.km : '');
  else if (DZ.sec) m = 'Haritaya dokunun: dokunduğunuz yer durak olarak eklenir' + (DZ.secSay ? ' · ' + DZ.secSay + ' eklendi' : '') + '.';
  else if (DZ.surukle) m = 'Durak sürükleme açık: durağı parmağınızla taşıyın, bırakınca kaydedilir.';
  yaz($('plBantT'), m);
  sinifYaz(b, 'acik', !!m);
  haritaSecYaz();
}
// Haritaya dokunarak durak ekleme kipini açar (düzenleyici kapanır; "Bitir" ile listeye dönülür)
function dzHaritaAc() {
  if (!DZ.taslak) {
    DZ.taslak = dzKopya();
    DZ.kirli = false;
    DZ.pv = CFG.pv;
  }
  DZ.sec = true;
  rotaKatmanUygula();
  DZ.secSay = 0;
  pencereKapat('ovDz');
  geriEkle('dzHarita', dzHaritaBitir);
  gzrBantTazele();
}
// Durak ekleme kipini bitirir, düzenleyiciyi eklenenlerle açar
function dzHaritaBitir() {
  if (!DZ.sec) return;
  DZ.sec = false;
  geriSil('dzHarita');
  gzrBantTazele();
  dzAc(DZ.secSay ? '<b>Haritadan ' + DZ.secSay + ' durak eklendi.</b> Sırasını ve adını denetleyip kaydedin.' : null);
}
// Haritaya dokunulan yeri taslağa ekler (ad: yakındaki yerleşim)
async function dzHaritadanEkle(ll, adi) {
  DZ.secSay++;
  gzrBantTazele();
  const ad = adi || (await yerAdi(ll, 12, ['town', 'city', 'county', 'village'])) || 'Yeni nokta';
  dzEkleTaslak(ll, ad);
}
// İğne sürükleme kipini açar/kapatır (acik verilmezse tersine çevirir)
function dzSurukleDegis(acik) {
  DZ.surukle = acik == null ? !DZ.surukle : !!acik;
  rotaKatmanUygula();
  menuDurum('bSurukle', DZ.surukle);
  menuDurum('dzSurB', DZ.surukle);
  pins.forEach(m => {
    try {
      if (DZ.surukle) m.dragging.enable();
      else m.dragging.disable();
    } catch (_) {}
  });
  if (DZ.surukle) geriEkle('dzSurukle', () => dzSurukleDegis(false));
  else geriSil('dzSurukle');
  gzrBantTazele();
}
// Harita iğnelerini sürüklemeye bağlar (setupYon her iğne kurulumunda çağırır)
function dzPinBagla() {
  pins.forEach((m, k) => {
    try {
      if (DZ.surukle) m.dragging.enable();
      m.off('dragend');
      m.on('dragend', () => dzPinBirak(m, k));
    } catch (_) {}
  });
}
// Sürüklenen iğnenin yeni yerini kaydeder
async function dzPinBirak(m, k) {
  const ll = m.getLatLng(),
    P = dzKopya(),
    p = P[ORD[k]];
  if (!p) return;
  p[4] = +ll.lat.toFixed(5);
  p[5] = +ll.lng.toFixed(5);
  p._yeniKonum = 1;
  if (!(await dzGuncelKaydet(P))) setupYon(); // kaydedilemedi: iğne yerine döner
}

// ---- Bağlantılar ----
$('bDuzenle').addEventListener('click', () => dzAc());
DZ.ara = yerAra($('dzAra'), $('dzSonuc'), (ll, ad) => {
  dzEkleTaslak(ll, ad);
  try {
    navOrtala(ll, Math.max(map.getZoom(), 9));
  } catch (_) {}
});
$('dzAraB').addEventListener('click', () => DZ.ara());
$('dzPlanB').addEventListener('click', () => {
  pencereKapat('ovDz');
  plAc();
});
$('dzSurB').addEventListener('click', () => {
  dzSurukleDegis();
  if (DZ.surukle) pencereKapat('ovDz');
});
$('bSurukle').addEventListener('click', () => dzSurukleDegis());
$('dzHaritaB').addEventListener('click', dzHaritaAc);
$('dzBuradaB').addEventListener('click', dzBurayaEkle);
$('dzKaydet').addEventListener('click', dzKaydetDugme);
$('dzTaslakAt').addEventListener('click', dzTaslakAt);
$('plBitir').addEventListener('click', () => {
  if (PL.ekle) plHaritaBitir();
  else if (DZ.sec) dzHaritaBitir();
  else if (DZ.surukle) dzSurukleDegis(false);
});
$('dzListe').addEventListener('input', e => {
  const g = e.target.closest('.gzr-ad'),
    p = g && DZ.taslak && DZ.taslak[+g.dataset.i];
  if (!p) return;
  p[2] = g.value;
  DZ.kirli = true;
});
$('dzKonak').addEventListener('change', e => {
  if (!DZ.taslak) return;
  gzrKonakSec(DZ.taslak, +e.target.value);
  DZ.kirli = true;
});
$('dzListe').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.closest('.gzr-ad')) e.target.blur();
});
$('dzListe').addEventListener('click', e => {
  const b = e.target.closest('[data-is="dzSil"]');
  if (!b || !DZ.taslak) return;
  const i = +b.dataset.i;
  if (i <= 0 || i >= DZ.taslak.length - 1) return;
  DZ.taslak.splice(i, 1);
  dzKodla(DZ.taslak);
  DZ.kirli = true;
  dzListe();
});
gzrSiralama($('dzListe'), (i, j) => {
  const P = DZ.taslak;
  if (!P) return;
  P.splice(j, 0, P.splice(i, 1)[0]);
  dzKodla(P);
  DZ.kirli = true;
  dzListe();
});
// haritada basılı tut → durak ekle (plan ya da durak ekleme kipinde dokunuş gibi işlenir)
map.on('contextmenu', async e => {
  if ((PL.ekle && PL.ak) || DZ.sec) {
    map.fire('click', e);
    return;
  }
  if (OLC.on) return;
  /* v235: basılı tutunca önce nokta bilgisi (MGRS, UTM, mesafe/yön); "Durak ekle" oradan (505) */
  noktaAc([e.latlng.lat, e.latlng.lng]);
});
// Nokta bilgisi penceresinden: bu konumu güzergaha durak olarak ekler
async function dzBurayaDurak(ll) {
  if (!hesapVar() || !yerKapiAcik('bDuzenle')) {
    toast('Güzergahı değiştirme yetkiniz yok');
    return;
  }
  // güzergah yokken bu noktayla yeni plan açılır (155)
  if (
    PTS.length > 1 &&
    !(await onay('Buraya durak ekle', 'Bu konum güzergaha yeni kontrol noktası olarak eklensin mi?', { evet: 'Durak ekle' }))
  )
    return;
  const ad = (await yerAdi(ll, 12, ['town', 'city', 'county', 'village'])) || 'Yeni nokta';
  if (PTS.length < 2) {
    plDuzen(plYeni());
    return plNoktaEkle(ll, ad);
  }
  const n = await gzrAdSor('Yeni durak', 'Durak güzergaha en uygun sıraya eklenir ve kaydedilir.', ad, 'Ekle ve kaydet');
  if (n === null) return;
  const P = dzKopya();
  P.splice(dzYer(P, ll), 0, dzYeniNokta(ll, n));
  dzKodla(P);
  await dzGuncelKaydet(P);
}
map.on('click', e => {
  if (DZ.sec && !PL.ekle) dzHaritadanEkle([e.latlng.lat, e.latlng.lng], e.ad);
});
