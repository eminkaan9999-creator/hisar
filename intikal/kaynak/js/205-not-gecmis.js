// ===== Bilgi notu · geçmiş intikaller (v268) =====
/* Biten ya da yolda bırakılan her intikalin raporu telefonda kendiliğinden saklanır, "Tümü" → "Geçmiş intikaller"de tarihiyle durur; düğme, ayar, soru
   yoktur. Önceden rapor yalnız son intikalindi: yeni güzergah kurulunca, güzergah silinince ya da dönüşe çıkılınca öncekininki bir daha alınamıyordu.
   · Ne zaman (gcBak): intikal bitince ya da yolda durdurulunca 20 saniye içinde, uygulama arkaya geçerken ve ilerlemeyi silen her işten hemen önce:
     güzergahı silme (155), yeni intikal (390), sıfırlama ve yön (402), plan (420), başka telefondan gelen güzergah (150), izlenen konvoyun yeni
     intikali (090). İlerlemeyi silen yeni bir iş eklenirse o da önce gcBak(1) çağırır.
   · Ne (gcKayit): raporun verisi (200 raporKaydi), haritası (seyreltilmiş yol, noktalar, aracın yeri) ve bilgi notu; ≈10 KB. Rapor açılınca o günkü
     kâğıtla (201) yeniden çizilir. Aynı intikalin düzelen saati, doldurulan notu, sürdürülen yolu aynı kayda işlenir (gcAyniMi).
   · Kimin: kayıt o an girilmiş hesabındır (c). Aynı telefona başka hesapla girilince görünmez, hesap yeniden girince yerindedir. Sunucuya gitmez.
   · Nerede: IndexedDB 'hisar-gecmis' → 'kayit' (bütünü), 'liste' (satırda yazanlar). Depoya yazılana dek it_gcBek'te de durur: plan uygulanınca sayfa
     bir saniyede yenileniyor. it_gecmis_<yön>: o yönde son yazılan kaydın izi; it_gcVar: telefonda kaydı olan hesaplar ("Tümü"nde satır ona göre çıkar) */
const GC = { db: null, acP: null, yok: false, bek: store.get('it_gcBek') || [], L: null, ham: '', is: Promise.resolve(), bag: false },
  GC_ENAZ = 2000, // m; bundan kısa yol intikal sayılmaz (avluda yer değiştirme)
  GC_SINIR = 400, // hesap başına saklanan en çok intikal; en eskisi gider
  GC_SATIR = ['id', 'c', 'y', 'uc', 't0', 'bit', 'vr', 'bitti', 'izl', 'gid', 'sure'];
const gcHesap = () => (store.get('it_hesap') || {}).c || '',
  gcVar = c => (store.get('it_gcVar') || []).includes(c || gcHesap()),
  gcVarYaz = (c, var_) =>
    gcVar(c) !== var_ && store.set('it_gcVar', (store.get('it_gcVar') || []).filter(x => x !== c).concat(var_ ? c : [])),
  gcSatir = K => Object.fromEntries(GC_SATIR.map(k => [k, K[k]]));

// Depoyu açar; açılamazsa (gizli sekme, eski tarayıcı) null: son beş kayıt it_gcBek'te durur
function gcDepo() {
  if (GC.db || GC.yok || typeof indexedDB === 'undefined') return Promise.resolve(GC.db);
  if (!GC.acP)
    GC.acP = new Promise(ok => {
      const yok = () => {
        GC.yok = true;
        ok(null);
      };
      let r;
      try {
        r = indexedDB.open('hisar-gecmis', 1);
      } catch (_) {
        return yok();
      }
      r.onupgradeneeded = () => ['kayit', 'liste'].forEach(a => r.result.createObjectStore(a, { keyPath: 'id' }));
      r.onsuccess = () => {
        const db = (GC.db = r.result);
        db.onclose = () => (GC.db = GC.acP = null); // iPhone arka planda bağlantıyı düşürebilir
        db.onversionchange = () => {
          db.close();
          GC.db = GC.acP = null;
        };
        ok(db);
      };
      r.onerror = r.onblocked = yok;
    });
  return GC.acP;
}
// Depoda tek işlem: is(kayit, liste) bir istek döndürürse sonucu; yapılamadıysa undefined
async function gcIs(kip, is) {
  for (let i = 0; i < 2; i++) {
    const db = await gcDepo();
    if (!db) return;
    try {
      return await new Promise((ok, red) => {
        const tx = db.transaction(['kayit', 'liste'], kip),
          r = is(tx.objectStore('kayit'), tx.objectStore('liste'));
        tx.oncomplete = () => ok((r && r.result) || null);
        tx.onerror = tx.onabort = () => red(tx.error);
      });
    } catch (_) {
      GC.db = GC.acP = null; // bağlantı düşmüş: bir kez yeniden açılıp denenir
    }
  }
}
// Depo işleri sırayla yürür: yarım kaydın yazılması, sonradan gelen bütününün üstüne düşmesin
const gcSirada = is => (GC.is = GC.is.then(is).catch(() => {}));

