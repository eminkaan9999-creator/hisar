// ===== Rütbe, birlik ve görev: profil formu, profil penceresi, birlik yapısı =====
const RUTBELER = [
  ['Erbaş ve erler', ['Er', 'Onb.', 'Çvş.', 'Uzm.Onb.', 'Uzm.Çvş.']],
  ['Astsubaylar', ['Astsb.Çvş.', 'Astsb.Kd.Çvş.', 'Astsb.Üçvş.', 'Astsb.Kd.Üçvş.', 'Astsb.Bçvş.', 'Astsb.Kd.Bçvş.']],
  ['Subaylar', ['Asteğm.', 'Tğm.', 'Ütğm.', 'Yzb.', 'Bnb.', 'Yb.', 'Alb.', 'Tuğg.', 'Tümg.', 'Korg.', 'Org.']],
  ['Sivil', ['Dvl.Me.', 'Sivil Personel']]
];
const SINIFLAR = [
  '',
  'Tnk.',
  'P.',
  'Top.',
  'Mu.',
  'İs.',
  'Ulş.',
  'Ord.',
  'Lv.',
  'Ks.',
  'İst.',
  'Hv.Svn.',
  'Hrt.',
  'Tbp.',
  'Mly.',
  'Hv.Sav.'
];
const GOREVLER = [
  ['Yöneticiler (onay yetkisi alır)', ['Tabur Komutanı', 'Bölük Komutanı', 'Bölük Astsubayı', 'Takım Komutanı']],
  [
    'Diğer görevler',
    [
      'Tabur Komutan Yardımcısı',
      'Tabur Astsubayı',
      'Karargâh Subayı',
      'Karargâh Astsubayı',
      'Tank Komutanı',
      'Nişancı',
      'Sürücü',
      'Yükleyici',
      'Muhabere',
      'Bakım ve Onarım',
      'Sağlık',
      'Lojistik',
      'Diğer'
    ]
  ]
];
const YON_GOREV = { 'Tabur Komutanı': 5, 'Bölük Komutanı': 4, 'Bölük Astsubayı': 3, 'Takım Komutanı': 2 };
const VARS_BIRLIK = {
  tabur: 'Tabur',
  bolukler: [
    { ad: 'Tabur Karargâhı', takimlar: ['Karargâh'] },
    { ad: 'Karargâh ve Destek Bölüğü', takimlar: ['Bölük Karargâhı', "1'inci Takım", "2'nci Takım", "3'üncü Takım"] },
    { ad: "1'inci Bölük", takimlar: ['Bölük Karargâhı', "1'inci Takım", "2'nci Takım", "3'üncü Takım"] },
    { ad: "2'nci Bölük", takimlar: ['Bölük Karargâhı', "1'inci Takım", "2'nci Takım", "3'üncü Takım"] },
    { ad: "3'üncü Bölük", takimlar: ['Bölük Karargâhı', "1'inci Takım", "2'nci Takım", "3'üncü Takım"] }
  ]
};
// Kayıtlı birlik yapısı (yoksa varsayılan)
const birlikAl = () => store.get('it_birlik') || VARS_BIRLIK;
// Birlik yapısını sunucudan alır (kurulum yoksa "kur" işlevinden); alınamazsa kayıtlı olanı döndürür
async function birlikYukle() {
  try {
    const j = CFG ? await hesapIstek({ islem: 'birlik' }) : await hesapKurIstek({ islem: 'birlik' });
    if (j && j.birlik && Array.isArray(j.birlik.bolukler)) {
      store.set('it_birlik', j.birlik);
      return j.birlik;
    }
  } catch (_) {}
  return birlikAl();
}
// Türkçe büyük harf (soyad için)
const trBuyuk = s =>
  String(s || '')
    .trim()
    .toLocaleUpperCase('tr-TR');
// Her sözcüğün ilk harfi büyük (ad için)
const trBas = s =>
  String(s || '')
    .trim()
    .split(/\s+/)
    .map(w => (w ? w[0].toLocaleUpperCase('tr-TR') + w.slice(1).toLocaleLowerCase('tr-TR') : ''))
    .join(' ');
