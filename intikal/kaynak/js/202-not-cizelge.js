// ===== İntikal çizelgesi (v267) =====
/* Yola çıkmadan "İntikal raporu" neredeyse boş bir kâğıttı ("Kalkış –", "Hareket edilmedi"). O zaman onun yerine yol kâğıdı hazırlanır: hangi
   noktadan ne kadar sonra geçilecek, nerede gece kalınacak, hangi araçlar gidiyor, yolda hastane ve akaryakıt nerede. Yazdırılıp araçlara
   verilir. Kilometreler çıkıştan sayılır (günlük sayaç çıkışta sıfırlanınca tutar).
   Kalkış saati uydurulmaz: çıkış bilinmiyorsa saat sütunu elle yazılsın diye boş bırakılır. Hareketten sonra aynı düğme raporu (200) açar.
   "Yola çık"a basılıp daha kalkılmadıysa yine çizelgedir: duran araçta konum birkaç metre oynar */
function cizelgeMi() {
  return PTS.length > 1 && !hareketK() && !gecilen.size && !(prog > yakinM()) && !arsivMi() && !nbBitti();
}
/* Kâğıda basılıp araçlara verilecek: eski güzergahla basılmasın. Pencere açılınca önce güzergahın sunucudaki son hâli alınır, komutanın
   telefonunda yoldaki konvoya bakılır (560), çıkış bulunulan yere gelir (392). En çok 5 saniye; çekim yoksa beklenmez */
async function cizelgeTaze() {
  if (!(CFG && CFG.c) || navigator.onLine === false) return;
  const is = async () => {
    await Promise.all([gzSonHal(), konvoyOtoSimdi()]);
    if (CS.izle && !CS.izleOk) await sbKonumOku();
    await cikisOto(true);
  };
  await Promise.race([is().catch(() => 0), new Promise(r => setTimeout(r, 5000))]);
}
// Çizelgenin dayandığı güzergah, yol ve araçlar
function cizelgeImza() {
  const top = CUM[CUM.length - 1] || 0;
  return JSON.stringify([
    yon,
    CFG && CFG.pv,
    CFG && CFG.n && CFG.n.nv,
    PTS.length,
    ROUTE && ROUTE.src,
    Math.round(top),
    Math.round(yolSuresi(0, top) / 60),
    nbKomutanlar(nbV())
  ]);
}
/* Çizelge açıkken güzergah, yolu, not ya da katılan araçlar değişti (560 anaGuzYaz, 340 nbTazele): sayfa yenisiyle hazırlanır. Önceden başka
   telefonda değiştirilen güzergahın eski hâli basılabiliyordu */
function cizelgeTazele() {
  if (!RAPOR.cizelge || !RAPOR.imza || RAPOR.z || RAPOR.imza === cizelgeImza()) return;
  RAPOR.z = setTimeout(() => {
    RAPOR.z = 0;
    if (!RAPOR.imza || RAPOR.imza === cizelgeImza()) return;
    if (!$('raporPay').disabled) toast('Güzergah ya da araçlar değişti; çizelge yenileniyor');
    raporHazirla();
  }, 400);
}
// Çizelgenin verisi; toplanırken güzergah değiştiyse baştan toplanır. Pencere kapandıysa null
async function cizelgeSon(surer) {
  let v = null;
  for (let n = 0; n < 3; n++) {
    await raporYolBekle(surer);
    if (!surer()) return null;
    const imza = cizelgeImza();
    v = await cizelgeVeri();
    if (!surer()) return null;
    RAPOR.imza = imza;
    if (imza === cizelgeImza()) break;
  }
  return v;
}
// Belgenin adı duruma göre: "Tümü"ndeki satır, ana ekrandaki kutu ve arama (560 menuKurallar, 562 evIsYaz)
function raporAdYaz() {
  const c = cizelgeMi();
  MENU_AD.bRapor = c ? 'İntikal çizelgesi' : 'İntikal raporu';
  yaz($('bRapor').querySelector('.satir-ad'), MENU_AD.bRapor);
  // anaRapor: kapalı intikalde ve örnek sürüşte aynı kutu (564)
  document.querySelectorAll('.ev-is[data-is="rapor"] > span, #anaRapor > span').forEach(e => yaz(e, c ? 'Çizelge' : 'Rapor'));
}
// Planlanan çıkış: çıkışta konaklanıyorsa girilen kalkış (252), yoksa notta elle yazılan olay tarihi. Bilinmiyorsa ya da geçtiyse 0
function cizelgeCikis() {
  const t = cikisKalkis() || dtgCoz(yon === 'G' ? N().tG : N().tD) || 0;
  return t > Date.now() - 2 * 3600e3 ? t : 0;
}
// Güzergahın numaralı yolları, geçiliş sırasıyla ("O-5 · D565"); 5 km'den az gidileni yazılmaz. Dönüşleri bilinmeyen yolda boş
function cizelgeYollar() {
  const top = CUM[CUM.length - 1],
    U = new Map(),
    L = ygRota();
  if (!L.length || !ygBilinir(0, top)) return '';
  L.forEach((x, i) => {
    const n = (/^(O-\d+|D\d+)/.exec(yolNo(x.yol)) || [])[0];
    if (n) U.set(n, (U.get(n) || 0) + (i + 1 < L.length ? L[i + 1].d : top) - x.d);
  });
  return [...U]
    .filter(x => x[1] >= 5000)
    .map(x => x[0])
    .join(' · ');
}
/* Yoldaki yerlerden en çok `en` tanesi, yol boyunca dağılarak: yol o kadar parçaya bölünür, her parçadan puanı en yüksek olan alınır (listenin
   başı alınsa hepsi ilk ilçede çıkıyordu) */
