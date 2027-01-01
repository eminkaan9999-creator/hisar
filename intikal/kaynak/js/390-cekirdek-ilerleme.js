// ---- İlerleme ----
// Son noktaya varış yazıldı mı (otomatik "var" olayı ya da elle işaret)
function varisVar() {
  const k = last();
  return k > 0 && (gecilen.has(k) || EV.some(e => e.k === k && e.t === 'var'));
}
// İki konum örneği arasında (sure: ms, yol: m) saat kesin okunur mu: ara 3 dakikadan uzunsa (telefon kilitliydi) ya da araç o sürede o
// yolu gidemezse (ilerleme bir anda atladı) aradaki saat tahmindir
const arasiKesin = (sure, yol) => sure <= 180000 && yol <= 500 + sure * 0.06;
/* Aracın verilen güzergah metresini geçtiği anı son 30 dakikanın konum örneklerinden bulur; bulamazsa ya da aradaki saat tahmin olacaksa
   null (R2-12) */
function hizaZamani(hedefP) {
  const Z = CS.hizIz || [];
  for (let i = Z.length - 1; i > 0; i--)
    if (Z[i - 1].p <= hedefP && Z[i].p >= hedefP) {
      const a = Z[i - 1],
        b = Z[i];
      if (!arasiKesin(b.t - a.t, b.p - a.p)) return null;
      return Math.round(a.t + (b.t - a.t) * ((hedefP - a.p) / Math.max(1, b.p - a.p)));
    }
  return null;
}
/* Varış koşulu (R2-11): canlı takipte bitişe 300 m'den yakın olmak, ya da bitiş çevresinde (yakinM) uç noktaya çok yakın
   konum / 5 dk duruş (tesisin iğneden uzaktaki otoparkı) gerekir. v258'de 1 dakikaydı: bitişe 1,5 km kala kırmızı ışıkta beklemek ya da
   mola vermek "varış" yazıp intikali kapatıyordu. Yol verisi yoksa (düz/kısmi) bitiş parçası gerçek yolu göstermediği için eski geniş
   koşul kalır, ama araç bitişe 3 km'den yakın olmalıdır (v248: 6,5 km kala varış yazılıyordu).
   Hareket kaydı (YÇN geçildi) olmadan varış yazılmaz (R2-27). */
function varisKosulu() {
  const tot = CUM[CUM.length - 1],
    kal = tot - prog,
    Y = yakinM();
  if (watchId == null) return Math.abs(kal) < Y;
  if (!gecilen.has(0)) return false;
  if (ROUTE.src !== 'yol') return kal < Y && (!lastFix || hav(lastFix, R[R.length - 1]) < 3000);
  if (bitisteMi()) return true;
  if (kal >= Y || yolMola()) return false;
  return !!CS.durT && lastFixT - CS.durT > 300000 && (!lastFix || hav(lastFix, R[R.length - 1]) < Y);
}
// Araç bitişin yanında mı (güzergahta son 300 m ya da uç noktaya çok yakın konum)
function bitisteMi() {
  const kal = CUM[CUM.length - 1] - prog,
    Y = yakinM();
  return kal < Math.min(300, Y) || (kal < Y && !!lastFix && hav(lastFix, R[R.length - 1]) < Math.max(200, 2 * (CS.acc || 50)));
}
/* Bitişe varmadan yazılmış varış (uz: 5 dk duruşla ya da son 1,5 km'de "Durdur"la) araç sonra bitişe sürdüyse varılan andır: şehir
   girişindeki kuyrukta 5 dakika beklemek varışı erken yazmasın (v259) */
function varisDuzelt() {
  const e = EV.find(x => x.uz && x.t === 'var' && x.k === last());
  if (!e || watchId == null || !bitisteMi()) return;
  delete e.uz;
  if (e.el || !(lastFixT > e.ts)) return;
  e.ts = lastFixT;
  CS.varisT = Date.now();
  maddeTazele();
  saveProg();
  setTimeout(() => yayinla(true), 300);
}
// İlerlemeye göre geçiş ve varış olaylarını yazar
function updateFromProg() {
  if (watchId != null && syIzBekle()) return saveProg(); // telefon kilitliydi: güzergah gidilen yola uyarlanıyor (393)
  const Y = yakinM();
  for (let k = 0; k < last(); k++) {
    if (gecilen.has(k)) continue;
    if (prog > WPD[k] + Y) {
      if (!gecGuvenli(k)) break;
      // saat, noktanın 1,5 km ötesinde değil noktanın hizasından geçilen an olarak yazılır (R2-12)
      const g = watchId != null ? noktaGecisSaati(k, lastFixT || Date.now()) : { ts: Date.now(), yk: 0 };
      gecilen.add(k);
      logEv(k, 'gec', g.ts, g.yk);
    }
  }
  const k = last();
  if (!varisVar() && varisKosulu() && gecGuvenli(k)) {
    const v = watchId == null ? { ts: Date.now(), yk: 0 } : syVaris();
    // bitiş noktasıyla aynı yerdeki (ör. aynı tesis) ara noktalar hiç "geçilemez": varışta onları da geçildi say
    for (let j = 1; j < k; j++)
      if (!gecilen.has(j) && WPD[j] >= prog - Y) {
        gecilen.add(j);
        const g = (watchId != null && sySaat(j)) || v;
        logEv(j, 'gec', Math.min(g.ts, v.ts), g.yk);
      }
    varisYaz(v);
    if (watchId != null) CS.varisT = Date.now();
  } else varisDuzelt();
  saveProg();
}
// Geride kalan noktanın geçiş saati: izden (393) ya da konum örneklerinden hizadan geçiş anı; bulunamazsa doğrusal tahmin (yk: tahmini saat)
function noktaGecisSaati(k, simdiT) {
  const g = sySaat(k);
  if (g && !g.yk) return g;
  const ts = hizaZamani(k === 0 ? Math.min(150, yakinM() / 2) : WPD[k]);
  return ts ? { ts, yk: 0 } : g || gecisZamani(k, prog, simdiT);
}
const RC = { cizgi: '', ikon: [] };

// navigasyon temasında haritanın görünen kısmı: harita kutusunun üstünü ve altını örten şeritler (px; ölçüm 370 navOlc)
function navPad() {
  if (!document.body.classList.contains('nav')) return { ust: 0, alt: 0 };
  return { ust: NAVP.ust, alt: NAVP.alt };
}
/* Haritaya sığdırma payı (fitBounds; tl: sol-üst, br: sağ-alt, px): haritanın her yönde en az 80 px'i açık kalır (navPad en az 120 px'i
   görünür sayar: güzergah tam açık yaprağın altında kalmaz). Pay haritadan büyük olursa Leaflet sığdırmayı hesaplayamaz ve en yakın
   düzeye (19) gider: güzergah yerine boş harita görünür */
function sigPay(tl, br) {
  try {
    const sz = map.getSize();
    [sz.x, sz.y].forEach((boy, i) => {
      const pay = tl[i] + br[i];
      if (pay > 0 && boy - pay < 80) {
        const k = Math.max(0, boy - 80) / pay;
        tl[i] = Math.floor(tl[i] * k);
        br[i] = Math.floor(br[i] * k);
      }
    });
  } catch (_) {}
  return { paddingTopLeft: tl, paddingBottomRight: br };
}
/* Süren yakınlaşmayı (0,25 sn) hemen bitirir (v264): Leaflet o sırada verilen yeni görünümü yok sayıyor, sürüşte harita yakınlık değiştirirken
   gösterilen yer ekrana gelmiyordu. Haritayı başka yere götüren her işin başındadır (haritaGez, navSigdir, navOrtala, render, ytSigdir) */
