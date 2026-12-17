// ---- Güzergah düzenleyici ----
const DZ = { taslak: null };
function dzKodla(P) {
  const N = P.length;
  P.forEach((p, i) => {
    const t = 'YKN';
    if (i === 0) {
      p[0] = 'YÇN';
      p[1] = 'YBN';
    } else if (i === N - 1) {
      p[0] = 'YBN';
      p[1] = 'YÇN';
    } else {
      p[0] = t + '-' + i;
      p[1] = (t === 'YBN' ? 'YÇN' : 'YKN') + '-' + (2 * N - 1 - i);
    }
  });
  return P;
}
function dzListe() {
  const P = DZ.taslak,
    N = P.length;
  $('dzListe').innerHTML = P.map((p, i) => {
    const uc = i === 0 || i === N - 1;
    return (
      '<div class="dzS" data-i="' +
      i +
      '"><b class="dzK">' +
      esc(yon === 'G' ? p[0] : p[1]) +
      '</b><input class="dzAd" value="' +
      esc(p[2] || '') +
      '" aria-label="Ad">' +
      '<button class="dzY" ' +
      (i <= 1 ? 'disabled' : '') +
      ' aria-label="Yukarı">▲</button><button class="dzA" ' +
      (i === 0 || i >= N - 2 ? 'disabled' : '') +
      ' aria-label="Aşağı">▼</button>' +
      (uc ? '' : '<button class="dzSil" aria-label="Sil">✕</button>') +
      '</div>'
    );
  }).join('');
  $('dzListe')
    .querySelectorAll('.dzS')
    .forEach(el => {
      const i = +el.dataset.i;
      el.querySelector('.dzAd').oninput = e => {
        DZ.taslak[i][2] = e.target.value;
      };
      const t = el.querySelector('.dzT');
      if (t)
        t.onclick = () => {
          DZ.taslak[i][0] = /^YBN/.test(DZ.taslak[i][0]) ? 'YKN' : 'YBN';
          dzKodla(DZ.taslak);
          dzListe();
        };
      el.querySelector('.dzY').onclick = () => {
        if (i <= 1) return;
        const P = DZ.taslak;
        [P[i - 1], P[i]] = [P[i], P[i - 1]];
        dzKodla(P);
        dzListe();
      };
      el.querySelector('.dzA').onclick = () => {
        const P = DZ.taslak;
        if (i >= P.length - 2) return;
        [P[i + 1], P[i]] = [P[i], P[i + 1]];
        dzKodla(P);
        dzListe();
      };
      const sl = el.querySelector('.dzSil');
      if (sl)
        sl.onclick = () => {
          DZ.taslak.splice(i, 1);
          dzKodla(DZ.taslak);
          dzListe();
        };
    });
}
function dzAc() {
  DZ.taslak = PTS.map(p => p.slice());
  DZ.taslak.forEach((p, i) => (p._id = i));
  dzListe();
  $('dzSonuc').innerHTML = '';
  $('dzAra').value = '';
  $('ovDz').classList.add('open');
  $('ovMenu').classList.remove('open');
}
function dzYer(P, ll) {
  let bi = 1,
    bm = 1e15;
  for (let i = 1; i < P.length; i++) {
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
function dzEkleTaslak(ll, ad) {
  const P = DZ.taslak,
    i = dzYer(P, ll);
  const yeni = ['YKN', '', ad || 'Yeni nokta', '', +ll[0].toFixed(5), +ll[1].toFixed(5), 0];
  P.splice(i, 0, yeni);
  dzKodla(P);
  dzListe();
  toast(ad + ' eklendi (' + P[i][0] + ')');
}
const YER_TUR = {
  city: 'Şehir',
  town: 'İlçe',
  village: 'Köy',
  hamlet: 'Mezra',
  suburb: 'Mahalle',
  neighbourhood: 'Mahalle',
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
function yerEtiket(pr) {
  const tur = YER_TUR[pr.osm_value] || YER_TUR[pr.type] || '';
  const ust = [
    pr.district && pr.district !== pr.name ? pr.district : '',
    pr.county && pr.county !== pr.name ? pr.county : '',
    pr.city && pr.city !== pr.name && pr.city !== pr.county ? pr.city : '',
    pr.state && pr.state !== pr.name ? pr.state : ''
  ].filter(Boolean);
  const u_ = [...new Set(ust)].join(', ');
  return tur && u_ ? tur + ' · ' + u_ : tur || u_;
}
function yerAra(inp, kutu, sec) {
  let zm = null,
    son = '';
  const ara = async hemen => {
    const q = inp.value.trim();
    if (q.length < 2) {
      kutu.innerHTML = '';
      return;
    }
    if (q === son && !hemen) return;
    son = q;
    kutu.innerHTML = '<div class="yrKutu"><p class="small" style="padding:8px">Aranıyor…</p></div>';
    let L_ = [];
    try {
      let c = null;
      try {
        c = map.getCenter();
      } catch (_) {}
      const r = await fetch(
        'https://photon.komoot.io/api/?limit=8&bbox=25.5,35.7,45.0,42.3&q=' +
          encodeURIComponent(q) +
          (c ? '&lat=' + c.lat.toFixed(3) + '&lon=' + c.lng.toFixed(3) : '')
      );
      const j = await r.json();
      L_ = (j.features || []).map(f => ({
        ll: [f.geometry.coordinates[1], f.geometry.coordinates[0]],
        ad: f.properties.name || q,
        alt: yerEtiket(f.properties)
      }));
    } catch (_) {}
    if (!L_.length) {
      try {
        const r = await fetch(
          'https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=8&countrycodes=tr&accept-language=tr&q=' +
            encodeURIComponent(q)
        );
        const j = await r.json();
        L_ = j.map(x => {
          const a = x.address || {};
          return {
            ll: [+x.lat, +x.lon],
            ad: x.name || x.display_name.split(',')[0],
            alt:
              (YER_TUR[x.addresstype] || YER_TUR[x.type] || '') +
              ' · ' +
              [a.town || a.county || a.city_district, a.province || a.state].filter(Boolean).join(', ')
          };
        });
      } catch (_) {}
    }
    if (inp.value.trim() !== q) return;
    L_ = yerYerel(q, inp).concat(L_);
    if (!L_.length) {
      kutu.innerHTML = '<div class="yrKutu"><p class="small" style="padding:8px">Sonuç yok. Farklı yazmayı deneyin.</p></div>';
      return;
    }
    yerListele(L_);
  };
  const yerListele = (L_, baslik) => {
    kutu.innerHTML =
      '<div class="yrKutu">' +
      (baslik ? '<p class="yrB">' + baslik + '</p>' : '') +
      L_.map((x, i) => {
        if (x.bas)
          return x.ac
            ? '<button class="yrB yrAc" data-ac="1">' +
                esc(x.bas) +
                '<span>' +
                (kutu.dataset.gcAcik ? 'Gizle ▴' : 'Göster ▾') +
                '</span></button>'
            : '<p class="yrB">' + esc(x.bas) + '</p>';
        const bz = (typeof GM !== 'undefined' && GM.ll) || lastFix;
        let km = '';
        try {
          if (bz && x.ll) {
            const d = hav(bz, x.ll) / 1000;
            km = d < 1 ? Math.round(d * 1000) + ' m' : (d < 100 ? d.toFixed(1) : Math.round(d)) + ' km';
          }
        } catch (_) {}
        const gc = x.gc || /· Geçildi$/.test(x.alt || '');
        if (gc) km = '';
        const kd = (String(x.alt || '').match(/^(Y[A-ZÇĞİÖŞÜ]+(?:-\d+)?)/) || [])[1] || '',
          rz = gc
            ? '✓'
            : kd
              ? kd.replace(/^YKN-/, '')
              : x.sonA
                ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>'
                : '<svg viewBox="0 0 24 24"><path d="M12 21s6-6 6-11a6 6 0 0 0-12 0c0 5 6 11 6 11z"/><circle cx="12" cy="10" r="2"/></svg>';
        return (
          '<button class="yrS' +
          (gc ? ' gecildi' : '') +
          (kd && !gc ? ' kn' : '') +
          (x.sonA ? ' sa' : '') +
          '" data-i="' +
          i +
          '"><i class="yrIk' +
          (kd.replace(/^YKN-/, '').length > 2 && !gc ? ' uz' : '') +
          '">' +
          rz +
          '</i><span class="yrMt"><b>' +
          esc(x.ad) +
          '</b><span>' +
          esc(String(x.alt || '').replace(/^ · /, '')) +
          '</span></span>' +
          (km ? '<em class="yrKm">' + km + '</em>' : '') +
          '</button>'
        );
      }).join('') +
      '</div>';
    const ac = kutu.querySelector('.yrAc');
    if (ac)
      ac.onclick = e => {
        e.preventDefault();
        if (kutu.dataset.gcAcik) delete kutu.dataset.gcAcik;
        else kutu.dataset.gcAcik = '1';
        sonGoster();
      };
    kutu.querySelectorAll('.yrS').forEach(
      b =>
        (b.onclick = () => {
          const x = L_[+b.dataset.i];
          kutu.innerHTML = '';
          inp.value = '';
          son = '';
          yerSonEkle(x);
          try {
            inp.blur();
          } catch (_) {}
          sec(x.ll, x.ad);
        })
    );
  };
  // temizle düğmesi ve son aramalar
  if (!inp.dataset.yr) {
    inp.dataset.yr = '1';
    const w = inp.parentElement;
    if (w && getComputedStyle(w).position === 'static') w.style.position = 'relative';
    const t = document.createElement('button');
    t.type = 'button';
    t.className = 'yrTemiz';
    t.textContent = '✕';
    t.hidden = true;
    t.setAttribute('aria-label', 'Aramayı temizle');
    w.insertBefore(t, inp.nextSibling);
    t.onclick = () => {
      inp.value = '';
      son = '';
      t.hidden = true;
      inp.focus();
      sonGoster();
    };
    const yer = () => {
      t.style.top = inp.offsetTop + inp.offsetHeight / 2 + 'px';
      t.style.right = w.clientWidth - inp.offsetLeft - inp.offsetWidth + 8 + 'px';
    };
    inp.addEventListener('input', () => {
      t.hidden = !inp.value;
      yer();
    });
  }
  const sonGoster = () => {
    const tz = inp.parentElement && inp.parentElement.querySelector('.yrTemiz');
    if (tz) tz.hidden = !inp.value;
    if (inp.value.trim()) return;
    const yl = yerYerel('', inp),
      sa = (store.get('it_sonAra') || []).map(x => Object.assign({}, x, { ik: '🕘', sonA: 1 }));
    if (inp.id === 'mAra' || inp.closest('#ytUst')) {
      const sir = yl.filter(x => !x.gc),
        gc = yl.filter(x => x.gc),
        L_ = [];
      if (sa.length) L_.push({ bas: 'Son aramalar' }, ...sa.slice(0, 5));
      if (sir.length) L_.push({ bas: 'Sıradaki kontrol noktaları' }, ...sir);
      if (gc.length) {
        L_.push({ bas: 'Geçilen noktalar · ' + gc.length, ac: 1 });
        if (kutu.dataset.gcAcik) L_.push(...gc);
      }
      if (!L_.length) {
        kutu.innerHTML = '';
        return;
      }
      yerListele(L_);
      return;
    }
    const L_ = yl.concat(sa);
    if (L_.length) yerListele(L_, 'Kontrol noktaları ve son aramalar');
    else kutu.innerHTML = '';
  };
  inp.addEventListener('focus', sonGoster);
  inp.oninput = () => {
    clearTimeout(zm);
    if (!inp.value.trim()) {
      sonGoster();
      return;
    }
    zm = setTimeout(() => ara(false), 300);
  };
  inp.onkeydown = e => {
    if (e.key === 'Enter') {
      clearTimeout(zm);
      ara(true);
    }
  };
  return () => ara(true);
}
function yerKucuk(t) {
  return String(t || '')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}
function yerYerel(q, inp) {
  if (inp && !(inp.id === 'mAra' || inp.closest('#ytUst'))) return [];
  const k = yerKucuk(q),
    L_ = [];
  try {
    PTS.forEach((p, i) => {
      const ad = String(p[2] || '');
      if (!k || yerKucuk(ad).includes(k)) {
        const j = ORD.indexOf(i);
        {
          let gc = false;
          try {
            gc = j >= 0 && (gecilen.has(j) || (j < ORD.length - 1 && WPD[j] != null && prog > WPD[j] + 50));
          } catch (_) {}
          L_.push({ ll: [+p[4], +p[5]], ad, gc, alt: (j >= 0 ? kod(j) + ' · ' : '') + (gc ? 'Geçildi' : 'Kontrol noktası'), ik: '🚩' });
        }
      }
    });
  } catch (_) {}
  try {
    if (k && typeof AR !== 'undefined' && AR.L)
      AR.L.forEach(o => {
        if (o.ll && (yerKucuk(o.plaka).includes(k) || yerKucuk(o.ad).includes(k)))
          L_.push({ ll: o.ll, ad: o.plaka || o.ad || 'Araç', alt: 'Konvoy aracı', ik: '🚛' });
      });
  } catch (_) {}
  return k ? L_.slice(0, 5) : L_.slice(0, 12);
}
function yerSonEkle(x) {
  if (!x || x.ik === '🚩' || x.ik === '🚛') return;
  let L_ = (store.get('it_sonAra') || []).filter(y => y.ad !== x.ad);
  L_.unshift({ ll: x.ll, ad: x.ad, alt: x.alt, ik: '🕘' });
  store.set('it_sonAra', L_.slice(0, 6));
}
async function dzAraYap() {
  return DZ.ara && DZ.ara();
  const q = $('dzAra').value.trim();
  if (q.length < 2) return;
  $('dzSonuc').innerHTML = '<p class="small">Aranıyor…</p>';
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=tr&accept-language=tr&q=' + encodeURIComponent(q)
    );
    const L_ = await r.json();
    if (!L_.length) {
      $('dzSonuc').innerHTML = '<p class="small">Sonuç yok</p>';
      return;
    }
    $('dzSonuc').innerHTML = L_.map(
      (x, j) => '<button class="dzR" data-j="' + j + '">' + esc(x.display_name.split(',').slice(0, 3).join(',')) + '</button>'
    ).join('');
    $('dzSonuc')
      .querySelectorAll('.dzR')
      .forEach(
        b =>
          (b.onclick = () => {
            const x = L_[+b.dataset.j];
            dzEkleTaslak([+x.lat, +x.lon], x.display_name.split(',')[0]);
            $('dzSonuc').innerHTML = '';
          })
      );
  } catch (e) {
    $('dzSonuc').innerHTML = '<p class="small">Arama yapılamadı (bağlantı?)</p>';
  }
}
// taslağı uygula: ilerleme kayıtlarını yeni sıraya taşı
async function dzKaydet(P, sec) {
  sec = sec || {};
  P = P || DZ.taslak;
  const N0 = PTS.length;
  const eskiYeni = new Array(N0).fill(-1);
  P.forEach((p, i) => {
    if (p._id != null) eskiYeni[p._id] = i;
  });
  const kPi = k => (yon === 'G' ? k : N0 - 1 - k),
    N1 = P.length,
    piK = pi => (yon === 'G' ? pi : N1 - 1 - pi),
    map_ = k => {
      const ni = eskiYeni[kPi(k)];
      return ni < 0 ? -1 : piK(ni);
    };
  gecilen = new Set([...gecilen].map(map_).filter(k => k >= 0));
  EV = EV.map(e => {
    const k = map_(e.k);
    return k < 0 ? null : Object.assign({}, e, { k });
  }).filter(Boolean);
  IT = IT.filter(it => {
    if (!it.key) return true;
    const m = /^(\d+)(.*)$/.exec(it.key);
    if (!m) return true;
    const k = map_(+m[1]);
    if (k < 0) return false;
    it.key = k + m[2];
    return true;
  });
  const po = {};
  Object.keys(CFG.po || {}).forEach(pi => {
    const ni = eskiYeni[+pi];
    if (ni >= 0 && P[ni]._yeniKonum == null) po[ni] = CFG.po[pi];
  });
  P.forEach((p, i) => {
    if (p._yeniKonum) {
      delete po[i];
    }
  });
  PTS = P.map(p => p.slice(0, 7));
  CFG.p = PTS;
  try {
    nbTuret(CFG.n);
  } catch (_) {}
  CFG.po = po;
  CFG.pv = sec.uzak || Date.now();
  store.set('it_cfg', CFG);
  saveProg();
  $('ovDz').classList.remove('open');
  $('durum').textContent = 'Güzergah yeniden çiziliyor…';
  ROUTE = rotaHizli();
  RC.hat = '';
  RC.ikon = [];
  RC.cizgi = '';
  setupYon();
  render(true);
  rotaArkadaTamamla();
  havaGetir(true);
  KC.t = 0;
  KC.d = null;
  OSM.ham = null;
  OSM.y = null;
  osmGetir(false);
  yayinla(true);
  if (!sec.uzak) {
    gzGonder();
    toast('Güzergah güncellendi: ' + PTS.length + ' nokta · tüm telefonlara gönderildi');
  }
}
$('mKapatDz').onclick = () => $('ovDz').classList.remove('open');
DZ.ara = yerAra($('dzAra'), $('dzSonuc'), (ll, ad) => {
  dzEkleTaslak(ll, ad);
  try {
    map.setView(ll, Math.max(map.getZoom(), 9));
  } catch (_) {}
});
$('dzAraB').onclick = () => DZ.ara();
$('dzPlanB').onclick = () => {
  $('ovDz').classList.remove('open');
  plAc();
};
$('dzSurB').onclick = () => {
  $('bSurukle').click();
  $('dzSurB').textContent = '✋ Durakları haritada sürükle: ' + (dzSurukle ? 'Açık' : 'Kapalı');
  $('ovDz').classList.remove('open');
};

$('dzBuradaB').onclick = () => {
  if (!navigator.geolocation) {
    toast('Konum yok');
    return;
  }
  toast('Konum alınıyor…');
  navigator.geolocation.getCurrentPosition(
    async p => {
      const ll = [p.coords.latitude, p.coords.longitude];
      let ad = 'Yeni nokta';
      try {
        const r = await fetch(
          'https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&accept-language=tr&lat=' + ll[0] + '&lon=' + ll[1]
        );
        const j = await r.json(),
          a = j.address || {};
        ad = a.village || a.town || a.city || a.county || ad;
      } catch (_) {}
      const n = prompt('Noktanın adı:', ad);
      if (n === null) return;
      DZ.taslak =
        DZ.taslak && DZ.taslak.length
          ? DZ.taslak
          : PTS.map((x, i) => {
              const q = x.slice();
              q._id = i;
              return q;
            });
      dzEkleTaslak(ll, n || ad);
      await dzKaydet();
    },
    () => toast('Konum alınamadı'),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
  );
};
$('dzKaydet').onclick = () => dzKaydet();
$('bDuzenle').onclick = dzAc;
// haritada basılı tut → durak ekle
map.on('contextmenu', async e => {
  if (typeof PL !== 'undefined' && PL.ekle && PL.ak) {
    map.fire('click', e);
    return;
  }
  const ll = [e.latlng.lat, e.latlng.lng];
  if (!(await onay('Buraya durak ekle', 'Bu konum güzergaha yeni kontrol noktası olarak eklensin mi?'))) return;
  let ad = 'Yeni nokta';
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/reverse?format=json&zoom=12&accept-language=tr&lat=' + ll[0] + '&lon=' + ll[1]
    );
    const j = await r.json(),
      a = j.address || {};
    ad = a.town || a.city || a.county || a.village || ad;
  } catch (_) {}
  const n = prompt('Noktanın adı:', ad);
  if (n === null) return;
  DZ.taslak = PTS.map((p, i) => {
    const q = p.slice();
    q._id = i;
    return q;
  });
  dzEkleTaslak(ll, n || ad);
  await dzKaydet();
});
// durak sürükleme
let dzSurukle = false;
$('bSurukle').onclick = () => {
  dzSurukle = !dzSurukle;
  $('bSurukle').lastChild.textContent = 'Durak sürükle: ' + (dzSurukle ? 'Açık' : 'Kapalı');
  pins.forEach((m, k) => {
    try {
      dzSurukle ? m.dragging.enable() : m.dragging.disable();
    } catch (e) {}
  });
  $('ovMenu').classList.remove('open');
  if (dzSurukle) toast('Noktayı parmağınla sürükle, bırakınca kaydedilir');
};
function dzPinBagla() {
  pins.forEach((m, k) => {
    try {
      if (dzSurukle) m.dragging.enable();
      m.off('dragend');
      m.on('dragend', async () => {
        const ll = m.getLatLng(),
          pi = ORD[k];
        const P = PTS.map((p, i) => {
          const q = p.slice();
          q._id = i;
          return q;
        });
        P[pi][4] = +ll.lat.toFixed(5);
        P[pi][5] = +ll.lng.toFixed(5);
        P[pi]._yeniKonum = 1;
        await dzKaydet(P);
      });
    } catch (e) {}
  });
}