function cizelgeSec(L, en, puan) {
  if (L.length <= en) return L;
  const top = CUM[CUM.length - 1],
    P = [];
  L.forEach(p => {
    const i = Math.min(en - 1, Math.floor((p.d / top) * en));
    if (!P[i] || puan(p) > puan(P[i])) P[i] = p;
  });
  return P.filter(Boolean);
}
// Sütununa sığmayan yerin adı: başlıkta zaten yazan tür ("… Hastanesi", "Dinlenme tesisi · …") düşer
function cizelgeYerAdi(t, w) {
  const g = (BLG.g = BLG.g || document.createElement('canvas').getContext('2d'));
  g.font = '600 18px ' + TV.F;
  return g.measureText(t).width <= w ? t : t.replace(/^Dinlenme tesisi · | (Hastanesi|Dinlenme Tesis(i|leri))$/gi, '');
}
// Yol üstündeki hastaneler, akaryakıt istasyonları, dinlenme tesisleri: [{ad, L, puan}]; 8 saniyede okunamayan yazılmaz
async function cizelgeYerler() {
  const al = async (ad_, turler, puan) => {
      const L = await yolYerleri({ G: R, C: CUM, oto: yolOtoMu }, 0, turler);
      return { ad: ad_, L, puan, eksik: L.eksik };
    },
    is = [
      // kaza ve hastalıkta gidilecek yer: devlet, şehir ve üniversite hastaneleri özel hastaneden önce
      al('Hastane', ['hospital'], p => (/devlet|şehir|eğitim|araştırma|üniversite|tıp fak|asker/i.test(p.ad || '') ? 2 : 1)),
      al('Akaryakıt', ['fuel'], p => (p.marka ? 2 : 1)),
      al('Dinlenme yeri', ['services', 'rest_area'], p => (p.ad ? 2 : 1))
    ];
  const Y = await Promise.all(is.map(p => Promise.race([p.catch(() => null), new Promise(r => setTimeout(r, 8000))])));
  Y.forEach(y => y && (y.L = y.L.filter(p => /[a-zçğıöşü]{2}/i.test(poiAd(p))))); // adı yalnız bir kod olan ("O178") kâğıtta işe yaramaz
  return Y.filter(y => y && y.L.length);
}
// Çizelgede yazılacaklar. Yol hesaplanmadıysa (noktalar arası düz çizgi) uzaklık ve süre yazılmaz
async function cizelgeVeri() {
  const yol = ROUTE.src === 'yol',
    top = CUM[CUM.length - 1],
    t0 = cizelgeCikis(),
    ks = konakPlanSaat(),
    V = nbV(),
    U = intikalUclar(ORD.map(i => PTS[i]));
  // t: son kalkış anı (çıkış ya da gecenin sabahı), g: oraya dek süren sürüş; kalkış saati girilmemiş gecenin sonrası bilinmez
  let t = t0,
    g = 0,
    once = t0;
  const N_ = ORD.map((_, k) => {
    const s = yolSuresi(0, WPD[k]) * 1000,
      var_ = t ? t + s - g : 0,
      ll = noktaYeri(k),
      kon = konakNoktasi(k);
    if (kon) {
      t = !ks ? 0 : var_ ? konakOneri(var_) : new Date().setHours(ks[0], ks[1], 0, 0);
      g = s;
    }
    const gun = t0 && var_ && yol && gunFarki(var_, once) ? gunKisa(var_) : ''; // gün değişince saatin altında yazar
    if (var_) once = var_;
    return {
      kod: kod(k),
      ad: ad(k),
      alt: [bir(k), kon ? 'Gece burada kalınır' + (ks ? ', kalkış ' + CFG.n.ks : '') : mola(k) ? 'Mola' : ''].filter(Boolean).join(' · '),
      mgrs: mgrsDen(ll[0], ll[1], 4),
      ara: yol && k ? (Math.round(WPD[k] / 100) - Math.round(WPD[k - 1] / 100)) / 10 : null,
      top: yol ? Math.round(WPD[k] / 100) / 10 : null,
      sure: yol && k ? sureY(s / 1000) : '',
      saat: var_ && (yol || !k) ? hm(var_) : '',
      gun,
      t: var_
    };
  });
  const gece = ORD.map((_, k) => k).filter(konakNoktasi),
    K = nbKomutanlar(V), // ilki konvoy komutanının aracı: yazılmadıysa yerine öbür aracın komutanı konmaz
    A = K.filter(a => a.plaka || a.tip || a.kom || a.tel),
    p = nbPer(V),
    per = p.kat
      ? [
          [p.sb, 'subay'],
          [p.asb, 'astsubay'],
          [p.uzm, 'uzman çavuş'],
          [p.er, 'er']
        ]
          .filter(x => +x[0])
          .map(x => +x[0] + ' ' + x[1])
          .join(', ') +
        ' · toplam ' +
        p.toplam
      : p.toplam
        ? p.toplam + ' personel'
        : '';
  return {
    bas: U.join(' → '),
    t0,
    yol,
    kutu: [
      ['Uzaklık', yol ? kmYaz(top) : ''],
      ['Sürüş süresi', yol ? sureY(yolSuresi(0, top)) : ''],
      ['Çıkış', t0 ? saatTarih(t0, 0) : ''],
      ['Varış (tahmini)', t0 && yol && N_[last()].t ? saatTarih(N_[last()].t, 0) : '']
    ],
    bilgi: [
      ['İzlenecek yol', yol ? cizelgeYollar() : ''],
      ['Gece', gece.map(k => ad(k) + (ks ? ', kalkış ' + CFG.n.ks : '')).join(' · ')],
      ['Konvoy komutanı', K[0].kom ? K[0].kom + (K[0].tel ? ' · ' + K[0].tel : '') : ''],
      ['Personel', per]
    ].filter(x => x[1]),
    N: N_,
    dip: N_.some(p => p.saat) && ORD.some((_, k) => mola(k) && !konakNoktasi(k)) ? ' · Saatlere mola süresi eklenmedi' : '',
    A: A.length > 1 || (A.length && (A[0].plaka || A[0].tip)) ? A : [],
    Y: yol ? await cizelgeYerler() : []
  };
}
/* Çizelge sığdığı sürece tek sayfadır (araca verilen kâğıt): satırlar önce rahat, sığmazsa sıkı dizilir; yine sığmıyorsa harita (yer kalmadıysa
   yoldaki yerler de) ikinci sayfaya geçer. alt: haritanın altlığı (yoksa düz zemin ve yer adları) */
