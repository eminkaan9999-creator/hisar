// ===== Kontrol formları: şablonlar, adım adım form doldurma (taslaklı), liste, ayrıntı, onay ve mesajdaki form kartları =====
// Sunucu satırları (biçimleri değişmez): şablon 'f'+formId10(id) · doldurulmuş form ya da görev başvurusu 'k'+id · fotoğraf 'r'+id
// Telefonda: it_formTaslak (yarım kalan formlar, şablon kimliğine göre) · it_sonForm (son gönderilen) · taslak fotoğrafları önbellekte

const FR = { L: [], t: 0, yuk: null, hata: false },
  FK = new Map();
const formId10 = id =>
  (
    String(id)
      .toLowerCase()
      .replace(/[^0-9a-z]/g, '') + '0000000000'
  ).slice(0, 10);
// Durum adları: [uzun ad, ton, kısa etiket]
const KF_DURUM = {
  bekliyor: ['Onay bekliyor', 'uyari', 'Bekliyor'],
  onayli: ['Onaylandı', 'olumlu', 'Onaylandı'],
  duzeltme: ['Düzeltme istendi', 'tehlike', 'Düzeltme']
};
const KF_DURUM_G = {
  bekliyor: ['Hareket izni bekleniyor', 'uyari', 'İzin bekliyor'],
  onayli: ['Hareket izni verildi', 'olumlu', 'İzin verildi'],
  duzeltme: ['Düzeltme istendi', 'tehlike', 'Düzeltme']
};
const FORM_ONB = 'hisar-taslak-v1';

// ---- ortak yardımcılar (gorev alanının bütün pencereleri kullanır) ----
// Bekleme durumu işaretlemesi
function formBekleHTML(metin) {
  return '<div class="bos-durum"><span class="donen" role="status" aria-label="Yükleniyor"></span><span>' + esc(metin) + '</span></div>';
}
// Boş ya da hata durumu işaretlemesi (isteğe bağlı düğmeyle)
function formBosHTML(ikon, baslik, metin, dugme) {
  return (
    '<div class="bos-durum">' +
    ik(ikon) +
    '<b>' +
    esc(baslik) +
    '</b>' +
    (metin ? '<span>' + esc(metin) + '</span>' : '') +
    (dugme || '') +
    '</div>'
  );
}
// Kısa tarih-saat: 17.12 08.15
function formZaman(t) {
  return t ? new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
}
// Yalnız gerçek resim verisi (data:image/…;base64) img src olabilir
function formResim(d) {
  return typeof d === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(d);
}
// Pencereyi bir kez kurar: başlığa kimlik verir, dinleyicileri tek sefer bağlar
function formPencereKur({ id, tur, baslik, dinle }) {
  let ov = $(id);
  if (ov) return ov;
  ov = pencereKur(id, { tur, baslik, govde: '' });
  const h = ov.querySelector('.p-baslik');
  h.id = id + 'Baslik';
  ov.querySelector('.sheet').setAttribute('aria-labelledby', h.id);
  for (const ad of Object.keys(dinle || {})) ov.addEventListener(ad, dinle[ad]);
  return ov;
}
// Pencere başlığını (isteğe bağlı alt satırıyla) yazar; uzun ad da alt satır da en çok iki satırda kısalır
function formBaslik(ov, ad, alt) {
  const h = ov.querySelector('.p-baslik');
  h._yz = undefined;
  htmlYaz(h, '<span class="kes-2">' + esc(ad) + '</span>' + (alt ? '<small><span class="kes-2">' + esc(alt) + '</span></small>' : ''));
}
// Düğmeyi bekleme durumuna alır ya da bırakır
function formDugmeBekle(b, bekle) {
  if (!b) return;
  b.disabled = !!bekle;
  sinifYaz(b, 'yukleniyor', !!bekle);
  if (bekle) b.setAttribute('aria-busy', 'true');
  else b.removeAttribute('aria-busy');
}
// Pencere açıkken ekran klavyesinin yüksekliğini --klavye olarak verir ve odaktaki alanı görünür tutar
function formKlavyeIzle(ov) {
  const vv = window.visualViewport;
  if (!vv || ov._klavye) return;
  ov._klavye = 1;
  let kare = 0;
  const olc = () => {
    kare = 0;
    const k = vv.scale > 1.01 ? 0 : Math.round(window.innerHeight - vv.height - vv.offsetTop);
    const deger = k > 80 ? k + 'px' : '';
    if (ov._kv !== deger) {
      ov._kv = deger;
      if (deger) ov.style.setProperty('--klavye', deger);
      else ov.style.removeProperty('--klavye');
    }
    const a = document.activeElement;
    if (deger && a && ov.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) a.scrollIntoView({ block: 'nearest' });
  };
  const planla = () => {
    if (!kare) kare = requestAnimationFrame(olc);
  };
  ov.addEventListener('pencere:acildi', () => {
    vv.addEventListener('resize', planla);
    vv.addEventListener('scroll', planla);
    planla();
  });
  ov.addEventListener('pencere:kapandi', () => {
    vv.removeEventListener('resize', planla);
    vv.removeEventListener('scroll', planla);
    ov._kv = '';
    ov.style.removeProperty('--klavye');
  });
}
// Enter tuşu: aynı sayfadaki sonraki alana geçer; son alandaysa verilen işi (İleri) yapar
function formSonrakiAlan(e, kap, sonra) {
  if (e.key !== 'Enter' || e.isComposing) return;
  const t = e.target;
  if (!t.matches || !t.matches('input.girdi') || t.type === 'file') return;
  e.preventDefault();
  const L_ = [...kap.querySelectorAll('input.girdi,select.girdi,textarea.girdi')].filter(x => x.type !== 'file' && x.offsetParent);
  const i = L_.indexOf(t);
  if (i >= 0 && i < L_.length - 1) L_[i + 1].focus();
  else {
    t.blur();
    if (sonra) sonra();
  }
}
// Taslak fotoğraflarını tarayıcı önbelleğine yazar (uygulama kapanıp açılsa da geri gelsin); boşsa siler
async function formOnbYaz(ad, veri) {
  try {
    const c = await caches.open(FORM_ONB),
      url = new URL('taslak/' + ad, location.href).href;
    if (veri && Object.keys(veri).length)
      await c.put(url, new Response(JSON.stringify(veri), { headers: { 'Content-Type': 'application/json' } }));
    else await c.delete(url);
  } catch (_) {}
}
// Önbellekteki taslak fotoğraflarını okur
async function formOnbOku(ad) {
  try {
    const r = await (await caches.open(FORM_ONB)).match(new URL('taslak/' + ad, location.href).href);
    return r ? await r.json() : null;
  } catch (_) {
    return null;
  }
}

