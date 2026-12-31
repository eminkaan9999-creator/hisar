// ===== Göreve çıkış (izinli intikal) başvurusu: adım adım form, talimat fotoğrafı tarama, hareket izni yoklama, izinsiz hareket uyarısı, dijital imza =====
// Telefonda: it_gorevTaslak (yarım kalan başvuru; v220 alanları + adım, not ve fotoğraf bilgileri) · it_gorev (son başvuru ve durumu) · it_arac

// Belge fotoğrafını okunaklı olsun diye gri tona çevirip karşıtlığını açar (sınırlar v220 ile aynı)
async function fotoTara(dosya) {
  const d = await fotoKucult(dosya, 1400, 0.9);
  const img = await new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = d;
  });
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  const D = x.getImageData(0, 0, c.width, c.height),
    p = D.data;
  const H = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) {
    const g = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) | 0;
    p[i] = g;
    H[g]++;
  }
  let n = 0,
    lo = 0,
    hi = 255;
  const top = p.length / 4;
  for (let i = 0; i < 256; i++) {
    n += H[i];
    if (n > top * 0.02) {
      lo = i;
      break;
    }
  }
  n = 0;
  for (let i = 255; i >= 0; i--) {
    n += H[i];
    if (n > top * 0.08) {
      hi = i;
      break;
    }
  }
  if (hi < lo) hi = lo;
  if (hi - lo < 90) lo = Math.max(0, hi - 200);
  if (hi < 120) {
    hi = Math.min(255, lo + 200);
  }
  const k = 255 / Math.max(60, hi - lo);
  for (let i = 0; i < p.length; i += 4) {
    let v = (p[i] - lo) * k;
    v = v > 235 ? 255 : v < 0 ? 0 : v;
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  x.putImageData(D, 0, 0);
  return c.toDataURL('image/jpeg', 0.6);
}
const GT_TURLER = [
  'Konvoy intikali',
  'İkmal faaliyeti',
  'Kışla ekmeği (ekmek ikmali)',
  'İaşe / erzak ikmali',
  'Akaryakıt ikmali',
  'Su ikmali',
  'Mühimmat ikmali',
  'Malzeme / teçhizat nakli',
  'Personel nakli',
  'İzinli personel nakli',
  'Sağlık / hastane sevki',
  'Posta / evrak',
  'Atış / tatbikat intikali',
  'Nöbet değişimi',
  'Bakım / onarım (ana bakım)',
  'Keşif',
  'Garnizon içi görev',
  'Garnizon dışı görev',
  'Diğer'
];
const gtTurKod = t => (t === 'Konvoy intikali' || t === 'konvoy' ? 'konvoy' : 'bagimsiz');
const GT_ADIM = ['Araç', 'Personel', 'Görev', 'Bilgi notu', 'Fotoğraflar'];
const GT_FOTO = [
  { ad: 'Araç emniyet talimatı', zorunlu: 1, tara: 1 },
  { ad: 'Hız talimatı', zorunlu: 1, tara: 1 }
];
const GD = {
  foto: {},
  fotoId: {},
  ek: [],
  ekId: [],
  eski: {},
  eskiEk: [],
  gid: '',
  adim: 0,
  notElle: false,
  kurulu: false,
  dzId: '',
  zs: 0
};
// Bilgi notunu hazır biçimde üretir (metin biçimi v220 ile aynı; dışarıya giden metindir)
function gtNotUret() {
  const v = id => ($(id) ? $(id).value : '').trim();
  const tur = v('gtTur') || 'Konvoy intikali',
    pl = v('gtPl').toUpperCase(),
    tip = v('gtTip'),
    ak = v('gtAk'),
    sr = v('gtSr'),
    guz = v('gtVar'),
    yuk = v('gtYuk'),
    ck = v('gtCk');
  const h = store.get('it_hesap') || {},
    p = h.profil || {},
    birlik = N().y || [p.tk && p.tk !== 'Bölük Karargâhı' ? p.tk : '', p.bl].filter(Boolean).join(' / ');
  const d = new Date(),
    s = /^(\d{1,2})[.:](\d{2})$/.exec(ck);
  // çıkış saati 2 saatten çok geçmişse yarınındır: akşam, sabah 06.00 için yapılan başvuru 16 saat öncesinin tarihini yazıyordu (v259)
  if (s && d - new Date(d).setHours(+s[1], +s[2], 0, 0) > 2 * 3600e3) d.setDate(d.getDate() + 1);
  const tarih = d.toLocaleDateString('tr-TR');
  const ic = (/\(([^)]+)\)/.exec(tur) || [])[1];
  const amac = (ic || tur).replace(/\s*\(.*\)/, '');
  const baslik = tur
    .replace(/\s*\(.*\)/, '')
    .split(' ')
    .map(w => (w ? w[0].toLocaleUpperCase('tr-TR') + w.slice(1) : ''))
    .join(' ');
  return (
    'Komutanım,\n\nOLAY;\n' +
    (tur === 'Konvoy intikali' ? 'Konvoy İntikali' : baslik + ' Kapsamında İntikal') +
    (guz ? ' (' + guz + ')' : '') +
    '\n\nOLAY YERİ;\n' +
    (birlik || '…') +
    '\n\nOLAY ÖZETİ;\n1. ' +
    tarih +
    ' günü saat ' +
    (ck || '….') +
    ' itibarıyla ' +
    (pl || '…') +
    ' plakalı ' +
    (tip || 'araç') +
    ' ile ' +
    (guz || '…') +
    ' güzergahında ' +
    amac.toLocaleLowerCase('tr') +
    ' maksadıyla intikal icra edilecektir.\n\n2. Araç komutanı ' +
    (ak || '…') +
    ', sürücü ' +
    (sr || '…') +
    (yuk ? '; ' + yuk : '') +
    '.\n\n3. Gerekli intikal emniyet tedbirleri alınmış, araç ve personel göreve hazırdır.\n\nArz ederim.'
  );
}
// Telefonun bildiği personel adları (komutan/sürücü önerileri için)
function personelAdlari() {
  const S = new Set();
  Object.values(MS.kisi || {}).forEach(k => k.ad && S.add(k.ad));
  (AR.L || []).forEach(o => {
    o.ad && S.add(o.ad);
    o.kom && S.add(o.kom);
  });
  MS.L.forEach(m => m.kim && m.kim.ad && S.add(m.kim.ad));
  const h = store.get('it_hesap');
  if (h && h.ad) S.add(h.ad);
  return [...S].sort((a, b) => a.localeCompare(b, 'tr'));
}
/* Geçerli hareket izni varsa onu verir: onaylı, 36 saatten yeni (aradaki konaklama sayılmaz, 252) ve konvoydaki aracın kendi izni (başka plakaya
   verilen izin bu aracın değildir). Yarınki görev için başka araçla başvurulunca bugünkü aracın izni it_gorevOnceki'de durur (v259) */