function cizelgeCiz(v, alt) {
  if (v.sik == null)
    v.sik =
      [0, 1].find(x => {
        const L = cizelgeSayfa({ ...v, sik: x }, null);
        tuvalBirak(L);
        return L.length < 2;
      }) || 0;
  return cizelgeSayfa(v, alt);
}
function cizelgeSayfa(v, alt) {
  const { M } = BLG,
    b = belgeKur(
      'İNTİKAL ÇİZELGESİ',
      [(CFG && CFG.u) || '', yon === 'G' ? 'Gidiş' : 'Dönüş', v.t0 ? gunUzun(v.t0) : ''].filter(Boolean).join(' · '),
      v.bas,
      v.sik ? 150 : 170
    ),
    { SON } = b,
    n = v.N.length;
  b.kutular(v.kutu);
  b.bilgi(v.bilgi);
  if (!v.yol) b.yolYok('Yol hesaplanamadı: uzaklık ve süreler yazılmadı.');
  b.tablo(
    [
      ['Nokta', 112],
      ['Yer', 340],
      ['MGRS', 214],
      ['Ara km', 88, 1],
      ['Toplam km', 126, 1],
      ['Sürüş', 128, 1],
      ['Saat', 112, 1]
    ],
    v.N.map((p, k) => ({
      H: [
        [p.kod, { k: 800, r: !k ? '#1f7a4c' : k === n - 1 ? '#c5303a' : BLG.laci }],
        [p.ad, { k: 700 }],
        [p.mgrs, { b: 20 }],
        [p.ara == null ? '' : ondalik(p.ara)],
        [p.top == null ? '' : ondalik(p.top), { k: 800 }],
        [p.sure],
        [p.saat, { k: 800 }]
      ],
      alt: p.alt,
      sag: p.gun
    })),
    n > 24 ? 34 : n > 14 || v.sik ? 40 : 48
  );
  if (v.A.length) {
    b.yer(78 + 40 * Math.min(3, v.A.length));
    b.bolum('Araçlar');
    b.tablo(
      [
        ['Sıra', 80],
        ['Araç', 230],
        ['Plaka', 220],
        ['Araç komutanı', 370],
        ['Telefon', 220]
      ],
      v.A.map((a, i) => ({ H: [[i + 1 + '.'], [a.tip], [a.plaka, { k: 800 }], [a.kom], [a.tel]] })),
      v.sik ? 35 : 40
    );
  }
  let d = cizelgeDizilis(v, SON - b.Y);
  if (!d) {
    const y = cizelgeDizilis(v, SON - b.Y, 1); // yalnız yerler
    if (y) cizelgeYerYaz(b, y, v);
    b.sayfa();
    d = y ? { L: [], harita: [0, 0, BLG.W - 2 * M, SON - b.Y] } : cizelgeDizilis(v, SON - b.Y);
  }
  const y0 = b.Y,
    [x, y, w, h] = d.harita;
  cizelgeYerYaz(b, d, v);
  b.harita(M + x, y0 + y, w, h, alt, 1);
  return b.bitir('Düzenlendi: ' + gunUzun(Date.now()) + ' ' + hm(Date.now()) + v.dip);
}
// "Yol üstünde": türler yan yana sütunlarda ya da (d.yan) alt alta
function cizelgeYerYaz(b, d, v) {
  if (!d.L.length) return;
  b.bolum('Yol üstünde' + (v.Y.some(y => y.eksik) ? ' (telefonda kayıtlı olanlar)' : ''));
  d.L.forEach((y, i) => {
    const x = BLG.M + (d.yan ? 0 : i * (d.w + 28));
    b.yazi(y.ad, x, b.Y + 20, 20, 700, BLG.soluk);
    b.yazi('km', x + d.w, b.Y + 20, 20, 700, BLG.soluk, { h: 'right' });
    b.cizgi(x, b.Y + 30, x + d.w, b.Y + 30, 1.5, BLG.hat);
    y.L.forEach((p, j) => {
      const yy = b.Y + 56 + j * 31;
      b.yazi(cizelgeYerAdi(poiAd(p), d.w - 60), x, yy, 21, 600, BLG.koyu, { w: d.w - 60, en: 17 });
      b.yazi(String(Math.round(p.d / 1000)), x + d.w, yy, 21, 800, BLG.koyu, { h: 'right' });
    });
    if (d.yan) b.Y += 46 + y.L.length * 31 + 12;
  });
}
/* Yoldaki yerler ve haritanın kalan yere (h px) dizilişi: yerler yan yana üç sütun, harita altta; ya da yerler solda alt alta, harita sağda (kuzeye
   güneye uzanan yol geniş ve basık haritada küçücük kalıyordu). Güzergahın en büyük göründüğü, yerlerin en çok yazıldığı seçilir.
   Dönen: {L, w, yan, harita: [x, y, w, h]}; hiçbiri sığmıyorsa null. haritasiz: yalnız yerler sığsın yeter */
function cizelgeDizilis(v, h, haritasiz) {
  const D = [];
  for (const en of v.Y.length ? [6, 5, 4, 3] : [0]) {
    const L = v.Y.map(y => ({ ad: y.ad, L: cizelgeSec(y.L, en, y.puan) })),
      G = BLG.W - 2 * BLG.M,
      ust = L.length ? 102 + Math.max(...L.map(y => y.L.length)) * 31 : 0,
      sol = L.reduce((a, y) => a + 58 + y.L.length * 31, 40);
    if (haritasiz) {
      if (L.length && h >= ust) return { L, w: (G - 28 * (L.length - 1)) / L.length };
      continue;
    }
    if (h - ust >= 300) D.push({ en, L, w: (G - 28 * (L.length - 1)) / L.length, harita: [0, ust, G, h - ust] });
    if (L.length && h >= Math.max(400, sol)) D.push({ en, L, yan: 1, w: 530, harita: [560, 6, G - 560, h - 6] });
  }
  D.forEach(d => (d.puan = belgeCerceve(d.harita[2], d.harita[3], 1).z + d.en * 0.2));
  return D.sort((a, b) => b.puan - a.puan)[0] || null;
}
