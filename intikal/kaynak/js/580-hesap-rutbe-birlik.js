// ===== Rütbe, birlik ve görev (Hisar 360 tarzı birlik sistemi) =====
const RUTBELER = [
  ['Erbaş ve erler', ['Er', 'Onb.', 'Çvş.', 'Uzm.Onb.', 'Uzm.Çvş.']],
  ['Astsubaylar', ['Astsb.Çvş.', 'Astsb.Kd.Çvş.', 'Astsb.Üçvş.', 'Astsb.Kd.Üçvş.', 'Astsb.Bçvş.', 'Astsb.Kd.Bçvş.']],
  ['Subaylar', ['Tğm.', 'Ütğm.', 'Yzb.', 'Bnb.', 'Yb.', 'Alb.', 'Tuğg.']],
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
const birlikAl = () => store.get('it_birlik') || VARS_BIRLIK;
async function birlikYukle() {
  try {
    const j = CFG
      ? await hesapIstek({ islem: 'birlik' })
      : await fetch(SB + '/functions/v1/kur', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
          body: JSON.stringify({ islem: 'birlik' })
        }).then(r => r.json());
    if (j && j.birlik && Array.isArray(j.birlik.bolukler)) {
      store.set('it_birlik', j.birlik);
      return j.birlik;
    }
  } catch (_) {}
  return birlikAl();
}
const trBuyuk = s =>
  String(s || '')
    .trim()
    .toLocaleUpperCase('tr-TR');
const trBas = s =>
  String(s || '')
    .trim()
    .split(/\s+/)
    .map(w => (w ? w[0].toLocaleUpperCase('tr-TR') + w.slice(1).toLocaleLowerCase('tr-TR') : ''))
    .join(' ');