function gorevIzin() {
  const pl = AR.w != null ? nbPk((store.get('it_arac') || {}).plaka) : '',
    an = Date.now();
  return (
    [store.get('it_gorev'), store.get('it_gorevOnceki')].find(
      g => g && g.durum === 'onayli' && an - g.t - konakPayi(g.t, an) < 36 * 3600e3 && (!pl || !nbPk(g.plaka) || nbPk(g.plaka) === pl)
    ) || null
  );
}
// Hızlı konvoyda (420 hz) ve intikali yürütürken takibi başkasına geçen araçta (480 aracDevir) hareket izni beklenmez; kışladan bağımsız
// görevdeki araç bunun dışındadır
function izinGerekmez() {
  const a = store.get('it_arac') || {};
  return (!!(CFG && CFG.n && CFG.n.hz) || (!!a.ana && a.ana === (gzIid() || 1))) && a.tur !== 'bagimsiz';
}
// Başvuru penceresini açar; yarım kalan başvuru (bellekte ya da telefonda) ya da düzeltme istenen başvuru geri yüklenir
async function gorevAc() {
  if (!kimSor(false)) return;
  const ov = formPencereKur({
    id: 'ovGorev',
    tur: 'tam',
    baslik: 'İzinli intikal oluştur',
    dinle: {
      click: gorevTik,
      input: gorevGirdi,
      change: gorevDegisti,
      keydown: e => formSonrakiAlan(e, e.currentTarget.querySelector('.form-sayfa:not([hidden])') || e.currentTarget, gorevIleri),
      mousedown: e => {
        if (e.target.closest('[data-tip]')) e.preventDefault();
      },
      focusin: e => {
        if (e.target.id === 'gtTip') gorevTipCiz();
      },
      focusout: e => {
        const k = $('gtTipK');
        if (e.target.id === 'gtTip' && k && !(e.relatedTarget && k.contains(e.relatedTarget))) gorevTipKapat();
      },
      'pencere:kapandi': () => gorevSakla(true)
    }
  });
  if (!ov.querySelector('.form-ust')) {
    ov.querySelector('.p-bas').insertAdjacentHTML(
      'afterend',
      '<div class="p-sabit form-ust" hidden><span class="form-adim-yazi" id="gtAdim"></span><div class="ilerleme" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-labelledby="gtAdim"><i></i></div></div>'
    );
    ov.querySelector('.sheet').insertAdjacentHTML(
      'beforeend',
      '<input type="file" accept="image/*" capture="environment" hidden data-dosya="tara"><input type="file" accept="image/*" multiple hidden data-dosya="ek">'
    );
  }
  const gv = store.get('it_gorev'),
    dzl = gv && gv.durum === 'duzeltme' ? gv : null;
  pencereAc(ov);
  if (GD.kurulu && GD.dzId === (dzl ? dzl.id : '')) {
    gorevDatalist();
    return;
  }
  let son = store.get('it_gorevTaslak') || null;
  GD.foto = {};
  GD.fotoId = {};
  GD.ek = [];
  GD.ekId = [];
  GD.eski = {};
  GD.eskiEk = [];
  GD.gid = '';
  if (son) {
    const nes = x => (x && typeof x === 'object' ? Object.assign({}, x) : {});
    GD.eski = nes(son.eskiFoto);
    GD.eskiEk = Array.isArray(son.eskiEk) ? son.eskiEk.filter(p => p && p.id) : [];
    GD.fotoId = nes(son.fotoId);
    GD.ekId = Array.isArray(son.ekId) ? son.ekId.slice() : [];
    GD.gid = typeof son.gid === 'string' ? son.gid : '';
    const ft = await formOnbOku('gorev');
    if (ft) {
      for (const i of Object.keys(ft.foto || {})) if (formResim(ft.foto[i])) GD.foto[i] = ft.foto[i];
      GD.ek = (Array.isArray(ft.ek) ? ft.ek : []).filter(formResim);
    }
    if (GD.ekId.length > GD.ek.length) GD.ekId.length = GD.ek.length;
  } else if (dzl) {
    formBaslik(ov, 'İzinli intikal oluştur', 'Düzeltme');
    gizle(ov.querySelector('.form-ust'), true);
    pencereKur('ovGorev', { govde: formBekleHTML('Önceki başvuru yükleniyor…'), alt: '' });
    const k0 = await kfAl(dzl.id).catch(() => null);
    if (k0) {
      son = {
        plaka: k0.plaka,
        tip: k0.tip,
        ak: k0.ak,
        surucu: k0.surucu,
        tel: k0.tel,
        tur: k0.gTurAd,
        gTurAd: k0.gTurAd,
        cikis: k0.cikis,
        varis: k0.varis,
        yuk: k0.yuk,
        not: k0.not
      };
      (k0.fotos || []).forEach(f => {
        if (!f || !f.id) return;
        const i = GT_FOTO.findIndex(x => x.ad === f.ad);
        if (i >= 0) GD.eski[i] = f.id;
        else GD.eskiEk.push({ ad: f.ad || 'Ek', id: f.id });
      });
    }
  }
  if (!pencereAcikMi(ov)) return;
  GD.dzId = dzl ? dzl.id : '';
  gorevCiz(son || {}, dzl, gv);
}
// Başvuru formunu (beş adım) tek seferde çizer ve alanları doldurur
function gorevCiz(son, dzl, gv) {
  const ov = $('ovGorev'),
    ar = store.get('it_arac') || {},
    h = store.get('it_hesap') || {};
  const t0 = son.tur || ar.gTurAd || '';
  const tur = GT_TURLER.includes(son.gTurAd)
    ? son.gTurAd
    : GT_TURLER.includes(t0)
      ? t0
      : t0 === 'bagimsiz'
        ? 'Garnizon dışı görev'
        : 'Konvoy intikali';
  const d = new Date(Date.now() + 15 * 60000);
  const V = {
    gtPl: son.plaka || ar.plaka || '',
    gtTip: son.tip || ar.tip || '',
    gtAk: son.ak || ar.kom || '',
    gtSr: son.surucu || (ar.gorev === 'Sürücü' ? h.ad : '') || '',
    gtTel: son.tel || ar.tel || '',
    gtCk: son.cikis || String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
    gtVar: son.varis || '',
    gtYuk: son.yuk || ''
  };
  const iz = gorevIzin(),
    bek = gv && gv.durum === 'bekliyor' ? gv : null;
  const alan = ({ id, ad, ek, not, zorunlu }) =>
    '<label class="alan"><span class="alan-ad">' +
    ad +
    (zorunlu ? '' : ' <small>(isteğe bağlı)</small>') +
    '</span><input class="girdi" id="' +
    id +
    '" ' +
    ek +
    ' value="' +
    esc(V[id]) +
    '" aria-describedby="' +
    id +
    'H">' +
    (not ? '<span class="alan-not">' + not + '</span>' : '') +
    '<span class="alan-hata" id="' +
    id +
    'H" hidden></span></label>';
  const sayfa = (n, ic) => '<section class="form-sayfa" data-adim="' + n + '" aria-label="' + GT_ADIM[n] + '" hidden>' + ic + '</section>';
  formBaslik(ov, 'İzinli intikal oluştur', dzl ? 'Düzeltme' : 'Göreve çıkış başvurusu');
  sinifYaz(ov.querySelector('.p-govde'), 'merkez', false);
  pencereKur('ovGorev', {
    govde:
      sayfa(
        0,
        (dzl
          ? '<div class="bildiri uyari" role="status">' +
            ik('uyari') +
            '<div><b>Komutan düzeltme istedi' +
            (dzl.not ? ':</b> ' + esc(dzl.not) : '.</b>') +
            '<br>Önceki başvurunuz aşağıda; düzeltip yeniden gönderin.</div></div>'
          : bek
            ? '<div class="bildiri uyari" role="status">' +
              ik('saat') +
              '<div><b>Hareket izni bekleyen başvurunuz var</b> (' +
              esc([bek.plaka, formZaman(bek.t)].filter(Boolean).join(' · ')) +
              '). Yeni başvuru gönderirseniz izin yalnız yenisi için izlenir.</div></div>'
            : iz
              ? '<div class="bildiri olumlu" role="status">' +
                ik('onay-daire') +
                '<div><b>Hareket izniniz var</b> (' +
                esc([iz.plaka, formZaman(iz.t)].filter(Boolean).join(' · ')) +
                ').</div></div>'
              : '') +
          '<div class="bildiri bilgi ub-3">' +
          ik('bilgi') +
          '<div><b>Hareket izni</b> verilmeden araç göreve çıkmaz.</div></div>' +
          '<div class="form ub-4">' +
          alan({
            id: 'gtPl',
            ad: 'Plaka',
            ek: 'type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="next" placeholder="ör. 06 AB 123"',
            zorunlu: 1
          }) +
          '<div class="alan"><label class="alan-ad" for="gtTip">Araç tipi</label><div class="girdi-kap">' +
          ik('ara') +
          '<input class="girdi" id="gtTip" type="text" autocomplete="off" spellcheck="false" enterkeyhint="next" placeholder="Kirpi, Unimog, BMC, otobüs…" role="combobox" aria-expanded="false" aria-controls="gtTipK" aria-autocomplete="list" aria-describedby="gtTipH" value="' +
          esc(V.gtTip) +
          '"></div><div class="liste gorev-tip-liste" id="gtTipK" role="listbox" aria-label="Araç tipleri" hidden></div><span class="alan-not">Yazdıkça listeden seçin; listede yoksa yazdığınız ad kullanılır.</span><span class="alan-hata" id="gtTipH" hidden></span></div>' +
          '</div>'
      ) +
      sayfa(
        1,
        '<div class="form">' +
          alan({
            id: 'gtAk',
            ad: 'Araç komutanı',
            ek: 'type="text" list="gtKisi" autocomplete="off" enterkeyhint="next" placeholder="Rütbe, ad SOYAD"',
            zorunlu: 1
          }) +
          alan({
            id: 'gtSr',
            ad: 'Sürücü',
            ek: 'type="text" list="gtKisi" autocomplete="off" enterkeyhint="next" placeholder="Rütbe, ad SOYAD"',
            zorunlu: 1
          }) +
          alan({
            id: 'gtTel',
            ad: 'Araç komutanı telefonu',
            ek: 'type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="next"',
            zorunlu: 0
          }) +
          '</div><datalist id="gtKisi"></datalist>'
      ) +
      sayfa(
        2,
        '<div class="form"><label class="alan"><span class="alan-ad">Görev türü</span><select class="girdi" id="gtTur">' +
          GT_TURLER.map(x => '<option' + (x === tur ? ' selected' : '') + '>' + esc(x) + '</option>').join('') +
          '</select></label>' +
          alan({ id: 'gtCk', ad: 'Çıkış saati', ek: 'type="time" enterkeyhint="next"', zorunlu: 1 }) +
          alan({
            id: 'gtVar',
            ad: 'Güzergah / varış',
            ek: 'type="text" autocomplete="off" enterkeyhint="next" placeholder="ör. Ankara – Kırıkkale"',
            zorunlu: 1
          }) +
          alan({
            id: 'gtYuk',
            ad: 'Personel / yük',
            ek: 'type="text" autocomplete="off" enterkeyhint="next" placeholder="ör. 8 personel, mühimmat"',
            zorunlu: 0
          }) +
          '</div>'
      ) +
      sayfa(
        3,
        '<label class="alan"><span class="alan-ad">Bilgi notu</span><textarea class="girdi gorev-not" id="gtNot" rows="14" aria-describedby="gtNotH">' +
          esc(son.not || '') +
          '</textarea><span class="alan-not">Hazır biçimde kendiliğinden yazılır; gerekirse düzeltin.</span><span class="alan-hata" id="gtNotH" hidden></span></label>' +
          '<button type="button" class="dugme sessiz kucuk ub-2" data-is="not-uret" hidden>' +
          ik('yenile') +
          'Notu bilgilerden yeniden yaz</button>'
      ) +
      sayfa(
        4,
        '<p class="aciklama">Okunan ve imzalanan talimatların fotoğrafını çekin; formlar, görev emri ve araç fotoğrafları için <b>Ekle</b>’ye dokunun. Belgeler okunaklı olsun diye taranır.</p>' +
          '<div class="form-fotolar ub-3" id="gtFoto"></div><p class="alan-not ub-2">* işaretli fotoğraflar zorunludur. Değiştirmek için üstüne dokunun.</p><p class="alan-hata" id="gtFotoH" hidden></p>' +
          '<div class="bildiri bilgi ub-4">' +
          ik('kalkan') +
          '<div>' +
          onaylayanMetni() +
          '</div></div><p class="form-durum" id="gtDur" role="status" aria-live="polite"></p>'
      ),
    alt:
      '<button type="button" class="dugme" data-is="geri">' +
      ik('geri') +
      'Geri</button><button type="button" class="dugme ana" data-is="ileri">İleri' +
      ik('ileri') +
      '</button><button type="button" class="dugme ana" id="gtGonder" data-is="gonder" hidden>' +
      ik('gonder') +
      'Başvur</button>'
  });
  GD.notElle = !!(son.not && String(son.not).trim()) && (son.notElle != null ? !!son.notElle : true);
  if (!GD.notElle) $('gtNot').value = gtNotUret();
  gizle(ov.querySelector('[data-is="not-uret"]'), !GD.notElle);
  GD.kurulu = true;
  gorevDatalist();
  gorevFotoCiz();
  gorevAdimGoster(Math.min(Math.max(0, +son.adim || 0), GT_ADIM.length - 1));
}
// Komutan/sürücü önerilerini (kişi listesi tazelenince) yazar
function gorevDatalist() {
  const yaz_ = () =>
    htmlYaz(
      $('gtKisi'),
      personelAdlari()
        .map(x => '<option value="' + esc(x) + '">')
        .join('')
    );
  yaz_();
  if (typeof kisiYenile === 'function')
    kisiYenile()
      .then(yaz_)
      .catch(() => {});
}
// Adımı gösterir; göstergeyi ve alt düğmeleri günceller
function gorevAdimGoster(n) {
  const ov = $('ovGorev'),
    son = GT_ADIM.length - 1,
    oran = (n + 1) / GT_ADIM.length,
    ust = ov.querySelector('.form-ust'),
    il = ust.querySelector('.ilerleme');
  GD.adim = n;
  ov.querySelectorAll('.form-sayfa').forEach(s => gizle(s, +s.dataset.adim !== n));
  gizle(ust, false);
  yaz($('gtAdim'), 'Adım ' + (n + 1) + ' / ' + GT_ADIM.length + ' · ' + GT_ADIM[n]);
  il.style.setProperty('--oran', oran.toFixed(3));
  il.setAttribute('aria-valuenow', String(Math.round(oran * 100)));
  gizle(ov.querySelector('[data-is="geri"]'), n === 0);
  gizle(ov.querySelector('[data-is="ileri"]'), n === son);
  gizle($('gtGonder'), n !== son);
  ov.querySelector('.p-govde').scrollTop = 0;
  gorevSakla();
}
// Alanın hata durumunu yazar ya da siler (aria-invalid + .alan-hata)
function gorevHata(id, metin) {
  const i = $(id),
    h = $(id + 'H');
  if (i && i.classList.contains('girdi')) {
    if (metin) i.setAttribute('aria-invalid', 'true');
    else i.removeAttribute('aria-invalid');
    sinifYaz(i.closest('.girdi-kap'), 'hata', !!metin);
  }
  if (h) {
    if (metin) yaz(h, metin);
    gizle(h, !metin);
  }
}
// Adımın zorunlu alanlarını denetler; göster ise hataları yazıp ilk hatalı alana götürür
function gorevAdimDenetle(n, goster) {
  const v = id => ($(id) ? $(id).value.trim() : '');
  const H = [];
  if (n === 0) {
    H.push(['gtPl', v('gtPl') ? '' : 'Plakayı yazın.']);
    H.push(['gtTip', v('gtTip') ? '' : 'Araç tipini seçin ya da yazın.']);
  } else if (n === 1) {
    H.push(['gtAk', v('gtAk') ? '' : 'Araç komutanını yazın.']);
    H.push(['gtSr', v('gtSr') ? '' : 'Sürücüyü yazın.']);
  } else if (n === 2) {
    H.push(['gtVar', v('gtVar') ? '' : 'Güzergahı ya da varış yerini yazın.']);
  } else if (n === 3) {
    const t = v('gtNot');
    H.push(['gtNot', t.length < 10 ? 'Bilgi notunu yazın.' : /…/.test(t) ? 'Bilgi notunda … ile gösterilen boşlukları doldurun.' : '']);
  } else if (n === 4) {
    const eks = GT_FOTO.filter((p, i) => p.zorunlu && !GD.foto[i] && !GD.eski[i]).map(p => p.ad);
    H.push(['gtFoto', eks.length ? 'Eksik fotoğraf: ' + eks.join(', ') + '.' : '']);
  }
  const hatali = H.filter(x => x[1]);
  if (goster) {
    H.forEach(x => gorevHata(x[0], x[1]));
    const ilk = hatali.length && $(hatali[0][0]);
    if (ilk) {
      if (ilk.classList.contains('girdi')) ilk.focus();
      ilk.scrollIntoView({ block: 'center' });
    }
  }
  return !hatali.length;
}
// Geçerli adımı denetler; eksik yoksa sonrakine geçer
function gorevIleri() {
  const n = GD.adim;
  if (!gorevAdimDenetle(n, true)) return;
  if (n < GT_ADIM.length - 1) gorevAdimGoster(n + 1);
}
// Başvuru penceresindeki dokunmalar
function gorevTik(e) {
  const t = e.target.closest('[data-tip]');
  if (t) return gorevTipSec(t.dataset.tip);
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is,
    ov = e.currentTarget;
  if (is === 'ileri') gorevIleri();
  else if (is === 'geri') GD.adim > 0 && gorevAdimGoster(GD.adim - 1);
  else if (is === 'gonder') gorevGonder();
  else if (is === 'foto' || is === 'ek-ekle') {
    const i = ov.querySelector('input[data-dosya="' + (is === 'foto' ? 'tara' : 'ek') + '"]');
    i.dataset.no = b.dataset.no || '';
    i.click();
  } else if (is === 'ek-sil') {
    GD.ek.splice(+b.dataset.no, 1);
    GD.ekId.splice(+b.dataset.no, 1);
    gorevFotoDegisti();
  } else if (is === 'eskiek-sil') {
    GD.eskiEk.splice(+b.dataset.no, 1);
    gorevFotoDegisti();
  } else if (is === 'not-uret') {
    GD.notElle = false;
    $('gtNot').value = gtNotUret();
    gizle(b, true);
    gorevHata('gtNot', '');
    gorevSakla();
  } else if (is === 'link' && GD.sonuc) izlemeLinkiPaylas(kimBilgi().c, GD.sonuc.plaka, GD.sonuc.varis);
}
// Metin girişleri: araç tipi araması, bilgi notunun kendiliğinden güncellenmesi, hata silme, taslak
function gorevGirdi(e) {
  const t = e.target;
  if (!t.id || !/^gt/.test(t.id)) return;
  if (t.id === 'gtTip') gorevTipCiz();
  if (t.id === 'gtNot') {
    GD.notElle = true;
    gizle(document.querySelector('#ovGorev [data-is="not-uret"]'), false);
  } else if (!GD.notElle && $('gtNot')) $('gtNot').value = gtNotUret();
  if (t.getAttribute('aria-invalid')) gorevHata(t.id, '');
  gorevSakla();
}
// Seçim kutusu, saat ve fotoğraf dosyası değişimleri
function gorevDegisti(e) {
  const t = e.target;
  if (t.hasAttribute('data-dosya')) gorevFotoAl(t);
  else gorevGirdi(e);
}
// Araç tipi önerilerini yazılana göre süzer (en çok 20; listede yoksa yazılan ad)
function gorevTipCiz() {
  const inp = $('gtTip'),
    kutu = $('gtTipK');
  if (!inp || !kutu) return;
  const yazilan = inp.value.trim(),
    q = yazilan.toLocaleLowerCase('tr');
  const T = typeof ARAC_TIPLER !== 'undefined' ? ARAC_TIPLER : [],
    S = typeof ARAC_SINIF !== 'undefined' ? ARAC_SINIF : {};
  const L_ = q ? T.filter(a => (a[1] + ' ' + (S[a[0]] || '')).toLocaleLowerCase('tr').includes(q)).slice(0, 20) : [];
  const tam = L_.some(a => a[1].toLocaleLowerCase('tr') === q);
  const satir = (tip, simge, alt) =>
    '<button type="button" class="satir sikisik" role="option" data-tip="' +
    esc(tip) +
    '"><span class="gorev-tip-ik">' +
    simge +
    '</span><span class="satir-govde"><span class="satir-ad">' +
    esc(tip) +
    '</span><span class="satir-alt">' +
    esc(alt) +
    '</span></span></button>';
  htmlYaz(
    kutu,
    L_.map(a => satir(a[1], typeof aracSVG === 'function' ? aracSVG(aracGorSinif(a[1], a[0]), 40) : ik('kamyon'), S[a[0]] || '')).join('') +
      (q && !tam ? satir(yazilan, ik('arti'), 'Listede yok, bu adla kullan') : '')
  );
  const acik = !!(q && document.activeElement === inp && !(tam && L_.length === 1));
  gizle(kutu, !acik);
  inp.setAttribute('aria-expanded', String(acik));
}
// Araç tipi listesini kapatır
function gorevTipKapat() {
  gizle($('gtTipK'), true);
  const i = $('gtTip');
  if (i) i.setAttribute('aria-expanded', 'false');
}
// Listeden araç tipi seçilir
function gorevTipSec(tip) {
  const i = $('gtTip');
  i.value = tip;
  gorevTipKapat();
  gorevHata('gtTip', '');
  if (!GD.notElle) $('gtNot').value = gtNotUret();
  gorevSakla();
  i.blur();
}
// Fotoğraf kutularını çizer: iki zorunlu belge, önceki başvurudan kalanlar, ekler ve "Ekle"
function gorevFotoCiz() {
  const el = $('gtFoto');
  if (!el) return;
  const kap = (ic, is, no, ad) =>
    '<div class="form-foto-kap">' +
    ic +
    '<button type="button" class="dugme-ik dolgu form-foto-sil" data-is="' +
    is +
    '" data-no="' +
    no +
    '" aria-label="' +
    esc(ad) +
    ' fotoğrafını kaldır">' +
    ik('kapat') +
    '</button></div>';
  htmlYaz(
    el,
    GT_FOTO.map((p, i) => {
      const d = GD.foto[i],
        e = GD.eski[i],
        var_ = formResim(d) || !!e;
      return (
        '<button type="button" class="form-foto' +
        (var_ ? ' form-foto-var' : '') +
        '" data-is="foto" data-no="' +
        i +
        '" aria-label="' +
        esc(p.ad) +
        (var_ ? ' fotoğrafını değiştir' : ' fotoğrafını çek') +
        '">' +
        (formResim(d) ? '<img src="' + esc(d) + '" alt="">' : e ? '<img data-foto="' + esc(e) + '" alt="">' : ik('belge')) +
        '<span class="form-foto-ad">' +
        esc(p.ad) +
        (p.zorunlu ? ' *' : '') +
        '</span></button>'
      );
    }).join('') +
      GD.eskiEk
        .map((p, i) =>
          kap(
            '<span class="form-foto form-foto-var"><img data-foto="' +
              esc(p.id) +
              '" alt=""><span class="form-foto-ad">' +
              esc(p.ad) +
              '</span></span>',
            'eskiek-sil',
            i,
            p.ad
          )
        )
        .join('') +
      GD.ek
        .map((d, i) => {
          const ad = 'Ek ' + (GD.eskiEk.length + i + 1);
          return kap(
            '<span class="form-foto form-foto-var"><img src="' + esc(d) + '" alt=""><span class="form-foto-ad">' + ad + '</span></span>',
            'ek-sil',
            i,
            ad
          );
        })
        .join('') +
      (GD.eskiEk.length + GD.ek.length < 12
        ? '<button type="button" class="form-foto" data-is="ek-ekle" aria-label="Fotoğraf ekle">' +
          ik('arti') +
          '<span class="form-foto-ad">Ekle</span></button>'
        : '')
  );
  fotolariYukleDOM(el);
}
// Seçilen fotoğrafları işler: zorunlu belgeler taranır, ekler küçültülür (sınırlar v220 ile aynı)
async function gorevFotoAl(inp) {
  const F = [...(inp.files || [])],
    ek = inp.dataset.dosya === 'ek',
    i = inp.dataset.no;
  inp.value = '';
  if (!F.length) return;
  if (ek) {
    if (GD.eskiEk.length + GD.ek.length + F.length > 12) {
      gorevDurum('En fazla 12 ek fotoğraf eklenebilir.', 1);
      return;
    }
    gorevDurum('Fotoğraflar hazırlanıyor…');
    let bozuk = 0;
    for (const f of F) {
      try {
        GD.ek.push(await fotoKucult(f, 1280, 0.6));
      } catch (_) {
        bozuk++;
      }
    }
    if (bozuk) toast(bozuk + ' fotoğraf okunamadı, eklenmedi');
  } else {
    gorevDurum('Belge taranıyor…');
    try {
      GD.foto[i] = await fotoTara(F[0]);
      delete GD.fotoId[i];
    } catch (_) {
      gorevDurum('Fotoğraf okunamadı. Yeniden deneyin.', 1);
      return;
    }
  }
  gorevDurum('');
  gorevFotoDegisti();
}
// Fotoğraflar değişince: kutuları çiz, hatayı güncelle, taslağı ve önbelleği yaz
function gorevFotoDegisti() {
  gorevFotoCiz();
  if (!$('gtFotoH').hidden) gorevAdimDenetle(4, true);
  formOnbYaz('gorev', Object.keys(GD.foto).length || GD.ek.length ? { foto: GD.foto, ek: GD.ek } : null);
  gorevSakla();
}
// Fotoğraflar adımındaki durum satırı
function gorevDurum(metin, hata) {
  const el = $('gtDur');
  if (!el) return;
  yaz(el, metin);
  sinifYaz(el, 'form-durum-hata', !!hata);
}
// Başvurunun v220 alanları (kayda giden veri)
function gorevVeri() {
  const v = id => ($(id) ? $(id).value : '').trim();
  return {
    plaka: v('gtPl').toUpperCase().replace(/\s+/g, ' '),
    tip: v('gtTip'),
    ak: v('gtAk'),
    surucu: v('gtSr'),
    tel: v('gtTel'),
    tur: gtTurKod($('gtTur') ? $('gtTur').value : ''),
    gTurAd: $('gtTur') ? $('gtTur').value : '',
    cikis: v('gtCk'),
    varis: v('gtVar'),
    yuk: v('gtYuk'),
    not: v('gtNot'),
    formlar: (store.get('it_gorevTaslak') || {}).formlar || {}
  };
}
// Taslak: v220 alanları + adım, notun elle yazılıp yazılmadığı, önceki başvurunun fotoğrafları ve yüklenmiş fotoğraf kimlikleri
function gorevTaslakAl() {
  return Object.assign(gorevVeri(), {
    adim: GD.adim,
    notElle: GD.notElle,
    eskiFoto: GD.eski,
    eskiEk: GD.eskiEk,
    fotoId: GD.fotoId,
    ekId: GD.ekId,
    gid: GD.gid
  });
}
// Yarım kalan başvuruyu telefona yazar (her değişiklikte kısa gecikmeyle; pencere kapanınca hemen)
function gorevSakla(hemen) {
  clearTimeout(GD.zs);
  if (!hemen) {
    GD.zs = setTimeout(() => gorevSakla(true), 500);
    return;
  }
  if (GD.kurulu && $('gtPl')) store.set('it_gorevTaslak', gorevTaslakAl());
}
// Başvuruyu denetler, fotoğrafları yükler (yüklenmiş olanı yeniden yüklemez), kaydı yazar; mesaj ve bildirim gönderir (metinler v220 ile aynı)
async function gorevGonder() {
  const g = gorevVeri();
  gorevSakla(true);
  for (let n = 0; n < GT_ADIM.length; n++)
    if (!gorevAdimDenetle(n, false)) {
      if (n !== GD.adim) gorevAdimGoster(n);
      gorevAdimDenetle(n, true);
      return;
    }
  const dg = $('gtGonder');
  formDugmeBekle(dg, true);
  try {
    const fotos = [],
      yeniler = Object.keys(GD.foto).length + GD.ek.length;
    let s = 0;
    for (const i of Object.keys(GD.foto)) {
      gorevDurum('Fotoğraf yükleniyor (' + ++s + '/' + yeniler + ')…');
      if (!GD.fotoId[i]) {
        GD.fotoId[i] = await fotoYukle(GD.foto[i], null, GT_FOTO[i].ad);
        gorevSakla(true);
      }
      fotos.push({ ad: GT_FOTO[i].ad, id: GD.fotoId[i] });
    }
    Object.keys(GD.eski).forEach(i => {
      if (!GD.foto[i] && GT_FOTO[i]) fotos.push({ ad: GT_FOTO[i].ad, id: GD.eski[i] });
    });
    GD.eskiEk.forEach(p => fotos.push({ ad: p.ad, id: p.id }));
    for (let i = 0; i < GD.ek.length; i++) {
      const ad = 'Ek ' + (GD.eskiEk.length + i + 1);
      gorevDurum('Fotoğraf yükleniyor (' + ++s + '/' + yeniler + ')…');
      if (!GD.ekId[i]) {
        GD.ekId[i] = await fotoYukle(GD.ek[i], null, ad);
        gorevSakla(true);
      }
      fotos.push({ ad, id: GD.ekId[i] });
    }
    const kim = kimBilgi();
    if (!GD.gid) {
      GD.gid = yeniId();
      gorevSakla(true);
    }
    const id = GD.gid;
    const k = Object.assign(
      {
        birim: benimBirim(),
        formIds: g.formlar || {},
        id,
        tur: 'gorev',
        kisa: 'Göreve çıkış',
        ad: 'İntikal / görev başvurusu',
        gorevTur: g.tur,
        fotos,
        kim: { ad: kim.ad, c: kim.c },
        t: Date.now(),
        durum: 'bekliyor'
      },
      g
    );
    delete k.tur;
    k.tur = 'gorev';
    k.gTur = g.tur;
    gorevDurum('Gönderiliyor…');
    if (!(await satirYaz('k' + id, k))) throw new Error('Başvuru kaydedilemedi. Bağlantıyı denetleyip yeniden gönderin.');
    FK.set(id, { t: Date.now(), k });
    // konvoydaki aracın bilgisi değişmez: yarınki görev için başka araçla başvuran sürücü bugünkü konvoyda o araca dönüşüyordu (v259)
    if (AR.w == null)
      store.set(
        'it_arac',
        Object.assign(store.get('it_arac') || {}, {
          plaka: g.plaka,
          tip: g.tip,
          kom: g.ak,
          tel: g.tel,
          tur: g.tur,
          gTurAd: g.gTurAd,
          varis: g.varis
        })
      );
    const onceki = store.get('it_gorev');
    if (onceki && onceki.durum === 'onayli' && nbPk(onceki.plaka) !== nbPk(g.plaka)) store.set('it_gorevOnceki', onceki);
    store.set('it_gorev', { id, durum: 'bekliyor', t: Date.now(), plaka: g.plaka });
    const gitti = await formIletisi(
      '🚛 GÖREVE ÇIKIŞ BAŞVURUSU – ' + g.plaka + ' (' + g.tip + ') · ' + g.varis + ' · çıkış ' + g.cikis + ' · hareket izni bekliyor',
      id,
      [
        '🚛 ' + g.plaka + ' göreve çıkış için hareket izni istiyor (' + g.varis + ')',
        { yonetici: 1, birim: benimBirim() },
        'HİSAR – Hareket izni'
      ]
    );
    if (!gitti) throw new Error('Başvuru kaydedildi ama komutana mesajı gitmedi. Yeniden gönderin.');
    clearTimeout(GD.zs);
    store.del('it_gorevTaslak');
    formOnbYaz('gorev', null);
    Object.assign(GD, { foto: {}, fotoId: {}, ek: [], ekId: [], eski: {}, eskiEk: [], gid: '', adim: 0, notElle: false, kurulu: false });
    formDugmeBekle(dg, false);
    toast(gitti === 1 ? 'Başvuru gönderildi. Komutan izni bekleniyor.' : 'Başvuru kaydedildi; bağlantı gelince komutana haber gidecek.');
    if (typeof aracKart === 'function') aracKart();
    gorevSonuc(g);
  } catch (e) {
    gorevDurum(e.message || 'Gönderilemedi', 1);
    formDugmeBekle(dg, false);
  }
}
// Gönderim sonrası sonuç ekranı: izin beklendiği bilgisi ve izleme linkini paylaşma
function gorevSonuc(g) {
  const ov = $('ovGorev');
  GD.sonuc = { plaka: g.plaka, varis: g.varis };
  formBaslik(ov, 'İzinli intikal oluştur', g.plaka);
  gizle(ov.querySelector('.form-ust'), true);
  sinifYaz(ov.querySelector('.p-govde'), 'merkez', true);
  pencereKur('ovGorev', {
    govde:
      '<div class="vitrin"><span class="vitrin-ik olumlu">' +
      ik('onay') +
      '</span><h2 class="baslik-1">Başvuru gönderildi</h2><p class="aciklama">' +
      esc(g.plaka + ' · ' + g.varis) +
      '<br>Komuta zincirinin hareket izni bekleniyor; izin gelince haber verilir.</p><p class="dipnot">İzleme linkini paylaşırsanız linki açan herkes aracınızı canlı izler ve ekibinize mesaj atabilir.</p></div>',
    alt:
      '<button type="button" class="dugme" data-kapat>Kapat</button><button type="button" class="dugme ana" data-is="link">' +
      ik('paylas') +
      'Linki paylaş</button>'
  });
}
// Karar beklenen başvuru: bekleyen, bir de düzeltmesi istenen (komutan aynı başvuruyu sonradan onaylayabilir; 36 saat)
const gorevBekler = g => !!g && (g.durum === 'bekliyor' || (g.durum === 'duzeltme' && Date.now() - g.t < 36 * 3600e3));
/* Başvurunun durumunu sunucudan yoklar; karar gelince telefonu ve araç kartını günceller. v258'de düzeltme istenen başvuru bir daha
   sorulmuyordu: sonradan verilen izin araca ulaşmıyor, komutana "izinsiz hareket" gidiyordu */