function haritaDur() {
  if (map._animatingZoom) map._onZoomTransitionEnd();
}
// Bu yerlerin hepsini haritanın görünen kısmına sığdırır (B: L.latLngBounds, ek: fitBounds seçenekleri)
function navSigdir(B, ek) {
  const NP = navPad();
  haritaDur();
  map.fitBounds(B, Object.assign(sigPay([60, NP.ust + 40], [60, NP.alt + 40]), ek));
}
// Nokta haritanın görünen kısmının ortasındaki bölgede mi (kenarlara %20 pay)
function navGorunur(ll) {
  try {
    const NP = navPad(),
      sz = map.getSize(),
      pt = map.latLngToContainerPoint(ll);
    const u = NP.ust + (sz.y - NP.ust - NP.alt) * 0.2,
      a = sz.y - NP.alt - (sz.y - NP.ust - NP.alt) * 0.2;
    return pt.x > sz.x * 0.2 && pt.x < sz.x * 0.8 && pt.y > u && pt.y < a;
  } catch (_) {
    return true;
  }
}
// Noktayı haritanın görünen kısmının ortasına getirir (z verilirse o yakınlıkta; hemen: kaydırmadan). Uzaktaki yere kaydırmadan gidilir:
// kayarken yolun bütün parçaları isteniyor, varılan yerin haritası geç çiziliyordu
function navOrtala(ll, z, hemen) {
  try {
    haritaDur();
    const NP = navPad(),
      sz = map.getSize(),
      dy = sz.y / 2 - (NP.ust + (sz.y - NP.alt)) / 2;
    const zz = z == null ? map.getZoom() : z;
    const c = map.unproject(map.project(L.latLng(ll), zz).add([0, dy]), zz);
    if (hemen || map.project(c, zz).distanceTo(map.project(map.getCenter(), zz)) > 3 * Math.max(sz.x, sz.y))
      map.setView(c, zz, { animate: false });
    else if (z == null) map.panTo(c, { animate: true, duration: 0.8 });
    else map.setView(c, zz, { animate: true });
  } catch (_) {
    try {
      map.panTo(ll);
    } catch (__) {}
  }
}
/* Kontrol noktası işareti (tasarım sistemi .isaret). Ad etiketi yalnız önemli noktada (başlangıç, bitiş, bulunulan, sıradaki)
   yazılır; .mk/.nx/.imp/.bit eski etiket ayıklayıcının (etiketAyikla) kancalarıdır */
