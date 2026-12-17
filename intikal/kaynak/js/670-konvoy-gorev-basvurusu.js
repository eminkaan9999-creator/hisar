// ===== v134: göreve çıkış başvurusu (intikal oluştur) + talimat fotoğrafı tarama + hareket izni =====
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
    birlik = N().y || '' || [p.tk && p.tk !== 'Bölük Karargâhı' ? p.tk : '', p.bl].filter(Boolean).join(' / ');
  const d = new Date(),
    tarih = d.toLocaleDateString('tr-TR');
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
function gtNotBagla() {
  const n = $('gtNot');
  if (!n) return;
  const doldur = () => {
    if (n.dataset.elle === '1') return;
    n.value = gtNotUret();
  };
  n.oninput = () => {
    n.dataset.elle = '1';
  };
  ['gtPl', 'gtTip', 'gtAk', 'gtSr', 'gtTur', 'gtCk', 'gtVar', 'gtYuk'].forEach(id => {
    const e = $(id);
    if (e) {
      e.addEventListener('input', doldur);
      e.addEventListener('change', doldur);
    }
  });
  if (!n.value.trim()) doldur();
  else n.dataset.elle = '1';
}
const GT_FOTO = [
  { ad: 'Araç emniyet talimatı', zorunlu: 1, tara: 1 },
  { ad: 'Hız talimatı', zorunlu: 1, tara: 1 }
];
const GD = { foto: {} };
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
function gorevIzin() {
  const g = store.get('it_gorev');
  return g && g.durum === 'onayli' && Date.now() - g.t < 36 * 3600e3 ? g : null;
}
async function gorevAc() {
  if (!kimSor(false)) return;
  await kisiYenile().catch(() => {});
  let o = $('ovGorev');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovGorev';
    document.body.append(o);
  }
  const ar = store.get('it_arac') || {},
    h = store.get('it_hesap') || {};
  let son = store.get('it_gorevTaslak') || {};
  if (!CS.gorevDonus) {
    GD.foto = {};
    GD.ek = [];
    GD.eski = {};
  }
  const gv = store.get('it_gorev'),
    dzl = gv && gv.durum === 'duzeltme' ? gv : null;
  if (dzl && !store.get('it_gorevTaslak')) {
    const k0 = await kfAl(dzl.id).catch(() => null);
    if (k0) {
      son = {
        plaka: k0.plaka,
        tip: k0.tip,
        ak: k0.ak,
        surucu: k0.surucu,
        tel: k0.tel,
        tur: k0.gTurAd,
        cikis: k0.cikis,
        varis: k0.varis,
        yuk: k0.yuk,
        not: k0.not
      };
      if (!CS.gorevDonus)
        (k0.fotos || []).forEach(f => {
          const i = GT_FOTO.findIndex(x => x.ad === f.ad);
          if (i >= 0) GD.eski[i] = f.id;
        });
    }
  }
  CS.gorevDonus = 0;
  o.innerHTML =
    '<div class="sheet menu frSh"><div class="mbas"><h2>🚛 İntikal oluştur</h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div>' +
    (dzl
      ? '<p class="frUy" style="margin-top:0;border-color:#c9a55a">↩ <b>Komutan düzeltme istedi' +
        (dzl.not ? ':</b> ' + esc(dzl.not) : '.</b>') +
        '<br>Önceki başvurunuz aşağıda; düzeltip yeniden gönderin.</p>'
      : '') +
    '<p class="frUy" style="margin-top:0">Tüm alanlar ve fotoğraflar tamamlanıp <b>hareket izni</b> verilmeden araç göreve çıkmaz. İzinsiz hareket komutana bildirilir.<br><br>' +
    onaylayanMetni() +
    '</p>' +
    '<h3 class="frB">1 · Araç</h3><input id="gtPl" class="plIn" placeholder="Plaka (zorunlu) ör. 06 AB 123" autocapitalize="characters" value="' +
    esc(son.plaka || ar.plaka || '') +
    '"><div class="tsKap"><input id="gtTip" class="plIn" placeholder="Araç tipi ara: Kirpi, Unimog, BMC, otobüs…" autocomplete="off"><div id="gtTipK" class="tsKutu" hidden></div></div>' +
    '<h3 class="frB">2 · Personel</h3><label class="small">Araç komutanı<input id="gtAk" class="plIn" list="gtKisi" placeholder="Rütbe, ad SOYAD" value="' +
    esc(son.ak || ar.kom || '') +
    '"></label><label class="small">Sürücü<input id="gtSr" class="plIn" list="gtKisi" placeholder="Rütbe, ad SOYAD" value="' +
    esc(son.surucu || (ar.gorev === 'Sürücü' ? h.ad : '') || '') +
    '"></label>' +
    '<datalist id="gtKisi">' +
    personelAdlari()
      .map(x => '<option value="' + esc(x) + '">')
      .join('') +
    '</datalist><label class="small">Araç komutanı telefonu<input id="gtTel" class="plIn" type="tel" value="' +
    esc(son.tel || ar.tel || '') +
    '"></label>' +
    '<h3 class="frB">3 · Görev</h3><div class="pfIzg"><label class="small">Görev türü<select id="gtTur" class="plIn">' +
    GT_TURLER.map(x => '<option>' + esc(x) + '</option>').join('') +
    '</select></label><label class="small">Çıkış saati<input id="gtCk" class="plIn" type="time"></label></div>' +
    '<input id="gtVar" class="plIn" placeholder="Güzergah / varış (ör. Silopi → Şırnak)" value="' +
    esc(son.varis || '') +
    '"><input id="gtYuk" class="plIn" placeholder="Personel / yük (ör. 8 personel, mühimmat)" value="' +
    esc(son.yuk || '') +
    '">' +
    '<h3 class="frB">4 · Bilgi notu</h3><p class="small" style="margin:0 0 6px">Hazır formatta kendiliğinden yazılır; gerekirse düzeltin.</p><textarea id="gtNot" class="pfI" rows="14" style="font-size:14px;line-height:1.45" placeholder="Görevin amacı, güzergah, çıkış-varış saatleri, alınan tedbirler…">' +
    esc(son.not || '') +
    '</textarea>' +
    '<h3 class="frB">5 · Fotoğraflar</h3><p class="small" style="margin:0 0 6px">Okunan ve imzalanan talimatların fotoğrafını çekin; formlar, görev emri ve araç fotoğrafları için <b>＋ Ekle</b>’ye dokunun. Belgeler okunaklı olsun diye taranır.</p><div class="frFoto gtFoto" id="gtFoto"></div>' +
    '<p class="small" id="gtDur" style="font-weight:700;color:#c9a55a;min-height:18px"></p><button class="mbtn pri" id="gtGonder" style="width:100%;background:#2f7d52">Başvur – hareket izni iste</button></div>';
  {
    const t0 = son.tur || ar.gTurAd || '';
    $('gtTur').value = GT_TURLER.includes(t0) ? t0 : t0 === 'bagimsiz' ? 'Garnizon dışı görev' : 'Konvoy intikali';
  }
  const d = new Date(Date.now() + 15 * 60000);
  $('gtCk').value = son.cikis || String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  tipSecici($('gtTip'), $('gtTipK'), son.tip || ar.tip || '');
  gorevFotoCiz();
  setTimeout(gtNotBagla, 0);
  $('gtGonder').onclick = gorevGonder;
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  o.classList.add('open');
}
function gorevFotoCiz() {
  const el = $('gtFoto');
  GD.ek = GD.ek || [];
  GD.eski = GD.eski || {};
  el.innerHTML =
    GT_FOTO.map(
      (p, i) =>
        '<label class="frFt' +
        (GD.foto[i] || GD.eski[i] ? ' var' : '') +
        '">' +
        (GD.foto[i]
          ? '<img src="' + GD.foto[i] + '" alt="">'
          : GD.eski[i]
            ? '<img data-foto="' + esc(GD.eski[i]) + '" alt="">'
            : '<span>📄</span>') +
        '<b>' +
        esc(p.ad) +
        (p.zorunlu ? ' *' : '') +
        '</b><input type="file" accept="image/*" capture="environment" data-g="' +
        i +
        '" hidden></label>'
    ).join('') +
    GD.ek
      .map(
        (d, i) =>
          '<div class="frFt var"><img src="' +
          d +
          '" alt=""><b>Ek ' +
          (i + 1) +
          '</b><button type="button" class="gtSil" data-x="' +
          i +
          '" aria-label="Kaldır">✕</button></div>'
      )
      .join('') +
    '<label class="frFt gtEkle"><span>＋</span><b>Ekle</b><input type="file" accept="image/*" data-yeni="1" multiple hidden></label>';
  fotolariYukleDOM(el);
  el.querySelectorAll('input[data-g]').forEach(
    i =>
      (i.onchange = async () => {
        const f = i.files[0];
        if (!f) return;
        $('gtDur').textContent = 'Belge taranıyor…';
        try {
          GD.foto[i.dataset.g] = await fotoTara(f);
          $('gtDur').textContent = '';
          gorevFotoCiz();
        } catch (_) {
          $('gtDur').textContent = 'Fotoğraf okunamadı';
        }
      })
  );
  el.querySelector('input[data-yeni]').onchange = async e => {
    const F = [...e.target.files];
    if (!F.length) return;
    if (GD.ek.length + F.length > 12) {
      $('gtDur').textContent = 'En fazla 12 ek fotoğraf';
      return;
    }
    $('gtDur').textContent = 'Fotoğraflar hazırlanıyor…';
    for (const f of F) {
      try {
        GD.ek.push(await fotoKucult(f, 1280, 0.6));
      } catch (_) {}
    }
    $('gtDur').textContent = '';
    gorevFotoCiz();
  };
  el.querySelectorAll('[data-x]').forEach(
    b =>
      (b.onclick = e => {
        e.preventDefault();
        GD.ek.splice(+b.dataset.x, 1);
        gorevFotoCiz();
      })
  );
}
function gorevTaslakAl() {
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
async function gorevFormCiz() {
  const el = $('gtForm');
  if (!el) return;
  const L_ = await formlarOku();
  const T = store.get('it_gorevTaslak') || {},
    F = T.formlar || {};
  el.innerHTML = L_.length
    ? L_.map(
        f =>
          '<div class="gtF' +
          (F[f.id] ? ' ok' : '') +
          '"><span><b>📋 ' +
          esc(f.kisa) +
          (f.id === 'f110' ? ' *' : '') +
          '</b><small>' +
          (F[f.id] ? '✓ Dolduruldu, komutana gönderildi' : esc(f.ad)) +
          '</small></span><button data-f="' +
          esc(f.id) +
          '">' +
          (F[f.id] ? 'Yeniden' : 'Doldur') +
          '</button></div>'
      ).join('')
    : '<p class="small">Emniyet formları henüz yüklenmedi' + (kurucuMu() ? ' (Yönetim → form kodu)' : ' (kurucuya bildirin)') + '.</p>';
  el.querySelectorAll('[data-f]').forEach(
    b =>
      (b.onclick = () => {
        store.set('it_gorevTaslak', gorevTaslakAl());
        CS.gorevFormIcin = 1;
        formAc(b.dataset.f);
      })
  );
}
async function gorevGonder() {
  const g = gorevTaslakAl();
  store.set('it_gorevTaslak', g);
  const eks = [];
  if (!g.plaka) eks.push('plaka');
  if (!g.tip) eks.push('araç tipi');
  if (!g.ak) eks.push('araç komutanı');
  if (!g.surucu) eks.push('sürücü');
  if (!g.varis) eks.push('güzergah/varış');
  if (g.not.length < 10 || /…/.test(g.not)) eks.push('bilgi notu (… işaretli yerleri doldurun)');
  GD.eski = GD.eski || {};
  GT_FOTO.forEach((p, i) => {
    if (p.zorunlu && !GD.foto[i] && !GD.eski[i]) eks.push(p.ad + ' fotoğrafı');
  });
  if (eks.length) {
    $('gtDur').textContent = 'Eksik: ' + eks.join(', ');
    return;
  }
  $('gtGonder').disabled = true;
  try {
    const fotos = [],
      top_ = Object.keys(GD.foto).length + (GD.ek || []).length;
    for (const i of Object.keys(GD.foto)) {
      $('gtDur').textContent = 'Fotoğraf yükleniyor (' + (fotos.length + 1) + '/' + top_ + ')…';
      fotos.push({ ad: GT_FOTO[i].ad, id: await fotoYukle(GD.foto[i], null, GT_FOTO[i].ad) });
    }
    Object.keys(GD.eski).forEach(i => {
      if (!GD.foto[i] && GT_FOTO[i]) fotos.push({ ad: GT_FOTO[i].ad, id: GD.eski[i] });
    });
    for (let i = 0; i < (GD.ek || []).length; i++) {
      $('gtDur').textContent = 'Fotoğraf yükleniyor (' + (fotos.length + 1) + '/' + top_ + ')…';
      fotos.push({ ad: 'Ek ' + (i + 1), id: await fotoYukle(GD.ek[i], null, 'Ek ' + (i + 1)) });
    }
    const kim = kimBilgi(),
      id = yeniId();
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
    if (!(await satirYaz('k' + id, k))) throw new Error('Başvuru kaydedilemedi');
    FK[id] = { t: Date.now(), k };
    const ar = store.get('it_arac') || {};
    store.set(
      'it_arac',
      Object.assign(ar, { plaka: g.plaka, tip: g.tip, kom: g.ak, tel: g.tel, tur: g.tur, gTurAd: g.gTurAd, varis: g.varis })
    );
    store.set('it_gorev', { id, durum: 'bekliyor', t: Date.now(), plaka: g.plaka });
    store.del('it_gorevTaslak');
    await msjGonderEk(
      '🚛 GÖREVE ÇIKIŞ BAŞVURUSU – ' + g.plaka + ' (' + g.tip + ') · ' + g.varis + ' · çıkış ' + g.cikis + ' · hareket izni bekliyor',
      null,
      { kf: id }
    );
    pushHedef(
      '🚛 ' + g.plaka + ' göreve çıkış için hareket izni istiyor (' + g.varis + ')',
      { yonetici: 1, birim: benimBirim() },
      'HİSAR – Hareket izni'
    );
    $('ovGorev').classList.remove('open');
    toast('Başvuru gönderildi. Komutan izni bekleniyor.');
    aracKart && aracKart();
    setTimeout(() => {
      if (
        confirm(
          'İntikal oluşturuldu.\n\nİzleme linkini paylaşmak ister misiniz? Linki açan herkes aracınızı canlı izler ve ekibinize mesaj atabilir.'
        )
      )
        izlemeLinkiPaylas(kimBilgi().c, g.plaka, g.varis);
    }, 700);
  } catch (e) {
    $('gtDur').textContent = e.message || 'Gönderilemedi';
    $('gtGonder').disabled = false;
  }
}
async function gorevDurumYokla() {
  const g = store.get('it_gorev');
  if (!g || (g.durum === 'onayli' && Date.now() - g.t > 36 * 3600e3)) return;
  if (g.durum !== 'bekliyor') return;
  const k = await kfAl(g.id, true);
  if (!k || k.durum === g.durum) return;
  g.durum = k.durum;
  g.t = Date.now();
  g.not = (k.karar && k.karar.not) || '';
  store.set('it_gorev', g);
  aracKart && aracKart();
  if (k.durum === 'onayli') {
    toast('✅ Hareket izni verildi');
    soyle('Hareket izni verildi. İyi yolculuklar.');
    try {
      navigator.vibrate && navigator.vibrate([200, 100, 200]);
    } catch (_) {}
  } else {
    toast('↩ Başvuruda düzeltme istendi' + (g.not ? ': ' + g.not : ''));
    soyle('Görev başvurusunda düzeltme istendi.');
  }
}
const IZS = { t0: 0, son: 0 };
function izinsizKontrol() {
  try {
    if (typeof AR === 'undefined' || AR.w == null) return;
    if (gorevIzin()) return;
    const sp = (AR.sp || 0) * 3.6;
    if (sp < 12) {
      IZS.t0 = 0;
      return;
    }
    if (!IZS.t0) IZS.t0 = Date.now();
    if (Date.now() - IZS.t0 > 30000 && Date.now() - IZS.son > 10 * 60000 && hesapVar()) {
      IZS.son = Date.now();
      const pl = kendiPlaka();
      soyle('Dikkat. Hareket izniniz yok. Aracı durdurun ve komutanınıza bildirin.');
      msjGonder(
        '🚫 İZİNSİZ HAREKET – ' +
          pl +
          ' · hareket izni olmadan ' +
          Math.round(sp) +
          ' km/s ile hareket ediyor · ' +
          (typeof durYerYaz === 'function' ? durYerYaz() : ''),
        ''
      );
      pushHedef(
        '🚫 ' + pl + ' hareket izni olmadan hareket ediyor (' + Math.round(sp) + ' km/s)',
        { yonetici: 1 },
        'HİSAR – İzinsiz hareket'
      );
    }
  } catch (_) {}
}
// --- dijital imza ---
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
function imzaVeri(cv) {
  if (!cv || cv.dataset.bos) return null;
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 120;
  c.getContext('2d').drawImage(cv, 0, 0, 360, 120);
  return c.toDataURL('image/jpeg', 0.6);
}
const KF_DURUM_G = { bekliyor: ['⏳ İzin bekliyor', 'b'], onayli: ['✅ Hareket izni var', 'o'], duzeltme: ['↩ Düzeltme istendi', 'd'] };

setInterval(() => {
  if (!document.hidden) gorevDurumYokla();
}, 30000);
setTimeout(gorevDurumYokla, 8000);
setInterval(izinsizKontrol, 10000);
setTimeout(() => {
  try {
    $('bGorev').onclick = gorevAc;
  } catch (_) {}
}, 0);