// ---- şablonlar ----
// Sunucudaki form şablonlarını ve emniyet kurallarını okur (5 dk önbellek, aynı anda tek istek)
async function formlarOku(zorla) {
  if (FR.yuk) return zorla ? FR.yuk.then(() => formlarOku(true)) : FR.yuk;
  if (!zorla && Date.now() - FR.t < 5 * 60000 && FR.L.length) return FR.L;
  FR.yuk = (async () => {
    try {
      const k = await pushKimlik();
      if (!k) return FR.L;
      const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=like.' + k.kanal + MSJ_EK + 'f*', {
        headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
        cache: 'no-store'
      });
      const X = r.ok ? await r.json() : null;
      if (!Array.isArray(X)) throw new Error('liste');
      const L_ = [];
      let kr = null;
      for (const x of X) {
        try {
          const o = await coz(x.veri);
          if (!o) continue;
          if (o.kurallar) kr = o.kurallar;
          else if (o.id && Array.isArray(o.bolumler)) L_.push(o);
        } catch (_) {}
      }
      FR.L = L_.sort((a, b) => String(a.kisa).localeCompare(String(b.kisa), 'tr'));
      FR.t = Date.now();
      FR.hata = false;
      if (kr) {
        KRL.kural = kr;
        store.set('it_kuralOnb', kr);
      } else if (!X.length) {
        KRL.kural = null;
      }
    } catch (_) {
      FR.hata = true;
    } finally {
      FR.yuk = null;
    }
    return FR.L;
  })();
  return FR.yuk;
}
// Kurucunun seçtiği form dosyasını (hisarFormlar JSON) şifreli şablon satırlarına yazar: yazımı ve kurucu denetimini 680
// formVeriYukle yapar (form kodu da aynı yoldan yüklenir)
async function formDosyaYukle(dosya) {
  try {
    const n = await formVeriYukle(JSON.parse(await dosya.text()));
    if (n) toast(n + ' kayıt yüklendi (şifreli)');
  } catch (_) {
    toast('Dosya okunamadı. Hisar kontrol formu dosyası seçin.');
  }
}
// "Form şablonları" penceresindeki yüklü şablon listesini (#yonForm) çizer
async function yonFormCiz() {
  const el = $('yonForm');
  if (!el) return;
  if (!FR.L.length) htmlYaz(el, formBekleHTML('Şablonlar yükleniyor…'));
  const L_ = await formlarOku(true);
  const kural = typeof kurallar === 'function' && kurallar();
  const satirlar =
    L_.map(
      f =>
        '<div class="satir"><span class="satir-ik bilgi">' +
        ik('pano') +
        '</span><span class="satir-govde"><span class="satir-ad kes">' +
        esc(f.kisa) +
        '</span><span class="satir-alt kes-2">' +
        esc(f.ad) +
        '</span></span><button type="button" class="dugme-ik tehlike" data-is="sablon-sil" data-no="' +
        esc(f.id) +
        '" aria-label="' +
        esc(f.kisa) +
        ' şablonunu sil">' +
        ik('cop') +
        '</button></div>'
    ).join('') +
    (kural
      ? '<div class="satir"><span class="satir-ik olumlu">' +
        ik('kalkan') +
        '</span><span class="satir-govde"><span class="satir-ad">Emniyet kuralları</span><span class="satir-alt">Hız, sürüş süresi, mola ve gece uyarıları</span></span></div>'
      : '');
  htmlYaz(
    el,
    satirlar
      ? '<div class="liste">' + satirlar + '</div>'
      : FR.hata
        ? formBosHTML(
            'wifi-yok',
            'Şablonlar alınamadı',
            'Bağlantıyı denetleyip yeniden deneyin.',
            '<button type="button" class="dugme" data-is="sablon-yenile">' + ik('yenile') + 'Yeniden dene</button>'
          )
        : formBosHTML('pano', 'Henüz şablon yok', 'Form kodunu yapıştırın ya da form dosyasını seçin.')
  );
}
// Kurucunun form şablonlarını yönettiği pencere: liste, form kodu ve dosyadan yükleme
function formSablonAc() {
  if (!kurucuMu()) {
    toast('Form şablonlarını yalnız kurucu yükler');
    return;
  }
  const ov = formPencereKur({
    id: 'ovFormSablon',
    tur: 'alt',
    baslik: 'Form şablonları',
    dinle: {
      click: formSablonTik,
      change: e => {
        const t = e.target;
        if (t.matches('[data-sablon-dosya]') && t.files && t.files[0]) {
          const d = t.files[0];
          t.value = '';
          formDosyaYukle(d);
        }
      },
      keydown: e => {
        if (e.key === 'Enter' && e.target.id === 'yonFormKod') {
          e.preventDefault();
          formKodlaYukle();
        }
      }
    }
  });
  if (!$('yonForm'))
    pencereKur('ovFormSablon', {
      govde:
        '<p class="aciklama">Kontrol formlarını (Form 110, Ek-4…) ve emniyet kurallarını kurucu yükler; herkesin telefonuna şifreli gider.</p>' +
        '<h3 class="bolum-bas ub-4">Yüklü şablonlar</h3><div id="yonForm"></div>' +
        '<h3 class="bolum-bas">Form kodu ile yükle</h3><div class="yigin dar">' +
        '<label class="alan"><span class="alan-ad">Form kodu</span><input class="girdi" id="yonFormKod" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="HF1.…"><span class="alan-not">Size iletilen, HF1. ile başlayan kodu yapıştırın.</span></label>' +
        '<button type="button" class="dugme ana tam" data-is="kod-yukle">' +
        ik('yukle') +
        'Kodla yükle</button></div>' +
        '<h3 class="bolum-bas">Dosyadan yükle</h3><button type="button" class="dugme tam" data-is="dosya-sec">' +
        ik('belge') +
        'Form dosyası seç</button><input type="file" accept=".json,application/json" hidden data-sablon-dosya>'
    });
  pencereAc(ov);
  yonFormCiz();
}
// Form şablonları penceresindeki dokunmalar
function formSablonTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'kod-yukle') formKodlaYukle();
  else if (is === 'dosya-sec') e.currentTarget.querySelector('[data-sablon-dosya]').click();
  else if (is === 'sablon-sil') formSablonSil(b.dataset.no, b);
  else if (is === 'sablon-yenile') yonFormCiz();
}
// Form kodunu mesaj alanının çözücüsüyle (formKodYukle) yükler
async function formKodlaYukle() {
  const i = $('yonFormKod'),
    b = document.querySelector('#ovFormSablon [data-is="kod-yukle"]');
  const kod = i ? i.value.trim() : '';
  if (!kod) {
    toast('Önce form kodunu yapıştırın');
    if (i) i.focus();
    return;
  }
  if (typeof formKodYukle !== 'function') {
    toast('Form kodu bu sürümde yüklenemiyor');
    return;
  }
  formDugmeBekle(b, true);
  try {
    await formKodYukle(kod);
  } finally {
    formDugmeBekle(b, false);
  }
}
// Bir şablonu onay alarak sunucudan siler
async function formSablonSil(id, b) {
  const f = FR.L.find(x => x.id === id);
  if (
    !(await onay(
      'Şablon silinsin mi?',
      (f ? f.kisa + ' şablonu' : 'Bu şablon') + ' herkesin telefonundan kalkar. Bu formla gönderilmiş kayıtlar silinmez.',
      { evet: 'Şablonu sil', tehlike: true }
    ))
  )
    return;
  b.disabled = true;
  const j = await kurucuSil({ ek: MSJ_EK + 'f' + formId10(id) });
  b.disabled = false;
  if (j) {
    toast('Şablon silindi');
    yonFormCiz();
  } else toast('Şablon silinemedi');
}

// ---- form doldurma ----
const FD = {
  f: null,
  adim: 0,
  bakim: '',
  cev: {},
  not: {},
  a: {},
  e: {},
  ack: '',
  talOk: false,
  im: { s: null, a: null },
  foto: {},
  fotoId: {},
  gid: '',
  taslakT: 0,
  istenen: '',
  zs: 0,
  hc: '', // formu dolduran hesabın kodu
  oz: '', // son kaydın özeti: "son değişiklik" saati yalnız içerik değişince ilerler
  dt: 0, // son gerçek değişiklik
  ciz: 0, // formun çizildiği an (dokunulmamış tarih ve saat gönderirken tazelenir)
  eski: null // boş açılan formda, üstündeki "Sürdür" ile geri alınabilecek eski yarım form
};
/* Yarım form 3 saat bu denetimin devamı sayılır. Daha eskisi (dünkü) kendiliğinden geri yüklenmez, yalnız "Sürdür" denince ve imzasız gelir;
   başka hesabın yarım formu hiç gelmez (v259: dünkü işaretler ve imza bugünün tarihiyle, ortak telefonda önceki sürücünün imzasıyla
   gidiyordu) */
const FORM_TAZE = 3 * 3600e3;
function formHesap() {
  return (kimBilgi() || {}).c || '';
}
function formTaslakOku(fid) {
  const T = (store.get('it_formTaslak') || {})[fid];
  return T && typeof T === 'object' && (T.hc == null || T.hc === formHesap()) ? T : null;
}
// Formun içeriğinin özeti; hiçbir şey girilmemişse ''
function formOzet() {
  const dolu = o => Object.keys(o).filter(k => o[k]);
  if (
    !Object.keys(FD.cev).length &&
    !Object.keys(FD.a).length &&
    !dolu(FD.not).length &&
    !dolu(FD.e).length &&
    !FD.ack &&
    !FD.talOk &&
    !FD.im.s &&
    !FD.im.a &&
    !Object.keys(FD.foto).length
  )
    return '';
  return JSON.stringify([
    FD.bakim,
    FD.cev,
    FD.not,
    FD.a,
    FD.e,
    FD.ack,
    FD.talOk,
    (FD.im.s || '').length,
    (FD.im.a || '').length,
    Object.keys(FD.foto).map(i => (FD.foto[i] || '').length)
  ]);
}
/* Bellekteki formu boşaltır (gönderilince, hesap değişince). cikis: hesap kapanıyor; yarım form bu hesabın koduyla telefonda kalır, sonra giren
   başkası onu görmez, sahibi yeniden girince bulur */