function isaretHtml(k, s, imp, sira) {
  const son = k === last(),
    sinif = 'isaret mk ' + s + (imp ? ' imp' : '') + (sira ? ' siradaki nx' : '') + (son ? ' varis bit' : '');
  return (
    '<div class="' +
    sinif +
    '"><i></i>' +
    (imp ? '<span class="isaret-ad"><em>' + esc(kod(k)) + '</em>' + esc(ad(k)) + '</span>' : '') +
    '</div>'
  );
}
// Üst ilerleme hattındaki duraklar: konum --x (0–1) ile verilir; yazı yalnız ilk ve son noktada (dar ekranda üst üste binmesin)
function hatDuraklar(total) {
  const nx = nextIdx();
  return ORD.map((pi, k) => {
    const s = st(k),
      x = Math.min(1, Math.max(0, WPD[k] / total)).toFixed(4),
      ilk = k === 0,
      son = k === last();
    return (
      '<i class="tkp-durak ' +
      s +
      (k === nx && s === 'sir' ? ' siradaki' : '') +
      '" style="--x:' +
      x +
      '"></i>' +
      (ilk || son ? '<b class="tkp-durak-ad' + (ilk ? ' ilk' : ' son') + '" style="--x:' + x + '">' + esc(ad(k)) + '</b>' : '')
    );
  }).join('');
}
// Ana ekranı (çizgiler, araç, hat, işaretler, durum satırı, göstergeler) ilerlemeye göre çizer
function render(fit) {
  if (!R.length) return;
  const total = CUM[CUM.length - 1];
  prog = Math.max(0, Math.min(prog, total));
  const i = idxAt(prog),
    here = pointAt(prog);
  const pos = aracGor(); // çizili yolda ya da altındaki yolda (026)
  const eskiIz = izleEski(),
    ck = [i, Math.round(prog / 200), Math.floor(TR.l.length / 8), KC.t, rotaYolunda() ? 1 : 0, eskiIz ? 1 : 0].join('|');
  if (ck !== RC.cizgi || fit) {
    RC.cizgi = ck;
    const [pa, re] = eskiIz ? [[], R] : cizgiler(i, pos);
    RC.uc = TR.l.length;
    lyCase.setLatLngs(re);
    lyGolge.setLatLngs(re);
    lyPas.setLatLngs(pa);
    lyPasG.setLatLngs(pa);
    lyRem.setLatLngs(re);
  }
  izUcu(pos);
  if (eskiIz) {
    lyUcC.setLatLngs([]);
    lyUc.setLatLngs([]);
    if (map.hasLayer(bus)) map.removeLayer(bus);
  } else if (prog > 0 || lastFix) {
    busGit(pos);
    if (!map.hasLayer(bus) && !RC.rotaGizli && !RC.rotaKon) bus.addTo(map);
  }
  {
    const j = Math.min(R.length - 2, i + 3),
      sol = R[j + 1][1] < R[Math.max(0, i - 3)][1],
      u = aracUst(anaArac().tip), // konvoyun aracı (531) üstten görünüşüyle (620)
      by = (CS.izle ? 'i' : '') + u;
    if (by !== busYon) {
      busYon = by;
      bus.setIcon(L.divIcon({ className: '', html: busHtml(sol, CS.izle, u), iconSize: [0, 0] }));
    }
    {
      const a = pointAt(Math.max(0, prog - 200)),
        b2 = pointAt(Math.min(total, prog + 600)),
        dl = (b2[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180),
        dn = b2[0] - a[0];
      if (dl || dn) {
        // güzergahın yolunda değilse altındaki yolun, o da yoksa aracın kendi gidiş yönü
        const y = rotaYolunda() ? null : yolYeri(),
          kendi = y && y.yon != null ? y.yon : rotaYolunda() ? null : YO.yon != null ? YO.yon : NV.gpsYon,
          aci = kendi != null ? kendi : (Math.atan2(dl, dn) * 180) / Math.PI;
        CS.aci = aci;
        let el = null;
        try {
          el = bus.getElement && bus.getElement();
        } catch (e) {}
        const v = el && el.querySelector && el.querySelector('.dn');
        if (v && !navBusta()) v.style.transform = 'rotate(' + aci.toFixed(0) + 'deg)';
      }
    }
    // üst ilerleme hattı: dolu kısım --oran, araç simgesi --x
    const oran = Math.min(1, Math.max(0, prog / total)).toFixed(4),
      hd = $('hatDolu'),
      hb = $('hatBus');
    sinifYaz(hd, 'tkp-dolu', true);
    sinifYaz(hb, 'tkp-arac', true);
    // hattaki araç ana konvoyun aracıdır (531): tipi belliyse yolda üstten görünüşü (620 aracUst), değilse genel araç simgesi
    const ht = anaArac().tip,
      hu = aracUst(ht),
      hi = hu ? 'u-' + hu : 'i-' + (ht ? aracTipIk(ht) : 'kamyon');
    if (hb.dataset.ik !== hi) {
      hb.dataset.ik = hi;
      sinifYaz(hb, 'kusb', !!hu);
      const u = hb.querySelector('use');
      if (u) {
        u.setAttribute('href', '#' + hi);
        u.parentNode.setAttribute('viewBox', hu ? '0 0 40 72' : '0 0 24 24');
      }
    }
    if (hd.style.getPropertyValue('--oran') !== oran) hd.style.setProperty('--oran', oran);
    if (hb.style.getPropertyValue('--x') !== oran) hb.style.setProperty('--x', oran);
    const hk = ORD.map((pi, k) => st(k)).join() + '|' + nextIdx();
    if (hk !== RC.hat) {
      RC.hat = hk;
      htmlYaz($('hatDur'), hatDuraklar(total));
    }
  }
  const nx = nextIdx();
  ORD.forEach((pi, k) => {
    const s = st(k);
    const imp = s === 'bur' || k === nx || k === 0 || k === last();
    const ik = s + imp + yon + (k === nx);
    if (RC.ikon[k] === ik) return;
    RC.ikon[k] = ik;
    pins[k].setIcon(L.divIcon({ className: '', html: isaretHtml(k, s, imp, k === nx && s === 'sir'), iconSize: [0, 0] }));
    pins[k].setZIndexOffset(s === 'bur' ? 900 : imp ? 600 : 400);
  });
  etiketAyikla();
  // sığdırmadan önce görünen alan yeniden ölçülür: şerit ve panel aynı görevde değişmiş olabilir (açılışta ilk ölçümden önce de)
  if (fit) navOlc();
  const NP = navPad();
  if (fit === 'hepsi') {
    // ana ekrandaki kartta (562) pencerenin kenarlarında nokta adlarına da yer kalır
    const kart = document.body.classList.contains('ev'),
      fo = kart
        ? sigPay([64, NP.ust + 34 + evSerit()], [64, NP.alt + 26])
        : sigPay([30, NP.ust + 20], [document.body.classList.contains('nav') ? 74 : 30, NP.alt + 20]);
    if (RC.ilk || kart) fo.animate = false;
    if (kart) fo.maxZoom = 14;
    haritaDur();
    map.fitBounds(L.latLngBounds(R), fo);
  } else if (fit) {
    const n = nextIdx(),
      b = L.latLngBounds([here, here]);
    if (n >= 0) b.extend([+PTS[ORD[n]][4], +PTS[ORD[n]][5]]);
    if (lastFix) b.extend(lastFix);
    navSigdir(b, { maxZoom: 11 });
  } else if (
    !NV.acik &&
    follow &&
    (prog > 0 || lastFix) &&
    Date.now() - elle > 8000 &&
    (haritaKonvoyda() || !document.body.classList.contains('gpsMod')) &&
    !navGorunur(pos)
  )
    navOrtala(pos);
  const c = curIdx(),
    n = nextIdx(),
    bitti = varisVar() || !!gorVaris();
  let d;
  if (bitti) d = 'Bitiş noktasına ulaşıldı: ' + kod(last()) + ' ' + ad(last());
  else if (c >= 0) d = kod(c) + ' ' + ad(c) + (c === 0 && cikisUzak() ? ' · ' + cikisUzak() : ' – noktadayız');
  else {
    const lp = [...gecilen].sort((a, b) => b - a)[0];
    d = lp != null ? kod(lp) + ' ' + ad(lp) + ' geçildi' : 'Harekete hazır';
  }
  let a = '';
  if (n >= 0 && !bitti) a = 'Sıradaki: ' + kod(n) + ' ' + ad(n);
  const m_ = yolMola();
  if (m_) a = m_.kon ? 'Konaklama · ' + konakYazi(m_) : 'Moladasınız · ' + (m_.ilce || yolMolaYer(m_));
  else if (offRoute) a = 'Güzergah dışındasınız';
  // #durum'a başka alanlar da doğrudan yazdığı için önbellekli yaz() yerine asıl metin karşılaştırılır
  if ($('durum').textContent !== d) $('durum').textContent = d;
  if ($('alt').textContent !== a) $('alt').textContent = a;
  durumSatirYaz(); // satır yalnız başka yerde yazmayan bir şey söylerken görünür (130)
  anaGuzYaz(); // alttaki güzergah satırı (560)
  noktaDugme();
  bildirimDugme();
  gostergeYaz(onNokta(), bitti, total);
  yolBilgiYaz();
}
/* Tarih-saat grubunu (DTG) zamana çevirir. İki yazım da okunur: "171600 C ARA 26" ve bilgi notunun canlı
   üreticisinin (dtgNot) yazdığı "171600 ARA C 26" (R2-29) */
function dtgZaman(t) {
  const m = /^(\d\d)(\d\d)(\d\d)\s*(?:C\s*(\S+)|(\S+)\s*C)\s*(\d\d)\b/.exec((t || '').trim());
  if (!m) return null;
  const ay = AY.indexOf((m[4] || m[5]).toLocaleUpperCase('tr-TR'));
  if (ay < 0) return null;
  return new Date(2000 + +m[6], ay, +m[1], +m[2], +m[3]).getTime();
}
// Bu intikalin kimliği (son konum kaydının hangi intikale ait olduğunu ayırmak için)
function intikalKimlik() {
  return (CFG && ((CFG.n || {}).iid || CFG.pv)) || 0;
}
// Bir önceki bilinen konum (aynı intikalde, 36 saat içinde) ya da planlanan hareket saati; geçiş saati tahmini için
function oncekiKonum() {
  const o = store.get('it_son_' + yon);
  if (o && o.t && o.p != null && o.p <= prog + 5000 && Date.now() - o.t < 36 * 3600e3 && (o.iid == null || o.iid === intikalKimlik()))
    return o;
  const n = N(),
    st0 = EV.find(e => e.k === 0 && e.t === 'gec'),
    t0 = (st0 && st0.ts) || dtgZaman(yon === 'G' ? n.tG : n.tD);
  if (t0 && t0 < Date.now()) return { p: 0, t: t0 };
  return null;
}
/* Konumsuz geçen aranın (t0–t1) yolu ne zaman başladı: telefon çıkışta ya da molada kilitlendiyse kilitlenen değil hareket edilen, molanın
   bittiği an. Arada geçilen noktanın saati t0'dan oranlanınca hareketten, molanın bitişinden önceye düşüyordu */
const araBasi = (t0, t1) =>
  [(hareketK() || {}).ts, ...EV.map(e => (e.t === 'mx' ? e.bit : 0))].reduce((m, t) => (t > m && t < t1 ? t : m), t0);
/* Noktanın geçiş saatini önceki konumla şimdiki konum arasında doğrusal tahmin eder; yk: saat tahmini (3 dk'dan uzun aralık).
   Nokta son bilinen konumun gerisindeyse (orada geçilmiş ama yazılmamış: v220'nin atladığı ya da sonraki noktası elle geçilen
   nokta) geçiş o konumdan öncedir: "şimdi" yerine o konumun saati, tahmini olarak yazılır. Saat, sonraki bir noktanın yazılı
   geçiş saatini aşmaz (v220'de "şimdi" yazılıyor, bilgi notunda saat sırası bozuluyordu); hareket saati, çıkıştan uzakta verilmiş molayı da. */
function gecisZamani(k, simdiP, simdiT) {
  const o = CS.onceki || oncekiKonum(),
    t0 = o && araBasi(o.t, simdiT),
    hedef = WPD[k],
    sonra = e => (e.t === 'mx' ? !k && !molaCikista(e) : e.k > k && (e.t === 'gec' || e.t === 'var')),
    tavan = EV.reduce((m, e) => (sonra(e) && e.ts < m ? e.ts : m), simdiT);
  let g;
  if (!o) g = { ts: simdiT, yk: 1 };
  else if (simdiP <= o.p || hedef < o.p) g = { ts: Math.min(simdiT, o.t), yk: 1 };
  else
    g = {
      ts: Math.round(t0 + (simdiT - t0) * Math.min(1, Math.max(0, (hedef - o.p) / (simdiP - o.p)))),
      yk: arasiKesin(simdiT - o.t, simdiP - o.p) ? 0 : 1
    };
  return g.ts > tavan ? { ts: tavan, yk: 1 } : g;
}
/* Takip başlarken/yeniden eşleşirken (ILK) konumu güzergaha oturtur: geride kalan noktalar geçilmiş sayılır; saatleri izden okunur (393),
   iz yetmiyorsa tahmini yazılır.
   Bir noktayı geçirecek ilk eşleşme ikinci bir konumla doğrulanır (tek hatalı konum toplu geçiş yazdırmasın). */
function ilkEslesme(r) {
  if (syIzBekle()) return false; // güzergah gidilen yola uyarlanıyor (393)
  const Y = yakinM(),
    yeniP = Math.max(prog, r.d);
  const gecer = WPD.some((d, k) => k < last() && !gecilen.has(k) && yeniP > d + Y);
  if (gecer && !(CS.ilkAday && Math.abs(CS.ilkAday - yeniP) < 2000)) {
    CS.ilkAday = yeniP;
    return false;
  }
  CS.ilkAday = 0;
  ILK = false;
  let n = 0,
    tahmini = 0,
    h = 0; // hareket saati şimdi yazıldı ("Yola çık"a geç basıldı): onun haberi ayrıca gitmez
  for (let k = 0; k < last(); k++) {
    if (!gecilen.has(k) && yeniP > WPD[k] + Y) {
      gecilen.add(k);
      const g = sySaat(k) || gecisZamani(k, yeniP, lastFixT || Date.now());
      const e = { k, t: 'gec', ts: g.ts };
      if (g.yk) e.yk = tahmini = 1;
      else if (!k) h = e.ts;
      EV.push(e);
      if (k > 0 && itEkle(e)) n++;
    }
  }
  prog = yeniP;
  maddeTazele(); // hareket yazıldıysa ondan önceki molanın maddeleri kalkar (060 molaSahte)
  saveProg();
  setTimeout(() => yayinla(true), 300);
  // mola ya da konaklama az önce bitti: "konvoy hareket etti" haberi gitti, "takip başladı" yeni bir intikal gibi okunuyordu (v259)
  const an = Date.now(),
    kalkti = EV.some(e => e.t === 'mx' && e.bit && an - e.bit < (e.kon ? 3 * 3600e3 : 15 * 60000));
  if (!CS.sessizIlk && !kalkti && !varisVar()) {
    const lp = [...gecilen].sort((x, y) => y - x)[0],
      L_ = h ? [kod(0) + ' saat ' + saatEk(h) + ' hareket edildi'] : [];
    if (lp > 0 || (lp === 0 && !h)) L_.push('son geçilen nokta: ' + kod(lp));
    // bu başlangıçta "İntikal başladı. YÇN saat …" az önce gitti (060 logEv): ardından "takip başladı, son nokta YÇN" ikinci kez haber olurdu
    if (lp !== 0 || h || !CS.kalkHaber)
      bildirimGonder('İntikal takibi başladı.' + (L_.length ? ' ' + ilkBuyuk(L_.join(', ')) + '.' : ''), 3);
  }
  CS.sessizIlk = 0;
  if (n) toast(n + ' nokta geçilmiş yazıldı; saatleri ' + (tahmini ? 'tahmini' : 'yol kaydından'));
  return true;
}
// Yeni konum: süzgeç, hız, güzergaha izdüşüm, ilerleme, olaylar, çizim ve yayın
function onFix(p) {
  // aynı ham konum iki kez gelirse (izleme yeniden kurulurken) bir kez işlenir: puan ve sayaçlar iki kez ilerlemesin (R2-21)
  const ham = p.timestamp + ':' + p.coords.latitude + ':' + p.coords.longitude;
  if (CS.sonHam === ham) return;
  CS.sonHam = ham;
  // telefon kaba konum veriyorsa (Kesin Konum kapalı / bina içi) sessizce takılı kalma: uyar
  try {
    const a_ = p.coords.accuracy || 0,
      l_ = [p.coords.latitude, p.coords.longitude];
    if (a_ >= 800) {
      CS.kabaT = Date.now();
      CS.kabaAcc = a_;
      if (typeof dogrulukGoster === 'function') dogrulukGoster(l_, a_);
      setTimeout(gpsDurum, 0);
    } else if (CS.kabaT) {
      CS.kabaT = 0;
      if (typeof dogrulukGoster === 'function') dogrulukGoster(l_, 0);
    }
  } catch (_) {}
  const son = CS.oncekiFix || store.get('it_sonFix');
  if (!fixIyiMi(FS_ANA, p, son && son.t > syBasT() ? son : null)) return;
  try {
    if (!store.get('it_konumIzin')) store.set('it_konumIzin', 1);
  } catch (_) {}
  const ll = [p.coords.latitude, p.coords.longitude];
  CS.acc = p.coords.accuracy;
  CS.hamHiz = p.coords.hamHiz || 0; // telefonun bildirdiği hız, doğrulanmadan (000 hizDogrula)
  if (p.coords.accuracy > 1500) return; // km'lik sapmalı konumla ilerleme/geçildi işaretlenmesin
  lastFix = ll;
  lastFixT = p.timestamp || Date.now();
  CS.konumVar = 1;
  yolKaydiEkle(ll, lastFixT, p.coords.accuracy, p.coords.speed);
  if (p.coords.speed != null && p.coords.speed >= 0) {
    speed = p.coords.speed;
    CS.refFix = { ll: ll.slice(), t: lastFixT };
  } else {
    const R0 = CS.refFix; // hız bilgisi yoksa: en az 3 sn önceki bir konuma göre hesapla (1 sn'lik konumlarda da çalışsın)
    if (!R0 || lastFixT - R0.t > 60000 || lastFixT < R0.t) CS.refFix = { ll: ll.slice(), t: lastFixT };
    else if (lastFixT - R0.t >= 3000) {
      const d_ = hav(R0.ll, ll),
        v = d_ / ((lastFixT - R0.t) / 1000);
      if (v < 55) speed = d_ > Math.max(12, 1.5 * (p.coords.accuracy || 20)) ? v : 0;
      CS.refFix = { ll: ll.slice(), t: lastFixT };
    }
  }
  syBosluk(lastFixT); // uzun süre konum gelmediyse gidilen yola bakılır (393)
  CS.oncekiFix = { ll: ll.slice(), t: lastFixT };
  if (!CS.sonFixKayit || Date.now() - CS.sonFixKayit > 4000) {
    CS.sonFixKayit = Date.now();
    try {
      store.set('it_sonFix', { ll, t: lastFixT, sp: speed });
    } catch (_) {}
  }
  if ($('gps').className !== 'dot live') $('gps').className = 'dot live';
  if (cikisBekle(ll, Math.round(p.coords.accuracy || 999), lastFixT, p.coords.hamHiz || 0)) return; // YÇN bulunulan yere taşınıyor (392)
  // rota dışı uyarısı yalnız yol geometrisi varken ve intikal sürerken (hareketten önce, varıştan sonra değil) (R2-09, R2-05)
  if (ROUTE.src === 'yol' && gecilen.has(0) && !varisVar())
    try {
      sapmaKontrol(ll, p.coords.speed);
    } catch (_) {}
  const from = prog > 0 ? idxAt(Math.max(0, prog - 20000)) : 0,
    to = prog > 0 ? idxAt(prog + 300000) + 1 : null;
  let r = projeSurekli(ll, prog, from, to);
  if (r.off > 5000 && prog > 0) r = projeSurekli(ll, prog);
  const tol = ROUTE.src === 'düz' ? 40000 : ROUTE.src === 'kısmi' ? 20000 : 12000;
  /* Sıçrama bütçesi son KABUL edilen ilerlemeden ölçülür: reddedilen konum açığı kapatmayı engellemesin (R2-02). Kilidi yeni açılan
     telefonun ilk konumu yanlış olabilir: ondan sonraki ikisi aynı yeri gösteriyorsa bütçe kilitten önceki ilerlemeden ölçülür. Bitişte
     park edilip açılan telefonda ilerleme o yanlış yerde kalıyor, varış yazılmıyordu */
  const kabulT = (syAcilis() && Math.abs(r.d - CS.sonD) < 2000 && SY.kab) || CS.sonKabulT || CS.sonFixT;
  CS.sonD = r.d;
  const dt = kabulT ? Math.max(1, (lastFixT - kabulT) / 1000) : 3600;
  CS.sonFixT = lastFixT;
  const ileriMax = ILK ? 1e9 : Math.max(5000, dt * 45);
  // son kabul edilen yerden beri alınan yol (m); arada bir dakika konum gelmediyse bilinmez (393 syAtla)
  CS.araYol = son && lastFixT - son.t < 60000 ? (CS.araYol || 0) + hav(son.ll, ll) : Infinity;
  const ym = yolMola(),
    molada = !!ym && !molaBeklenir(ym, lastFixT); // "Mola ver"e basılıp daha durulmadıysa ilerleme ve iz sürer (450 molaGiris)
  offRoute = !molada && r.off > tol;
  /* Araç güzergahın çizildiği yolda değil mi: öyleyse haritada güzergaha oturtulmaz, GPS konumunda görünür. offRoute'tan ayrıdır: onun
     eşiği kilometrelerdir (uyarı ve ilerleme). GPS oynamasına pay bırakılır; yola dönünce yarı eşikte biter */
  const yanEsik = Math.max(120, 2 * Math.min(100, p.coords.accuracy || 20));
  CS.yanYol = r.off > (CS.yanYol ? yanEsik / 2 : yanEsik);
  rotaYeriYaz(r, p.coords.accuracy);
  yolaOtur(ll, { sp: speed, yon: p.coords.heading, acc: p.coords.accuracy, t: lastFixT, arac: 1 });
  // kaba konum (400 m'den kötü) ilerlemeyi ileri atmaz (R2-32)
  if (
    !molada &&
    (p.coords.accuracy || 0) <= 400 &&
    r.off < 40000 &&
    r.d > prog - 2000 &&
    (r.d - prog <= ileriMax || ileriKol(r, ileriMax))
  ) {
    if (!ILK || ilkEslesme(r)) {
      if (!ILK) {
        syAtla(prog, r.d);
        prog = Math.max(prog, r.d);
      }
      CS.sonKabulT = lastFixT;
      // telefon kilitliyken yan yolun kavşağına gelinmişse oraya girilip çıkıldığı daha bilinmez: ileriKol'un hakkı kavşak geçilene dek sürer
      if (CS.araYol !== Infinity || !gkDonusler().some(z => Math.abs(r.d - z.a) < 300)) CS.araYol = 0;
      CS.kol = null;
    }
  }
  if (!molada && !offRoute) {
    const Z = (CS.hizIz = CS.hizIz || []);
    Z.push({ t: lastFixT || Date.now(), p: prog });
    while (Z.length > 2 && Z[Z.length - 1].t - Z[0].t > 30 * 60000) Z.shift();
  }
  if (molada) CS.hizIz = [];
  // varış için bitiş çevresinde duruş anı (R2-11)
  if (CUM[CUM.length - 1] - prog < yakinM() && speed != null && speed < 1.5) CS.durT = CS.durT || lastFixT;
  else CS.durT = 0;
  if (!molada) izYaz();
  setTimeout(gpsDurum, 0);
  try {
    sesKontrol();
  } catch (_) {}
  kalanBak();
  CS.canliFix = { acc: p.coords.accuracy || 999, hd: p.coords.heading, sp: p.coords.speed, off: r.off };
  try {
    syKalkis(); // çıkıştan ayrıldı mı (393)
    if (!molada) izdenGecisSurekli();
    akilliMola(ll, p);
    updateFromProg();
  } finally {
    CS.canliFix = null;
  }
  // ilk eşleşme doğrulanmadan yazılmaz: geçilen noktaların saati "Yola çık"a basılan an oluyordu (v259)
  if (!offRoute && !ILK) {
    CS.onceki = { p: prog, t: lastFixT || Date.now() };
    store.set('it_son_' + yon, {
      p: CS.onceki.p,
      t: CS.onceki.t,
      iid: intikalKimlik(),
      d: AM.l && !AM.once ? [AM.l[0], AM.l[1], AM.t] : undefined
    });
  }
  syBak(); // planlanandan başka yolda mı (393)
  isrUyar(ll, speed, true); // önündeki radar ve yolda bildirilenler (110)
  render(false);
  yayinla(false);
  takipBitisDenetle();
}
/* Sıçrama bütçesini aşan yer (r: projeSurekli sonucu): araç kestirmeden geçip çizginin ilerisine çıkmış olabilir. O kolda çizginin yönünde
   1,5 km düzenli gidince yeri kesindir. Bütçe saniyede 45 metre büyüyordu: 9 km'lik bir dolambacı atlayan araçta kalan yol ve varış on
   dakika yerinde sayıyordu (v271). Tek şaşan konum ve gittiği yoldan geri dönen araç (aynı yoldan dönen güzergahta dönüş kolu) sayılmaz.
   Telefon kilitliydiyse (bir dakikadan uzun süre konum gelmedi) girilmeyen yan yol bütçeden düşülür (632 gkAra): araç açılır açılmaz
   yerindedir. Kavşağın dibinde beklenir: ilk konumu yüz metre ileri kayan telefonda, gireceği yan yol geçilmiş sayılıyordu */
function ileriKol(r, ileriMax) {
  const A = CS.kol,
    u = A ? hav(A.ll, lastFix) : 0,
    m = A ? r.d - A.d : 0;
  if (CS.yanYol || (CS.acc || 0) > 100) CS.kol = null;
  if (CS.yanYol || (CS.acc || 0) > 100) return false;
  const onda = () => project(lastFix, 0, idxAt(prog) + 1).off > 150, // daha önce geçtiği yolda değil
    dipte = () => gkDonusler().some(z => z.b > prog && Math.abs(r.d - z.b) < 300);
  if (CS.araYol === Infinity && gkAra(prog, r.d) <= ileriMax && onda() && !dipte()) return true;
  if (A && u < 300) return false;
  const surer = !!A && m > 0.7 * u && m < 2 * u + 200;
  CS.kol = { ll: lastFix, d: r.d, d0: surer ? A.d0 : r.d };
  return surer && r.d - A.d0 > yakinM() && onda();
}
/* Şehir içinde kalan (çevre yolundan geçilen) nokta için yedek geçiş: güzergah metresi, gidiş yönü ve güvenli geçiş
   puanıyla karar verilir; duran araçta, yönü bilinmeyen konumda ve hareket yazılmadan karar yok (R2-01). Elle geri
   alınan nokta 10 dk boyunca kendiliğinden yeniden geçilmez (R2-02). */
function izdenGecisSurekli() {
  if (watchId == null || !lastFix || yolMola() || !R.length || !gecilen.has(0) || syIzBekle()) return;
  const F = CS.canliFix;
  if (!F || !((speed || 0) > 3)) return;
  let hd = F.hd;
  if (hd == null || isNaN(hd)) {
    hd = null;
    const L_ = TR.l || [];
    for (let i = L_.length - 1; i >= 0; i--)
      if (L_[i] && hav(L_[i], lastFix) > 100) {
        hd = rotaAcisi(L_[i], lastFix);
        break;
      }
  }
  if (hd == null) return;
  const Y = yakinM();
  for (let k = 1; k < last(); k++) {
    if (gecilen.has(k)) continue;
    if (CS.elleGeri && CS.elleGeri[k] && Date.now() - CS.elleGeri[k] < 10 * 60000) return;
    const i0 = idxAt(WPD[k]),
      i1 = idxAt(Math.min(CUM[CUM.length - 1], WPD[k] + 40000)) + 1;
    const r = project(lastFix, i0, i1),
      ry = rotaYonu(r.d),
      // noktaya giden yol: araç hâlâ ona yakınsa nokta öndedir. Yan yolun ucundaki noktanın dönüş kolu sapakta başlar: nokta, sapağa 1,4 km
      // kala "geçildi" sayılıyor, sapağın dönüşü de söylenmiyordu (v271)
      ayrildi = () => project(lastFix, 0, i0 + 1).off > Math.max(Y, r.off);
    const sapma = ry == null ? 0 : Math.abs(((hd - ry + 540) % 360) - 180);
    if (r.off < 1500 && r.d > WPD[k] + Y && sapma < 60 && ayrildi() && gecGuvenli(k)) {
      for (let x = 1; x <= k; x++)
        if (!gecilen.has(x)) {
          gecilen.add(x);
          const g = sySaat(x),
            ts = g && !g.yk ? g.ts : hizaZamani(WPD[x]);
          logEv(x, 'gec', ts || (g && g.ts) || lastFixT || Date.now(), ts ? 0 : 1);
        }
      syAtla(prog, r.d);
      prog = Math.max(prog, r.d);
      saveProg();
    }
    return;
  }
}
// İki nokta arasındaki pusula açısı (derece, kuzey 0)
function rotaAcisi(a, b) {
  const y = ((b[0] - a[0]) * Math.PI) / 180,
    x = (((b[1] - a[1]) * Math.PI) / 180) * Math.cos((a[0] * Math.PI) / 180);
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}
/* Varış son durumdur (R2-05): varıştan 10 dk sonra ya da araç 2 dk durunca takip kendiliğinden kapanır,
   son durum yayınlanır ve intikal arşive alınır */
function takipBitisDenetle() {
  if (!CS.varisT || watchId == null) return;
  const ge = Date.now() - CS.varisT;
  if (!(ge > 10 * 60000 || (speed != null && speed < 1 && ge > 120000 && !EV.some(e => e.uz)))) return;
  if (EV.some(e => e.yk)) sySaatler(); // tahmini yazılmış saatlere kapanmadan önce izden son bir kez bakılır (393)
  takipBitir();
}
// Aracı bitişe koyar: t'den sonra gittiği yer intikalin değildir (varıştan sonra araçla başka yere gidildi, telefon kilitliydi)
function bitiseKoy(t) {
  izKes(t);
  prog = CUM[CUM.length - 1];
  lastFix = R[R.length - 1].slice();
  lastFixT = t;
  speed = 0;
}
// Varıştan sonra takibi kapatır ve intikali arşive alır
function takipBitir() {
  CS.varisT = 0;
  const t = lastFix && hav(lastFix, R[R.length - 1]) > Math.max(1500, yakinM()) ? bitisAn() : 0;
  if (t) bitiseKoy(t);
  try {
    yayinla(true);
  } catch (_) {}
  if (watchId != null) startStop();
  store.del('it_son_' + yon);
  store.set('it_arsiv', arsivAnah());
  arsivUygula();
  toast('İntikal tamamlandı; takip kapatıldı.');
}
// Konum hatası: izin reddinde takip durur ve telefona uygun ayar adımları pencerede yazılır (R2-21; 302 konumIzinYok)
function onErr(e) {
  $('gps').className = 'dot off';
  if (e.code === 3) {
    gpsDurum();
    return;
  }
  if (e.code === 1) {
    if (watchId != null) startStop();
    konumIzinYok();
    return;
  }
  toast('Konum alınamadı, tekrar deneniyor');
}
// Başlat/durdur düğmesinin yazısı ve görünümü
function baslatDugmeYaz(acik) {
  const b = $('bStart');
  yaz(b.querySelector('span'), acik ? 'İntikali durdur' : 'İntikali başlat');
  sinifYaz(b, 'stop', acik);
  anaYolYaz(); // ana ekranın "Yola çık / Durdur" düğmesi (560)
}
/* Açılışta yarım kalan takip sürdürülsün mü (R2-05): varılmış ya da 12 saattir hiçbir izi olmayan (bayat) intikalde
   takip kendiliğinden başlamaz */
function takipSurdurulsunMu() {
  if (varisVar()) return false;
  const son = Math.max(store.get('it_basT') || 0, (store.get('it_sonFix') || {}).t || 0, sonOlay());
  return Date.now() - son < 12 * 3600e3;
}
/* Son olayın anı. Konaklama (252) kalkışına dek sürer: geceyi yolda geçiren intikal "yarım kalmış" sayılmaz, sabah kendiliğinden sürer.
   Akşam yalnız mola yazılıp geceyi geçiren duruş da konaklamadır (252 konakOto onu ancak takip açılınca çevirir) */
function sonOlay() {
  const m = yolMola(),
    an = Date.now();
  return Math.max(
    0,
    m && (m.kon || geceyiGecirdi(m.ts, an)) ? Math.min(an, konakKalkis(m)) : 0,
    ...EV.map(e => Math.max(+e.ts || 0, +e.bit || 0))
  );
}
/* Yarım kalmış eski intikal (v247): hareketi yazılmış, varmamış ve 6 saattir hiçbir izi olmayan intikalin son kaydı (ms); değilse 0.
   "Yola çık" onu sessizce sürdürmez, sorar: yoksa dünkü çıkış (YÇN) bugünkü intikalde kalıyordu. Telefon yeniden çıkıştaysa saat beklenmez
   (v259: sabah yarıda dönülen intikal, 3 saat sonra yeniden çıkınca eski saatleriyle ve ilerlemesiyle sürüyordu) */
function yarimEski() {
  if (!gecilen.size || varisVar()) return 0;
  const son = Math.max(store.get('it_basT') || 0, (store.get('it_sonFix') || {}).t || 0, lastFixT || 0, CS.yayinT || 0, sonOlay()),
    g = watchId == null && !konaklama() ? cikisAnlik(120000) : null,
    basta = !!g && R.length > 1 && hav(g.ll, noktaYeri(0)) < yakinM() && hav(g.ll, pointAt(prog)) > 3000;
  return son && (basta || Date.now() - son > 6 * 3600e3) ? son : 0;
}
/* Son 1,5 km'de yanlışlıkla ya da erken "Durdur"a basılmış, araç bitişe varmamıştı (uz): çeyrek saat içinde yeniden "Yola çık" denince aynı
   intikal sürer. v258'de "Önceki intikal tamamlanmış" deniyor, sürdürmenin yolu olmuyordu. true: varış geri alındı */
function varisGeriAl() {
  const e = watchId == null && EV.find(x => x.uz && x.t === 'var' && x.k === last()),
    g = e && Date.now() - e.ts < 900000 ? cikisAnlik(120000) : null;
  if (!g || !R.length || hav(g.ll, R[R.length - 1]) < 300) return false;
  EV = EV.filter(x => x !== e);
  IT = IT.filter(i => i.key !== e.k + 'var');
  gecilen.delete(e.k);
  CS.varisT = 0;
  store.del('it_arsiv');
  arsivUygula();
  saveProg();
  return true;
}
// Aynı güzergahta yeni intikal: önceki ilerleme silinir, ekran ve not baştan kurulur
function intikalYeniden() {
  gcBak(1); // öncekinin raporu Geçmiş intikaller'de kalır (205)
  // nota önceki intikal için elle yazılan olay tarihi yenisine taşınmaz (v259)
  const tk = yon === 'G' ? 'tG' : 'tD';
  if (CFG && CFG.n && CFG.n[tk]) {
    if (!NB.bekleyen) NB.taban = nbKopya(CFG.n);
    CFG.n[tk] = '';
    if (CFG.sb) CFG.sb[tk] = '';
    nbDegisti();
  }
  konakPlanSil(1); // biten intikalin gecesi yeniden sayılmaz (252)
  intikalSifirla([yon]);
  // biten notun elle düzeltilmiş metni ve "Tamamlayıcı Not" sırası yeni intikale taşınmaz (v259)
  nbKutuSifirla();
  store.set('it_tn2_' + yon, 0);
  saveProg();
  arsivUygula();
  RC.hat = '';
  RC.ikon = [];
  render(true);
  try {
    nbTazele();
  } catch (_) {}
}
// Asistanın öneri satırını hemen tazeler (takip başlayınca/durunca 20 sn beklemesin)
function oneriTazele() {
  try {
    if (typeof onerCiz === 'function') onerCiz();
  } catch (_) {}
}
// İntikal takibini başlatır ya da durdurur (düğme, açılışta sürdürme, devralma). sec.elle: kullanıcı "Yola çık"a bastı
async function startStop(sec) {
  if (CFG && CFG.c && !hesapVar() && watchId == null) {
    hesapAc();
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  // güzergah yok (155): önce nereye gidileceği seçilir
  if (watchId == null && PTS.length < 2 && !GZ.bekleyen) {
    store.set('it_takip', 0);
    if (sec && sec.elle) yolaCik();
    return;
  }
  // açılışta (730 basla) yarım kalan takip: bitmiş ya da bayat intikalde kendiliğinden başlatma
  const acilis = RC.ilk === 1 && watchId == null;
  if (acilis && !takipSurdurulsunMu()) {
    store.set('it_takip', 0);
    if (!varisVar()) toast('Önceki takip uzun süredir durmuştu; kendiliğinden başlatılmadı.');
    return;
  }
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    sesUyut(1500);
  } catch (e) {}
  sesAc();
  if (watchId == null) ekranVideosu(true); // dokunuş sırasında (391)
  if (watchId != null) {
    // varışta park edip hemen durdurdu: 370 bunu "tamamlandı" sayar; varış saati de yazılır (devirde yazılmaz: intikal öbür telefonda sürer)
    if (!CS.devir && !varisVar() && gecilen.has(0) && prog > 0 && CUM[CUM.length - 1] - prog < yakinM()) varisYaz(syVaris());
    yayinSon();
    konumBirak(watchId);
    watchId = null;
    CS.varisT = 0;
    CS.devralBak = 0;
    CS.yanYol = false;
    store.set('it_takip', 0);
    baslatDugmeYaz(false);
    $('gps').className = 'dot';
    ekranAcikTut();
    oneriTazele();
    kbBak(); // "Konum paylaşımı bitti" iletisi hemen: telefon bundan sonra kilitlenebilir (486)
    /* panel hemen takip dışı hâline döner: son hız ("HIZ 93 km/sa") ve "Geçildi" / "Mola ver" düğmeleri kalmaz (R5 C1.8).
       Açılışta (basla) durdurulduysa basla zaten baştan çizer */
    speed = null;
    if (RC.ilk !== 1)
      try {
        render(false);
      } catch (_) {}
    return;
  }
  if (!navigator.geolocation) {
    toast('Bu cihazda konum yok');
    return;
  }
  // önce güzergahın son hâli (150): aşağıdaki sorular ve YÇN ona göredir
  let hangisi = 'yok'; // bekleyen yeni intikal ('yeni') ya da yarım kalan ('eski')
  if (sec && sec.elle) {
    if (CIKIS.hazir) return;
    CIKIS.hazir = 1;
    const gec = UC.acik && UC.ne; // "Yola çıktınız mı?" açık (395): araç çoktan yola çıkmış
    let topluyor; // ama toplanma yerinde bekliyorsa hareket şimdidir
    ekranAcikTut(); // dokunuşun süresi geçmeden: aşağıdaki okumalar uzun sürebilir (391)
    try {
      await gzTaze();
      if (GZ.bekleyen && !sec.bu) hangisi = await gzBekleyenAl(); // sec.bu: yeni intikal beklerken bu intikalin dönüşü seçildi (560 yolaCik)
      topluyor = !!gec && (await ucToplandi());
    } finally {
      CIKIS.hazir = 0;
    }
    if (watchId != null) return;
    if (!hangisi) return toast('Yeni intikalin güzergahı yüklenemedi. Yeniden "Yola çık"a basın.');
    if (PTS.length < 2) return yolaCik(); // bu arada başka telefonda silinmiş (155)
    if (gec && hangisi === 'yok') Object.assign(sec, { gec: !topluyor, yeni: gec.yeni });
  }
  if (!acilis) varisGeriAl();
  // biten intikalin üstüne aynı güzergahta yeni intikal: önceki ilerleme temizlenmeden başlatılırsa hiçbir şey işlemez (R2-08)
  if (!acilis && (varisVar() || arsivMi())) {
    if (
      !(await onay(
        'Önceki intikal tamamlanmış',
        'Aynı güzergahta yeni intikal başlatılsın mı? Önceki intikalin ilerlemesi ve bilgi notu maddeleri silinir.',
        { evet: 'Yeniden başlat', tehlike: true }
      ))
    )
      return;
    if (watchId != null) return;
    intikalYeniden();
  } else if (sec && sec.yeni && gecilen.size)
    intikalYeniden(); // yarım kalandan sonra çıkıştan yeniden ayrılınmış (395)
  else if (!acilis && hangisi !== 'eski' && yarimEski()) {
    const t = new Date(yarimEski());
    if (
      await onay(
        'Önceki intikal yarım kalmış',
        'Son kayıt ' +
          t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) +
          ' saat ' +
          hm(t) +
          '. Yeni intikalde YÇN bulunduğunuz yer olur; önceki geçiş saatleri ve bilgi notu maddeleri silinir.',
        { evet: 'Yeni intikal', hayir: 'Öncekini sürdür' }
      )
    ) {
      if (watchId != null) return;
      intikalYeniden();
    }
    if (watchId != null) return;
  }
  simKapat();
  // yoldaki konvoy sorulmadan başkasından alınmaz; YÇN bulunulan yerdir: hazır güzergahın çıkışı başka yerdeyse önce buraya alınır (392)
  if (!acilis) {
    if (CIKIS.hazir) return; // konum beklenirken ikinci dokunuş
    CIKIS.hazir = 2; // başka telefondan gelen silme artık beklenir (155)
    try {
      const d = sec && sec.elle ? await devralSor() : 'yok';
      if (d === 'vazgec') return;
      if (d === 'yok') {
        if (sec && sec.elle) molaOnceSil(); // önceki denemeden kalan mola (252)
        if (sec && sec.gec)
          CS.cikisBak = CS.cikisDog = CS.cikisEski = 0; // çoktan yola çıkılmış: plandaki çıkış doğrudur (395)
        else await cikisHazirla(sec && sec.k, sec && sec.eski);
      }
    } catch (_) {
    } finally {
      CIKIS.hazir = 0;
    }
    if (watchId != null || PTS.length < 2) return;
  }
  HZT = hizSurdur(GM.H, 0, rotaYonF);
  CS.konumVar = 0;
  watchId = konumIzle(onFix, onErr, 0, rotaYonF, HZT);
  /* başlangıç damgası, görülen en büyük damgadan büyük tutulur ve ilk yayından önce kanaldaki son yayına göre düzeltilir
     (090 basTTazele): saati geri olan ya da kanalı hiç izlememiş telefon da devralabilir (R3-06). Açılışta sürdürülen takip
     eski damgasını korur: uygulama kapalıyken başka telefon devraldıysa takibi geri almaz, ilk okumada bırakır */
  const eskiBasT = +store.get('it_basT') || 0;
  CS.basT = acilis && eskiBasT ? eskiBasT : Math.max(Date.now(), (CS.sbGor || 0) + 1);
  store.set('it_basT', CS.basT);
  CS.basTOku = acilis ? acilisOku() : basTTazele();
  setTimeout(gpsDurum, 100);
  if (CS.es || CS.izle) izlemeDurdur();
  izleIzYaz(0);
  if (!acilis) {
    // izlerken yalnız görüntüde geçilmiş sayılan nokta (380) olayıyla birlikte yeniden yazılır: takip devralınınca notta eksik kalıyordu (v260)
    gecilen = new Set([...gecilen].filter(k => EV.some(e => e.k === k && e.t !== 'mx')));
  }
  setTimeout(syIzOku, 1500); // uygulama kapalıyken geçen süre: saatler, yazılmamış konaklama (393)
  store.set('it_takip', 1);
  // harita önceden kaydırılmış olsa da yola çıkınca aracı izler (v255'e dek "Araca dön"e basılana kadar bakılan yerde kalıyordu)
  follow = true;
  NV.dondur = false;
  elle = 0;
  takipYaz();
  ILK = true;
  Object.assign(SY, { t: 0, sonra: 0, hata: 0, yan: 0, uz: 0 });
  // süren duruşun başlangıcı uygulama kapanıp açılınca yitmez: mola geç yazılıyor ya da hiç yazılmıyordu (v259; 450 AM.l)
  const sonK = store.get('it_son_' + yon);
  if (sonK && sonK.d && sonK.iid === intikalKimlik() && Date.now() - sonK.t < 12 * 3600e3) {
    AM.l = [sonK.d[0], sonK.d[1]];
    AM.t = sonK.d[2];
  }
  if (!acilis && !gecilen.size) {
    konakPlanSil(); // gidişin gecesi dönüşe kalmaz (252)
    syBicimSil(); // yeni intikal (dönüş de): çizgi noktaların arasındaki olağan yola döner (393)
    sesNoktaSil(); // aynı gün ikinci intikalde noktalar yeniden söylenir (160)
  }
  if (!acilis) onIzKat(CS.alindi); // basılmadan önce gidilen yol (395)
  CS.sessizIlk = acilis && gecilen.size ? 1 : 0; // her açılışta "İntikal takibi başladı" bildirimi gidiyordu (v259)
  CS.kalkHaber = 0;
  CS.ilkAday = 0;
  CS.onceki = null;
  CS.sonKabulT = 0;
  CS.hizIz = [];
  CS.varisT = 0;
  CS.anaArac = null;
  aracimSor(); // hangi araçta olduğu bilinmiyorsa bir kez sorulur (531)
  setTimeout(rotaArkadaTamamla, 1500); // yolun dönüşleri bilinmiyorsa alınır (050 bacakTamamla)
  baslatDugmeYaz(true);
  ekranAcikTut();
  oneriTazele();
  if (!acilis) PANEL.kucult();
  if (!acilis) ekranSozu(); // 391
}
/* Takip telefonu arka plana alınınca konum durur: son durum tam yükle (maddeler dahil), hız 0 (gidiyorsa gd: 080 hizAlani) yazılıp şifreli
   yayınlanır; intikal sürerken izleyenlere en çok 10 dakikada bir haber verilir (molada verilmez). Uygulama az önce açıldıysa (konum
   daha gelmedi) ya da intikali kimin yürüttüğüne daha bakılmadıysa (080 yayinla) eski durum yayınlanmaz: araç komutanda geri sıçrıyor,
   süren konvoy sorulmadan devralınıyordu */
