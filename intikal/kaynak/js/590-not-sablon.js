// ===== Bilgi notu şablonu (bölümler ve başlıklar kullanıcıdan) =====
// Bölüm tipleri: metin (yazı) · olay (tamamlayıcı not numarası eklenir) · ozet (maddeler kendiliğinden) · hava (hava ve yol, kendiliğinden)
function sbVarsayilan(n) {
  n = n || {};
  return {
    ac: 'Komutanım,',
    kapanis: 'Arz ederim.',
    tG: n.tG || '',
    tD: n.tD || '',
    bl: [
      { id: 'olay', tip: 'olay', b: 'OLAY', g: n.oG || '', d: n.oD || '', ayri: !!(n.oD && n.oD !== n.oG) },
      { id: 'yer', tip: 'metin', b: 'OLAY YERİ', g: n.y || '' },
      { id: 'ozet', tip: 'ozet', b: 'OLAY ÖZETİ', g: n.m1G || '', d: n.m1D || '', ayri: true },
      { id: 'by', tip: 'metin', b: 'Konvoy Beyanı', g: n.by || '' },
      { id: 'hava', tip: 'hava', b: 'Hava Durumu', g: 'Gerekli intikal emniyet tedbirleri alınmış olup intikale devam edilmektedir.' },
      { id: 'kk', tip: 'metin', b: 'Konvoy Komutanı', g: n.kk || (n.k || '') + (n.tel ? '\nTelefon: ' + n.tel : '') },
      { id: 'ak', tip: 'metin', b: 'Araç Komutanı', g: n.ak || '' }
    ]
  };
}
// Kayıtlı bilgi notu biçimi; yoksa ya da bozuksa varsayılan (bölüm listesi dizi değilse not yine hazırlanır)
function sablon() {
  const sb = CFG && CFG.sb;
  return sb && Array.isArray(sb.bl) ? sb : sbVarsayilan(N());
}
const sbIc = (x, G) => ((!G && x.ayri ? x.d : x.g) || '').trim();
// Eski alanlarla uyum: diğer özellikler (plaka, olay tarihi, madde 1) N() üzerinden okumaya devam eder
function sbNYaz(sb) {
  CFG.n = CFG.n || {};
  const n = CFG.n,
    b = id => sb.bl.find(x => x.id === id);
  n.tG = sb.tG || '';
  n.tD = sb.tD || '';
  const y = b('yer');
  n.y = y ? y.g : '';
  if (n.oto === 2) return; /* yeni düzen: bölüm içerikleri veriden üretilir; biçim ayarına elle yazılan yalnız o bölümde kullanılır */
  const o = b('olay');
  n.oG = o ? o.g : '';
  n.oD = o ? (o.ayri ? o.d : o.g) : '';
  const z = b('ozet');
  n.m1G = z ? z.g : '';
  n.m1D = z ? (z.ayri ? z.d : z.g) : '';
  ['by', 'kk', 'ak'].forEach(k => {
    const x = b(k);
    n[k] = x ? x.g : '';
  });
}
const nbStdMi = x => !!x && (NB_STD.includes(x.id) || x.tip === 'ozet' || x.tip === 'olay');
// güzergah/plan değişince (CFG.n) kayıtlı bilgi notu biçimindeki veri bölümlerini tazele; başlıklar, sıra ve ek bölümler korunur
function sbNdenAl() {
  const sb = CFG && CFG.sb,
    n = CFG && CFG.n;
  if (!sb || !n || !Array.isArray(sb.bl)) return;
  const b = id => sb.bl.find(x => x.id === id);
  sb.tG = n.tG || '';
  sb.tD = n.tD || '';
  const y = b('yer');
  if (y) y.g = n.y || '';
  if (n.oto === 2) {
    sb.bl.forEach(x => {
      if (nbStdMi(x) && !x.elle) {
        x.g = '';
        x.d = '';
        x.ayri = false;
      }
    });
    return;
  }
  const o = b('olay');
  if (o) {
    o.g = n.oG || '';
    o.d = n.oD || '';
    o.ayri = !!(n.oD && n.oD !== n.oG);
  }
  const z = b('ozet');
  if (z) {
    z.g = n.m1G || '';
    z.d = n.m1D || '';
  }
  ['by', 'kk', 'ak'].forEach(k => {
    const x = b(k);
    if (x) x.g = n[k] || '';
  });
}
/* Kapanış cümlesi ("Gerekli intikal emniyet tedbirleri alınmış olup intikale devam edilmektedir.") o anki duruma uyar: varınca (R2-17), molada,
   konaklarken ve yola çıkılmadan "devam edilmektedir" kalmaz (v259) */