// Profilden görünen ad: "Tnk.Yzb. Ahmet YILMAZ"
function gorAd(p) {
  return ((p.sinif || '') + (p.rutbe || '')).trim() + ' ' + trBas(p.adi) + ' ' + trBuyuk(p.soyadi);
}
// Profil alanlarının işaretlemesi; kimlikler önekle başlar (hs: başvuru formu, pf: profil penceresi)
function profilAlanHTML(on) {
  const hata = id => '<span class="alan-hata" id="' + on + id + 'Hata" hidden></span>';
  const sec = (id, ad, ic) =>
    '<div class="alan"><label class="alan-ad" for="' +
    on +
    id +
    '">' +
    ad +
    '</label><select class="girdi" id="' +
    on +
    id +
    '" aria-describedby="' +
    on +
    id +
    'Hata">' +
    ic +
    '</select>' +
    hata(id) +
    '</div>';
  const gir = (id, ad, oz) =>
    '<div class="alan"><label class="alan-ad" for="' +
    on +
    id +
    '">' +
    ad +
    '</label><input class="girdi" id="' +
    on +
    id +
    '" ' +
    oz +
    ' aria-describedby="' +
    on +
    id +
    'Hata">' +
    hata(id) +
    '</div>';
  const grup = L =>
    L.map(([g, l]) => '<optgroup label="' + esc(g) + '">' + l.map(x => '<option>' + esc(x) + '</option>').join('') + '</optgroup>').join(
      ''
    );
  return (
    '<div class="izgara-2">' +
    sec('Rutbe', 'Rütbe', '<option value="">Seçin…</option>' + grup(RUTBELER)) +
    sec(
      'Sinif',
      'Sınıf <small>(isteğe bağlı)</small>',
      SINIFLAR.map(x => '<option value="' + esc(x) + '">' + (x ? esc(x) : '—') + '</option>').join('')
    ) +
    '</div><div class="izgara-2">' +
    gir('Adi', 'Ad', 'autocomplete="given-name" autocapitalize="words" spellcheck="false" enterkeyhint="next" placeholder="Ahmet"') +
    gir(
      'Soyadi',
      'Soyad',
      'autocomplete="family-name" autocapitalize="characters" spellcheck="false" enterkeyhint="next" placeholder="YILMAZ"'
    ) +
    '</div>' +
    sec('Bl', 'Bölük / birim', '') +
    sec('Tk', 'Takım / kısım', '') +
    sec('Gorev', 'Görev', '<option value="">Seçin…</option>' + grup(GOREVLER)) +
    '<div class="bildiri bilgi" id="' +
    on +
    'On" hidden></div>'
  );
}
// Profil formunu ilk gerektiğinde kurar ve olaylarını bağlar (açılışta kurulmaz); yeni kurulduysa doğru döner
function profilFormuHazirla(on) {
  const k = $(on + 'Pf');
  if (!k || k.firstChild) return false;
  k.innerHTML = profilAlanHTML(on);
  const degisti = e => {
    const t = e.target;
    if (t.id === on + 'Bl' && e.type === 'change') profilTakimDoldur(on, birlikAl());
    if (t.hasAttribute('aria-invalid')) hsAlanHata(t, '');
    profilOnizle(on);
  };
  k.addEventListener('input', degisti);
  k.addEventListener('change', degisti);
  return true;
}
// Bölük seçimine göre takım listesini doldurur; takımı olmayan bölükte takım seçimi kapanır
function profilTakimDoldur(on, B, tk) {
  const s = $(on + 'Tk'),
    b = (B.bolukler || []).find(x => x.ad === $(on + 'Bl').value),
    L = (b ? b.takimlar || [] : []).slice();
  if (tk && !L.includes(tk)) L.push(tk); // eski yapıdaki takım da seçili kalabilsin
  s.innerHTML = L.length ? L.map(x => '<option>' + esc(x) + '</option>').join('') : '<option value="">—</option>';
  s.disabled = !L.length;
  if (tk) s.value = tk;
}
// Bölük ve takım seçicilerini verilen birlik yapısıyla yeniden kurar; seçili değerler korunur
function birlikSecKur(on, B, p) {
  const bl = $(on + 'Bl');
  if (!bl) return;
  B = B && Array.isArray(B.bolukler) ? B : birlikAl();
  p = p || {};
  const L = B.bolukler.map(x => x.ad);
  if (p.bl && !L.includes(p.bl)) L.push(p.bl); // eski yapıdaki bölük de seçili kalabilsin
  bl.innerHTML = '<option value="">Seçin…</option>' + L.map(x => '<option>' + esc(x) + '</option>').join('');
  bl.value = p.bl || '';
  profilTakimDoldur(on, B, p.tk);
  profilOnizle(on);
}
// Profil formunu verilen profille doldurur
function profilAlanKur(on, p) {
  profilFormuHazirla(on);
  p = p || {};
  $(on + 'Rutbe').value = p.rutbe || '';
  $(on + 'Sinif').value = p.sinif || '';
  $(on + 'Adi').value = p.adi || '';
  $(on + 'Soyadi').value = p.soyadi || '';
  $(on + 'Gorev').value = p.gorev || '';
  birlikSecKur(on, birlikAl(), p);
}
// Görünecek adı ve yönetici görevinin onay kapsamını formun altında gösterir
function profilOnizle(on) {
  const el = $(on + 'On');
  if (!el) return;
  const q = profilOku(on),
    y = YON_GOREV[q.gorev],
    ad = q.adi || q.soyadi ? 'Görünecek ad: <b>' + esc(gorAd(q)) + '</b>' : '',
    yon = y
      ? q.gorev +
        ' onaylanınca ' +
        (y >= 5 ? 'tüm taburun' : y >= 3 ? 'kendi bölüğünün' : 'kendi takımının') +
        ' başvurularını onaylayabilir.'
      : '';
  htmlYaz(el, ad || yon ? ik('kullanici') + '<div>' + ad + (ad && yon ? '<br>' : '') + esc(yon) + '</div>' : '');
  gizle(el, !(ad || yon));
}
// Formdaki profili okur (boşluklar sadeleşir, ad ve soyad baş harfi büyük)
function profilOku(on) {
  const v = k => (($(on + k) && $(on + k).value) || '').trim().replace(/\s+/g, ' ');
  return {
    rutbe: v('Rutbe'),
    sinif: v('Sinif'),
    adi: trBas(v('Adi')),
    soyadi: trBas(v('Soyadi')),
    bl: v('Bl'),
    tk: v('Tk'),
    gorev: v('Gorev')
  };
}
// Profildeki bütün eksik ve hatalı alanlar: [alan, ileti] listesi
function profilHatalar(p) {
  const H = [],
    harf = /[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/;
  if (!p.rutbe) H.push(['Rutbe', 'Rütbenizi seçin.']);
  if (!harf.test(p.adi)) H.push(['Adi', 'Adınızı yazın.']);
  if (!harf.test(p.soyadi)) H.push(['Soyadi', 'Soyadınızı yazın.']);
  if (!p.bl) H.push(['Bl', 'Bölüğünüzü seçin.']);
  if (!p.gorev) H.push(['Gorev', 'Görevinizi seçin.']);
  else if (p.rutbe && YON_GOREV[p.gorev] && !subayMi((p.sinif || '') + p.rutbe + ' x'))
    H.push(['Gorev', p.gorev + ' görevi yalnız subay ve astsubaylar içindir. Görevinizi değiştirin.']);
  return H;
}

// Profil penceresini açar; hesabı olmayan kullanıcıya hesap penceresi gösterilir
function profilAc(zorunlu) {
  const h = store.get('it_hesap');
  if (!h || !h.c) return hesapAc();
  pencereKapat('ovMenu');
  profilAlanKur('pf', h.profil || profilTahmin(h.ad));
  yaz($('pfBaslik'), h.profil ? 'Profilim' : 'Profilinizi tamamlayın');
  yaz(
    $('pfAcik'),
    h.profil
      ? 'Rütbe, birlik ya da görev değiştiğinde güncelleyin. Giriş adınız ve şifreniz değişmez.'
      : 'Rütbenizi, birliğinizi ve görevinizi seçin. Komutanlar yalnız kendi birliklerinin başvurularını onaylar. Giriş adınız ve şifreniz değişmez.'
  );
  yaz($('pfSonra'), h.profil && !zorunlu ? 'Vazgeç' : 'Sonra');
  hsHataTemizle('pf');
  hsDurumYaz($('pfDur'), '');
  if (!pencereAcikMi('ovProfil')) hsBasaAl('ovProfil');
  pencereAc('ovProfil');
  birlikYukle().then(B => {
    if (pencereAcikMi('ovProfil')) birlikSecKur('pf', B, profilOku('pf'));
  });
}
// Eski biçimli addan ("Tnk.Yzb. Ahmet YILMAZ") rütbe, sınıf, ad ve soyadı tahmin eder
function profilTahmin(ad) {
  const s = String(ad || '').trim();
  const m = /^([A-Za-zÇĞİÖŞÜçğıöşü.]*\.)\s*(.+)$/.exec(s);
  let on = '',
    ad_ = s;
  if (m) {
    on = m[1];
    ad_ = m[2];
  }
  const k = ad_.split(/\s+/);
  const soy = k.length > 1 ? k.pop() : '';
  const p = { adi: k.join(' '), soyadi: soy ? trBas(soy) : '' };
  const R = RUTBELER.flatMap(x => x[1]).sort((a, b) => b.length - a.length);
  const r = R.find(x => on.endsWith(x));
  if (r) {
    p.rutbe = r;
    const sn = on.slice(0, on.length - r.length);
    if (SINIFLAR.includes(sn)) p.sinif = sn;
  }
  return p;
}
// Profili kaydeder; yanıt gelene dek çıkış yapıldıysa eski hesap geri yazılmaz
async function profilKaydet() {
  if (profilKaydet.surer) return;
  const p = profilOku('pf'),
    H = profilHatalar(p);
  hsHataTemizle('pf');
  hsDurumYaz($('pfDur'), '');
  if (H.length) return H.forEach(([a, m], i) => hsAlanHata('pf' + a, m, i === 0));
  const h = store.get('it_hesap');
  if (!h || !h.c) return;
  if (navigator.onLine === false) return hsDurumYaz($('pfDur'), 'İnternet bağlantısı yok. Bağlanınca yeniden kaydedin.', 'tehlike');
  profilKaydet.surer = 1;
  const b = $('pfKaydet');
  hsDugmeBekle(b, true);
  let j;
  try {
    j = await hesapIstek({ islem: 'profil', c: h.c, oturum: store.get('it_oturum') || '', profil: p, ad: gorAd(p) });
  } finally {
    profilKaydet.surer = 0;
    hsDugmeBekle(b, false);
  }
  const g = store.get('it_hesap');
  if (!g || g.c !== h.c) return; // çıkış yarışı: bu arada çıkış yapıldı
  if (!j) return hsDurumYaz($('pfDur'), 'Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.', 'tehlike');
  if (j.oturum === 0) return hesapYenidenGiris(j.hata);
  if (!j.tamam) return hsDurumYaz($('pfDur'), j.hata || 'Kaydedilemedi.', 'tehlike');
  g.profil = j.profil || p;
  if (j.ad) g.ad = j.ad;
  store.set('it_hesap', g);
  pencereKapat('ovProfil');
  toast('Profil kaydedildi');
  hesapMenuGuncelle();
  izleyenBildir();
  hesapDurumKontrol(true);
}
// Onaylı hesabın profili eksikse oturumda bir kez, başka pencere açık değilken profil penceresini açar
function profilEksikKontrol() {
  const h = store.get('it_hesap');
  if (!hesapVar() || !h || h.profil || CS.profilSoruldu || document.querySelector('.ov.open')) return;
  CS.profilSoruldu = 1;
  profilAc(false);
}