function arkaPlanBildir() {
  if (CS.basTOkunuyor || CS.devralBak || CS.alindi || !lastFixT || fixGeri()) return;
  // yolda birkaç saniye bakılıp yeniden kilitlenen telefonda hız daha doğrulanmamıştır (0 görünür): bildirdiği hıza bakılır
  const yuk = durumYuku(true, { sp: 0, gd: speed > 1.5 || CS.hamHiz > 4 ? 1 : undefined });
  // sırada bekleyen yayın gitmez: sayfası kilitliyken de işleyen telefonda bunun üstüne kilitten önceki hızı yazardı
  clearTimeout(CS.yayT);
  CS.yayT = CS.yayinBekle = 0;
  CS.son = Date.now();
  sifrele(yuk)
    .then(body => Promise.all([sbKonumGonder(body, true), ntfyGonder(body, yuk, true)]))
    .catch(() => {});
  // varıştan sonra, hareketten önce ve 10 dakikada birden sık bildirim yok (R2-22, R2-05). Anı saklanır: iPhone arkada kalan uygulamayı
  // kapatır, telefona her bakıp kilitleyişte haber gidiyordu
  if (yolMola() || !gecilen.has(0) || varisVar() || Math.abs(Date.now() - (store.get('it_gizliHaber') || 0)) < 10 * 60000) return;
  store.set('it_gizliHaber', Date.now());
  CS.gizliBild = 1;
  const lp = [...gecilen].sort((x, y) => y - x)[0],
    metin =
      'Konvoy telefonunda uygulama arka plana alındı, konum gelmiyor (saat ' +
      hm(Date.now()) +
      (lp != null ? ', son geçilen nokta ' + kod(lp) : '') +
      '). Konum yalnız ekran açıkken gider; sürücü uygulamayı açsın.';
  pushGonder(metin, true);
  if (ntfyKapali()) return; // güvenli modda ntfy'ye istek gitmez (080)
  bildirimKanali()
    .then(t =>
      fetch(disAdres('bildirim') + t, {
        method: 'POST',
        keepalive: true,
        body: metin,
        headers: {
          'Title': '=?UTF-8?B?' + b64(new TextEncoder().encode('HİSAR İntikal Takip')) + '?=',
          'Tags': 'warning',
          'Priority': '3'
        }
      })
    )
    .catch(() => {});
}
/* Telefonu kilitleyen sürücüye kendi telefonunda ne yapacağı yazılır (gruba giden haber gönderenin hesabına gelmez: 090 pushGonder).
   Hareketten önce de yazılır: "Yola çık"a basıp telefonu kilitleyen, bütün yolu konumsuz gider. 10 dakikada bir sesli, arada sessizdir;
   uygulama açılınca kalkar. Bildirim izni verilmediyse hiçbir şey olmaz */