/* Ekrandaki intikal kayda değer mi: { bitti, izl } ya da null. Yolda durdurulan da yazılır ("Yarım kaldı"). İzlenen konvoydan konum gelmiyorsa yolunu
   tamamlamış olabilir: yarım kaldı denmez, 6 saat sonra "varışı görülmedi" diye yazılır (izl). İlerlemesi silinen intikal (siliniyor) her durumda
   yazılır: konvoy yeni intikale başlamış ya da kullanıcı yolda sıfırlamıştır */
function gcHal(siliniyor) {
  if (PTS.length < 2 || R.length < 2 || $('simOn').checked || !hareketK()) return null;
  const bitti = !!varisAni() || arsivMi(),
    durdu = bitti || siliniyor ? 1 : durduT(),
    izl = !bitti && !!(CS.izle || CS.izleIz) && !CS.uzakSon;
  return durdu && (bitti || siliniyor || !izl || Date.now() - durdu > 6 * 3600e3) ? { bitti, izl } : null;
}
// Ekrandaki intikalin kaydı; kayda değmiyorsa null
function gcKayit(siliniyor) {
  const h = gcHal(siliniyor),
    K = h && raporKaydi(siliniyor);
  if (!K || !(K.gid >= GC_ENAZ)) return null;
  const V = gorselYol(),
    kose = L.latLngBounds(R),
    tol = Math.max(5, hav([kose.getSouth(), kose.getWest()], [kose.getNorth(), kose.getEast()]) / 4000),
    yaz_ = P => cizgiYaz(cizgiSade(P, tol)),
    ll5 = ll => [+(+ll[0]).toFixed(5), +(+ll[1]).toFixed(5)];
  K.M.forEach(m => (m.bit = m.bit || K.bit)); // durdurulduğunda süren mola orada biter
  K.c = gcHesap();
  K.izl = h.izl;
  K.H = {
    g: yaz_(V.gec),
    k: yaz_(V.kalan),
    N: V.N.map(n => [...ll5(n.ll), n.s]),
    on: V.on,
    a: ll5(h.bitti ? pointAt(prog) : V.arac), // araç sonradan başka yere gitmiş olabilir
    yon: Math.round(V.yon),
    tip: V.tip
  };
  K.not = notMetni();
  // varıştaki hava nota sonradan gelebilir; saatler sonra yeniden yazılan notta ise yoktur
  K.hv = /°C/.test(K.not) ? 1 : 0;
  K.i = notOzet(JSON.stringify([EV, IT, CFG.n, PTS, K.bitti, K.izl, K.vr, Math.round(K.gid / 1000), K.oh]));
  return K;
}
// Son yazılan kayıt bu intikalin mi: aynı güzergahta, o kaydın sonundan önce çıkılmış
const gcAyniMi = (m, t0) => (m.iid === gzIid() ? t0 <= m.bit : (!m.iid || !gzIid()) && Math.abs(t0 - m.t0) < 600000);
// Biten ya da durdurulan intikali kaydeder; değişen bir şey yoksa dokunmaz. siliniyor: ilerleme birazdan silinecek
function gcBak(siliniyor) {
  try {
    if (!gcHal(siliniyor)) return;
    const ham = notOzet(
      JSON.stringify([yon, EV, IT, CFG.n, PTS, Math.round(prog / 100), TR.l.length, arsivMi(), CS.uzakSon, HAVA && HAVA.t, gcHesap()])
    );
    if (ham === GC.ham) return;
    const K = gcKayit(siliniyor);
    if (!K) return;
    GC.ham = ham;
    const anah = 'it_gecmis_' + yon,
      m = store.get(anah),
      ayni = !!m && gcAyniMi(m, K.t0);
    // başka hesabın kaydettiği ya da kullanıcının sildiği intikal yeniden yazılmaz (silindikten sonra sürdüyse yazılır)
    if (ayni && (m.c !== K.c || (m.sil ? K.gid < m.gid + GC_ENAZ : m.i === K.i && m.hv >= K.hv))) return;
    // sonu bilinen (vardı, durduruldu) intikal, izleme kapanıp yeniden açılınca "varışı görülmedi"ye dönmez
    if (ayni && K.izl && !m.izl && K.gid < m.gid + GC_ENAZ) return;
    K.id = ayni ? m.id : K.t0.toString(36) + Math.random().toString(36).slice(2, 6);
    GC.bek = GC.bek
      .filter(x => x.id !== K.id)
      .concat(K)
      .slice(-5);
    store.set('it_gcBek', GC.bek);
    store.set(anah, { id: K.id, iid: gzIid(), t0: K.t0, bit: K.bit, gid: K.gid, c: K.c, i: K.i, hv: K.hv, izl: K.izl ? 1 : 0 });
    gcVarYaz(K.c, true);
    gcSirada(gcYaz);
  } catch (_) {}
}
setInterval(() => !document.hidden && gcBak(), 20000);
document.addEventListener('visibilitychange', () => document.hidden && gcBak());
// önceki açılışta depoya yazılamadan kalan kayıtlar
setTimeout(() => gcSirada(gcYaz), 4000);
// İzlenen konvoyun yayını başka bir intikalin mi: öbür yön ya da aynı yönde yeni hareket (090)
function gcYeniMi(o) {
  const hrk = L_ => (L_ || []).find(e => e.k === 0 && e.t === 'gec'),
    a = hrk(EV),
    b = hrk(o.e);
  return o.y !== yon || (!!a && (!b || b.ts - a.ts > 600000));
}
// Silinecek ilerlemenin raporu geçmiş intikallerde duracak mı (soruda yazar): bu yönün, yoksa aynı güzergahın öbür yönünün
function gcKalir() {
  try {
    const K = gcKayit(1),
      m = store.get('it_gecmis_' + (K ? yon : yon === 'G' ? 'D' : 'G'));
    return K ? !(m && m.sil && gcAyniMi(m, K.t0)) : !!m && !m.sil && m.iid === gzIid();
  } catch (_) {
    return false;
  }
}
// Bekleyen kayıtları depoya yazar, sınırı aşan en eskileri siler
async function gcYaz() {
  for (const K of GC.bek.slice()) {
    if ((await gcIs('readwrite', (k, l) => (k.put(K), l.put(gcSatir(K))))) === undefined) break;
    GC.bek = GC.bek.filter(x => x !== K);
    if (GC.bek.length) store.set('it_gcBek', GC.bek);
    else store.del('it_gcBek');
  }
  const fazla = (await gcListe()).splice(GC_SINIR).map(x => x.id);
  if (fazla.length) await gcSilDepo(fazla);
  if (pencereAcikMi('ovGecmis')) gcCiz();
}
const gcSilDepo = K_ => gcIs('readwrite', (k, l) => K_.forEach(id => (k.delete(id), l.delete(id))));
// Reddedilen ya da sunucuda kalmayan hesabın kayıtları telefonda da kalmaz (540)
function gcHesapSil(c) {
  GC.bek = GC.bek.filter(x => x.c !== c);
  store.set('it_gcBek', GC.bek);
  gcVarYaz(c, false);
  gcSirada(async () => {
    const D = (await gcIs('readonly', (k, l) => l.getAll())) || [];
    await gcSilDepo(D.filter(x => x.c === c).map(x => x.id));
    GC.L = null;
  });
}
// Bu hesabın kayıtları, en yenisi başta; depoya yazılamayanlar da içindedir
async function gcListe() {
  const D = (await gcIs('readonly', (k, l) => l.getAll())) || [],
    bek = GC.bek.map(gcSatir),
    c = gcHesap();
  GC.L = bek
    .concat(D.filter(x => !bek.some(y => y.id === x.id)))
    .filter(x => x.c === c)
    .sort((a, b) => b.t0 - a.t0);
  gcVarYaz(c, !!GC.L.length);
  return GC.L;
}
// Listede görünenler: durdurulup yeniden sürdürülen intikal yoldayken "yarım kaldı" diye durmaz
function gcGorunen() {
  const m = store.get('it_gecmis_' + yon),
    h = m && !varisVar() && (watchId != null || konvoyCanli()) && hareketK(),
    yolda = h && gcAyniMi(m, h.ts) ? m.id : '';
  return (GC.L || []).filter(x => x.id !== yolda && x.c === gcHesap());
}