function formBirak(cikis) {
  if (cikis) {
    formSakla(true);
    const T = store.get('it_formTaslak') || {},
      hc = formHesap();
    let d = 0;
    for (const k in T) if (hc && T[k] && typeof T[k] === 'object' && T[k].hc == null) d = T[k].hc = hc;
    if (d) store.set('it_formTaslak', T);
  }
  clearTimeout(FD.zs);
  FD.f = null;
  FD.eski = null;
}
const formHbAtla = m => !!(m.hb && FD.bakim && FD.bakim !== 'Dönüş');
const formSecAd = s => String(s.ad || s.k || '').replace(/^[✓✔✗✘×⊗☐☑]\s*/u, '');
const formSecTon = (f, s) => (s.kotu ? 'tehlike' : s === f.secenek[0] ? 'olumlu' : 'bilgi');
// Kontrol formu penceresini açar: şablon yoksa yükleme/hata durumu, birden çoksa seçim, sonra adım adım form
async function formAc(fid) {
  const ov = formPencereKur({
    id: 'ovForm',
    tur: 'tam',
    baslik: 'Kontrol formu',
    dinle: {
      click: formTik,
      input: formGirdi,
      change: formDegisti,
      keydown: e => formSonrakiAlan(e, e.currentTarget.querySelector('.form-sayfa:not([hidden])') || e.currentTarget, formIleri),
      'pencere:kapandi': () => formSakla(true)
    }
  });
  if (!ov.querySelector('.form-ust')) {
    ov.querySelector('.p-bas').insertAdjacentHTML(
      'afterend',
      '<div class="p-sabit form-ust" hidden><span class="form-adim-yazi" id="frAdim"></span><div class="ilerleme" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-labelledby="frAdim"><i></i></div></div>'
    );
    ov.querySelector('.sheet').insertAdjacentHTML(
      'beforeend',
      '<input type="file" accept="image/*" capture="environment" hidden data-dosya>'
    );
    formKlavyeIzle(ov);
  }
  FD.istenen = typeof fid === 'string' ? fid : '';
  pencereAc(ov);
  if (!(FR.L.length && Date.now() - FR.t < 5 * 60000)) {
    formBaslik(ov, 'Kontrol formu', '');
    gizle(ov.querySelector('.form-ust'), true);
    pencereKur('ovForm', { govde: formBekleHTML('Formlar yükleniyor…'), alt: '' });
  }
  const L_ = await formlarOku();
  if (!pencereAcikMi(ov)) return;
  if (!L_.length) {
    formBaslik(ov, 'Kontrol formu', '');
    gizle(ov.querySelector('.form-ust'), true);
    pencereKur('ovForm', {
      alt: '',
      govde: FR.hata
        ? formBosHTML(
            'wifi-yok',
            'Formlar alınamadı',
            'Bağlantıyı denetleyip yeniden deneyin.',
            '<button type="button" class="dugme ana" data-is="yeniden">' + ik('yenile') + 'Yeniden dene</button>'
          )
        : kurucuMu()
          ? formBosHTML(
              'pano',
              'Henüz kontrol formu yok',
              'Form 110 ve Ek-4 gibi formları kurucu yükler: form kodunu ya da dosyasını yükleyin.',
              '<button type="button" class="dugme ana" data-is="sablonlar">' + ik('yukle') + 'Form şablonu yükle</button>'
            )
          : formBosHTML('pano', 'Kontrol formları henüz yüklenmedi', 'Formları kurucu yükler; kurucunuza bildirin.')
    });
    return;
  }
  if (!FD.istenen && L_.length > 1) return formSecimCiz(L_);
  await formBaslat(L_.find(x => x.id === FD.istenen) || L_[0]);
}
// Birden çok şablon varken doldurulacak formu seçtirir (yarım kalanlar işaretli)
function formSecimCiz(L_) {
  const ov = $('ovForm');
  formBaslik(ov, 'Kontrol formu', 'Doldurulacak formu seçin');
  gizle(ov.querySelector('.form-ust'), true);
  pencereKur('ovForm', {
    alt: '',
    govde:
      '<div class="liste">' +
      L_.map(
        f =>
          '<button type="button" class="satir" data-is="sablon-sec" data-no="' +
          esc(f.id) +
          '"><span class="satir-ik bilgi">' +
          ik('pano') +
          '</span><span class="satir-govde"><span class="satir-ad">' +
          esc(f.kisa) +
          '</span><span class="satir-alt kes-2">' +
          esc(f.ad) +
          '</span></span>' +
          (formTaslakOku(f.id) ? '<span class="etiket uyari">Taslak</span>' : '') +
          ik('ileri', 'satir-ok') +
          '</button>'
      ).join('') +
      '</div>'
  });
}
// Seçilen şablonla formu başlatır; bellekte ya da telefonda yarım kalanı varsa onu geri yükler. eski: "Sürdür" denen eski yarım form
async function formBaslat(f, eski) {
  if (!f) return;
  const hc = formHesap();
  if (FD.f && FD.hc !== hc) formBirak();
  if (FD.f && !eski) formSakla(true);
  if (FD.f && FD.f.id === f.id && (eski || Date.now() - FD.dt >= FORM_TAZE)) FD.f = null;
  if (!Array.isArray(f.secenek) || !f.secenek.length)
    f.secenek = [
      { k: 'ok', ad: 'Uygun' },
      { k: 'x', ad: 'Arızalı', kotu: 1 }
    ];
  if (!FD.f || FD.f.id !== f.id) {
    const K_ = eski || formTaslakOku(f.id),
      T = eski || !K_ || Date.now() - (+K_.t || 0) < FORM_TAZE ? K_ : null,
      nes = x => (x && typeof x === 'object' ? Object.assign({}, x) : {});
    Object.assign(FD, {
      adim: 0,
      bakim: f.bakim ? f.bakim[0] : '',
      cev: {},
      not: {},
      a: {},
      e: {},
      ack: '',
      talOk: false,
      im: { s: null, a: null },
      foto: {},
      fotoId: {},
      gid: '',
      taslakT: 0,
      hc,
      oz: '',
      dt: Date.now(),
      eski: T ? null : K_
    });
    if (T) {
      Object.assign(FD, {
        adim: eski ? 0 : +T.adim || 0,
        bakim: f.bakim && f.bakim.includes(T.bakim) ? T.bakim : FD.bakim,
        cev: nes(T.cev),
        not: nes(T.not),
        a: nes(T.a),
        e: nes(T.e),
        ack: String(T.ack || ''),
        talOk: !!T.talOk,
        im: eski ? FD.im : { s: formResim(T.im && T.im.s) ? T.im.s : null, a: formResim(T.im && T.im.a) ? T.im.a : null },
        fotoId: nes(T.fotoId),
        gid: typeof T.gid === 'string' ? T.gid : '',
        taslakT: +T.t || Date.now()
      });
      // eski formun tarihi ve saati bugünkü denetimin değildir: yeniden kendiliğinden yazılır
      if (eski) (f.alanlar || []).forEach(a => (a.oto === 'tarih' || a.oto === 'saat') && delete FD.a[a.k]);
      const ft = await formOnbOku('form-' + formId10(f.id));
      if (ft) for (const i of Object.keys(ft)) if (formResim(ft[i]) && (!T.fotoN || T.fotoN.includes(i))) FD.foto[i] = ft[i];
      FD.oz = formOzet();
      FD.dt = eski ? Date.now() : +T.t || Date.now();
    }
  }
  FD.f = f;
  formCiz();
}
// Formun adımları: bilgiler, her bölüm, tamamla
function formAdimlar(f) {
  return [{ ad: 'Bilgiler' }].concat(
    f.bolumler.map((b, bi) => ({ ad: b.ad || 'Bölüm ' + (bi + 1), bi })),
    [{ ad: 'İmza ve gönder' }]
  );
}
// Otomatik doldurulan alan değerleri (plaka, araç tipi, sürücü, tarih, saat, güzergah)
function formOtoDeger(a) {
  const ar = store.get('it_arac') || {},
    h = store.get('it_hesap') || {};
  if (a.oto === 'plaka') return benimPlaka();
  if (a.oto === 'tip') return ar.tip || '';
  if (a.oto === 'ben') return h.ad || '';
  if (a.oto === 'kom') return ar.kom || '';
  if (a.oto === 'tarih') return new Date().toLocaleDateString('tr-TR');
  if (a.oto === 'saat') {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  if (a.oto === 'guz') {
    try {
      return ar.tur === 'bagimsiz' && ar.varis ? 'Birlik → ' + ar.varis : ad(0) + ' – ' + ad(last());
    } catch (_) {
      return '';
    }
  }
  return '';
}
// Formun bütün adımlarını tek seferde çizer; adımlar arasında yalnız görünürlük değişir
function formCiz() {
  const f = FD.f,
    ov = $('ovForm'),
    A = formAdimlar(f);
  FD.adim = Math.min(Math.max(0, FD.adim | 0), A.length - 1);
  FD.ciz = Date.now();
  formBaslik(ov, f.kisa || 'Kontrol formu', f.ad || '');
  pencereKur('ovForm', {
    govde: A.map(
      (a, n) =>
        '<section class="form-sayfa" data-adim="' +
        n +
        '" aria-label="' +
        esc(a.ad) +
        '" hidden>' +
        (n === 0 ? formBilgiHTML(f) : n === A.length - 1 ? formTamamHTML(f) : formBolumHTML(f, a.bi)) +
        '</section>'
    ).join(''),
    alt:
      '<button type="button" class="dugme" data-is="geri">' +
      ik('geri') +
      'Geri</button><button type="button" class="dugme ana" data-is="ileri">İleri' +
      ik('ileri') +
      '</button><button type="button" class="dugme ana" id="frGonder" data-is="gonder" hidden>' +
      ik('gonder') +
      'Gönder</button>'
  });
  formFotoCiz();
  formAdimGoster(FD.adim);
}
// 1. adım: taslak bildirimi, uyarı, bakım türü ve formun üst alanları
function formBilgiHTML(f) {
  return (
    (FD.taslakT
      ? '<div class="bildiri bilgi">' +
        ik('bilgi') +
        '<div><b>Yarım kalan form geri yüklendi</b> (' +
        esc(formZaman(FD.taslakT)) +
        '). <button type="button" class="dugme sessiz kucuk" data-is="bastan">Baştan başla</button></div></div>'
      : FD.eski
        ? '<div class="bildiri bilgi">' +
          ik('bilgi') +
          '<div><b>Yarım kalan form var</b> (' +
          esc(formZaman(+FD.eski.t || 0)) +
          '). <button type="button" class="dugme sessiz kucuk" data-is="surdur">Sürdür</button></div></div>'
        : '') +
    (f.uyari ? '<div class="bildiri uyari ub-3">' + ik('uyari') + '<div>' + esc(f.uyari) + '</div></div>' : '') +
    '<div class="form ub-4">' +
    (Array.isArray(f.bakim) && f.bakim.length
      ? '<div class="alan"><span class="alan-ad" id="frBakimAd">Bakım türü</span><div class="bolumlu" role="group" aria-labelledby="frBakimAd">' +
        f.bakim
          .map(
            b =>
              '<button type="button" data-is="bakim" data-b="' +
              esc(b) +
              '"' +
              (b === FD.bakim ? ' class="on"' : '') +
              ' aria-pressed="' +
              (b === FD.bakim) +
              '">' +
              esc(b) +
              '</button>'
          )
          .join('') +
        '</div></div>'
      : '') +
    (f.alanlar || []).map(formAlanHTML).join('') +
    '</div>'
  );
}
// Formun bir üst alanı (metin, sayı, saat ya da seçim)
function formAlanHTML(a) {
  const v = FD.a[a.k] != null ? FD.a[a.k] : formOtoDeger(a);
  const ortak = ' class="girdi" data-a="' + esc(a.k) + '"';
  return (
    '<label class="alan"><span class="alan-ad">' +
    esc(a.ad) +
    '</span>' +
    (a.tip === 'secim' && Array.isArray(a.L)
      ? '<select' +
        ortak +
        '>' +
        a.L.map(x => '<option value="' + esc(x) + '"' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('') +
        '</select>'
      : '<input' +
        ortak +
        (a.tip === 'saat' ? ' type="time"' : a.tip === 'sayi' ? ' type="text" inputmode="numeric"' : ' type="text"') +
        (a.oto === 'plaka' ? ' autocapitalize="characters"' : '') +
        ' autocomplete="off" enterkeyhint="next" value="' +
        esc(v) +
        '">') +
    '</label>'
  );
}
// Bölüm adımı: maddeler ve seçenekleri; "kalanları uygun işaretle" kısayolu
function formBolumHTML(f, bi) {
  const M = f.bolumler[bi].maddeler || [];
  return (
    '<div class="bildiri tehlike form-adim-hata" role="alert" hidden>' +
    ik('hata') +
    '<div></div></div>' +
    '<div class="sira iki-uc"><span class="dipnot">' +
    M.length +
    ' madde</span><button type="button" class="dugme sessiz kucuk" data-is="tumu" data-no="' +
    bi +
    '">' +
    ik('onay') +
    'Kalanları ' +
    esc(formSecAd(f.secenek[0]).toLocaleLowerCase('tr')) +
    ' işaretle</button></div>' +
    '<div class="form-maddeler ub-2">' +
    M.map((m, mi) => formMaddeHTML(f, bi, m, mi)).join('') +
    '</div>' +
    (f.hbNot && M.some(m => m.hb) ? '<p class="dipnot ub-3">' + esc(f.hbNot) + '</p>' : '')
  );
}
// Tek madde: metin, seçenekler, arızalıysa açıklama alanı
function formMaddeHTML(f, bi, m, mi) {
  const k = bi + '-' + mi,
    c = FD.cev[k],
    s = f.secenek.find(x => x.k === c),
    kotu = !!(s && s.kotu),
    atla = formHbAtla(m);
  return (
    '<div class="form-madde' +
    (kotu ? ' form-kotu' : '') +
    (atla ? ' form-atla' : '') +
    '" data-k="' +
    k +
    '"' +
    (m.hb ? ' data-hb' : '') +
    '><p class="form-madde-ad" id="fm' +
    k +
    '"><span class="form-madde-no">' +
    (mi + 1) +
    '</span><span>' +
    (m.hb ? '<span class="etiket">HB</span> ' : '') +
    esc(m.t) +
    '</span></p>' +
    (m.hb ? '<p class="dipnot form-hb"' + (atla ? '' : ' hidden') + '>Haftalık bakım maddesi: bu bakımda isteğe bağlı.</p>' : '') +
    '<div class="bolumlu" role="group" aria-labelledby="fm' +
    k +
    '">' +
    f.secenek
      .map(
        x =>
          '<button type="button" data-is="sec" data-s="' +
          esc(x.k) +
          '"' +
          (x.k === c ? ' class="on"' : '') +
          ' aria-pressed="' +
          (x.k === c) +
          '">' +
          esc(formSecAd(x)) +
          '</button>'
      )
      .join('') +
    '</div><label class="alan form-madde-not"' +
    (kotu ? '' : ' hidden') +
    '><span class="alan-ad">Açıklama <small>(arıza / eksik)</small></span><input class="girdi" type="text" data-n="' +
    k +
    '" value="' +
    esc(FD.not[k] || '') +
    '" autocomplete="off" enterkeyhint="next"></label><p class="alan-hata form-madde-hata" hidden>Bu maddeyi işaretleyin.</p></div>'
  );
}
// Son adım: talimat, fotoğraflar, ek alanlar, imzalar ve açıklama
function formTamamHTML(f) {
  return (
    (f.not ? '<div class="bildiri uyari">' + ik('uyari') + '<div>' + esc(f.not) + '</div></div>' : '') +
    (f.talimat && Array.isArray(f.talimat.L)
      ? '<h3 class="bolum-bas ub-4">' +
        esc(f.talimat.ad || 'Özel talimat') +
        '</h3><details class="acilir"><summary>' +
        esc(f.talimat.ad || 'Özel talimat') +
        ' (' +
        f.talimat.L.length +
        ' madde)</summary><div class="acilir-ic"><ol class="adimlar">' +
        f.talimat.L.map(x => '<li>' + esc(x) + '</li>').join('') +
        '</ol></div></details><label class="secim ub-2"><input type="checkbox" data-is="talimat"' +
        (FD.talOk ? ' checked' : '') +
        '><i></i><span>Özel talimatı okudum, uygulayacağım</span></label><p class="alan-hata" id="frTalHata" hidden>Talimatı okuduğunuzu işaretleyin.</p>'
      : '') +
    (f.fotolar && f.fotolar.length
      ? '<h3 class="bolum-bas">Araç fotoğrafları</h3><div class="form-fotolar" id="frFoto"></div><p class="alan-not ub-2">' +
        (f.fotolar.some(p => p.zorunlu) ? '* işaretli fotoğraflar zorunludur. ' : '') +
        'Fotoğrafı değiştirmek için üstüne dokunun.</p><p class="alan-hata" id="frFotoHata" hidden></p>'
      : '') +
    (f.ekler || [])
      .map(
        x =>
          '<label class="alan ub-4"><span class="alan-ad">' +
          esc(x.ad) +
          '</span><textarea class="girdi" rows="2" data-e="' +
          esc(x.k) +
          '">' +
          esc(FD.e[x.k] || '') +
          '</textarea>' +
          (x.not ? '<span class="alan-not">' + esc(x.not) + '</span>' : '') +
          '</label>'
      )
      .join('') +
    (f.sonNot ? '<div class="bildiri uyari ub-4">' + ik('uyari') + '<div>' + esc(f.sonNot) + '</div></div>' : '') +
    '<h3 class="bolum-bas">İmzalar</h3><div class="form-imzalar">' +
    formImzaHTML('imzaS', 'Sürücü', 1) +
    formImzaHTML('imzaA', 'Araç komutanı', 0) +
    '</div><label class="alan ub-4"><span class="alan-ad">Açıklama / ilave hususlar <small>(isteğe bağlı)</small></span><textarea class="girdi" id="frAck" rows="3">' +
    esc(FD.ack || '') +
    '</textarea></label><p class="form-durum" id="frDur" role="status" aria-live="polite"></p>'
  );
}
// İmza alanı: parmakla imza atılan tuval ve temizle düğmesi
function formImzaHTML(id, ad, zorunlu) {
  return (
    '<div class="form-imza"><span class="alan-ad" id="' +
    id +
    'Ad">' +
    ad +
    (zorunlu ? '' : ' <small>(isteğe bağlı)</small>') +
    '</span><canvas class="form-imza-alan" id="' +
    id +
    '" role="img" aria-labelledby="' +
    id +
    'Ad"></canvas><button type="button" class="dugme sessiz kucuk" data-is="imza-sil" data-no="' +
    id +
    '">' +
    ik('sifirla') +
    'Temizle</button>' +
    (zorunlu ? '<p class="alan-hata" id="frImzaHata" hidden>Sürücü imzası gerekli.</p>' : '') +
    '</div>'
  );
}
// Fotoğraf kutularını (çekilmiş olanlar önizlemeli) çizer
function formFotoCiz() {
  const el = $('frFoto');
  if (!el || !FD.f) return;
  htmlYaz(
    el,
    FD.f.fotolar
      .map((p, i) => {
        const d = FD.foto[i];
        return (
          '<button type="button" class="form-foto' +
          (formResim(d) ? ' form-foto-var' : '') +
          '" data-is="foto" data-no="' +
          i +
          '" aria-label="' +
          esc(p.ad) +
          (formResim(d) ? ' fotoğrafını değiştir' : ' fotoğrafını çek') +
          '">' +
          (formResim(d) ? '<img src="' + esc(d) + '" alt="">' : ik('kamera')) +
          '<span class="form-foto-ad">' +
          esc(p.ad) +
          (p.zorunlu ? ' *' : '') +
          '</span></button>'
        );
      })
      .join('')
  );
}
// İstenen adımı gösterir; adım göstergesini, alt düğmeleri ve (son adımda) imza alanlarını günceller
function formAdimGoster(n) {
  const ov = $('ovForm'),
    A = formAdimlar(FD.f),
    son = A.length - 1;
  FD.adim = n;
  ov.querySelectorAll('.form-sayfa').forEach(s => gizle(s, +s.dataset.adim !== n));
  const ust = ov.querySelector('.form-ust'),
    il = ust.querySelector('.ilerleme'),
    oran = (n + 1) / A.length;
  gizle(ust, false);
  yaz($('frAdim'), 'Adım ' + (n + 1) + ' / ' + A.length + ' · ' + A[n].ad);
  il.style.setProperty('--oran', oran.toFixed(3));
  il.setAttribute('aria-valuenow', String(Math.round(oran * 100)));
  gizle(ov.querySelector('[data-is="geri"]'), n === 0);
  gizle(ov.querySelector('[data-is="ileri"]'), n === son);
  gizle($('frGonder'), n !== son);
  ov.querySelector('.p-govde').scrollTop = 0;
  if (n === son) formImzaHazirla();
  formSakla();
}
// İmza tuvallerini görünür olduklarında kurar (ölçü ancak görünürken alınır) ve kayıtlı imzayı geri çizer
function formImzaHazirla() {
  for (const [id, a] of [
    ['imzaS', 's'],
    ['imzaA', 'a']
  ]) {
    const cv = $(id);
    if (!cv || cv._kur) continue;
    cv._kur = 1;
    imzaKur(cv);
    if (formResim(FD.im[a])) {
      const im = new Image();
      im.onload = () => {
        cv.getContext('2d').drawImage(im, 0, 0, cv.width / 2, cv.height / 2);
        cv.dataset.bos = '';
      };
      im.src = FD.im[a];
    }
    cv.addEventListener('pointerup', () => {
      FD.im[a] = imzaVeri(cv);
      if (a === 's' && FD.im.s) gizle($('frImzaHata'), true);
      formSakla();
    });
  }
}
// Form penceresindeki dokunmaları tek yerden karşılar
function formTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b || b.tagName === 'INPUT') return;
  const is = b.dataset.is;
  if (is === 'sec') formSec(b);
  else if (is === 'bakim') formBakimSec(b.dataset.b);
  else if (is === 'tumu') formTumu(+b.dataset.no);
  else if (is === 'ileri') formIleri();
  else if (is === 'geri') FD.adim > 0 && formAdimGoster(FD.adim - 1);
  else if (is === 'gonder') formGonder();
  else if (is === 'foto') {
    const i = e.currentTarget.querySelector('input[data-dosya]');
    i.dataset.no = b.dataset.no;
    i.click();
  } else if (is === 'imza-sil') {
    const cv = $(b.dataset.no);
    if (cv && cv.temizle) cv.temizle();
    FD.im[b.dataset.no === 'imzaS' ? 's' : 'a'] = null;
    formSakla();
  } else if (is === 'bastan') formBastan();
  else if (is === 'surdur') formBaslat(FD.f, FD.eski);
  else if (is === 'sablon-sec') formBaslat(FR.L.find(x => x.id === b.dataset.no));
  else if (is === 'sablonlar') formSablonAc();
  else if (is === 'yeniden') formAc(FD.istenen);
}
// Metin girişlerini taslağa yazar
function formGirdi(e) {
  const t = e.target,
    d = t.dataset || {};
  if (d.a != null) FD.a[d.a] = t.value;
  else if (d.n != null) FD.not[d.n] = t.value;
  else if (d.e != null) FD.e[d.e] = t.value;
  else if (t.id === 'frAck') FD.ack = t.value;
  else return;
  formSakla();
}
// Onay kutusu, seçim kutusu ve fotoğraf dosyası değişimleri
function formDegisti(e) {
  const t = e.target;
  if (t.dataset.is === 'talimat') {
    FD.talOk = t.checked;
    if (t.checked) gizle($('frTalHata'), true);
    formSakla();
  } else if (t.hasAttribute('data-dosya')) formFotoAl(t);
  else if (t.tagName === 'SELECT') formGirdi(e);
}
// Bir maddenin seçeneğini işaretler; yalnız o maddenin görünümü değişir
function formSec(b) {
  const md = b.closest('.form-madde'),
    k = md.dataset.k,
    s = FD.f.secenek.find(x => x.k === b.dataset.s),
    kotu = !!(s && s.kotu);
  FD.cev[k] = b.dataset.s;
  md.querySelectorAll('[data-is="sec"]').forEach(x => {
    sinifYaz(x, 'on', x === b);
    x.setAttribute('aria-pressed', String(x === b));
  });
  sinifYaz(md, 'form-kotu', kotu);
  sinifYaz(md, 'form-eksik', false);
  gizle(md.querySelector('.form-madde-hata'), true);
  gizle(md.querySelector('.form-madde-not'), !kotu);
  formAdimHata();
  formSakla();
}
// Bakım türünü değiştirir; haftalık bakım (HB) maddelerinin isteğe bağlılığını günceller
function formBakimSec(bk) {
  const ov = $('ovForm'),
    atla = !!(bk && bk !== 'Dönüş');
  FD.bakim = bk;
  ov.querySelectorAll('[data-is="bakim"]').forEach(x => {
    sinifYaz(x, 'on', x.dataset.b === bk);
    x.setAttribute('aria-pressed', String(x.dataset.b === bk));
  });
  ov.querySelectorAll('.form-madde[data-hb]').forEach(md => {
    sinifYaz(md, 'form-atla', atla);
    gizle(md.querySelector('.form-hb'), !atla);
  });
  formSakla();
}
// Bölümde işaretlenmemiş (ve atlanmayan) maddeleri ilk seçenekle işaretler
function formTumu(bi) {
  const f = FD.f,
    ilk = f.secenek[0].k;
  (f.bolumler[bi].maddeler || []).forEach((m, mi) => {
    const k = bi + '-' + mi;
    if (FD.cev[k] || formHbAtla(m)) return;
    const b = document.querySelector('#ovForm .form-madde[data-k="' + k + '"] [data-s="' + CSS.escape(ilk) + '"]');
    if (b) formSec(b);
    else FD.cev[k] = ilk;
  });
  formSakla();
}
// Bölümün işaretlenmemiş maddelerini bulur; göster ise onları işaretleyip ilkine kaydırır
function formBolumDenetle(bi, goster) {
  const M = FD.f.bolumler[bi].maddeler || [],
    eksik = [];
  M.forEach((m, mi) => {
    if (!formHbAtla(m) && !FD.cev[bi + '-' + mi]) eksik.push(bi + '-' + mi);
  });
  if (goster) {
    const ov = $('ovForm');
    ov.querySelectorAll('.form-sayfa[data-adim="' + (bi + 1) + '"] .form-madde').forEach(md => {
      const yok = eksik.includes(md.dataset.k);
      sinifYaz(md, 'form-eksik', yok);
      gizle(md.querySelector('.form-madde-hata'), !yok);
    });
    formAdimHata(eksik.length);
    if (eksik.length) {
      const ilk = ov.querySelector('.form-madde[data-k="' + eksik[0] + '"]');
      if (ilk) ilk.scrollIntoView({ block: 'center' });
    }
  }
  return !eksik.length;
}
// Geçerli bölüm adımının hata kutusunu (eksik madde sayısı) günceller
function formAdimHata(n) {
  const s = document.querySelector('#ovForm .form-sayfa:not([hidden])'),
    h = s && s.querySelector('.form-adim-hata');
  if (!h) return;
  if (n == null) {
    if (h.hidden) return;
    n = s.querySelectorAll('.form-madde.form-eksik').length;
  }
  yaz(h.querySelector('div'), n + ' madde işaretlenmedi. Kırmızı çerçeveli maddeleri işaretleyin.');
  gizle(h, !n);
}
// Geçerli adımı denetler; eksik yoksa sonrakine geçer
function formIleri() {
  const A = formAdimlar(FD.f),
    n = FD.adim;
  if (n > 0 && n < A.length - 1 && !formBolumDenetle(A[n].bi, true)) return;
  if (n < A.length - 1) formAdimGoster(n + 1);
}
// Seçilen fotoğrafı küçültüp forma koyar (sınırlar v220 ile aynı: 1024 px, kalite 0,55)
async function formFotoAl(inp) {
  const d = inp.files && inp.files[0],
    i = inp.dataset.no;
  if (!d || !FD.f) return;
  formDurum('Fotoğraf hazırlanıyor…');
  try {
    FD.foto[i] = await fotoKucult(d, 1024, 0.55);
    delete FD.fotoId[i];
    formDurum('');
    formFotoCiz();
    gizle($('frFotoHata'), true);
    formOnbYaz('form-' + formId10(FD.f.id), FD.foto);
    formSakla();
  } catch (_) {
    formDurum('Fotoğraf okunamadı. Yeniden deneyin.', 1);
  }
  inp.value = '';
}
// Son adımdaki durum satırına yazar (hata ise kırmızı)
function formDurum(metin, hata) {
  const el = $('frDur');
  if (!el) return;
  yaz(el, metin);
  sinifYaz(el, 'form-durum-hata', !!hata);
}
// Formu onay alarak baştan başlatır (taslak ve fotoğrafları silinir)
async function formBastan() {
  if (
    !(await onay('Form baştan başlasın mı?', 'Bu formdaki işaretler, yazılar, fotoğraflar ve imzalar silinir.', {
      evet: 'Baştan başla',
      tehlike: true
    }))
  )
    return;
  const f = FD.f;
  formTaslakSil(f.id);
  FD.f = null;
  formBaslat(f);
}
// Bir şablonun taslağını telefondan ve önbellekten siler
function formTaslakSil(fid) {
  const T = store.get('it_formTaslak') || {};
  delete T[fid];
  if (Object.keys(T).length) store.set('it_formTaslak', T);
  else store.del('it_formTaslak');
  formOnbYaz('form-' + formId10(fid), null);
}
// Yarım kalan formu telefona yazar (fotoğraflar ayrıca önbellekte); hiçbir şey girilmemişse taslak tutulmaz
function formSakla(hemen) {
  clearTimeout(FD.zs);
  if (!hemen) {
    FD.zs = setTimeout(() => formSakla(true), 500);
    return;
  }
  const f = FD.f;
  if (!f) return;
  const oz = formOzet(),
    T = store.get('it_formTaslak') || {};
  const o = T[f.id];
  if (!oz && (FD.eski || (o && o.hc != null && o.hc !== FD.hc))) return; // boş açılan forma bir şey yazılmadı: eski yarım form durur
  if (oz !== FD.oz) {
    FD.oz = oz;
    FD.dt = Date.now();
  }
  if (oz)
    T[f.id] = {
      bakim: FD.bakim,
      adim: FD.adim,
      cev: FD.cev,
      not: FD.not,
      a: FD.a,
      e: FD.e,
      ack: FD.ack,
      talOk: FD.talOk,
      im: FD.im,
      fotoId: FD.fotoId,
      fotoN: Object.keys(FD.foto),
      gid: FD.gid,
      hc: FD.hc,
      t: FD.dt
    };
  else delete T[f.id];
  if (Object.keys(T).length) store.set('it_formTaslak', T);
  else store.del('it_formTaslak');
}
// Formu denetler, fotoğrafları yükler, kaydı yazar; komutana mesaj ve bildirim gönderir (metinler v220 ile aynı)
async function formGonder() {
  const f = FD.f,
    ov = $('ovForm');
  if (!f) return;
  if (Date.now() - FD.dt >= FORM_TAZE) {
    toast('Bu form ' + formZaman(FD.dt) + ' saatinde doldurulmuştu; bugünkü denetim için baştan açıldı');
    return formBaslat(f);
  }
  const A = formAdimlar(f),
    alanGir = a => ov.querySelector('[data-a="' + CSS.escape(a.k) + '"]');
  // açık kalan formun dokunulmamış tarihi ve saati gönderme anınınkidir
  if (Date.now() - FD.ciz > 30 * 60000)
    (f.alanlar || []).forEach(a => {
      const i = (a.oto === 'tarih' || a.oto === 'saat') && FD.a[a.k] == null && alanGir(a);
      if (i) i.value = formOtoDeger(a);
    });
  const plA = (f.alanlar || []).find(a => a.oto === 'plaka' || a.k === 'plaka'),
    plG = plA && alanGir(plA);
  if (plG && !plG.value.trim()) {
    formAdimGoster(0);
    plG.setAttribute('aria-invalid', 'true');
    plG.focus();
    toast('Aracın plakasını yazın');
    return;
  }
  for (let n = 1; n < A.length - 1; n++)
    if (!formBolumDenetle(A[n].bi, false)) {
      formAdimGoster(n);
      formBolumDenetle(A[n].bi, true);
      return;
    }
  let ilk = null;
  if (f.talimat && Array.isArray(f.talimat.L) && !FD.talOk) {
    gizle($('frTalHata'), false);
    ilk = ilk || $('frTalHata');
  }
  const zf = (f.fotolar || []).map((p, i) => (p.zorunlu && !FD.foto[i] ? p.ad : null)).filter(Boolean);
  if (zf.length) {
    yaz($('frFotoHata'), 'Eksik fotoğraf: ' + zf.join(', '));
    gizle($('frFotoHata'), false);
    ilk = ilk || $('frFotoHata');
  }
  if (!FD.im.s) {
    gizle($('frImzaHata'), false);
    ilk = ilk || $('frImzaHata');
  }
  if (ilk) {
    formDurum('Eksikleri tamamlayın.', 1);
    ilk.scrollIntoView({ block: 'center' });
    return;
  }
  if (!kimSor(false)) return;
  const dg = $('frGonder');
  formDugmeBekle(dg, true);
  /* Gönderilen, "Gönder"e basıldığı andaki formdur: fotoğraf yüklenirken pencere kapatılıp başka form açılabilir (v259: form, öbür formun
     işaretleriyle ve imzasız gidiyordu). bu(): ekrandaki form hâlâ bu form; saklaS: kendi taslağına yazar */
  const S = Object.assign({}, FD, {
      cev: Object.assign({}, FD.cev),
      not: Object.assign({}, FD.not),
      e: Object.assign({}, FD.e),
      im: Object.assign({}, FD.im),
      foto: Object.assign({}, FD.foto),
      fotoId: Object.assign({}, FD.fotoId)
    }),
    bu = () => FD.f === f && FD.hc === S.hc,
    durum = (m, h) => bu() && formDurum(m, h),
    saklaS = () => {
      if (bu()) {
        Object.assign(FD.fotoId, S.fotoId);
        FD.gid = S.gid;
        return formSakla(true);
      }
      const T = store.get('it_formTaslak') || {};
      if (T[f.id]) {
        T[f.id].fotoId = Object.assign({}, T[f.id].fotoId, S.fotoId);
        T[f.id].gid = S.gid;
        store.set('it_formTaslak', T);
      }
    };
  try {
    const alan = {};
    (f.alanlar || []).forEach(a => {
      const i = alanGir(a);
      alan[a.k] = i ? i.value.trim() : '';
    });
    const ekV = {};
    (f.ekler || []).forEach(x => {
      const v = String(S.e[x.k] || '').trim();
      if (v) ekV[x.k] = v;
    });
    const fotos = [],
      sira = Object.keys(S.foto).filter(i => S.foto[i]);
    for (const i of sira) {
      const p = f.fotolar[i] || { ad: 'Fotoğraf' };
      durum('Fotoğraf yükleniyor (' + (fotos.length + 1) + '/' + sira.length + ')…');
      if (!S.fotoId[i]) {
        S.fotoId[i] = await fotoYukle(S.foto[i], null, p.ad);
        saklaS();
      }
      fotos.push({ ad: p.ad, id: S.fotoId[i] });
    }
    const kotu = new Set(f.secenek.filter(s => s.kotu).map(s => s.k));
    const kotuL = Object.keys(S.cev).filter(k => kotu.has(S.cev[k]));
    const kim = kimBilgi();
    if (!S.gid) {
      S.gid = yeniId();
      saklaS();
    }
    const id = S.gid;
    const k = {
      id,
      f: f.id,
      kisa: f.kisa,
      ad: f.ad,
      bakim: S.bakim,
      alan,
      cev: S.cev,
      not: S.not,
      ack: S.ack || '',
      fotos,
      kotu: kotuL.length,
      birim: benimBirim(),
      ek: ekV,
      talOk: !!S.talOk,
      imza: { s: S.im.s || null, a: S.im.a || null },
      kim: { ad: kim.ad, c: kim.c },
      plaka: alan.plaka || benimPlaka() || 'plaka yazılmadı',
      bl: formMaddeleri(f), // işaretler bu maddelerindir: şablon sonradan değişse de kayıt aynı okunur
      sc: f.secenek.map(s => ({ k: s.k, ad: s.ad, kotu: s.kotu ? 1 : 0 })),
      t: Date.now(),
      durum: 'bekliyor'
    };
    durum('Gönderiliyor…');
    if (!(await satirYaz('k' + id, k))) throw new Error('Form kaydedilemedi. Bağlantıyı denetleyip yeniden gönderin.');
    FK.set(id, { t: Date.now(), k });
    const ozet =
      '📋 ' +
      f.kisa +
      (S.bakim ? ' (' + S.bakim + ')' : '') +
      ' – ' +
      k.plaka +
      ' · ' +
      (kotuL.length ? kotuL.length + ' madde arızalı/eksik' : 'tüm maddeler tamam') +
      ' · onay bekliyor';
    const gitti = await formIletisi(ozet, id, [
      '📋 ' +
        kim.ad.split(' ').slice(-2).join(' ') +
        ': ' +
        f.kisa +
        ' – ' +
        k.plaka +
        ' onayınızı bekliyor' +
        (kotuL.length ? ' (' + kotuL.length + ' arıza)' : ''),
      { yonetici: 1, birim: benimBirim() },
      'HİSAR – Kontrol formu'
    ]);
    if (!gitti) throw new Error('Form kaydedildi ama komutana mesajı gitmedi. Yeniden gönderin.');
    store.set('it_sonForm', { id, t: k.t, kisa: f.kisa });
    formTaslakSil(f.id);
    formDugmeBekle(dg, false);
    const onde = bu() || !pencereAcikMi('ovForm');
    if (bu()) {
      formBirak();
      pencereKapat('ovForm');
    }
    toast(
      (onde ? '' : f.kisa + ': ') +
        (gitti === 1 ? 'Form gönderildi, komutan onayı bekleniyor' : 'Form kaydedildi; bağlantı gelince komutana haber gidecek')
    );
    if (pencereAcikMi('ovKfL')) formListeYenile();
    else if (onde && typeof msjAc === 'function') msjAc('');
  } catch (e) {
    if (bu()) formDurum(e.message || 'Gönderilemedi', 1);
    else toast(f.kisa + ': ' + (e.message || 'Gönderilemedi'));
    formDugmeBekle(dg, false);
  }
}
// Kayda yazılan madde metinleri [{ ad, m: [{ t, hb }] }]
function formMaddeleri(f) {
  return (f.bolumler || []).map(b => ({ ad: b.ad, m: (b.maddeler || []).map(m => (m.hb ? { t: m.t, hb: 1 } : { t: m.t })) }));
}
/* Kaydın kendi maddeleriyle şablon. Şablon sonradan değiştiyse eski kayıttaki "Arızalı", yeni listenin aynı sıradaki maddesine yazılıyordu
   (v259). Eski sürümün kaydında maddeler yoktur: bugünkü şablon */