function ekranKapandi(kapandi) {
  try {
    if (!window.Notification || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
    const silent = Date.now() - (CS.ekranBildT || 0) < 10 * 60000;
    if (kapandi && !silent) CS.ekranBildT = Date.now();
    navigator.serviceWorker.ready
      .then(r =>
        kapandi
          ? r.showNotification('Konumunuz gitmiyor', {
              body: 'Konum yalnız ekran açıkken gider. Uygulamayı açın; ekran kendiliğinden kararır, kapanmaz.',
              icon: 'icon-192.png',
              badge: 'icon-192.png',
              tag: 'ekran',
              silent
            })
          : r.getNotifications({ tag: 'ekran' }).then(L => L.forEach(n => n.close()))
      )
      .catch(() => {});
  } catch (_) {}
}
// Önceki açılıştan kalan da: telefon uygulamayı arkada kapattıysa ya da sayfa yolda yenilendiyse bildirim duruyor, konum giderken "gitmiyor" diyordu
if (!document.hidden) ekranKapandi(false);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    ekranAcikTut();
    ekranKapandi(false);
  }
  if (watchId == null || !(CFG && CFG.c)) return;
  if (document.visibilityState === 'hidden') {
    clearTimeout(CS.gizliBitT);
    if (!yolMola() && !varisVar()) ekranKapandi(true);
    arkaPlanBildir();
    CS.gizli = Date.now();
    return;
  }
  kanalEski();
  if (CS.gizli) {
    CS.gizli = 0;
    /* yalnız "konum gelmiyor" haberi gönderilmişse ve üstünden 1 dakikadan çok geçtiyse eşi gönderilir; uygulama 20 saniye açık kalınca:
       telefona birkaç saniye bakıp yeniden kilitleyenin konumu başlamış sayılmaz, eşi sonraki açılışı bekler */
    if (Date.now() - (store.get('it_gizliHaber') || 0) < 60000) CS.gizliBild = 0;
    const saat = hm(Date.now());
    if (CS.gizliBild)
      CS.gizliBitT = setTimeout(() => {
        CS.gizliBild = 0;
        if (watchId != null) bildirimGonder('Konum güncellemesi yeniden başladı (saat ' + saat + ').', 3);
      }, 20000);
  }
});
// Haritadaki nokta işaretine dokunma: "geçildi" işaretini kaldırır ya da noktayı elle geçildi/varıldı yapar
async function manuel(k) {
  if (gecilen.has(k)) {
    if (!(await onay(nm(k), '"Geçildi" işareti kaldırılsın mı?', { evet: 'Kaldır', tehlike: true }))) return;
    [...gecilen].forEach(x => {
      if (x >= k) gecilen.delete(x);
    });
    EV = EV.filter(e => e.k < k || e.t === 'mx'); // molalar kalır: açık mola silinince süresi intikal bitene dek uzuyordu (v259)
    IT = IT.filter(i => !i.key || parseInt(i.key) < k);
    prog = Math.min(prog, WPD[k]);
    // geri alınan nokta hemen yeniden "geçildi" yazılmasın; takip güncel konuma sessizce yeniden oturur (R2-02)
    CS.elleGeri = CS.elleGeri || {};
    for (let x = k; x < WPD.length; x++) {
      CS.elleGeri[x] = Date.now();
      if (CS.gecSay) delete CS.gecSay[x];
    }
    CS.varisT = 0;
    if (watchId != null) ilerlemeYenidenKur();
    if (arsivMi()) {
      store.del('it_arsiv');
      arsivUygula();
    }
  } else {
    if (k === last()) {
      if (!(await onay(nm(k), 'Bitiş noktasına ulaşıldı olarak işaretlensin mi?', { evet: 'İşaretle' }))) return;
      for (let x = 0; x < k; x++)
        if (!gecilen.has(x)) {
          gecilen.add(x);
          logEv(x, 'gec');
        }
      prog = WPD[k];
      gecilen.add(k);
      varisYaz({ ts: Date.now() });
      if (watchId != null) CS.varisT = Date.now();
    } else {
      if (!(await onay(nm(k), 'Geçildi olarak işaretlensin mi? Saat şimdi olarak yazılır.', { evet: 'İşaretle' }))) return;
      for (let x = 0; x <= k; x++)
        if (!gecilen.has(x)) {
          gecilen.add(x);
          logEv(x, 'gec');
        }
      if (CS.elleGeri) for (let x = 0; x <= k; x++) delete CS.elleGeri[x];
      prog = Math.max(prog, WPD[k]);
    }
  }
  saveProg();
  render(false);
}
// Deneme kipi (menüdeki kaydırıcıyla ilerlemeyi elle sürme) aç/kapa
function simToggle() {
  if ($('simOn').checked && PTS.length < 2) {
    $('simOn').checked = false; // güzergah silindi (155): kaydırılacak yol yok
    toast('Önce bir güzergah yükleyin');
  }
  const on = $('simOn').checked;
  $('sim').disabled = !on;
  if (on) {
    if (watchId != null) startStop();
    lastFix = null;
    lastFixT = null;
    offRoute = false;
    $('sim').value = Math.round(prog / 100);
    toast('Deneme modu açık');
  }
}
function simKapat() {
  if (!$('simOn').checked) return;
  $('simOn').checked = false;
  simToggle();
}
$('sim').addEventListener('input', e => {
  const v = +e.target.value * 100,
    Y = yakinM();
  if (v < prog) {
    gecilen = new Set([...gecilen].filter(k => WPD[k] + Y < v));
    EV = EV.filter(x => (x.t === 'gec' ? gecilen.has(x.k) : WPD[x.k] - Y <= v));
    IT = IT.filter(i => !i.key || EV.some(e => e.k + e.t === i.key));
  }
  prog = v;
  speed = null;
  updateFromProg();
  render(false);
});
$('simOn').addEventListener('change', simToggle);