async function gorevDurumYokla() {
  const g = store.get('it_gorev');
  if (!gorevBekler(g)) return;
  const k = await kfAl(g.id, true);
  if (!k || k.durum === g.durum) return;
  g.durum = k.durum;
  g.t = Date.now();
  g.not = (k.karar && k.karar.not) || '';
  store.set('it_gorev', g);
  aracKart && aracKart();
  if (k.durum === 'onayli') {
    toast('Hareket izni verildi');
    soyle('Hareket izni verildi. İyi yolculuklar.');
    try {
      titret([200, 100, 200]);
    } catch (_) {}
  } else if (k.durum === 'duzeltme') {
    toast('Başvuruda düzeltme istendi' + (g.not ? ': ' + g.not : ''));
    soyle('Görev başvurusunda düzeltme istendi.');
  }
}
const IZS = { t0: 0, son: 0 };
// Hareket izni olmadan 12 km/sa üstünde 30 sn'den uzun gidilirse sürücüyü uyarır, komutana bildirir (10 dk'da bir). İntikal bitmişse bakılmaz:
// konvoydan ayrılmayı unutan sürücünün kendi arabası "izinsiz hareket" sayılmaz
async function izinsizKontrol() {
  try {
    if (typeof AR === 'undefined' || AR.w == null) return;
    if (gorevIzin() || izinGerekmez() || ((store.get('it_arac') || {}).tur !== 'bagimsiz' && varisVar())) return;
    const sp = benimHareket().sp * 3.6;
    if (sp < 12) {
      IZS.t0 = 0;
      return;
    }
    if (!IZS.t0) IZS.t0 = Date.now();
    if (Date.now() - IZS.t0 > 30000 && Date.now() - IZS.son > 10 * 60000 && hesapVar()) {
      IZS.son = Date.now();
      await gorevDurumYokla().catch(() => {}); // izin az önce verilmiş olabilir
      if (AR.w == null || gorevIzin()) return;
      const pl = kendiPlaka();
      soyle('Dikkat. Hareket izniniz yok. Aracı durdurun ve komutanınıza bildirin.');
      haberGonder('🚫 İZİNSİZ HAREKET – ' + pl + ' · hareket izni olmadan ' + Math.round(sp) + ' km/s ile hareket ediyor · ' + durYerYaz());
      pushHedef(
        '🚫 ' + pl + ' hareket izni olmadan hareket ediyor (' + Math.round(sp) + ' km/s)',
        { yonetici: 1 },
        'HİSAR – İzinsiz hareket'
      );
    }
  } catch (_) {}
}
// ---- dijital imza ----
// Tuvali parmakla imza atılacak biçimde kurar (beyaz zemin, koyu mürekkep); cv.temizle() ile silinir
function imzaKur(cv) {
  const x = cv.getContext('2d');
  const olc = () => {
    const r = cv.getBoundingClientRect();
    cv.width = r.width * 2;
    cv.height = r.height * 2;
    x.scale(2, 2);
    x.lineWidth = 2.2;
    x.lineCap = 'round';
    x.strokeStyle = '#0b1b3a';
    x.fillStyle = '#fff';
    x.fillRect(0, 0, r.width, r.height);
  };
  olc();
  cv.dataset.bos = '1';
  let d = false;
  const nk = e => {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  cv.onpointerdown = e => {
    d = true;
    cv.setPointerCapture(e.pointerId);
    const [a, b] = nk(e);
    x.beginPath();
    x.moveTo(a, b);
    e.preventDefault();
  };
  cv.onpointermove = e => {
    if (!d) return;
    const [a, b] = nk(e);
    x.lineTo(a, b);
    x.stroke();
    cv.dataset.bos = '';
    e.preventDefault();
  };
  cv.onpointerup = cv.onpointercancel = () => (d = false);
  cv.temizle = () => {
    x.setTransform(1, 0, 0, 1, 0, 0);
    olc();
    cv.dataset.bos = '1';
  };
}
// İmzayı 360×120 JPEG olarak verir (boşsa null)
function imzaVeri(cv) {
  if (!cv || cv.dataset.bos) return null;
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 120;
  c.getContext('2d').drawImage(cv, 0, 0, 360, 120);
  return c.toDataURL('image/jpeg', 0.6);
}

// Arka plan: bekleyen başvuru 30 sn'de bir (görünürken) yoklanır; izinsiz hareket 10 sn'de bir denetlenir
agIsi(() => (gorevBekler(store.get('it_gorev')) ? 30000 : 0), gorevDurumYokla);
setTimeout(gorevDurumYokla, 8000);
setInterval(izinsizKontrol, 10000);
// Menüdeki "İzinli intikal oluştur" öğesi
setTimeout(() => {
  const b = $('bGorev');
  if (b) b.onclick = () => gorevAc();
}, 0);
