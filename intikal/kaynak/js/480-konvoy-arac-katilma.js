// ===== Konvoya araç olarak katılma (tek link), ana ekrandaki araç kartı ve konvoy özeti, haritadaki araç işaretleri =====
// AR.L: konvoydaki öbür araçların son satırları (v<hesap kodu>); _d (güzergahta konum), _rel (bana göre), _dis (rota dışı),
// _kopuk (10 dk konum yok) alanlarını başka alanlar da okur.
const AR = {
  w: null,
  son: 0,
  gitT: 0,
  ly: L.layerGroup(),
  L: [],
  t: 0,
  yuk: false,
  okundu: false,
  hata: false,
  M: {},
  sec: null,
  planL: [],
  davetBekle: 0 // davetle gelenin araç penceresi, açık pencerenin kapanmasını bekliyor (aracDavetSor)
};
const AR_EK = () => MSJ_EK + 'v';
// davet linkiyle (…#arac; v271'e kadar …#a=<kod>.arac) açılan telefon araç rolüne geçer
if (/(?:^|\.)arac$/.test(KISA || CAGRI)) store.set('it_rol', 'arac');
const aracRol = () => store.get('it_rol') === 'arac';
// Kurulumun kısa kodu (izleme ve davet linkleri bununla kurulur); kısa linkle kurulmamışsa null
function kisaKod() {
  const h = store.get('it_kodham') || KISA || '';
  const m = /^([0-9a-f]{8}\.[A-Za-z0-9_-]{16,})/.exec(h);
  return m ? m[1] : null;
}
// Konvoya araç olarak katılma linkini paylaşır (290)
function aracDavet() {
  davetPaylas('konvoya araç olarak katılma', 'arac', 'aracınızın plakasını seçin');
}
// Planın araçları (plaka, komutan, telefon, tip): bilgi notundaki araç listesi; eski biçimli notta (v214 öncesi) konvoy ve
// artçı komutanı metnindeki "Plaka:" satırları
function konvoyAraclari() {
  const n = N(),
    L_ = [],
    s = x => String(x == null ? '' : x).trim();
  (Array.isArray(n.arac) ? n.arac : []).forEach(a => {
    if (a && s(a.plaka)) L_.push({ plaka: s(a.plaka), kom: s(a.kom), tel: s(a.tel), tip: s(a.tip) });
  });
  [n.kk || '', n.ak || '']
    .join('\n\n')
    .split(/\n\s*\n/)
    .forEach(b => {
      b = b.trim();
      if (!b) return;
      const pl = ((/Plaka(?:sı)?:\s*(.+)/.exec(b) || [])[1] || '').trim();
      if (pl && !L_.some(x => x.plaka === pl))
        L_.push({ plaka: pl, kom: b.split('\n')[0].trim(), tel: ((/Telefon:\s*(.+)/.exec(b) || [])[1] || '').trim(), tip: '' });
    });
  return L_;
}
/* Davetle gelen telefonda araç penceresi kendiliğinden açılır: açılışta (aşağıda) ya da girişten sonra (180 hesapAcildi). Önce güzergahın son
   hâli okunur (150): yeni kurulan intikalin araçları listede olsun. Başka pencere açıksa (komutan mesajının kutusu, izin sorusu) o kapanınca
   açılır; kart bu arada "Aracınızı seçin" der */
async function aracDavetSor() {
  const bos = () => {
    AR.davetBekle = 0;
    if (watchId != null || !aracRol() || !hesapVar() || store.get('it_aracAktif') || store.get('it_arac')) return false;
    AR.davetBekle = document.querySelector('.ov.open') ? 1 : 0;
    return !AR.davetBekle;
  };
  if (!bos()) return;
  try {
    await Promise.race([gzOku(), new Promise(r => setTimeout(r, 4000))]);
  } catch (_) {}
  if (bos()) aracSecAc();
}
document.addEventListener('pencere:kapandi', () => AR.davetBekle && setTimeout(aracDavetSor, 600));
// "Bu telefon bir araçta" penceresini açar: plandaki araçlar listelenir, kayıtlı bilgiler doldurulur
function aracSecAc() {
  if (!kimSor(false)) return;
  const ar = store.get('it_arac') || {},
    L_ = konvoyAraclari(),
    katildi = AR.w != null;
  AR.planL = L_;
  htmlYaz(
    $('arcListe'),
    L_.length
      ? '<h3 class="bolum-bas" id="arcListeB">Plandaki araçlar</h3><div class="liste" role="listbox" aria-labelledby="arcListeB">' +
          L_.map(
            (a, i) =>
              '<button type="button" class="satir sikisik" role="option" data-is="arac-sec" data-no="' +
              i +
              '" aria-selected="false"><span class="satir-ik">' +
              ik(aracTipIk(a.tip)) +
              '</span><span class="satir-govde"><span class="satir-ad kes">' +
              esc(a.plaka) +
              '</span>' +
              (a.kom ? '<span class="satir-alt kes">' + esc(a.kom) + '</span>' : '') +
              '</span></button>'
          ).join('') +
          '</div><p class="dipnot ub-2">Aracınız listede yoksa aşağıya yazın.</p>'
      : ''
  );
  $('arcPl').value = ar.plaka || '';
  $('arcKom').value = ar.kom || kimBilgi().ad || '';
  $('arcTel').value = ar.tel || '';
  $('arcGorev').value = ar.gorev || 'Sürücü';
  $('arcTur').value = ar.tur || 'konvoy';
  $('arcVaris').value = ar.varis || '';
  tipSecici($('arcTipAra'), $('arcTipKutu'), ar.tip || '');
  aracHata('');
  aracSeciliYaz();
  aracTurCiz();
  $('arcDiger').open = $('arcTur').value === 'bagimsiz'; // isteğe bağlı bilgiler kapalı başlar
  const kb = $('arcKaydet');
  yaz(kb, katildi ? 'Kaydet' : 'Konvoya katıl');
  sinifYaz(kb, 'olumlu', !katildi);
  sinifYaz(kb, 'ana', katildi);
  pencereAc('ovArac');
}
// Plandaki araç satırlarından plakası alandakiyle aynı olanı seçili gösterir (plaka elle değişince seçim de değişir)
function aracSeciliYaz() {
  const p = $('arcPl').value.trim().toUpperCase().replace(/\s+/g, ' ');
  $('arcListe')
    .querySelectorAll('[data-is="arac-sec"]')
    .forEach(x => {
      const a = (AR.planL || [])[+x.dataset.no],
        s = !!(p && a && a.plaka.toUpperCase().replace(/\s+/g, ' ') === p);
      sinifYaz(x, 'secili', s);
      x.setAttribute('aria-selected', String(s));
    });
}
// Plaka alanının hata iletisi ('' → gizlenir)
function aracHata(t) {
  const h = $('arcPlHata'),
    i = $('arcPl');
  yaz(h, t);
  gizle(h, !t);
  if (t) i.setAttribute('aria-invalid', 'true');
  else i.removeAttribute('aria-invalid');
}
// Varış yeri yalnız kışladan bağımsız görevde sorulur (konvoyda varış güzergahın sonudur)
function aracTurCiz() {
  gizle($('arcVarisAlan'), $('arcTur').value !== 'bagimsiz');
}
// Araç penceresindeki dokunuşlar: plandaki araç seçilince plaka, komutan ve telefon doldurulur
function aracPencereTik(e) {
  const b = e.target.closest('[data-is="arac-sec"]');
  if (!b) return;
  const a = AR.planL[+b.dataset.no];
  if (!a) return;
  $('arcPl').value = a.plaka;
  $('arcKom').value = a.kom;
  $('arcTel').value = a.tel;
  if (a.tip) $('arcTipAra').value = a.tip;
  aracHata('');
  aracSeciliYaz();
}
// Araç bilgisini kaydeder: telefon araç rolüne geçer, konum gönderimi başlar (zaten katıldıysa yeni bilgi hemen gider);
// hareket izni ve başvurusu yoksa başvuru penceresi açılır
function aracKaydet() {
  const plaka = $('arcPl').value.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!plaka) {
    aracHata('Plakayı yazın ya da listeden seçin.');
    $('arcPl').focus();
    return;
  }
  const tur = $('arcTur').value === 'bagimsiz' ? 'bagimsiz' : 'konvoy';
  store.set('it_arac', {
    plaka,
    tip: $('arcTipAra').value.trim(),
    kom: $('arcKom').value.trim(),
    tel: $('arcTel').value.trim(),
    gorev: $('arcGorev').value,
    tur,
    varis: tur === 'bagimsiz' ? $('arcVaris').value.trim() : ''
  });
  store.set('it_rol', 'arac');
  pencereKapat('ovArac');
  if (AR.w != null) {
    aracGonder();
    aracKart();
    toast('Araç bilgisi kaydedildi');
  } else {
    store.set('it_aracBas', Date.now());
    aracBasla();
  }
  setTimeout(async () => {
    const sor = () => !izinGerekmez() && !gorevIzin() && !(store.get('it_gorev') || {}).durum;
    // hızlı konvoyun güzergahı bu telefona daha inmediyse izin isteniyor sanılmasın: önce son hâli okunur (150)
    if (sor() && Date.now() - GZ.okunduT > 20000)
      try {
        await Promise.race([gzOku(), new Promise(r => setTimeout(r, 4000))]);
      } catch (_) {}
    if (sor()) gorevAc();
  }, 900);
}
/* Uygulama yeniden açılınca ya da hesaba girilince araç konvoydaki yerine döner. Dönülmez: intikal araç katıldıktan sonra varmışsa ya da son
   konumu 12 saatten eskiyse (konaklamada planlanan kalkıştan 3 saat sonrasına dek beklenir, 252). v258'de süre sınırı yoktu: iki gün sonra
   kendi arabasında uygulamayı açan sürücünün yeri konvoyda görünüyor, herkese "izinsiz hareket" ve hız ihlali haberi gidiyordu */