function gorAd(p) {
  return ((p.sinif || '') + (p.rutbe || '')).trim() + ' ' + trBas(p.adi) + ' ' + trBuyuk(p.soyadi);
}
function profilAlanHTML(on) {
  const sel = (id, ic) => '<select id="' + on + id + '" class="pfS">' + ic + '</select>';
  const opt = L =>
    L.map(([g, l]) => '<optgroup label="' + esc(g) + '">' + l.map(x => '<option>' + esc(x) + '</option>').join('') + '</optgroup>').join(
      ''
    );
  return (
    '<div class="pfIzg"><label>Rütbe' +
    sel('Rutbe', '<option value="">Seçin…</option>' + opt(RUTBELER)) +
    '</label><label>Sınıf <i>(isteğe bağlı)</i>' +
    sel('Sinif', SINIFLAR.map(x => '<option value="' + esc(x) + '">' + (x ? esc(x) : '—') + '</option>').join('')) +
    '</label></div>' +
    '<div class="pfIzg"><label>Ad<input id="' +
    on +
    'Adi" autocomplete="given-name" autocapitalize="words" placeholder="Ahmet"></label><label>Soyad<input id="' +
    on +
    'Soyadi" autocomplete="family-name" autocapitalize="characters" placeholder="YILMAZ"></label></div>' +
    '<label>Bölük / birim' +
    sel('Bl', '') +
    '</label><label>Takım / kısım' +
    sel('Tk', '') +
    '</label>' +
    '<label>Görev' +
    sel('Gorev', '<option value="">Seçin…</option>' + opt(GOREVLER)) +
    '</label>' +
    '<p class="pfOn" id="' +
    on +
    'On"></p>'
  );
}
function profilAlanKur(on, p) {
  const B = birlikAl();
  const bl = $(on + 'Bl'),
    tk = $(on + 'Tk');
  bl.innerHTML = '<option value="">Seçin…</option>' + B.bolukler.map(x => '<option>' + esc(x.ad) + '</option>').join('');
  const tkDoldur = () => {
    const b = B.bolukler.find(x => x.ad === bl.value);
    const L = b ? b.takimlar : [];
    tk.innerHTML = L.length ? L.map(x => '<option>' + esc(x) + '</option>').join('') : '<option value="">—</option>';
    tk.disabled = !L.length;
  };
  bl.onchange = () => {
    tkDoldur();
    onizle();
  };
  const onizle = () => {
    const q = profilOku(on),
      y = YON_GOREV[q.gorev];
    $(on + 'On').innerHTML =
      (q.adi || q.soyadi ? 'Görünecek ad: <b>' + esc(gorAd(q)) + '</b>' : '') +
      (y
        ? '<br><span class="pfY">★ ' +
          esc(q.gorev) +
          ' onaylanınca ' +
          (y >= 5 ? 'tüm taburun' : y >= 3 ? 'kendi bölüğünün' : 'kendi takımının') +
          ' başvurularını onaylayabilir.</span>'
        : '');
  };
  ['Rutbe', 'Sinif', 'Adi', 'Soyadi', 'Tk', 'Gorev'].forEach(k => {
    const e_ = $(on + k);
    e_.oninput = e_.onchange = onizle;
  });
  p = p || {};
  $(on + 'Rutbe').value = p.rutbe || '';
  $(on + 'Sinif').value = p.sinif || '';
  $(on + 'Adi').value = p.adi || '';
  $(on + 'Soyadi').value = p.soyadi || '';
  bl.value = p.bl || '';
  tkDoldur();
  if (p.tk) tk.value = p.tk;
  $(on + 'Gorev').value = p.gorev || '';
  onizle();
}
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
function profilHata(p) {
  if (!p.rutbe) return 'Rütbenizi seçin.';
  if (YON_GOREV[p.gorev] && !subayMi((p.sinif || '') + p.rutbe + ' x'))
    return p.gorev + ' görevi yalnız subay ve astsubaylar içindir. Görevinizi değiştirin.';
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/.test(p.adi)) return 'Adınızı yazın.';
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/.test(p.soyadi)) return 'Soyadınızı yazın.';
  if (!p.bl) return 'Bölüğünüzü seçin.';
  if (!p.gorev) return 'Görevinizi seçin.';
  return '';
}
let HS_MOD = 'giris';
function hsModAyarla(m) {
  HS_MOD = m;
  $('hsSek')
    .querySelectorAll('button')
    .forEach(b => b.classList.toggle('on', b.dataset.k === m));
  $('hsKayitAlan').hidden = m !== 'kayit';
  $('hsGirisAlan').hidden = m !== 'giris';
  $('hsGiris').hidden = m !== 'giris';
  $('hsKayit').hidden = m !== 'kayit';
  $('hsSifre').autocomplete = m === 'kayit' ? 'new-password' : 'current-password';
  $('hsDur').textContent = '';
  $('hsSifre2Alan').hidden = m !== 'kayit';
  $('hsBaslik').textContent = m === 'kayit' ? 'Hesap Oluştur' : 'Hesap Girişi';
  if (m === 'kayit') {
    profilAlanKur('hs', null);
    birlikYukle().then(() => {
      const p = profilOku('hs');
      profilAlanKur('hs', p);
    });
  }
}
// profil tamamlama / düzenleme
function profilAc(zorunlu) {
  const h = store.get('it_hesap');
  if (!h || !h.c) return;
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  $('pfBaslik').textContent = h.profil ? 'Profilim' : 'Profilinizi tamamlayın';
  $('pfAcik').innerHTML = h.profil
    ? 'Rütbe, birlik ya da görev değiştiğinde güncelleyin. Giriş adınız değişmez.'
    : 'Rütbenizi, birliğinizi ve görevinizi seçin. Komutanlar yalnız kendi birliklerinin başvurularını onaylar. Giriş adınız ve şifreniz değişmez.';
  profilAlanKur('pf', h.profil || profilTahmin(h.ad));
  $('pfDur').textContent = '';
  $('pfSonra').hidden = !!zorunlu && false;
  $('ovProfil').classList.add('open');
  birlikYukle().then(() => profilAlanKur('pf', profilOku('pf')));
}
function profilTahmin(ad) {
  const s = String(ad || '').trim();
  const m = /^([A-Za-zÇĞİÖŞÜçğıöşü.]*\.)\s*(.+)$/.exec(s);
  let ön = '',
    ad_ = s;
  if (m) {
    ön = m[1];
    ad_ = m[2];
  }
  const k = ad_.split(/\s+/);
  const soy = k.length > 1 ? k.pop() : '';
  const p = { adi: k.join(' '), soyadi: soy ? trBas(soy) : '' };
  const R = RUTBELER.flatMap(x => x[1]).sort((a, b) => b.length - a.length);
  const r = R.find(x => ön.endsWith(x));
  if (r) {
    p.rutbe = r;
    const sn = ön.slice(0, ön.length - r.length);
    if (SINIFLAR.includes(sn)) p.sinif = sn;
  }
  return p;
}
async function profilKaydet() {
  const p = profilOku('pf'),
    e_ = profilHata(p);
  if (e_) {
    $('pfDur').textContent = e_;
    return;
  }
  const h = store.get('it_hesap');
  $('pfDur').textContent = 'Kaydediliyor…';
  const j = await hesapIstek({ islem: 'profil', c: h.c, oturum: store.get('it_oturum') || '', profil: p, ad: gorAd(p) });
  if (!j || !j.tamam) {
    $('pfDur').textContent = (j && j.hata) || 'Kaydedilemedi';
    return;
  }
  h.profil = j.profil;
  if (j.ad) h.ad = j.ad;
  store.set('it_hesap', h);
  $('ovProfil').classList.remove('open');
  toast('Profil kaydedildi');
  try {
    izleyenBildir();
    hesapDurumKontrol(true);
  } catch (_) {}
}
function profilEksikKontrol() {
  try {
    const h = store.get('it_hesap');
    if (!hesapVar() || !h || h.profil || CS.profilSoruldu || document.querySelector('.ov.open')) return;
    CS.profilSoruldu = 1;
    profilAc(false);
  } catch (_) {}
}
// birlik yapısını düzenleme (kurucu)
function birlikMetin(B) {
  return B.bolukler.map(b => b.ad + ': ' + b.takimlar.join(', ')).join('\n');
}
function birlikCoz(t) {
  const L = String(t || '')
    .split('\n')
    .map(x => x.trim())
    .filter(Boolean)
    .map(sat => {
      const i = sat.indexOf(':');
      const ad = (i < 0 ? sat : sat.slice(0, i)).trim();
      const tk =
        i < 0
          ? []
          : sat
              .slice(i + 1)
              .split(',')
              .map(x => x.trim())
              .filter(Boolean);
      return { ad, takimlar: tk };
    })
    .filter(x => x.ad);
  return L;
}
async function birlikKaydet() {
  const L = birlikCoz($('yonBirlik').value);
  if (!L.length) {
    toast('En az bir bölük yazın');
    return;
  }
  const h = store.get('it_hesap');
  const B = { tabur: ($('yonTabur').value || 'Tabur').trim(), bolukler: L };
  const j = await hesapIstek({ islem: 'ayarKaydet', c: h.c, oturum: store.get('it_oturum') || '', veri: { birlik: B } });
  if (j && j.tamam) {
    store.set('it_birlik', B);
    toast('Birlik yapısı kaydedildi');
  } else toast((j && j.hata) || 'Kaydedilemedi');
}

setTimeout(() => {
  $('hsSek')
    .querySelectorAll('button')
    .forEach(b => (b.onclick = () => hsModAyarla(b.dataset.k)));
  $('pfKaydet').onclick = profilKaydet;
  $('pfSonra').onclick = () => $('ovProfil').classList.remove('open');
  $('bProfil').onclick = () => profilAc(false);
  $('yonBirlikK').onclick = birlikKaydet;
  birlikYukle();
}, 0);
setInterval(profilEksikKontrol, 5000);
setTimeout(() => {
  $('hsPf').innerHTML = profilAlanHTML('hs');
  $('pfPf').innerHTML = profilAlanHTML('pf');
}, 0);