// ----- pencere -----
const gcKm = L_ => Math.round(L_.reduce((t, x) => t + x.gid, 0) / 1000).toLocaleString('tr-TR') + ' km',
  // Kayıtların ayları: [["Aralık", [kayıt…]]…]; bu yıldan öncekinde yılı da yazar
  gcAylar = L_ => {
    const A = [];
    L_.forEach(x => {
      const d = new Date(x.t0),
        buYil = d.getFullYear() === new Date().getFullYear(),
        ad = d.toLocaleDateString('tr-TR', buYil ? { month: 'long' } : { month: 'long', year: 'numeric' });
      if (!A.length || A[A.length - 1][0] !== ad) A.push([ad, []]);
      A[A.length - 1][1].push(x);
    });
    return A;
  };
// Tek satır: gün, nereden nereye, yol, saatler; sağında silme düğmesi. Dar telefonda alt satır ancak parçaların arasından bölünür
function gcSatirYaz(x) {
  const d = new Date(x.t0),
    alt = x.bitti ? [gcKm([x]), hm(x.t0) + ' – ' + saatTarih(x.bit, x.t0)] : [x.izl ? 'Varışı görülmedi' : 'Yarım kaldı', gcKm([x])];
  return (
    '<div class="satir rhb-satir"><button type="button" class="rhb-kisi" data-ac="' +
    esc(x.id) +
    '"><span class="gc-gun"><b>' +
    d.getDate() +
    '</b><small>' +
    esc(d.toLocaleDateString('tr-TR', { weekday: 'short' })) +
    '</small></span><span class="satir-govde"><span class="satir-ad">' +
    esc(x.uc) +
    '</span><span class="satir-alt">' +
    alt.map(s => '<span>' + esc(s) + '</span>').join(' · ') +
    '</span></span></button><button type="button" class="dugme-ik tehlike" data-sil="' +
    esc(x.id) +
    '" aria-label="' +
    esc(gunKisa(x.t0) + ' ' + x.uc) +
    ': sil">' +
    ik('cop') +
    '</button></div>'
  );
}
function gcCiz() {
  const L_ = gcGorunen();
  gizle($('gcDok').closest('.p-alt'), !L_.length);
  listeYaz(
    $('gcIc'),
    !GC.L
      ? '<div class="bos-durum"><span class="donen"></span><b>Okunuyor</b></div>'
      : L_.length
        ? '<div class="bolum-bas"><h3>' +
          L_.length +
          ' intikal · ' +
          gcKm(L_) +
          '</h3><button type="button" class="dugme sessiz tehlike kucuk" data-hepsi>Hepsini sil</button></div>' +
          gcAylar(L_)
            .map(
              ([ad, A], i, hep) =>
                '<div class="bolum-bas"><h3>' +
                esc(ad) +
                '</h3><span class="dipnot">' +
                (hep.length > 1 ? A.length + ' intikal · ' + gcKm(A) : '') +
                '</span></div><div class="liste">' +
                A.map(gcSatirYaz).join('') +
                '</div>'
            )
            .join('')
        : '<div class="bos-durum">' +
          ik('gecmis') +
          '<b>Kayıtlı intikal yok</b>Biten her intikal, raporuyla birlikte buraya kendiliğinden gelir.</div>'
  );
}
// "Geçmiş intikaller": satıra dokununca o intikalin raporu açılır
async function gcAc() {
  gcBak(); // az önce biten intikal de listededir
  GC.L = null;
  // liste okununca açılır; depo geç uyanırsa (iPhone) bekletmez, liste sonradan yazılır
  await Promise.race([gcSirada(gcListe).then(() => pencereAcikMi('ovGecmis') && gcCiz()), new Promise(r => setTimeout(r, 1500))]);
  menuKapat();
  const ov = pencereKur('ovGecmis', {
    baslik: 'Geçmiş intikaller',
    tur: 'tam',
    govde: '<div id="gcIc"></div>',
    alt: '<button type="button" class="dugme tam" id="gcDok">' + ik('rapor') + 'Hepsinin dökümü</button>'
  });
  if (!GC.bag) {
    GC.bag = true;
    ov.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'gcDok') raporAc(gcDokum(gcGorunen()));
      else if (b.dataset.ac) dugmeKilit(b, () => gcRapor(b.dataset.ac));
      else if (b.dataset.sil) gcSil(gcGorunen().filter(x => x.id === b.dataset.sil));
      else if ('hepsi' in b.dataset) gcSil(gcGorunen());
    });
  }
  gcCiz();
  pencereAc(ov);
}
$('bSonInt').onclick = () => gcAc();
// Kayıtları sorarak siler; silinen, hâlâ telefonda duran intikalse yeniden yazılmaz
async function gcSil(S_) {
  if (!S_.length) return;
  const tek = S_.length === 1;
  if (
    !(await onay(
      tek ? 'Bu intikalin kaydı silinsin mi?' : S_.length + ' intikalin kaydı silinsin mi?',
      (tek ? gunUzun(S_[0].t0) + ', ' + S_[0].uc + '. Raporu ve notu' : 'Hepsinin raporu ve notu') + ' bu telefondan silinir, geri gelmez.',
      { evet: tek ? 'Sil' : 'Hepsini sil', tehlike: true }
    ))
  )
    return;
  const K_ = S_.map(x => x.id);
  ['G', 'D'].forEach(y => {
    const m = store.get('it_gecmis_' + y);
    if (m && K_.includes(m.id)) store.set('it_gecmis_' + y, { ...m, sil: 1 });
  });
  GC.bek = GC.bek.filter(x => !K_.includes(x.id));
  store.set('it_gcBek', GC.bek);
  await gcSirada(async () => {
    await gcSilDepo(K_);
    await gcListe();
  });
  gcCiz();
}
// Kayıttaki haritanın çizilecek biçimi (070 gorselYol)
function gcHarita(K) {
  const H = K.H;
  return {
    gec: cizgiCoz(H.g),
    kalan: cizgiCoz(H.k),
    N: H.N.map(([e, b, s], k) => ({ ll: [e, b], s, kod: K.N[k].kod, ad: K.N[k].ad })),
    on: H.on,
    arac: H.a,
    yon: H.yon,
    tip: H.tip
  };
}
// Geçmiş intikalin raporu: özet, noktalar, molalar, harita ve notun sayfaları (200'ün penceresinde; yazdırılır, paylaşılır)
async function gcRapor(id) {
  const K = GC.bek.find(x => x.id === id) || (await gcIs('readonly', k => k.get(id)));
  if (!K) return toast('Kayıt okunamadı; kapatıp yeniden açın');
  let ek;
  raporAc({
    ad: 'İntikal raporu',
    dosya: 'Intikal Raporu ' + tarihDosya(K.t0),
    ciz(alt) {
      const S = raporSayfa(K, alt);
      ek = ek || raporNotSayfalari(K);
      return Object.assign(S.concat(ek), { F: S.F });
    }
  });
}
// Listedeki intikallerin tek belgesi: ay ay tablo, eskiden yeniye; birliğe verilen aylık intikal çizelgesi
function gcDokum(L_) {
  const S_ = L_.slice().reverse(),
    g = document.createElement('canvas').getContext('2d'),
    // sütununa sığmayan güzergah iki satıra iner
    ikiye = uc => {
      const P = uc.split(' → '),
        sigar = n => g.measureText(P.slice(0, n).join(' → ') + (n < P.length ? ' →' : '')).width < 436;
      g.font = '700 22px ' + TV.F;
      let n = P.length;
      while (n > 1 && !sigar(n)) n--;
      return [P.slice(0, n).join(' → ') + (n < P.length ? ' →' : ''), P.slice(n).join(' → ')];
    };
  return {
    ad: 'İntikal dökümü',
    dosya: 'Intikal Dokumu ' + tarihDosya(),
    ciz() {
      const b = belgeKur(
        'İNTİKAL DÖKÜMÜ',
        [(CFG && CFG.u) || '', gunAraligi(S_[0].t0, S_[S_.length - 1].t0)].filter(Boolean).join(' · '),
        S_.length + ' intikal · ' + gcKm(S_)
      );
      let no = 0;
      gcAylar(S_).forEach(([ad, A]) => {
        b.yer(170);
        b.bolum(ad + ' · ' + A.length + ' intikal · ' + gcKm(A));
        b.tablo(
          [
            ['No', 60],
            ['Güzergah', 460],
            ['Tarih', 106, true],
            ['Kalkış', 100, true],
            ['Varış', 154, true],
            ['Süre', 136, true],
            ['Yol', 104, true]
          ],
          A.map(x => {
            const [bir, iki] = ikiye(x.uc);
            return {
              H: [
                [++no + '.'],
                [bir, { k: 700 }],
                [gunKisa(x.t0)],
                [hm(x.t0)],
                [x.bitti ? saatTarih(x.bit, x.t0) : x.izl ? 'görülmedi' : 'yarım kaldı'],
                [sureYaz(x.sure)],
                [gcKm([x])]
              ],
              alt: iki && [iki, { b: 22, k: 700, r: BLG.koyu, w: 436, en: 15 }]
            };
          }),
          46
        );
      });
      return b.bitir('Döküm tarihi ' + gunUzun(Date.now()));
    }
  };
}