function formKayitSablon(k, f) {
  if (!f || !Array.isArray(k.bl)) return f;
  return Object.assign({}, f, {
    bolumler: k.bl
      .filter(b => b && Array.isArray(b.m))
      .map(b => ({ ad: String(b.ad || ''), maddeler: b.m.filter(m => m && m.t).map(m => ({ t: String(m.t), hb: m.hb ? 1 : 0 })) })),
    secenek: Array.isArray(k.sc) && k.sc.length ? k.sc.filter(s => s && s.k) : f.secenek
  });
}

// ---- kayıtlar: okuma, liste, ayrıntı, onay ----
// Kaydı okur (30 sn önbellek; taze istenirse sunucudan)
async function kfAl(id, taze) {
  const c = FK.get(id);
  if (c && !taze && Date.now() - c.t < 30000) return c.k;
  const k = await satirOku('k' + id);
  if (k && typeof k === 'object') FK.set(id, { t: Date.now(), k });
  return (k && typeof k === 'object' && k) || (c && c.k) || null;
}
// Kaydın durum adı ve tonu (form ya da görev başvurusu)
function kfDurum(k) {
  const D = k.tur === 'gorev' ? KF_DURUM_G : KF_DURUM;
  return D[k.durum] || D.bekliyor;
}
// Mesaj balonlarındaki form eklerini ([data-kf] yer tutucuları) özet kartla doldurur
function kfKartlari(kok) {
  if (!kok) return;
  kok.querySelectorAll('[data-kf]').forEach(async el => {
    const id = el.dataset.kf;
    if (!id) return;
    const k = await kfAl(id);
    const h = k
      ? kfKartHTML(k)
      : '<button type="button" class="form-kart" data-kf-ac="' +
        esc(id) +
        '"><span class="form-kart-bas"><span class="satir-ik">' +
        ik('pano') +
        '</span><span class="form-kart-ad"><b>Form açılamadı</b><small>Kayıt bulunamadı ya da bağlantı yok</small></span></span></button>';
    if (htmlYaz(el, h)) fotolariYukleDOM(el);
  });
}
// Mesajdaki form kartının işaretlemesi
function kfKartHTML(k) {
  const g = k.tur === 'gorev',
    d = kfDurum(k),
    kotu = +k.kotu > 0 ? Math.round(+k.kotu) : 0;
  const F = Array.isArray(k.fotos) ? k.fotos.filter(p => p && p.id).slice(0, 4) : [];
  return (
    '<button type="button" class="form-kart" data-kf-ac="' +
    esc(k.id) +
    '"><span class="form-kart-bas"><span class="satir-ik ' +
    (g ? 'bilgi' : kotu ? 'tehlike' : 'olumlu') +
    '">' +
    ik(g ? 'kamyon' : 'pano') +
    '</span><span class="form-kart-ad"><b class="kes">' +
    esc(g ? 'Göreve çıkış · ' + (k.plaka || '') : (k.kisa || 'Kontrol formu') + (k.bakim ? ' · ' + k.bakim : '')) +
    '</b><small class="kes">' +
    esc(
      g
        ? [k.tip, k.varis, k.cikis ? 'çıkış ' + k.cikis : ''].filter(Boolean).join(' · ')
        : [k.plaka, k.kim && k.kim.ad, hm(k.t)].filter(Boolean).join(' · ')
    ) +
    '</small></span></span><span class="sira iki-uc"><span class="form-kart-ozet' +
    (!g && kotu ? ' ton-yazi tehlike' : '') +
    '">' +
    esc(g ? 'Komutan: ' + (k.ak || '–') + ' · Sürücü: ' + (k.surucu || '–') : kotu ? kotu + ' madde arızalı/eksik' : 'Tüm maddeler tamam') +
    '</span><span class="etiket ' +
    d[1] +
    '">' +
    esc(d[2]) +
    '</span></span>' +
    (F.length
      ? '<span class="form-kart-fotolar">' +
        F.map(p => '<img data-foto="' + esc(p.id) + '" alt="' + esc(p.ad || 'Fotoğraf') + '">').join('') +
        '</span>'
      : '') +
    '<span class="form-kart-ac">Ayrıntı' +
    ik('ileri') +
    '</span></button>'
  );
}
const KFD = { id: '', k: null, f: null };
// Kaydın ayrıntı penceresini açar (önce bekleme durumu, sonra içerik); onaylayan için karar düğmeleri
async function kfDetay(id) {
  if (!id) return;
  const ov = formPencereKur({ id: 'ovKfD', tur: 'tam', baslik: 'Form ayrıntısı', dinle: { click: kfDetayTik } });
  KFD.id = id;
  KFD.k = null;
  formBaslik(ov, 'Form ayrıntısı', '');
  pencereKur('ovKfD', { govde: formBekleHTML('Form yükleniyor…'), alt: '' });
  pencereAc(ov);
  const k = await kfAl(id, true);
  if (KFD.id !== id) return;
  if (!k) {
    pencereKur('ovKfD', {
      govde: formBosHTML(
        'pano',
        'Form açılamadı',
        'Kayıt bulunamadı ya da bağlantı yok.',
        '<button type="button" class="dugme ana" data-is="kfd-yenile">' + ik('yenile') + 'Yeniden dene</button>'
      )
    });
    return;
  }
  const g = k.tur === 'gorev',
    f = g ? null : (await formlarOku()).find(x => x.id === k.f) || null;
  if (KFD.id !== id) return;
  KFD.k = k;
  KFD.f = g ? null : formKayitSablon(k, f);
  const karar = zincirdeMi(k.birim) && (k.kim || {}).c !== kimBilgi().c && k.durum !== 'onayli';
  formBaslik(ov, g ? 'Göreve çıkış' : k.kisa || 'Kontrol formu', k.plaka || '');
  pencereKur('ovKfD', {
    govde: g ? kfGorevHTML(k) : kfFormHTML(k, KFD.f),
    alt: karar
      ? '<button type="button" class="dugme" data-is="duzelt">Düzeltme iste</button><button type="button" class="dugme olumlu" data-is="onayla">' +
        (g ? 'Hareket izni ver' : 'Onayla') +
        '</button>'
      : ''
  });
  ov.querySelector('.p-govde').scrollTop = 0;
  fotolariYukleDOM(ov);
}
// Ayrıntıdaki durum kutusu ve kararın kimden geldiği
function kfDurumHTML(k) {
  const d = kfDurum(k),
    ikon = { olumlu: 'onay-daire', uyari: 'uyari', tehlike: 'hata' }[d[1]] || 'bilgi',
    kr = k.karar || null;
  return (
    '<div class="bildiri ' +
    d[1] +
    '" role="status">' +
    ik(ikon) +
    '<div><b>' +
    esc(d[0]) +
    '</b>' +
    (kr ? ' · ' + esc([kr.ad, kr.t ? formZaman(kr.t) : ''].filter(Boolean).join(' · ')) : '') +
    (kr && kr.not ? '<br>' + esc(kr.not) : '') +
    '</div></div>'
  );
}
// Ad–değer satırı (Telefon için arama bağlantısı); uzun ya da uzun sözcüklü değer iki sütunu birden kaplar
function formBilgiSatir(x) {
  const v = x[1] == null ? '' : String(x[1]);
  return (
    '<div' +
    (x[3] || v.length > 24 || /\S{12,}/.test(v) ? ' class="form-bilgi-genis"' : '') +
    '><dt>' +
    esc(x[0]) +
    '</dt><dd>' +
    (x[2] ? '<a href="' + esc(x[2]) + '">' + esc(x[1]) + '</a>' : esc(x[1])) +
    '</dd></div>'
  );
}
// Kaydın fotoğrafları (dokununca büyür)
function kfFotoHTML(k) {
  const F = Array.isArray(k.fotos) ? k.fotos.filter(p => p && p.id) : [];
  return F.length
    ? '<h3 class="bolum-bas">Fotoğraflar</h3><div class="form-galeri">' +
        F.map(
          p =>
            '<figure><img data-foto="' +
            esc(p.id) +
            '" alt="' +
            esc(p.ad || 'Fotoğraf') +
            '"><figcaption>' +
            esc(p.ad || '') +
            '</figcaption></figure>'
        ).join('') +
        '</div>'
    : '';
}
// Görev başvurusunun ayrıntısı
function kfGorevHTML(k) {
  const tel = String(k.tel || '').replace(/[^\d+]/g, '');
  return (
    kfDurumHTML(k) +
    '<dl class="form-bilgi ub-4">' +
    [
      ['Plaka', k.plaka],
      ['Araç tipi', k.tip],
      ['Araç komutanı', k.ak],
      ['Sürücü', k.surucu],
      ['Telefon', k.tel, tel.length >= 7 ? 'tel:' + tel : ''],
      ['Görev türü', k.gTurAd || (k.gTur === 'bagimsiz' ? 'Bağımsız görev' : 'Konvoy intikali')],
      ['Güzergah / varış', k.varis, '', 1],
      ['Çıkış saati', k.cikis],
      ['Personel / yük', k.yuk, '', 1],
      ['Başvuran', k.kim && k.kim.ad]
    ]
      .filter(x => x[1])
      .map(formBilgiSatir)
      .join('') +
    '</dl><h3 class="bolum-bas">Bilgi notu</h3><p class="form-not-metin">' +
    esc(k.not || '') +
    '</p>' +
    kfFotoHTML(k)
  );
}
// Kontrol formunun ayrıntısı: alanlar, madde sonuçları, ekler, imzalar, fotoğraflar, Form 110 çıktısı
function kfFormHTML(k, f) {
  const sec = {};
  (f && Array.isArray(f.secenek) ? f.secenek : []).forEach(s => (sec[s.k] = s));
  const alanlar = Object.keys(k.alan || {})
    .filter(x => k.alan[x])
    .map(x => {
      const a = f && (f.alanlar || []).find(y => y.k === x);
      return [a ? a.ad : x, k.alan[x]];
    });
  const imz = [
    ['Sürücü', k.imza && k.imza.s],
    ['Araç komutanı', k.imza && k.imza.a]
  ].filter(x => formResim(x[1]));
  return (
    kfDurumHTML(k) +
    '<p class="aciklama ub-4">' +
    esc(k.ad || '') +
    '</p><p class="dipnot">' +
    esc([k.kim && k.kim.ad, k.t ? new Date(k.t).toLocaleString('tr-TR') : ''].filter(Boolean).join(' · ')) +
    '</p><dl class="form-bilgi ub-4">' +
    [k.bakim ? ['Bakım', k.bakim] : null].concat(alanlar).filter(Boolean).map(formBilgiSatir).join('') +
    '</dl>' +
    (f
      ? f.bolumler
          .map((b, bi) => {
            const M = b.maddeler || [];
            return (
              '<h3 class="bolum-bas">' +
              esc(b.ad) +
              '</h3><div class="liste' +
              (M.length > 30 ? ' uzun' : '') +
              '">' +
              M.map((m, mi) => {
                const s = sec[(k.cev || {})[bi + '-' + mi]],
                  nt = (k.not || {})[bi + '-' + mi];
                return (
                  '<div class="satir sikisik"><span class="satir-govde"><span class="satir-ad">' +
                  (mi + 1) +
                  '. ' +
                  (m.hb ? '(HB) ' : '') +
                  esc(m.t) +
                  '</span>' +
                  (nt ? '<span class="satir-alt">' + esc(nt) + '</span>' : '') +
                  '</span><span class="etiket' +
                  (s ? ' ' + formSecTon(f, s) : '') +
                  '">' +
                  esc(s ? formSecAd(s) : 'İşaretsiz') +
                  '</span></div>'
                );
              }).join('') +
              '</div>'
            );
          })
          .join('')
      : '<div class="bildiri uyari ub-4">' + ik('uyari') + '<div>Form şablonu bulunamadı; madde sonuçları gösterilemiyor.</div></div>') +
    '<dl class="form-bilgi ub-4">' +
    ((f && f.ekler) || [])
      .filter(x => k.ek && k.ek[x.k])
      .map(x => [x.ad, k.ek[x.k], '', 1])
      .concat(k.ack ? [['Açıklama', k.ack, '', 1]] : [])
      .map(formBilgiSatir)
      .join('') +
    '</dl>' +
    (f && f.cikti === 'f110'
      ? '<button type="button" class="dugme tam ub-4" data-is="cikti">' + ik('yazdir') + 'Kâğıt Form 110 (yazdır / PDF)</button>'
      : '') +
    (imz.length
      ? '<h3 class="bolum-bas">İmzalar</h3><div class="form-galeri">' +
        imz
          .map(
            x =>
              '<figure><img class="form-imza-resim" src="' +
              esc(x[1]) +
              '" alt="' +
              esc(x[0]) +
              ' imzası"><figcaption>' +
              esc(x[0]) +
              '</figcaption></figure>'
          )
          .join('') +
        '</div>'
      : '') +
    kfFotoHTML(k)
  );
}
// Ayrıntı penceresindeki dokunmalar: onay, düzeltme, çıktı, yeniden dene
async function kfDetayTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is,
    k = KFD.k;
  if (is === 'kfd-yenile') kfDetay(KFD.id);
  else if (is === 'cikti' && k) formCikti(k, KFD.f);
  else if (is === 'duzelt' && k) formDuzeltmeAc(k);
  else if (is === 'onayla' && k) {
    const g = k.tur === 'gorev';
    if (
      !(await onay(
        g ? 'Hareket izni verilsin mi?' : 'Form onaylansın mı?',
        (k.plaka || '') + (g ? ' göreve çıkabilir; başvurana bildirilir.' : ' için form onaylanır; gönderene bildirilir.'),
        { evet: g ? 'İzin ver' : 'Onayla' }
      ))
    )
      return;
    formDugmeBekle(b, true);
    await kfKarar(k, 'onayli');
    formDugmeBekle(b, false);
  }
}
// Düzeltme notu kutusu (v220'deki prompt yerine)
function formDuzeltmeAc(k) {
  const ov = formPencereKur({
    id: 'ovKfDz',
    tur: 'orta',
    baslik: 'Düzeltme iste',
    dinle: {
      click: async e => {
        const b = e.target.closest('[data-is="dz-gonder"]');
        if (!b || !KFD.dz) return;
        formDugmeBekle(b, true);
        const ok = await kfKarar(KFD.dz, 'duzeltme', $('kfDzNot').value.trim());
        formDugmeBekle(b, false);
        if (ok) pencereKapat('ovKfDz');
      }
    }
  });
  KFD.dz = k;
  pencereKur('ovKfDz', {
    govde:
      '<label class="alan"><span class="alan-ad">Neyin düzeltilmesi gerekiyor?</span><textarea class="girdi" id="kfDzNot" rows="3" maxlength="400"></textarea><span class="alan-not">Not, ' +
      esc((k.kim && k.kim.ad) || 'gönderen') +
      ' adlı kişiye mesajla gider.</span></label>',
    alt: '<button type="button" class="dugme" data-kapat>Vazgeç</button><button type="button" class="dugme ana" data-is="dz-gonder">Gönder</button>'
  });
  pencereAc(ov);
  setTimeout(() => $('kfDzNot') && $('kfDzNot').focus(), 50);
}
// Kararı kaydeder: önce kaydı tazeden okur (başkası karar verdiyse ya da kayıt değiştiyse yazmaz), sonra mesaj ve bildirim
async function kfKarar(k, durum, not) {
  const ben = kimBilgi();
  const taze = await satirOku('k' + k.id);
  if (!taze || typeof taze !== 'object') {
    toast('Kayıt okunamadı. Bağlantıyı denetleyip yeniden deneyin.');
    return false;
  }
  FK.set(k.id, { t: Date.now(), k: taze });
  const oz = x => JSON.stringify(Object.assign({}, x, { durum: 0, karar: 0 }));
  if (taze.durum !== k.durum || JSON.stringify(taze.karar || null) !== JSON.stringify(k.karar || null) || oz(taze) !== oz(k)) {
    toast(
      taze.durum !== k.durum
        ? 'Bu kayda az önce karar verilmiş; güncel hâli gösteriliyor'
        : 'Kayıt az önce değişti; güncel hâli gösteriliyor'
    );
    pencereKapat('ovKfDz');
    kfDetay(k.id);
    return false;
  }
  const yeni = Object.assign({}, taze, { durum, karar: { ad: ben.ad, c: ben.c, t: Date.now(), not: not || '' } });
  if (!(await satirYaz('k' + k.id, yeni))) {
    toast('Kaydedilemedi. Bağlantıyı denetleyip yeniden deneyin.');
    return false;
  }
  FK.set(k.id, { t: Date.now(), k: yeni });
  const m =
    k.tur === 'gorev'
      ? (durum === 'onayli'
          ? '✅ HAREKET İZNİ VERİLDİ – ' + k.plaka + ' (' + (k.varis || '') + '). İyi yolculuklar.'
          : '↩ GÖREV BAŞVURUSUNDA DÜZELTME – ' + k.plaka + (not ? ': ' + not : '')) +
        ' (' +
        ben.ad +
        ')'
      : (durum === 'onayli'
          ? '✅ ' + k.kisa + ' ONAYLANDI – ' + k.plaka + (/dönüş/i.test(k.bakim || '') ? '.' : '. Göreve çıkabilirsiniz.')
          : '↩ ' + k.kisa + ' DÜZELTME İSTENDİ – ' + k.plaka + (not ? ': ' + not : '')) +
        ' (' +
        ben.ad +
        ')';
  const gitti = await formIletisi(
    m,
    k.id,
    k.kim && k.kim.c ? [m, { kime: [k.kim.c] }, k.tur === 'gorev' ? 'HİSAR – Hareket izni' : 'HİSAR – Kontrol formu'] : undefined
  );
  pencereKapat('ovKfD');
  toast(
    (durum === 'onayli' ? (k.tur === 'gorev' ? 'Hareket izni verildi' : 'Form onaylandı') : 'Düzeltme istendi') +
      (gitti === 1 ? '' : '; haber bağlantı gelince gidecek')
  );
  if (typeof msjCiz === 'function') msjCiz();
  if (pencereAcikMi('ovKfL')) formListeYenile();
  return true;
}
const KFL = { plaka: '', no: 0 };
// Gönderilmiş kontrol formları ve görev başvuruları listesi (mesajlardaki form eklerinden; isteğe bağlı plaka süzgeci)
function formListeAc(plaka) {
  KFL.plaka = typeof plaka === 'string' ? plaka : '';
  const ov = formPencereKur({
    id: 'ovKfL',
    tur: 'tam',
    baslik: 'Kontrol formları',
    dinle: {
      click: e => {
        const b = e.target.closest('[data-is]');
        if (!b) return;
        const is = b.dataset.is;
        if (is === 'ayrinti') kfDetay(b.dataset.no);
        else if (is === 'yeni') formAc();
        else if (is === 'sablonlar') formSablonAc();
        else if (is === 'yenile') formListeYenile(true);
      }
    }
  });
  formBaslik(ov, 'Kontrol formları', KFL.plaka);
  pencereKur('ovKfL', {
    alt:
      (kurucuMu() ? '<button type="button" class="dugme" data-is="sablonlar">' + ik('belge') + 'Şablonlar</button>' : '') +
      '<button type="button" class="dugme ana" data-is="yeni">' +
      ik('arti') +
      'Yeni form</button>'
  });
  pencereAc(ov);
  return formListeYenile(true);
}
// Liste penceresinin içeriğini kurar (önce bekleme durumu; sonra tek seferde liste ya da boş/hata durumu)
async function formListeYenile(ilk) {
  const ov = $('ovKfL');
  if (!ov || !pencereAcikMi(ov)) return;
  const no = ++KFL.no,
    govde = ov.querySelector('.p-govde');
  if (ilk) htmlYaz(govde, formBekleHTML('Formlar yükleniyor…'));
  try {
    await msjOku();
  } catch (_) {}
  const ids = [
    ...new Set(
      (MS.L || [])
        .filter(m => m.kf)
        .map(m => m.kf)
        .reverse()
        .concat([store.get('it_sonForm'), store.get('it_gorev')].map(x => x && x.id))
        .filter(x => typeof x === 'string' && x)
    )
  ];
  const al = L_ =>
    Promise.all(
      L_.map(id => {
        const c = FK.get(id);
        return kfAl(id, !c || c.k.durum === 'bekliyor').catch(() => null);
      })
    );
  /* Son 30 kayıt ve ondan eski olup hâlâ onay bekleyenlerin hepsi (v259: 34 form beklerken en eskileri hiç görünmüyordu). Eskiler ekran
     çizildikten sonra okunur, liste gerekiyorsa yenilenir */
  const son = await al(ids.slice(0, 30)),
    ciz = (L_, not_) => no === KFL.no && formListeCiz(govde, L_, not_);
  if (no !== KFL.no) return;
  ciz(son, ids.length > 30);
  if (ids.length <= 30) return;
  const eski = [];
  for (let i = 30; i < Math.min(ids.length, 300) && no === KFL.no; i += 15) eski.push(...(await al(ids.slice(i, i + 15))));
  const bek = eski.filter(k => k && k.durum === 'bekliyor');
  if (bek.length) ciz(son.concat(bek), true);
}
// Form listesini çizer (not_: yalnız son 30 kayıt ve bekleyenler gösteriliyor)
function formListeCiz(govde, L_, not_) {
  L_ = L_.filter(k => k && k.id && (!KFL.plaka || k.plaka === KFL.plaka)).sort((a, b) => (b.t || 0) - (a.t || 0));
  htmlYaz(
    govde,
    L_.length
      ? '<div class="liste' +
          (L_.length > 30 ? ' uzun' : '') +
          '">' +
          L_.map(formListeSatir).join('') +
          '</div>' +
          (not_ ? '<p class="dipnot ub-3">Son 30 form ve onay bekleyenlerin hepsi</p>' : '')
      : navigator.onLine === false
        ? formBosHTML(
            'wifi-yok',
            'Bağlantı yok',
            'Formlar bağlantı gelince görünür.',
            '<button type="button" class="dugme" data-is="yenile">' + ik('yenile') + 'Yeniden dene</button>'
          )
        : formBosHTML('pano', 'Henüz gönderilmiş form yok', 'Doldurduğunuz formlar ve komutan onayları burada görünür.')
  );
}
// Liste satırı: form ya da görev başvurusu, kim, ne zaman, durum
function formListeSatir(k) {
  const g = k.tur === 'gorev',
    d = kfDurum(k),
    kotu = +k.kotu > 0 ? Math.round(+k.kotu) : 0;
  return (
    '<button type="button" class="satir" data-is="ayrinti" data-no="' +
    esc(k.id) +
    '"><span class="satir-ik ' +
    (g ? 'bilgi' : kotu ? 'tehlike' : 'olumlu') +
    '">' +
    ik(g ? 'kamyon' : 'pano') +
    '</span><span class="satir-govde"><span class="satir-ad sira"><span class="kes">' +
    esc(g ? 'Göreve çıkış' : k.kisa || 'Kontrol formu') +
    '</span><span class="etiket ' +
    d[1] +
    '">' +
    esc(d[2]) +
    '</span></span><span class="satir-alt kes-2">' +
    esc([k.plaka, formZaman(k.t), kotu ? kotu + ' arıza' : '', k.kim && k.kim.ad].filter(Boolean).join(' · ')) +
    '</span></span>' +
    ik('ileri', 'satir-ok') +
    '</button>'
  );
}
// Mesajlardaki form kartına dokununca ayrıntı açılır (tek, belge düzeyinde dinleyici)
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-kf-ac]');
  if (b) kfDetay(b.dataset.kfAc);
});
// Menüde "Emniyet formları" öğesi varsa listeyi açar (menü işaretlemesi çatı alanınındır)
setTimeout(() => {
  const b = $('bForm');
  if (b) b.onclick = () => formListeAc();
}, 0);