function notKapanis(t, st0) {
  const D = /intikale devam edilmektedir\./;
  if (nbBitti()) return t.replace(D, 'intikal tamamlanmıştır.');
  const m = yolMola();
  if (m && !molaSahte(m, st0)) return t.replace(D, (m.kon ? 'konaklama' : m.oto ? 'duraklama' : 'mola') + ' devam etmektedir.');
  return st0 ? t : t.replace(/m([ıiuü])ş olup intikale devam edilmektedir\./, 'm$1şt$1r.');
}
function notMetniSb() {
  nbGoc();
  maddeTazele();
  const sb = sablon(),
    G = yon === 'G',
    st0 = hareketK(),
    tn = tnAl(),
    V = nbV(),
    oto = nbOto(V),
    kayit = !!V.kayit;
  let s = (sb.ac || '').trim();
  const ek = t => {
    s += (s ? '\n\n' : '') + t;
  };
  /* biten yönün saklı kaydından okunurken içerik kayıttaki yazılardan gelir */
  const kayIc = {
    olay: G ? V.oG : V.oD,
    yer: V.y,
    ozet: G ? V.m1G : V.m1D,
    by: V.by,
    kk: V.kk || (V.k || '') + (V.tel ? '\nTelefon: ' + V.tel : ''),
    ak: V.ak
  };
  sb.bl.forEach(x => {
    const bs = (x.b || '').trim(),
      anah = x.tip === 'ozet' ? 'ozet' : x.tip === 'olay' ? 'olay' : x.id;
    let ic = kayit && anah in kayIc ? nbS(kayIc[anah]) : sbIc(x, G);
    const otoB = oto && nbStdMi(x) && !(!kayit && x.elle && ic); /* bu bölüm veriden kendiliğinden yazılır (elle yazılmadıysa) */
    if (x.tip === 'ozet') {
      let m1 = otoB
        ? nbMadde1(V, st0)
        : ic
            .replace(/\{saat\}[’'][dt][ae](?![a-zçğıöşü])/g, st0 ? saatEk(st0.ts) : '....’de')
            .replace(/\{saat\}/g, st0 ? saatEk(st0.ts) : '....');
      if (!m1.trim()) m1 = ozetIlk(st0);
      let t = (bs ? bs + ';\n' : '') + '1. ' + m1;
      let once = st0 && st0.ts;
      siraliIT().forEach((it, i) => {
        t += '\n\n' + (i + 2) + '. ' + maddeGunlu(it, once);
        once = it.ts;
      });
      ek(t);
      return;
    }
    if (x.tip === 'hava') {
      ic = sbIc(x, G);
      ic = notKapanis(ic, st0);
      // saatler önceki hava güncelmiş gibi yazılmaz; biten intikalde varıştaki hava aranır (akşam açılan notta o anın havası yazıyordu)
      const bitT = nbBitti() ? nbSonOlay(EV) || Date.now() : Date.now(),
        h = HAVA && Math.abs(bitT - HAVA.t) < HAVA_NOT_ESKI && HAVA.l[0];
      if (!h) {
        if (ic) ek(ic);
        return;
      }
      let t =
        (bs || 'Hava Durumu') +
        '; ' +
        (h ? (h.desc || WMO[h.c] || '–') + ', ' + Math.round(h.t) + '°C' : '') +
        '\nYağış: ' +
        (h ? yagisYaz(h) : '') +
        '\nGörüş Mesafesi: ' +
        (h ? gorusYaz(h.g) : '') +
        '\nYol durumu: ' +
        (h ? yolDurumu(h) : '');
      if (ic) t += '\n\n' + ic;
      ek(t);
      return;
    }
    if (x.tip === 'olay') {
      ek((bs ? bs + ';\n' : '') + (otoB ? nbOlay(V) : ic || nbOlay(V)) + (tn >= 1 ? '\n(Tamamlayıcı Not-' + tn + ')' : ''));
      return;
    }
    if (otoB && x.id === 'by') {
      ek((bs || 'Konvoy Beyanı') + ';\n' + nbBeyan(V));
      return;
    }
    if (otoB && (x.id === 'kk' || x.id === 'ak')) {
      const kb = sb.bl.find(y => y.id === 'kk'),
        ab = sb.bl.find(y => y.id === 'ak'),
        B_ = komutanBolumleri(kb && kb.b, ab && ab.b, V);
      if (x.id === 'kk') ek(B_[0][0] + ';\n' + B_[0][1]);
      else B_.slice(1).forEach(b => ek(b[0] + ';\n' + b[1]));
      return;
    }
    if (!ic && bs) return;
    ek(bs ? bs + ';\n' + ic : ic);
  });
  if ((sb.kapanis || '').trim()) ek(sb.kapanis.trim());
  return ORNEK ? 'ÖRNEK SÜRÜŞ (gerçek intikal değildir)\n\n' + s : s; // 398
}
// --- düzenleyici (Tümü → Bilgi notu biçimi) ---
// SB_ACIK: açık duran bölümler (öbürleri tek satır: başlık ve yazının başı)
let SBD = null,
  SBD_KIRLI = false;
const SB_ACIK = new WeakSet();
// Düzenleyiciyi kayıtlı biçimden başlatır (otomatik notta veri bölümleri boş gösterilir: boş kalırsa kendiliğinden yazılır)
function sbAc() {
  SBD = JSON.parse(JSON.stringify(sablon()));
  SBD_KIRLI = false;
  if (N().oto === 2)
    SBD.bl.forEach(x => {
      if (nbStdMi(x) && !x.elle) {
        x.g = '';
        x.d = '';
        x.ayri = false;
      }
    });
  sbCiz();
}
// Biçim düzenleyicisini çizer: açılış, olay tarihleri, bölümler (başlık, içerik, sıra), bölüm ekleme, kapanış
function sbCiz() {
  const oto = N().oto === 2,
    son = SBD.bl.length - 1;
  const kutu = (i, k, v, ad, ph) =>
    '<div class="alan"><label class="alan-ad" for="sb' +
    i +
    k +
    '">' +
    ad +
    '</label><textarea class="girdi" id="sb' +
    i +
    k +
    '" data-k="' +
    k +
    '" rows="3" placeholder="' +
    esc(ph || '') +
    '">' +
    esc(v || '') +
    '</textarea></div>';
  const blok = (x, i) => {
    const std = oto && nbStdMi(x);
    return (
      '<details class="acilir not-sb" data-i="' +
      i +
      '"' +
      (SB_ACIK.has(x) ? ' open' : '') +
      '><summary><span class="not-sb-ad"><b>' +
      esc(x.b || 'Yeni bölüm') +
      '</b><small>' +
      esc(sbOzet(x, std)) +
      '</small></span></summary><div class="acilir-ic yigin"><div class="sira"><input class="girdi not-sb-baslik" data-k="b" value="' +
      esc(x.b || '') +
      '" placeholder="Bölüm başlığı (ör. OLAY YERİ)" aria-label="Bölüm başlığı" autocomplete="off" enterkeyhint="next"><button type="button" class="dugme-ik" data-a="yuk" aria-label="Yukarı taşı"' +
      (i === 0 ? ' disabled' : '') +
      '>' +
      ik('ok-yukari') +
      '</button><button type="button" class="dugme-ik" data-a="asa" aria-label="Aşağı taşı"' +
      (i === son ? ' disabled' : '') +
      '>' +
      ik('ok-asagi') +
      '</button><button type="button" class="dugme-ik tehlike" data-a="sil" aria-label="Bölümü sil">' +
      ik('cop') +
      '</button></div>' +
      kutu(
        i,
        'g',
        x.g,
        x.tip === 'hava'
          ? 'Altına eklenecek cümle'
          : x.tip === 'ozet'
            ? 'Madde 1' + (x.ayri ? ' (gidiş)' : '')
            : 'İçerik' + (x.ayri ? ' (gidiş)' : ''),
        std ? 'Boş bırakın: kendiliğinden yazılır' : x.tip === 'ozet' ? '{saat} yazılan yere hareket saati gelir' : ''
      ) +
      (x.ayri ? kutu(i, 'd', x.d, x.tip === 'ozet' ? 'Madde 1 (dönüş)' : 'İçerik (dönüş)', '') : '') +
      (x.tip !== 'hava'
        ? '<label class="secim"><input type="checkbox" data-k="ayri"' +
          (x.ayri ? ' checked' : '') +
          '><i></i>Dönüşte farklı yazılsın</label>'
        : '') +
      '</div></details>'
    );
  };
  const alan = (id, k, ad, v, ph, ek) =>
    '<div class="alan"><label class="alan-ad" for="' +
    id +
    '">' +
    ad +
    '</label><input class="girdi" id="' +
    id +
    '" data-k="' +
    k +
    '" value="' +
    esc(v || '') +
    '" placeholder="' +
    ph +
    '" autocomplete="off"' +
    (ek || '') +
    '></div>';
  const ekle = (t, ad) => '<button type="button" class="dugme kucuk" data-ek="' + t + '">' + ik('arti') + ad + '</button>';
  htmlYaz(
    $('ayarF'),
    alan('sbAc', 'ac', 'Açılış', SBD.ac, 'Komutanım,', ' enterkeyhint="next"') +
      '<div class="yigin dar">' +
      SBD.bl.map(blok).join('') +
      '<div class="sira sarmali ub-2">' +
      ekle('metin', 'Bölüm ekle') +
      (SBD.bl.some(x => x.tip === 'hava') ? '' : ekle('hava', 'Hava durumu')) +
      (SBD.bl.some(x => x.tip === 'ozet') ? '' : ekle('ozet', 'Olay özeti')) +
      '</div></div>' +
      alan('sbKap', 'kapanis', 'Kapanış', SBD.kapanis, 'Arz ederim.', ' enterkeyhint="done"') +
      '<div class="izgara-2">' +
      alan('sbTG', 'tG', 'Olay tarihi (gidiş)', SBD.tG, 'Boşsa otomatik', ' autocapitalize="characters" enterkeyhint="next"') +
      alan('sbTD', 'tD', 'Olay tarihi (dönüş)', SBD.tD, 'Boşsa otomatik', ' autocapitalize="characters" enterkeyhint="next"') +
      '</div><button type="button" class="dugme sessiz tehlike" id="sbBos">' +
      ik('sifirla') +
      'Kişi ve araç bilgilerini boşalt</button>'
  );
}
// Kapalı bölümün ikinci satırı: yazılanın başı ya da nasıl dolduğu
function sbOzet(x, std) {
  const t = String(x.g || '')
    .trim()
    .split('\n')[0];
  return t || (std || x.tip !== 'metin' ? 'Kendiliğinden yazılır' : 'Boş, notta çıkmaz');
}
// Düzenleyicideki bir kutuya yazıldı / seçim değişti
function sbGirdi(e_) {
  const k = e_.dataset.k,
    kt = e_.closest('.not-sb');
  if (!k || !SBD) return;
  SBD_KIRLI = true;
  if (!kt) {
    SBD[k] = e_.value;
    return;
  }
  const x = SBD.bl[+kt.dataset.i];
  if (e_.type === 'checkbox') {
    x.ayri = e_.checked;
    if (x.ayri && !x.d) x.d = x.g;
    sbCiz();
    return;
  }
  x[k] = e_.value;
  if (k === 'b') yaz(kt.querySelector('summary b'), x.b || 'Yeni bölüm');
  if (e_.tagName === 'TEXTAREA') boyutla(e_);
  if (N().oto === 2 && nbStdMi(x)) x.elle = !!(String(x.g || '').trim() || (x.ayri && String(x.d || '').trim()));
}
// Bölümü taşır ya da (onayla) siler
async function sbBolum(b) {
  const kt = b.closest('.not-sb'),
    i = +kt.dataset.i,
    x = SBD.bl[i];
  if (b.dataset.a === 'sil') {
    if (!(await onay('Bölüm silinsin mi?', '"' + (x.b || 'Bölüm') + '" bilgi notundan çıkarılır.', { evet: 'Sil', tehlike: true }))) return;
    SBD.bl.splice(i, 1);
  } else {
    const j = b.dataset.a === 'yuk' ? i - 1 : i + 1;
    if (j < 0 || j >= SBD.bl.length) return;
    [SBD.bl[i], SBD.bl[j]] = [SBD.bl[j], SBD.bl[i]];
  }
  SBD_KIRLI = true;
  sbCiz();
  const y = $('ayarF').querySelector(
    '.not-sb[data-i="' + Math.min(SBD.bl.length - 1, b.dataset.a === 'yuk' ? i - 1 : b.dataset.a === 'asa' ? i + 1 : i) + '"]'
  );
  if (y && b.dataset.a !== 'sil') y.scrollIntoView({ block: 'nearest' });
}
// Yeni bölüm ekler (yazı, hava durumu ya da olay özeti) ve başlığına odaklanır
function sbEkle(t) {
  SBD.bl.push({ id: 'b' + Date.now().toString(36), tip: t, b: t === 'hava' ? 'Hava Durumu' : t === 'ozet' ? 'OLAY ÖZETİ' : '', g: '' });
  SB_ACIK.add(SBD.bl[SBD.bl.length - 1]);
  SBD_KIRLI = true;
  sbCiz();
  const L = $('ayarF').querySelectorAll('.not-sb-baslik');
  if (L.length) L[L.length - 1].focus();
}
// "Bilgileri boşalt": personel, komutan, telefon ve plaka bilgilerini yeni intikal için boşaltır (başlıklar ve sıra korunur)
async function sbBosalt() {
  if (
    !(await onay(
      'Bilgiler boşaltılsın mı?',
      'Bilgi notundaki personel, komutan, telefon ve plaka bilgileri boşaltılır. Bölüm başlıkları ve sırası korunur; boş yerleri notun üstündeki "Doldur" ile yazarsınız.',
      { evet: 'Boşalt', tehlike: true }
    ))
  )
    return;
  CFG.n = CFG.n || {};
  nbYeniYaz(CFG.n, nbBosVeri());
  store.set('it_cfg', CFG);
  nbKutuSifirla();
  nbKirli();
  SBD = null;
  SBD_KIRLI = false;
  pencereKapat('ovAyar');
  toast('Bilgi notu boş şablonla başlatıldı');
  nbTazele();
}
// Düzenleyicideki biçimi kaydeder (başlıksız ve içeriksiz yazı bölümleri atılır)
function sbKaydet() {
  CFG.sb = JSON.parse(JSON.stringify(SBD));
  CFG.sb.bl = CFG.sb.bl.filter(x => (x.b || '').trim() || (x.g || '').trim() || x.tip !== 'metin');
  sbNYaz(CFG.sb);
}
// açılan bölüm yeniden çizilince de açık kalır; içindeki yazı kutuları görünür olunca boylanır
$('ayarF').addEventListener(
  'toggle',
  e => {
    const d = e.target,
      x = SBD && d.matches('.not-sb') && SBD.bl[+d.dataset.i];
    if (!x) return;
    if (d.open) {
      SB_ACIK.add(x);
      d.querySelectorAll('textarea').forEach(boyutla);
    } else SB_ACIK.delete(x);
  },
  true
);
$('ayarF').addEventListener('input', e => sbGirdi(e.target));
$('ayarF').addEventListener('change', e => {
  if (e.target.type === 'checkbox') sbGirdi(e.target);
});
$('ayarF').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled || !SBD) return;
  if (b.dataset.a) sbBolum(b);
  else if (b.dataset.ek) sbEkle(b.dataset.ek);
  else if (b.id === 'sbBos') sbBosalt();
});