async function aracSurdur() {
  const uygun = () => AR.w == null && watchId == null && aracRol() && !!store.get('it_aracAktif') && !!store.get('it_arac');
  if (!uygun() || aracSurdur.surer) return;
  const bas = store.get('it_aracBas') || 0,
    son = Math.max(store.get('it_aracSon') || 0, bas), // az önce katılıp daha konum gönderememiş araç konvoydan düşmesin
    kon = !!konakSon(3 * 3600e3),
    vardi = E => (E || []).some(e => e && e.t === 'var' && e.ts > bas);
  let surer = kon || Date.now() - son < 12 * 3600e3,
    bitti = varisVar() && vardi(EV);
  if (!bitti && !kon && Date.now() - son > 30 * 60000) {
    aracSurdur.surer = 1;
    try {
      const s = await sbSatirOku(),
        o = s ? await coz(s.veri) : null;
      bitti = !!o && vardi(o.e);
      // v258'den kalan katılım: son konumun anı yazılmamış, ana konvoyun satırına bakılır (okunamadıysa katılım sürer)
      if (!son) surer = s === undefined || (!!s && Date.now() + saatFarki() - s.t < 6 * 3600e3);
    } catch (_) {
    } finally {
      aracSurdur.surer = 0;
    }
    if (!uygun()) return;
  }
  if (surer && !bitti) return aracBasla();
  aracAyril(bitti);
  toast('Önceki intikal bitti; konvoydan ayrıldınız');
}
// Konum gönderimini başlatır (araç bilgisi yoksa önce araç penceresi açılır)
async function aracBasla(ileti) {
  if (!kimSor(false)) {
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  if (!store.get('it_arac')) {
    aracSecAc();
    return;
  }
  if (AR.w != null) return;
  // canlı konum açıksa paylaşım araca geçer: ikisi aynı satıra yazıyordu, telefon listede bir araç bir kişi oluyordu (v248)
  if (CK.w != null) canliAracaGec();
  try {
    AR.w = konumIzle(
      p => {
        if (!fixIyiMi(FS_AR, p, FS_AR)) return;
        AR.ll = [p.coords.latitude, p.coords.longitude];
        AR.sp = p.coords.speed;
        AR.hd = p.coords.heading != null && !isNaN(p.coords.heading) && p.coords.speed > 0.7 ? Math.round(p.coords.heading) : null;
        AR.acc = p.coords.accuracy;
        AR.ft = Date.now();
        yolKaydiEkle(AR.ll, p.timestamp || Date.now(), p.coords.accuracy, p.coords.speed);
        try {
          if (aracSapmaIzliyor()) sapmaKontrol(AR.ll, AR.sp, 'arac');
        } catch (_) {}
        try {
          ygGun(); // bu aracın önündeki dönüş (512)
          // önündeki radar (110): konvoy yoldayken haritanın konum izlemesi (280) kapalıdır; yol tarifi yürüyorsa uyarıyı o yapar (510)
          if (watchId == null && GM.w == null && !YT.nav) isrUyar(AR.ll, AR.sp || 0, true);
        } catch (_) {}
        if (Date.now() - AR.son > (AR.sp > 1.5 ? 12000 : 25000)) aracGonder();
      },
      () => {},
      0,
      null,
      hizSurdur(GM.H, 0)
    );
  } catch (_) {}
  ekranAcikTut();
  store.set('it_aracAktif', 1);
  store.set('it_ayrilBekle', 0); // yeniden katılan araç için bekleyen "ayrıldı" satırı artık gönderilmez
  store.del('it_aracDonus');
  if (!CS.izle) izlemeBaslat(true);
  aracKart();
  toast(ileti || 'Konvoya araç olarak katıldınız');
  ekranSozu(); // 391
}
setInterval(() => {
  try {
    if (AR.w != null) aracVarisBak();
    if (AR.w != null && AR.ll && Date.now() - AR.son > 25000 && !document.hidden) aracGonder();
    else if (AR.w == null && store.get('it_ayrilBekle')) ayrilisGonder();
  } catch (_) {}
}, 15000);
/* Konvoy vardıktan yarım saat sonra varış yerine gelmiş araç kendiliğinden ayrılır (gelmemiş olan en geç 3 saat sonra): "Ayrıl"a basmayı
   unutan sürücünün yeri akşam da konvoya gitmesin (v259). Kışladan bağımsız görevdeki araç konvoyla varmaz, ayrılmaz */
function aracVarisBak() {
  if (!varisVar() || (store.get('it_arac') || {}).tur === 'bagimsiz') return (AR.vardi = 0);
  const v = EV.find(e => e.k === last() && e.t === 'var');
  if (!v || v.ts < (store.get('it_aracBas') || 0)) return;
  // varışa az kala yolda kalan araç (632) varmış sayılmaz: yarım saat sonra listeden düşmesin
  if (AR.ll && hav(AR.ll, noktaYeri(last())) < (gkVar(gkBenSatir(), 'g') ? 500 : 3000)) AR.vardi = 1;
  const gec = Date.now() - v.ts;
  if (gec < 30 * 60000 || (gec < 3 * 3600e3 && AR.ll && !AR.vardi)) return;
  aracAyril(true);
  toast('Konvoy vardı; konum gönderimi durdu');
}
/* Varışta kendiliğinden ayrılan araç, aynı konvoy dönüşe geçince kendiliğinden yeniden katılır: ana araç varıştan sonra yola çıkmışsa ve bu
   telefon onun 5 km içindeyse (it_aracDonus: intikal ve ayrılış anı, bir gün) */
async function aracDonusBak() {
  const d = store.get('it_aracDonus');
  if (!d || AR.w != null || watchId != null || CK.w != null || !(aracRol() || d.ana) || !store.get('it_arac')) return;
  const s = await sbSatirOku(),
    o = s ? await coz(s.veri) : null,
    b = GM.ll && Date.now() - GM.t < 2 * 60000 && GM.ll;
  if (!o || typeof o.p !== 'number' || !Array.isArray(o.ll) || kendiYayinimMi(o) || (+o.iid || 0) !== d.iid) return;
  if (Date.now() + saatFarki() - s.t > 10 * 60000 || !b || hav(b, o.ll) > 5000) return;
  if (!(o.e || []).some(e => e && e.t === 'gec' && e.k === 0 && e.ts > d.t) || AR.w != null || watchId != null) return;
  store.set('it_aracBas', Date.now());
  if (d.ana) store.set('it_rol', 'arac');
  aracBasla('Konvoy yola çıktı; konumunuz konvoya gidiyor');
}
agIsi(() => {
  const d = store.get('it_aracDonus');
  if (d && Date.now() - d.t > 24 * 3600e3) store.del('it_aracDonus');
  return d && AR.w == null ? 60000 : 0;
}, aracDonusBak);
/* Yürüten telefonun takibi bırakmadan önceki aracı (kesin: bilinen aracı mı), yola çıkmış mı, yeri (bir dakikadan eskiyse yok) ve ne
   zamandır durduğu (aracDevir) */
const aracDevirOnce = () => ({
  ...aracim(),
  kesin: !!aracimBilinen(aracimAday()),
  gitti: !!hareketK() && prog > yakinM(),
  ll: Date.now() - lastFixT < 60000 ? lastFix : null,
  dur0: Date.now() - gkAnaDurus()
});
/* Takip başka araca geçti (090 takibiDevret; o: yeni yürütenin yayını, a: aracDevirOnce): bu araç konvoyda görünmeyi sürdürür (v271).
   Arızalanan ana aracın takibini öbür araç alınca, yolda kalan araç hiçbir telefonda görünmüyordu. Takibi alan aynı araçtaki başka
   telefonsa katılmaz: başka araç olduğu plakasından ya da 1 km'den uzakta olmasından anlaşılır. Yola hiç çıkmamış telefon da katılmaz:
   takibi karargahtan başlatmıştır, konvoyun aracı değildir. Aracı seçilmemiş telefon notun ilk aracında sanılır; o araçta başka telefon
   varsa plakasız katılır, sürücünün adıyla görünür */
function aracDevir(o, a) {
  const p = nbPk(a.plaka),
    e = store.get('it_arac') || {},
    adsiz = !a.kesin && AR.L.some(x => x.tur !== 'kisi' && nbPk(x.plaka) === p),
    baska =
      (a.kesin && !!(o.av || {}).k && nbPk(o.av.p) !== p) ||
      AR.L.some(x => x.c === o.sc && x.tur !== 'kisi' && nbPk(x.plaka) && nbPk(x.plaka) !== p) ||
      (Array.isArray(o.ll) && !!a.ll && hav(o.ll, a.ll) > 1000);
  if (!baska || !a.gitti || AR.w != null || watchId != null) return;
  if (o.sc === kimBilgi().c || baskaIntikal(o) || (o.e || []).some(x => x.t === 'var')) return;
  store.set('it_arac', {
    ...(p && nbPk(e.plaka) === p ? e : { kom: adsiz ? '' : a.kom || '', tel: '', gorev: '' }),
    plaka: adsiz ? '' : a.plaka,
    tip: adsiz ? '' : a.tip,
    tur: 'konvoy',
    varis: '',
    ana: gzIid() || 1 // bu intikalin yürüteniydi: ayrıca hareket izni istenmez (670)
  });
  store.set('it_rol', 'arac');
  store.set('it_aracBas', Date.now());
  if (a.ll) Object.assign(AR, { durLL: a.ll, dur0: a.dur0 }); // duruş süresi baştan sayılmasın
  gkGoruldu(gkBenSatir());
  aracBasla('Konvoy takibi ' + (o.sad || 'başka bir telefon') + ' tarafından devralındı; aracınız konvoyda görünmeyi sürdürüyor');
}
// Konvoydan ayrılır (sorulur)
async function aracBirak() {
  if (
    !(await onay('Konvoydan ayrılınsın mı?', 'Konum gönderimi durur; konvoydaki öbür telefonların listesinden çıkarsınız.', {
      evet: 'Ayrıl',
      tehlike: true
    }))
  )
    return;
  toast(
    (await aracAyril())
      ? 'Konvoydan ayrıldınız; konum gönderimi durdu'
      : 'Konum gönderimi durdu; ayrıldığınız bağlantı gelince bildirilecek'
  );
}
/* Konum gönderimini durdurur, son satırı "ayrıldı" olarak yazar (yazıldıysa true). Çekim yoksa bu satır bağlantı gelince yazılır: öbür
   telefonlar aracı listeden ancak bu satırla çıkarır (yoksa araç 10 dakika sonra "konum yok" diye sorunlu görünürdü). donus: varışta ayrıldı,
   konvoy dönüşe geçince yeniden katılır */
function aracAyril(donus) {
  const ana = (store.get('it_arac') || {}).ana;
  if (donus) store.set('it_aracDonus', { iid: gzIid(), t: Date.now(), ana });
  else store.del('it_aracDonus');
  if (ana) store.set('it_rol', ''); // yürütürken araç olmuştu (aracDevir): ana ekranı yine kendi ekranıdır
  try {
    konumBirak(AR.w);
  } catch (_) {}
  AR.w = null;
  AR.vardi = 0;
  ekranAcikTut();
  store.set('it_aracAktif', 0);
  store.set('it_ayrilBekle', 1);
  if (CS.izle && !gzIzlenir()) izlemeBit(); // yolda konvoy yok: katılınca açılan izleme de biter (560)
  aracKart();
  kbBak(); // "Konum paylaşımı bitti" iletisi (486)
  return ayrilisGonder();
}
// Bekleyen "ayrıldı" satırını yazar (ayrılırken, bağlantı gelince ve 15 sn'de bir); yazıldıysa true
async function ayrilisGonder() {
  if (!store.get('it_ayrilBekle') || AR.w != null) return false;
  try {
    if (!(await aracGonder(true))) return false;
  } catch (_) {
    return false;
  }
  store.set('it_ayrilBekle', 0);
  return true;
}
window.addEventListener('online', () => ayrilisGonder());
// Aracın satırını sunucuya yazar (konum, hız, yön, duruş başlangıcı, araç ve görev bilgisi); yazıldıysa true
async function aracGonder(ayril) {
  if (!AR.ll && !ayril) return false;
  AR.son = Date.now();
  if (AR.ll) {
    if (!AR.durLL || AR.sp > 1.5 || hav(AR.durLL, AR.ll) > 200) {
      AR.durLL = AR.ll;
      AR.dur0 = Date.now();
    }
  } /* duruş başlangıcı: izleyen mola süresini doğru görsün */
  const a = store.get('it_arac') || {},
    k = kimBilgi(),
    an = Date.now(),
    yas = AR.ft ? an - AR.ft : 0; // GPS kesildiyse son konum yeniymiş gibi yazılmaz: komutan "yolda, az önce" görmesin (v248)
  const ok = await satirYaz('v' + k.c, {
    c: k.c,
    ad: k.ad || '',
    plaka: a.plaka,
    tip: a.tip || '',
    gorev: a.gorev || '',
    tur: a.tur || 'konvoy',
    varis: a.varis || '',
    pub: (AK.k && AK.k.pub) || (store.get('it_ecdh') || {}).pub || '',
    kom: a.kom || '',
    tel: a.tel || '',
    ll: AR.ll || null,
    ...hizAlani(AR.ft, AR.sp),
    acc: AR.acc,
    hd: AR.hd == null ? null : AR.hd,
    t: yas > 60000 && !ayril ? AR.ft : an,
    kt: AR.ft || 0, // konumun alındığı an (ana araç satırındaki gibi, 080): araçların arası onunla ölçülür (632)
    dur0: AR.dur0 || 0,
    yt: an,
    ayril: !!ayril,
    yk: ayril ? undefined : ykOzetGuvenli()
  });
  if (ok) CS.vYt = an;
  // araç kartı konumun gerçekten gittiğini (son 1 dakikada) gösterir; çekim yoksa "gönderilemiyor" der
  if (ok) AR.gitT = Date.now();
  if (ok && !ayril && Date.now() - (store.get('it_aracSon') || 0) > 60000) store.set('it_aracSon', Date.now()); // aracSurdur
  return ok;
}
// Hareket izni satırı: [ton, simge, metin, düğme metni ya da '']; izin beklenmeyen hızlı konvoyda metin boştur, satır çizilmez
function aracIzin() {
  if (izinGerekmez()) return ['olumlu', '', '', ''];
  const gi = store.get('it_gorev');
  if (gorevIzin()) return ['olumlu', 'kalkan-onay', 'Hareket izni var', ''];
  if (gi && gi.durum === 'bekliyor') return ['uyari', 'saat', 'Hareket izni bekleniyor – araç hareket etmeyecek', ''];
  if (gi && gi.durum === 'duzeltme') return ['uyari', 'kalem', 'Düzeltme istendi' + (gi.not ? ': ' + gi.not : ''), 'Başvuruyu düzelt'];
  return ['tehlike', 'yasak', 'Hareket izni yok', 'İzinli intikal oluştur'];
}
// Bu telefon konvoya araç olarak konumunu gönderebiliyor mu
const aracKonumVar = () => !!AR.ft && Date.now() - AR.ft < 60000 && !konumKapaliMi();
const aracGidiyor = () => aracKonumVar() && navigator.onLine !== false && Date.now() - AR.gitT < 60000;
// Bunun kısa yazısı (araç kartı; plakayla: ana düğmenin yanındaki satır, 560 anaGuzYaz)
function aracYazi(plaka) {
  if (konumKapaliMi()) return plaka ? 'Konum kapalı' : 'konum kapalı'; // izin alındığı an (302)
  if (!aracKonumVar()) return 'konum aranıyor…';
  if (!aracGidiyor()) return plaka ? 'Bağlantı yok' : 'bağlantı yok, konum gönderilemiyor';
  const a = gkBenAra(); // konvoyla arası açıksa (632); ana araç yolda kaldıysa onun adıyla
  if (Math.abs(a) > GK_GELDI)
    return (
      (a < 0 && gkVar(GK_ANA, 'g') ? gkAnaAd() : plaka ? 'Konvoy' : 'konvoy') + ' ' + kmYaz(Math.abs(a)) + (a > 0 ? ' ileride' : ' geride')
    );
  const p = plaka && (store.get('it_arac') || {}).plaka;
  return (p ? p + ' · ' : '') + 'konum gidiyor';
}
// Ana ekrandaki araç kartı: katılmadan önce "aracımı seç", katıldıktan sonra plaka, gönderim durumu, izin ve eylemler
function aracKart() {
  anaYolYaz(); // ana ekranın ilk düğmesi araç konvoydayken "Durdur" olur (560)
  const el = $('arcKart');
  if (!el) return;
  const a = store.get('it_arac') || {},
    on = AR.w != null;
  if (!on && aracRol() && watchId != null) {
    const k = aracimKatilan(aracimAday()); // takibi alan telefonun uygulaması yeniden açıldı: hangi araçta olduğu bilinsin (531)
    if (k) aracimYaz(k);
    store.set('it_rol', '');
    store.set('it_aracAktif', 0);
  }
  const gorun = aracRol() || on;
  gizle(el, !gorun);
  if (!gorun) {
    htmlYaz(el, '');
    return;
  }
  const [iTon, iIk, iMetin, iDugme] = aracIzin(),
    gonderiyor = aracGidiyor(),
    bilinir = gonderiyor || konumKapaliMi(), // konumun kapalı olduğunu üstteki kırmızı şerit yazar
    izinSatiri = iMetin && '<p class="sira dipnot ton-yazi ' + iTon + '">' + ik(iIk, 'ik-16') + '<span>' + esc(iMetin) + '</span></p>';
  sinifYaz(el, 'gor', !on || iTon !== 'olumlu' || !bilinir); // küçük panelde de görünür: katılma çağrısı ya da sorun
  let h;
  if (on)
    h =
      '<section class="kart katilan ' +
      (bilinir ? 'gider ' : '') +
      (iTon === 'olumlu' ? (gonderiyor ? 'olumlu' : 'uyari') : iTon) +
      '"><header class="kart-bas"><span class="satir-ik">' +
      ik(aracTipIk(a.tip)) +
      '</span><h3 class="kart-ad"><span class="kes-2">' +
      esc(a.plaka || 'Araç') +
      '</span><small>Konvoydasınız · ' +
      aracYazi() +
      '</small></h3><button type="button" class="dugme-ik" id="arcDuzenle" data-is="duzenle" aria-label="Araç bilgisini düzenle">' +
      ik('kalem') +
      '</button></header>' +
      izinSatiri +
      (iDugme ? '<button type="button" class="dugme kucuk tam ub-2" id="arcGorevB" data-is="gorev">' + iDugme + '</button>' : '') +
      '<div class="eylemler ub-2"><button type="button" class="dugme kucuk" id="arcLink" data-is="link">' +
      ik('paylas') +
      'İzleme linki</button><button type="button" class="dugme kucuk" id="arcAyril" data-is="ayril">' +
      ik('cikis') +
      'Ayrıl</button></div></section>';
  else
    h =
      '<section class="kart uyari"><header class="kart-bas"><span class="satir-ik">' +
      ik('kamyon') +
      '</span><h3 class="kart-ad">Aracınızı seçin<small>Bu telefon konvoya araç olarak katılacak; konumunuz konvoyda plakanızla görünür.</small></h3></header>' +
      izinSatiri +
      (iDugme ? '<button type="button" class="dugme kucuk tam ub-2" id="arcGorevB" data-is="gorev">' + iDugme + '</button>' : '') +
      '<div class="eylemler dikey ub-3"><button type="button" class="dugme olumlu" id="arcKatil" data-is="katil">Seç ve katıl</button>' +
      '<button type="button" class="dugme sessiz kucuk" id="arcAna" data-is="ana">Hayır, bu telefon intikali yürütüyor</button></div></section>';
  htmlYaz(el, h);
}
// Araç kartındaki dokunuşlar (tek dinleyici)
function aracKartTik(e) {
  const b = e.target.closest('[data-is]');
  // küçük yaprakta kartın yalnız sorunu yazar (31): dokununca yaprak açılır, düğmeler oradadır
  if (!b) return void (document.body.classList.contains('panel-kucuk') && PANEL.degis());
  const is = b.dataset.is;
  if (is === 'katil' || is === 'duzenle') aracSecAc();
  else if (is === 'ayril') aracBirak();
  else if (is === 'gorev') gorevAc();
  else if (is === 'link') {
    const a_ = store.get('it_arac') || {};
    izlemeLinkiPaylas(kimBilgi().c);
  } else if (is === 'ana') {
    // ileti rolü (benimRol, 190) her çağrıda it_rol'den okunur; ayrıca yenilenecek bir şey yok
    store.set('it_rol', '');
    store.set('it_aracAktif', 0);
    aracKart();
    toast('Bu telefon ana araç (intikali yürüten) olarak ayarlandı');
  }
}
/* Araç satırının saatlerini bu telefonun saatine çevirir (v259): sürücünün saati 11 dakika geriyse aracı öbür telefonlarda "11 dk konum yok"
   görünüyor, yeni kurulan konvoyda önceki intikalden kalmış sayılıyordu. yt: satırın yazıldığı an, yazanın saatiyle; st: aynı an, sunucunun
   saatiyle. yt yazmayan eski sürümde yalnız ileri olan saat düzelir. Bu telefonun kendi satırından da saat farkı ölçülür (170) */
function aracSaat(o, st) {
  if (o.yt && o.yt === CS.vYt) saatFarkYaz(st, o.yt);
  if (!(st > 0) || !(+o.t > 0) || !saatFarkiVar()) return;
  const an = st - saatFarki(),
    fark = +o.yt > 0 ? o.yt - an : Math.max(0, o.t - an);
  // ağ gecikmesi; araçların arası bu anla ölçülür (632)
  if (Math.abs(fark) < 60000) {
    o._an = o.t - gkSaat(o.c, fark);
    return;
  }
  for (const k of ['t', 'yt', 'kt', 'dur0']) if (o[k]) o[k] -= fark;
}
/* Araçların sırası: plakaya göre, kişiler araçlardan sonra. Sunucu satırları her okumada başka sırada verir (yazılan satır tabloda yer değiştirir):
   konvoy durumunda, araç seçiminde ve ayrıntılarda satırlar 9 saniyede bir parmağın altında yer değiştiriyordu (v264) */
function aracSira(a, b) {
  const ad = o => String(o.plaka || o.ad || '');
  return (a.tur === 'kisi') - (b.tur === 'kisi') || ad(a).localeCompare(ad(b), 'tr', { numeric: true }) || (a.c < b.c ? -1 : 1);
}
// konvoydaki diğer araçları oku ve haritada göster
async function araclarOku() {
  if (ORNEK) return araclarIsle(orkSatirlar()); // örnek sürüşte örnek araçlar (399)
  if (AR.yuk) return;
  if (!(CFG && CFG.c)) {
    AR.okundu = true;
    return;
  }
  AR.yuk = true;
  try {
    const k = await pushKimlik();
    if (!k) {
      AR.okundu = true;
      return;
    }
    const r = await snIste('konum?select=veri,t&kanal=like.' + k.kanal + AR_EK() + '*');
    if (!r.ok) throw new Error('okunamadı');
    const X = await r.json(),
      G = [];
    for (const x of Array.isArray(X) ? X : []) {
      try {
        const o = await coz(x.veri);
        if (!o || !o.c) continue;
        aracSaat(o, Date.parse(x.t));
        G.push(o);
      } catch (_) {}
    }
    araclarIsle(G);
  } catch (_) {
    AR.hata = true;
    if (pencereAcikMi('ovKd')) kdCiz();
  } finally {
    AR.yuk = false;
  }
}
// Okunan araç satırları (G: bu telefonunki ve ayrılanlar da içinde) listeye, haritaya ve konvoy hesaplarına geçer
function araclarIsle(G) {
  const benC = kimBilgi().c,
    H = G.filter(o => o.c !== benC && o.ll && !o.ayril).concat(gkOnceki(G)); // sesi kesilen önceki yürüten (632)
  H.sort(aracSira);
  AR.L = aracListe(H);
  if (gecilen.has(0)) nbKatilan(); // not açılmasa da saklanır (060)
  AR.okundu = true;
  AR.okT = Date.now();
  AR.hata = false;
  aracCiz();
}
/* Listede kalan satırlar: son 6 saatin. Konvoy konaklarken (252) telefonlar uyur: araçlar planlanan kalkıştan 3 saat sonrasına dek durur ki
   sabah eksik araç fark edilsin. Bu intikal kurulmadan (iid; planı yoksa hareketinden 2 saat) önce yazılmış satır önceki intikalindir: sabah
   gelen araçlar öğleden sonraki konvoyda "konum yok" diye görünüyordu (v259) */
function aracListe(H) {
  const alt = Date.now() - 6 * 3600e3,
    k = konakSon(3 * 3600e3),
    s = k ? Math.min(alt, k.ts - 3600e3) : alt,
    c = hareketK(),
    // saati ileri bir telefonda kurulmuş intikalin kimliği gelecektedir: araçların hepsi listeden düşmesin
    ilk = gzIid() && gzIid() < Date.now() ? gzIid() - 60000 : c ? c.ts - 2 * 3600e3 : 0;
  return (H || []).filter(o => o.t > s && (o.t > ilk || o.tur === 'kisi' || o.tur === 'bagimsiz'));
}
// İki nokta arasındaki yön (derece, kuzeyden saat yönünde)
function aracYon(a, b) {
  const r = Math.PI / 180,
    y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r),
    x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
// İşareti yeni konuma 1,5 sn'de kaydırır (ekran kapalıysa ya da sıçrama büyükse hemen taşır)
function aracKay(o, M, hedef) {
  const bas = M.m.getLatLng(),
    b0 = [bas.lat, bas.lng];
  if (M.anim) cancelAnimationFrame(M.anim);
  if (hav(b0, hedef) < 2 || hav(b0, hedef) > 3000 || document.hidden || haritaOrtulu()) {
    M.m.setLatLng(hedef);
    M.anim = 0;
    return;
  }
  const t0 = performance.now(),
    sure = 1500;
  const ad = k => {
    const u = Math.min(1, (k - t0) / sure),
      e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    M.m.setLatLng([b0[0] + (hedef[0] - b0[0]) * e, b0[1] + (hedef[1] - b0[1]) * e]);
    if (u < 1) M.anim = requestAnimationFrame(ad);
    else {
      M.anim = 0;
      aracYayil();
    }
  };
  M.anim = requestAnimationFrame(ad);
}
// Araç işaretinin öğesi (bir kez kurulur, sonra yerinde güncellenir)
function aracIsaretKur(M) {
  const el = document.createElement('div');
  el.className = 'arac-isaret arac-yay';
  el.innerHTML =
    '<i>' +
    ik('yon') +
    '</i><b class="arac-plaka"></b><span class="rozet arac-hiz" hidden></span><span class="rozet vurgu arac-grup" hidden></span>';
  M.el = el;
  M.svg = el.querySelector('svg');
  M.use = el.querySelector('use');
  M.plaka = el.querySelector('.arac-plaka');
  M.hizEl = el.querySelector('.arac-hiz');
  M.grupEl = el.querySelector('.arac-grup');
  return el;
}
// İşareti aracın son durumuna getirir: üstten görünüşü (tipi belliyse), yoksa yön oku (yürürken) ya da tip simgesi, soluk (bayat), alarm (rota dışı / kopuk),
// seçili, sınırı aşan hız rozeti. Yalnız değişen öznitelik yazılır.
function aracIsaretYaz(M) {
  const o = M.o,
    el = M.el;
  if (!o || !el) return;
  const eski = (Date.now() - o.t) / 60000 > 5,
    yuru = M.hareket && M.hd != null,
    u = o.tur === 'kisi' ? '' : aracUst(o.tip), // tipi belli araç üstten görünüşüyle, son yönüne dönük
    simge = u ? 'u-' + u : 'i-' + (yuru ? 'yon' : aracTipIk(o.tip, o.tur));
  if (M.simge !== simge) {
    M.simge = simge;
    M.use.setAttribute('href', '#' + simge);
    M.svg.setAttribute('viewBox', u ? '0 0 40 72' : '0 0 24 24');
    sinifYaz(el, 'kusb', !!u);
    sinifYaz(M.svg, 'arac-tip-ik', !u && !yuru);
  }
  const yon = u ? Math.round(M.hd || 0) : yuru ? Math.round(M.hd) : null;
  if (M.yon !== yon) {
    M.yon = yon;
    if (yon == null) el.style.removeProperty('--yon');
    else el.style.setProperty('--yon', 'calc(' + yon + 'deg - var(--don, 0deg))');
  }
  yaz(M.plaka, o.plaka || 'Araç');
  sinifYaz(el, 'eski', eski);
  sinifYaz(el, 'alarm', !!(o._dis || o._kopuk));
  sinifYaz(el, 'secili', AR.sec === M.c);
  const kmh = Math.round((o.sp || 0) * 3.6),
    hizli = typeof HIK !== 'undefined' && !eski && kmh > HIK.lim + 3;
  yaz(M.hizEl, hizli ? kmh : '');
  gizle(M.hizEl, !hizli);
}
// Üst üste binen işaretler: yakın yakınlaştırmada yana açılır, uzakta tek işarette toplanır ("+N"; dokununca yaklaşır)
function aracYayil() {
  try {
    const G = Object.values(AR.M).filter(M => M.el && M.el.isConnected);
    const P = G.map(M => map.latLngToLayerPoint(M.m.getLatLng())),
      yak = map.getZoom() >= 17;
    G.forEach(M => {
      M.grup = null;
      M.kay = 0;
      M.sakli = false;
      M.ek = 0;
    });
    const kul = new Set();
    const sira = G.map((M, i) => i).sort((a, b) => ((G[b].o && G[b].o._d) || 0) - ((G[a].o && G[a].o._d) || 0));
    sira.forEach(i => {
      if (kul.has(i)) return;
      const gr = [i];
      kul.add(i);
      sira.forEach(j => {
        if (!kul.has(j) && Math.abs(P[i].x - P[j].x) < (yak ? 44 : 84) && Math.abs(P[i].y - P[j].y) < (yak ? 30 : 46)) {
          gr.push(j);
          kul.add(j);
        }
      });
      if (gr.length === 1) return;
      if (yak) {
        gr.forEach((g, k) => (G[g].kay = Math.round((k - (gr.length - 1) / 2) * 84)));
        return;
      }
      let lid = gr.find(g => G[g].c === AR.sec);
      if (lid == null) lid = gr[0];
      G[lid].grup = gr.map(g => G[g].c);
      G[lid].ek = gr.length - 1;
      gr.forEach(g => {
        if (g !== lid) G[g].sakli = true;
      });
    });
    G.forEach(M => {
      gizle(M.el, M.sakli);
      if (M._kay !== M.kay) {
        M._kay = M.kay;
        M.el.style.setProperty('--arac-kay', M.kay + 'px');
      }
      yaz(M.grupEl, M.ek ? '+' + M.ek : '');
      gizle(M.grupEl, !M.ek);
    });
  } catch (_) {}
}
// İşarete dokunulunca: toplu işaretse gruba yaklaşılır, değilse araç ayrıntısı açılır
function aracTik(M) {
  if (M.grup && map.getZoom() < 17) {
    const B = L.latLngBounds(M.grup.map(k => AR.M[k] && AR.M[k].m.getLatLng()).filter(Boolean));
    haritaGez();
    navSigdir(B, { maxZoom: 17 });
    return;
  }
  AR.sec = M.c;
  Object.values(AR.M).forEach(aracIsaretYaz);
  aracDetay(M.o);
}
// yakınlaşınca ya da kaydırınca görünen araçlar yola oturur
map.on('moveend', () => {
  AR.L.forEach(o => {
    const M = AR.M[o.c];
    if (M && M.yoH !== o.ll) aracKay(o, M, aracYolda(o, M, aracCiz));
  });
});
map.on('zoomend', () => {
  if (AR.L.length) aracYayil();
});
// Bu telefonun güzergahtaki metresi: yürütende ilerleme, konvoydaki araçta kendi yeri; konvoyda değilse ya da güzergahtan uzaksa null
function benimYolum() {
  if (watchId != null) return prog;
  if (AR.w == null || !AR.ll || !R.length) return null;
  const r = projeKonvoy(AR.ll);
  return r.off < 20000 ? r.d : null;
}
// Konvoydaki araç sayısı: bir araçta iki telefon varsa araç bir kez sayılır, canlı konumunu paylaşan kişi araç değildir
function aracSay(L_) {
  const P = new Set();
  return L_.filter(o => {
    const p = o && o.tur !== 'kisi' && nbPk(o.plaka);
    if (!o || o.tur === 'kisi' || (p && P.has(p))) return false;
    if (p) P.add(p);
    return true;
  }).length;
}
/* Araç güzergahın sonuna varmış mı (d: güzergahtaki metresi): son 300 metrede ya da varışın yakınında duruyor; orada sinyali kesildiyse de
   varmıştır (sürücü uygulamayı kapattı). v258'de her varıştan 10 dakika sonra araçların hepsi "Sinyal yok, sorunlu" oluyordu */
function aracVardi(o, d) {
  if (!R.length || o.tur === 'bagimsiz' || o.tur === 'kisi' || !gecilen.has(0)) return false;
  const kal = CUM[CUM.length - 1] - d;
  return kal < 300 || (kal < yakinM() && (!kdGider(o) || Date.now() - o.t > 10 * 60000));
}
// Konvoyun güzergah üstündeki uzunluğu ve 5 km'den çok açılan aralıklar (yaya, bağımsız görev ve kopuk araçlar sayılmaz)
function konvoyUzunluk() {
  const V = [];
  AR.L.forEach(o => {
    // giderken susan aracın yeri bilinmez (632): yanında giden araç için "aradaki mesafe 8 km açıldı" yazıyordu
    if (o.tur === 'kisi' || o.tur === 'bagimsiz' || o._ana || o._kopuk || o._d == null || gkBilinmez(o)) return;
    V.push({ ad: o.plaka || 'Araç', d: gkSimdi(o._d, o) });
  });
  // bu telefon ve ana araç da sayılır: komutanın telefonunda ana araç yoktu, konvoy 6,5 km yerine 1,1 km görünüyordu (v259)
  if (watchId != null) {
    if (prog > 0) V.push({ ad: 'Siz', d: gkAnaMetre() });
  } else {
    const b = benimYolum();
    if (b != null) V.push({ ad: 'Siz', d: gkSimdi(b, gkBenSatir()) });
    if (CS.izle && CS.taban && prog > 0 && !yayinKesik() && !varisVar()) V.push({ ad: anaArac().plaka || 'Ana araç', d: gkAnaMetre() });
  }
  if (V.length < 2) return null;
  V.sort((a, b) => a.d - b.d);
  const uz = V[V.length - 1].d - V[0].d;
  const kop = [];
  for (let i = 1; i < V.length; i++) {
    const f = V[i].d - V[i - 1].d;
    if (f > 5000) kop.push({ a: V[i].ad, b: V[i - 1].ad, f });
  }
  return { uz, n: V.length, bas: V[V.length - 1].ad, son: V[0].ad, kop };
}
/* Araçtan 10 dakikadır konum gelmiyor mu ("Konum yok"). Konaklayan (252), varan ve moladaki aracın telefonu uyur: susmuş sayılmaz;
   konvoy oradan ayrıldıysa uyku sayılmaz (632). Geride kaldığı haber verilmiş aracın uyuyan telefonu ise yeni bir haber değildir */
function aracSustu(o) {
  return Date.now() - o.t > 10 * 60000 && !aracKonakta(o) && !o._var && (!gkUyur(o) || (gkAyrildi(o) && !gkVar(o, 'g')));
}
// Araçların güzergaha göre durumunu hesaplar, haritadaki işaretleri ve ana ekrandaki konvoy özetini günceller
function aracCiz() {
  try {
    if (!map.hasLayer(AR.ly)) AR.ly.addTo(map);
  } catch (_) {
    return;
  }
  const gor = new Set(),
    ben = benimYolum(); // uzaklık konvoydaki telefonda ondan, uzaktan izleyende ana araçtan ("Konvoya göre", 620) ölçülür (v259)
  gkKayit(); // aynı anın yerleri karşılaştırılır (632)
  AR.L.forEach(o => {
    const yas = (Date.now() - o.t) / 60000,
      eski = yas > 5;
    let rel = '',
      off = 1e12;
    o._d = null;
    try {
      kdDurTakip(o);
      const r_ = projeKonvoy(o.ll);
      o._off = off = r_.off;
      if (r_.off < 20000) {
        o._d = r_.d;
        const f = gkFark(r_.d, o, true);
        // geçmişte kalan intikale uzaklık yazılmaz (155)
        rel = gkYazi(
          (ben == null && gzGecmis()) || gkBilinmez(o)
            ? null
            : f != null
              ? f
              : ben != null && watchId == null
                ? gkBana(o, r_.d, ben)
                : gkYeri(o, r_.d, gkAnaMetre())
        );
      }
    } catch (_) {}
    o._rel = rel;
    o._off = off;
    // rota dışı: iletiyle aynı kural (yol verisi var, intikal hareket etmiş ve bitmemiş; 530 sapmaOlculur)
    const kon = aracKonakta(o); // konvoy konaklıyor (252)
    o._dis = o.tur !== 'bagimsiz' && o.tur !== 'kisi' && !!sapEsik() && off > sapEsik() && sapmaOlculur() && !kon;
    o._var = off < 5000 && aracVardi(o, o._d);
    o._kopuk = aracSustu(o);
    o._ana = gkAnanin(o);
    if (o._ana === 2 && o._kopuk) o._rel = ''; // ana araçtaki ikinci telefon susmuş: eski yeri aracın yeri değildir
    const key = o.c;
    gor.add(key);
    let M = AR.M[key];
    if (!M) {
      M = AR.M[key] = { c: key, son: o.ll, hd: null, o };
      const m = L.marker(o.ll, { icon: L.divIcon({ className: '', html: aracIsaretKur(M), iconSize: [0, 0] }), zIndexOffset: 900 });
      M.m = m;
      m.on('click', () => haritaSecimi(m) || aracTik(M));
      AR.ly.addLayer(m);
    } else {
      if (!AR.ly.hasLayer(M.m)) AR.ly.addLayer(M.m);
      if (M.son && hav(M.son, o.ll) > 15) M.hd = aracYon(M.son, o.ll);
      M.son = o.ll;
    }
    if (typeof o.hd === 'number' && o.hd >= 0) M.hd = o.hd;
    aracKay(o, M, aracYolda(o, M, aracCiz)); // giderken altındaki yolda (026)
    M.hareket = o.sp > 0.7 && !eski;
    M.o = o;
    aracIsaretYaz(M);
  });
  Object.keys(AR.M).forEach(k => {
    if (!gor.has(k)) {
      const M = AR.M[k];
      if (M.anim) cancelAnimationFrame(M.anim);
      AR.ly.removeLayer(M.m);
      delete AR.M[k];
      if (AR.sec === k) AR.sec = null;
    }
  });
  aracYayil();
  try {
    gkBak(); // geride kalan ve yetişen araç (632): özet, ayrıntı ve liste onun sonucunu yazar
  } catch (_) {}
  aracOzetCiz();
  aracDetayYenile();
  kdKontrol();
}
// Araç sorunlu mu (ana ekrandaki özetin ve konvoy durumundaki sayının ölçüsü): konumu gelmiyor, rota dışında, arıza bildirmiş, geride
const aracSorunlu = o => o._kopuk || o._dis || kdArizada(o) || gkGeride(o);
// Ana ekrandaki konvoy özeti: "Konvoy durumu" satırı (araç sayısı, uzunluk, sorunlu sayısı); altında yalnız sorunlu
// araçlar ve açılan aralıklar (tamamı Konvoy durumu penceresinde)
function aracOzetCiz() {
  const el = $('arcListeAna');
  if (!el) return;
  if (!AR.L.length) {
    htmlYaz(el, '');
    gizle(el, true);
    return;
  }
  const ku = konvoyUzunluk(),
    n = aracSay([kdAna()].concat(AR.L)),
    ag = gkAnaAra(), // yolda kalan ana araç
    ana = ag ? [{ plaka: gkAnaAd(), _rel: gkYazi(-ag) }] : [],
    sorun = ana.concat(gkTek(AR.L.filter(o => !o._ana && aracSorunlu(o)))),
    kop = ku ? ku.kop.filter(k => !sorun.some(o => o.plaka && o.plaka === k.b)) : []; // geride kalan aracın kendi satırı vardır
  let h =
    '<div class="liste"><button type="button" class="satir sikisik" id="kdAcB" data-is="kd"><span class="satir-ik bilgi">' +
    ik('konvoy') +
    '</span><span class="satir-govde"><span class="satir-ad">Konvoy durumu</span><span class="satir-alt kes">' +
    (n ? n + ' araç' : AR.L.length + ' kişi') +
    (ku ? ' · uzunluk ' + kmYaz(ku.uz) : '') +
    '</span></span>' +
    (sorun.length ? '<span class="etiket tehlike">' + sorun.length + ' sorunlu</span>' : '') +
    ik('ileri', 'satir-ok') +
    '</button>';
  sorun.slice(0, 3).forEach(o => {
    const ar = !o._kopuk && kdArizada(o),
      ge = !o._kopuk && !ar && !o._dis;
    h +=
      '<div class="satir sikisik"><span class="satir-ik ' +
      (ge ? 'uyari' : 'tehlike') +
      '">' +
      ik(o._kopuk ? 'wifi-yok' : ar ? 'tamir' : ge ? 'kamyon' : 'rota') +
      '</span><span class="satir-govde"><span class="satir-ad kes">' +
      esc(o.plaka || 'Araç') +
      '</span><span class="satir-alt">' +
      (o._kopuk
        ? (gkGeride(o) ? 'Geride kaldı · ' : '') + sureDir(Date.now() - o.t) + ' konum yok'
        : ar
          ? 'Arıza ya da kaza bildirdi'
          : ge
            ? 'Geride kaldı' + (o._rel ? ' · ' + o._rel : '')
            : 'Rota dışında') +
      '</span></span></div>';
  });
  kop.slice(0, 2).forEach(k => {
    h +=
      '<div class="satir sikisik"><span class="satir-ik uyari">' +
      ik('cetvel') +
      '</span><span class="satir-govde"><span class="satir-ad kes">' +
      esc(k.a) +
      ' – ' +
      esc(k.b) +
      '</span><span class="satir-alt">Aradaki mesafe ' +
      kmYaz(k.f) +
      ' açıldı</span></span></div>';
  });
  htmlYaz(el, h + '</div>');
  gizle(el, false);
}
// konumunu gönderen telefonda iki yayında bir (≈24 sn): sürücünün ekranı için yeter, verici ve pil dinlenir
agIsi(() => (watchId != null || AR.w != null ? 22000 : agAra(15000, 45000)()), araclarOku);
setTimeout(araclarOku, 5000);
setInterval(() => {
  if (AR.w != null && Date.now() - AR.son > 25000) aracGonder();
  aracKart();
}, 10000);
// Çekim gidince araç kartı hemen "gönderilemiyor" der; çekim gelince konum beklemeden gönderilir
addEventListener('offline', () => aracKart());
addEventListener('online', async () => {
  try {
    if (AR.w != null && AR.ll) await aracGonder();
  } catch (_) {}
  aracKart();
});
setTimeout(() => {
  aracKart();
  if (watchId != null) return;
  if (aracRol() && store.get('it_aracAktif')) aracSurdur();
  else aracDavetSor();
}, 4000);
setTimeout(aracKart, 9000);
