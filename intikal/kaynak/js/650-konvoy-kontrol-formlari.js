// --- kontrol formları ---
const FR = { L: [], t: 0, yuk: false },
  FK = {};
const formId10 = id =>
  (
    String(id)
      .toLowerCase()
      .replace(/[^0-9a-z]/g, '') + '0000000000'
  ).slice(0, 10);
async function formlarOku(zorla) {
  if (FR.yuk || (!zorla && Date.now() - FR.t < 5 * 60000 && FR.L.length)) return FR.L;
  FR.yuk = true;
  try {
    const k = await pushKimlik();
    if (!k) return FR.L;
    const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=like.' + k.kanal + MSJ_EK + 'f*', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const X = await r.json();
    const L_ = [];
    let kr = null;
    for (const x of X || []) {
      try {
        const o = await coz(x.veri);
        if (!o) continue;
        if (o.kurallar) kr = o.kurallar;
        else if (o.id && o.bolumler) L_.push(o);
      } catch (_) {}
    }
    FR.L = L_.sort((a, b) => String(a.kisa).localeCompare(String(b.kisa), 'tr'));
    FR.t = Date.now();
    if (kr) {
      KRL.kural = kr;
      store.set('it_kuralOnb', kr);
    } else if (!X || !X.length) {
      KRL.kural = null;
    }
  } catch (_) {
  } finally {
    FR.yuk = false;
  }
  return FR.L;
}
async function formDosyaYukle(dosya) {
  if (!kurucuMu()) {
    toast('Formları yalnız kurucu yükler');
    return;
  }
  try {
    const d = JSON.parse(await dosya.text());
    if (!d || !d.hisarFormlar || !Array.isArray(d.formlar)) throw 0;
    let n = 0;
    for (const f of d.formlar) {
      if (f.id && f.bolumler && (await satirYaz('f' + formId10(f.id), f))) n++;
    }
    if (d.kurallar && (await satirYaz('f' + formId10(d.kurallar.id || 'kurallar'), { kurallar: d.kurallar }))) n++;
    toast(n + ' kayıt yüklendi (şifreli)');
    await formlarOku(true);
    yonFormCiz();
  } catch (_) {
    toast('Dosya okunamadı. Hisar kontrol formu dosyası seçin.');
  }
}
async function yonFormCiz() {
  const el = $('yonForm');
  if (!el) return;
  el.innerHTML = '<p class="small">Yükleniyor…</p>';
  const L_ = await formlarOku(true);
  el.innerHTML =
    (L_.map(
      f =>
        '<div class="yfS"><span>📋 <b>' +
        esc(f.kisa) +
        '</b><small>' +
        esc(f.ad) +
        '</small></span><button data-sil="' +
        esc(f.id) +
        '">Sil</button></div>'
    ).join('') || '<p class="small">Henüz form yüklenmedi.</p>') +
    (kurallar()
      ? '<div class="yfS"><span>🛡 <b>Emniyet kuralları</b><small>Hız, sürüş süresi, mola ve gece uyarıları</small></span></div>'
      : '');
  el.querySelectorAll('[data-sil]').forEach(
    b =>
      (b.onclick = async () => {
        if (!confirm('Bu form şablonu silinsin mi?')) return;
        const j = await kurucuSil({ ek: MSJ_EK + 'f' + formId10(b.dataset.sil) });
        if (j) {
          toast('Silindi');
          yonFormCiz();
        }
      })
  );
}
const FD = { f: null, cev: {}, not: {}, foto: {}, bakim: '' };
async function formAc(fid) {
  const L_ = await formlarOku();
  if (!L_.length) {
    toast(
      kurucuMu() ? 'Önce Yönetim → Kontrol formları’ndan form dosyasını yükleyin' : 'Kontrol formları henüz yüklenmedi (kurucuya bildirin)'
    );
    return;
  }
  let o = $('ovForm');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovForm';
    o.innerHTML =
      '<div class="sheet menu frSh"><div class="mbas"><h2>📋 Kontrol formu</h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div><div id="frIc"></div></div>';
    document.body.append(o);
  }
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  o.classList.add('open');
  if (!fid && L_.length > 1) {
    $('frIc').innerHTML =
      '<p class="small" style="margin-top:0">Doldurulacak formu seçin:</p>' +
      L_.map(
        f => '<button class="mbtn sec indS" data-f="' + esc(f.id) + '"><b>📋 ' + esc(f.kisa) + '</b><span>' + esc(f.ad) + '</span></button>'
      ).join('');
    $('frIc')
      .querySelectorAll('[data-f]')
      .forEach(b => (b.onclick = () => formAc(b.dataset.f)));
    return;
  }
  const f = L_.find(x => x.id === fid) || L_[0];
  FD.f = f;
  FD.cev = {};
  FD.not = {};
  FD.foto = {};
  FD.im_imzaS = null;
  FD.im_imzaA = null;
  FD.talOk = false;
  FD.ack = '';
  FD.bakim = f.bakim ? f.bakim[0] : '';
  formCiz();
}
function formOtoDeger(a) {
  const ar = store.get('it_arac') || {},
    h = store.get('it_hesap') || {};
  if (a.oto === 'plaka') return ar.plaka || kendiPlaka();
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
function formCiz() {
  const f = FD.f,
    el = $('frIc');
  const hbAtla = x => x.hb && FD.bakim && FD.bakim !== 'Dönüş';
  let n = 0;
  el.innerHTML =
    '<div class="frBas"><b>' +
    esc(f.ad) +
    '</b>' +
    (f.uyari ? '<small>⚠️ ' + esc(f.uyari) + '</small>' : '') +
    '</div>' +
    (f.bakim
      ? '<div class="dzSek frBk">' +
        f.bakim
          .map(b => '<button data-b="' + esc(b) + '" class="' + (b === FD.bakim ? 'on' : '') + '">' + esc(b) + ' bakımı</button>')
          .join('') +
        '</div>'
      : '') +
    '<div class="frAl">' +
    (f.alanlar || [])
      .map(a => {
        const v = FD['a_' + a.k] != null ? FD['a_' + a.k] : formOtoDeger(a);
        return (
          '<label>' +
          esc(a.ad) +
          (a.tip === 'secim'
            ? '<select data-a="' +
              esc(a.k) +
              '">' +
              a.L.map(x => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('') +
              '</select>'
            : '<input data-a="' +
              esc(a.k) +
              '"' +
              (a.tip === 'saat' ? ' type="time"' : a.tip === 'sayi' ? ' inputmode="numeric"' : '') +
              ' value="' +
              esc(v) +
              '">') +
          '</label>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="frTum"><button id="frTumOk">✓ Tümünü ' +
    esc(f.secenek[0].ad.replace(/^✓\s*/, '')) +
    ' işaretle</button></div>' +
    f.bolumler
      .map(
        (b, bi) =>
          '<h3 class="frB">' +
          esc(b.ad) +
          '</h3>' +
          b.maddeler
            .map((m, mi) => {
              const k = bi + '-' + mi,
                atla = hbAtla(m);
              n++;
              return (
                '<div class="frM' +
                (atla ? ' atla' : '') +
                '" data-k="' +
                k +
                '"><div class="frMt"><i>' +
                (mi + 1) +
                '</i><span>' +
                (m.hb ? '<em>(HB)</em> ' : '') +
                esc(m.t) +
                '</span></div>' +
                (atla ? '<small class="frHb">Haftalık bakım – bu bakımda isteğe bağlı</small>' : '') +
                '<div class="frSec">' +
                f.secenek
                  .map(
                    s =>
                      '<button data-s="' +
                      esc(s.k) +
                      '" class="' +
                      (FD.cev[k] === s.k ? 'on' + (s.kotu ? ' kotu' : '') : '') +
                      '">' +
                      esc(s.ad) +
                      '</button>'
                  )
                  .join('') +
                '</div>' +
                (f.secenek.some(s => s.kotu && s.k === FD.cev[k])
                  ? '<input class="frNot" data-n="' + k + '" placeholder="Açıklama (arıza / eksik)" value="' + esc(FD.not[k] || '') + '">'
                  : '') +
                '</div>'
              );
            })
            .join('')
      )
      .join('') +
    (f.hbNot ? '<p class="small">' + esc(f.hbNot) + '</p>' : '') +
    (f.not ? '<p class="frUy">' + esc(f.not) + '</p>' : '') +
    (f.talimat
      ? '<details class="frTal"><summary>' +
        esc(f.talimat.ad) +
        ' (' +
        f.talimat.L.length +
        ' madde)</summary><ol>' +
        f.talimat.L.map(x => '<li>' + esc(x) + '</li>').join('') +
        '</ol></details><label class="frOk"><input type="checkbox" id="frTalOk"' +
        (FD.talOk ? ' checked' : '') +
        '> Özel talimatı okudum, uygulayacağım</label>'
      : '') +
    (f.fotolar && f.fotolar.length
      ? '<h3 class="frB">Araç fotoğrafları</h3><div class="frFoto">' +
        f.fotolar
          .map(
            (p, i) =>
              '<label class="frFt' +
              (FD.foto[i] ? ' var' : '') +
              '">' +
              (FD.foto[i] ? '<img src="' + FD.foto[i] + '" alt="">' : '<span>📷</span>') +
              '<b>' +
              esc(p.ad) +
              (p.zorunlu ? ' *' : '') +
              '</b><input type="file" accept="image/*" capture="environment" data-f="' +
              i +
              '" hidden></label>'
          )
          .join('') +
        '</div>'
      : '') +
    (f.ekler || [])
      .map(
        x =>
          '<label class="frAcik">' +
          esc(x.ad) +
          (x.not ? '<small style="display:block;font-weight:400">' + esc(x.not) + '</small>' : '') +
          '<textarea data-e="' +
          esc(x.k) +
          '" rows="2">' +
          esc(FD['e_' + x.k] || '') +
          '</textarea></label>'
      )
      .join('') +
    (f.sonNot ? '<p class="frUy">' + esc(f.sonNot) + '</p>' : '') +
    '<h3 class="frB">İmzalar</h3><div class="imzaK"><label>Sürücü<canvas id="imzaS"></canvas><button type="button" data-im="imzaS">Temizle</button></label><label>Araç komutanı<canvas id="imzaA"></canvas><button type="button" data-im="imzaA">Temizle</button></label></div>' +
    '<label class="frAcik">Açıklama / ilave hususlar<textarea id="frAck" rows="2">' +
    esc(FD.ack || '') +
    '</textarea></label><p class="small" id="frDur" style="font-weight:700;color:#c9a55a;min-height:18px"></p>' +
    '<button class="mbtn pri" id="frGonder" style="width:100%;background:#2f7d52">Gönder ve komutan onayına sun</button>';
  el.querySelectorAll('.frBk button').forEach(
    b =>
      (b.onclick = () => {
        FD.bakim = b.dataset.b;
        formSakla();
        formCiz();
      })
  );
  el.querySelectorAll('[data-a]').forEach(i => (i.oninput = i.onchange = () => (FD['a_' + i.dataset.a] = i.value)));
  el.querySelectorAll('[data-e]').forEach(i => (i.oninput = () => (FD['e_' + i.dataset.e] = i.value)));
  el.querySelectorAll('.frM').forEach(r =>
    r.querySelectorAll('[data-s]').forEach(
      b =>
        (b.onclick = () => {
          FD.cev[r.dataset.k] = b.dataset.s;
          formSakla();
          const y = el.scrollTop;
          formCiz();
          el.scrollTop = y;
          $('frIc').closest('.sheet').scrollTop = $('frIc').closest('.sheet').scrollTop;
        })
    )
  );
  el.querySelectorAll('[data-n]').forEach(i => (i.oninput = () => (FD.not[i.dataset.n] = i.value)));
  $('frTumOk').onclick = () => {
    f.bolumler.forEach((b, bi) =>
      b.maddeler.forEach((m, mi) => {
        const k = bi + '-' + mi;
        if (!FD.cev[k] && !hbAtla(m)) FD.cev[k] = f.secenek[0].k;
      })
    );
    formSakla();
    const sh = el.closest('.sheet'),
      y = sh.scrollTop;
    formCiz();
    sh.scrollTop = y;
  };
  if ($('frTalOk')) $('frTalOk').onchange = e => (FD.talOk = e.target.checked);
  $('frAck').oninput = e => (FD.ack = e.target.value);
  el.querySelectorAll('input[type=file][data-f]').forEach(
    i =>
      (i.onchange = async () => {
        const d = i.files[0];
        if (!d) return;
        $('frDur').textContent = 'Fotoğraf hazırlanıyor…';
        try {
          FD.foto[i.dataset.f] = await fotoKucult(d, 1024, 0.55);
          const sh = el.closest('.sheet'),
            y = sh.scrollTop;
          formCiz();
          sh.scrollTop = y;
        } catch (_) {
          $('frDur').textContent = 'Fotoğraf okunamadı';
        }
      })
  );
  ['imzaS', 'imzaA'].forEach(i => {
    const cv = $(i);
    if (cv) {
      imzaKur(cv);
      if (FD['im_' + i]) {
        const im = new Image();
        im.onload = () => {
          cv.getContext('2d').drawImage(im, 0, 0, cv.width / 2, cv.height / 2);
          cv.dataset.bos = '';
        };
        im.src = FD['im_' + i];
      }
      cv.addEventListener('pointerup', () => {
        FD['im_' + i] = imzaVeri(cv);
      });
    }
  });
  el.querySelectorAll('[data-im]').forEach(
    b =>
      (b.onclick = e => {
        e.preventDefault();
        $(b.dataset.im).temizle();
        FD['im_' + b.dataset.im] = null;
      })
  );
  $('frGonder').onclick = formGonder;
}
function formSakla() {}
async function formGonder() {
  const f = FD.f,
    hbAtla = x => x.hb && FD.bakim && FD.bakim !== 'Dönüş';
  const eksik = [];
  f.bolumler.forEach((b, bi) =>
    b.maddeler.forEach((m, mi) => {
      if (!hbAtla(m) && !FD.cev[bi + '-' + mi]) eksik.push(b.ad + ' ' + (mi + 1));
    })
  );
  if (eksik.length) {
    $('frDur').textContent = eksik.length + ' madde işaretlenmedi (ör. ' + eksik[0] + ')';
    return;
  }
  if (f.talimat && !FD.talOk) {
    $('frDur').textContent = 'Özel talimatı okuduğunuzu işaretleyin';
    return;
  }
  const zf = (f.fotolar || []).map((p, i) => (p.zorunlu && !FD.foto[i] ? p.ad : null)).filter(Boolean);
  if (zf.length) {
    $('frDur').textContent = 'Eksik fotoğraf: ' + zf.join(', ');
    return;
  }
  if (!FD.im_imzaS) {
    $('frDur').textContent = 'Sürücü imzası gerekli';
    return;
  }
  if (!kimSor(false)) return;
  $('frGonder').disabled = true;
  try {
    const alan = {};
    (f.alanlar || []).forEach(a => {
      const i = document.querySelector('#frIc [data-a="' + a.k + '"]');
      alan[a.k] = i ? i.value.trim() : '';
    });
    const ekV = {};
    (f.ekler || []).forEach(x => {
      const i = document.querySelector('#frIc [data-e="' + x.k + '"]');
      if (i && i.value.trim()) ekV[x.k] = i.value.trim();
    });
    const fotos = [];
    for (const i of Object.keys(FD.foto)) {
      $('frDur').textContent = 'Fotoğraf yükleniyor (' + (fotos.length + 1) + '/' + Object.keys(FD.foto).length + ')…';
      fotos.push({ ad: f.fotolar[i].ad, id: await fotoYukle(FD.foto[i], null, f.fotolar[i].ad) });
    }
    const kotu = new Set(f.secenek.filter(s => s.kotu).map(s => s.k));
    const kotuL = Object.keys(FD.cev).filter(k => kotu.has(FD.cev[k]));
    const kim = kimBilgi(),
      id = yeniId();
    const k = {
      id,
      f: f.id,
      kisa: f.kisa,
      ad: f.ad,
      bakim: FD.bakim,
      alan,
      cev: FD.cev,
      not: FD.not,
      ack: FD.ack || '',
      fotos,
      kotu: kotuL.length,
      birim: benimBirim(),
      ek: ekV,
      talOk: !!FD.talOk,
      imza: { s: FD.im_imzaS || null, a: FD.im_imzaA || null },
      kim: { ad: kim.ad, c: kim.c },
      plaka: alan.plaka || kendiPlaka(),
      t: Date.now(),
      durum: 'bekliyor'
    };
    $('frDur').textContent = 'Gönderiliyor…';
    if (!(await satirYaz('k' + id, k))) throw new Error('Form kaydedilemedi');
    FK[id] = { t: Date.now(), k };
    const ozet =
      '📋 ' +
      f.kisa +
      (FD.bakim ? ' (' + FD.bakim + ')' : '') +
      ' – ' +
      k.plaka +
      ' · ' +
      (kotuL.length ? kotuL.length + ' madde arızalı/eksik' : 'tüm maddeler tamam') +
      ' · onay bekliyor';
    await msjGonderEk(ozet, null, { kf: id });
    pushHedef(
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
    );
    store.set('it_sonForm', { id, t: k.t, kisa: f.kisa });
    $('ovForm').classList.remove('open');
    toast('Form gönderildi, komutan onayı bekleniyor');
    if (CS.gorevFormIcin) {
      CS.gorevFormIcin = 0;
      const T = store.get('it_gorevTaslak') || {};
      T.formlar = Object.assign(T.formlar || {}, { [f.id]: id });
      store.set('it_gorevTaslak', T);
      CS.gorevDonus = 1;
      gorevAc();
    } else msjAc('');
  } catch (e) {
    $('frDur').textContent = e.message || 'Gönderilemedi';
    $('frGonder').disabled = false;
  }
}
async function kfAl(id, taze) {
  const c = FK[id];
  if (c && !taze && Date.now() - c.t < 30000) return c.k;
  const k = await satirOku('k' + id);
  if (k) FK[id] = { t: Date.now(), k };
  return k || (c && c.k) || null;
}
const KF_DURUM = { bekliyor: ['⏳ Onay bekliyor', 'b'], onayli: ['✅ Onaylandı', 'o'], duzeltme: ['↩ Düzeltme istendi', 'd'] };
function kfKartlari(kok) {
  kok.querySelectorAll('.kfKart[data-kf]').forEach(async el => {
    const k = await kfAl(el.dataset.kf);
    if (!k) {
      el.innerHTML = '<span>📋 Form bulunamadı</span>';
      return;
    }
    const d = KF_DURUM[k.durum] || KF_DURUM.bekliyor;
    if (k.tur === 'gorev') {
      const dg = KF_DURUM_G[k.durum] || KF_DURUM_G.bekliyor;
      el.innerHTML =
        '<div class="kfB"><b>🚛 Göreve çıkış · ' +
        esc(k.plaka) +
        '</b><em class="kfD ' +
        dg[1] +
        '">' +
        dg[0] +
        '</em></div><small>' +
        esc(k.tip || '') +
        ' · ' +
        esc(k.varis || '') +
        ' · çıkış ' +
        esc(k.cikis || '') +
        '</small><div class="kfO">Komutan: ' +
        esc(k.ak) +
        ' · Sürücü: ' +
        esc(k.surucu) +
        '</div>' +
        (k.fotos && k.fotos.length
          ? '<div class="kfF">' + k.fotos.map(p => '<img data-foto="' + esc(p.id) + '" alt="' + esc(p.ad) + '">').join('') + '</div>'
          : '') +
        '<span class="kfAc">Ayrıntı ›</span>';
      fotolariYukleDOM(el);
      el.onclick = e => {
        if (e.target.tagName === 'IMG') return;
        kfDetay(k.id);
      };
      return;
    }
    el.innerHTML =
      '<div class="kfB"><b>📋 ' +
      esc(k.kisa) +
      (k.bakim ? ' · ' + esc(k.bakim) : '') +
      '</b><em class="kfD ' +
      d[1] +
      '">' +
      d[0] +
      '</em></div><small>' +
      esc(k.plaka) +
      ' · ' +
      esc(k.kim.ad) +
      ' · ' +
      hm(k.t) +
      '</small><div class="kfO">' +
      (k.kotu ? '⚠️ ' + k.kotu + ' madde arızalı/eksik' : '✓ Tüm maddeler tamam') +
      '</div>' +
      (k.fotos && k.fotos.length
        ? '<div class="kfF">' +
          k.fotos
            .slice(0, 4)
            .map(p => '<img data-foto="' + esc(p.id) + '" alt="' + esc(p.ad) + '">')
            .join('') +
          '</div>'
        : '') +
      '<span class="kfAc">Ayrıntı ›</span>';
    fotolariYukleDOM(el);
    el.onclick = e => {
      if (e.target.tagName === 'IMG') return;
      kfDetay(k.id);
    };
  });
}
async function kfDetay(id) {
  const k = await kfAl(id, true);
  if (!k) {
    toast('Form bulunamadı');
    return;
  }
  const f = (await formlarOku()).find(x => x.id === k.f);
  let o = $('ovKfD');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovKfD';
    o.innerHTML =
      '<div class="sheet menu frSh"><div class="mbas"><h2 id="kdB"></h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div><div id="kdIc"></div></div>';
    document.body.append(o);
  }
  if (k.tur === 'gorev') {
    const dg = KF_DURUM_G[k.durum] || KF_DURUM_G.bekliyor;
    $('kdB').textContent = '🚛 Göreve çıkış · ' + k.plaka;
    $('kdIc').innerHTML =
      '<p><em class="kfD ' +
      dg[1] +
      '">' +
      dg[0] +
      '</em>' +
      (k.karar ? ' <small>' + esc(k.karar.ad) + ' · ' + hm(k.karar.t) + (k.karar.not ? ' – ' + esc(k.karar.not) : '') + '</small>' : '') +
      '</p><div class="adTab">' +
      [
        ['Plaka', k.plaka],
        ['Araç tipi', k.tip],
        ['Araç komutanı', k.ak],
        ['Sürücü', k.surucu],
        ['Telefon', k.tel],
        ['Görev türü', k.gTurAd || (k.gTur === 'bagimsiz' ? 'Bağımsız görev' : 'Konvoy intikali')],
        ['Güzergah / varış', k.varis],
        ['Çıkış saati', k.cikis],
        ['Personel / yük', k.yuk],
        ['Başvuran', k.kim.ad]
      ]
        .filter(x => x[1])
        .map(x => '<div><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b></div>')
        .join('') +
      '</div><h3 class="frB">Bilgi notu</h3><p style="white-space:pre-wrap;font-size:14px;line-height:1.45">' +
      esc(k.not || '') +
      '</p>' +
      (k.fotos && k.fotos.length
        ? '<h3 class="frB">Fotoğraflar</h3><div class="kdFoto">' +
          k.fotos
            .map(p => '<figure><img data-foto="' + esc(p.id) + '" alt=""><figcaption>' + esc(p.ad) + '</figcaption></figure>')
            .join('') +
          '</div>'
        : '') +
      (zincirdeMi(k.birim) && k.kim.c !== kimBilgi().c && k.durum !== 'onayli'
        ? '<div class="adDug"><button class="mbtn pri" id="kdOn" style="background:#2f7d52">✅ Hareket izni ver</button><button class="mbtn sec" id="kdDz">↩ Düzeltme iste</button></div>'
        : '');
    fotolariYukleDOM($('kdIc'));
    if ($('kdCikti'))
      $('kdCikti').onclick = () => {
        $('ovKfD').classList.remove('open');
        formCikti(k, f);
      };
    if ($('kdOn')) {
      $('kdOn').onclick = () => kfKarar(k, 'onayli');
      $('kdDz').onclick = () => {
        const n = prompt('Neyin düzeltilmesi gerekiyor?');
        if (n != null) kfKarar(k, 'duzeltme', n);
      };
    }
    document.querySelectorAll('.ov.open').forEach(x => x.id !== 'ovKfD' && x.classList.remove('open'));
    o.classList.add('open');
    return;
  }
  const d = KF_DURUM[k.durum] || KF_DURUM.bekliyor,
    sec = {};
  (f ? f.secenek : []).forEach(s => (sec[s.k] = s));
  $('kdB').textContent = '📋 ' + k.kisa;
  $('kdIc').innerHTML =
    '<div class="frBas"><b>' +
    esc(k.ad) +
    '</b><small>' +
    esc(k.kim.ad) +
    ' · ' +
    new Date(k.t).toLocaleString('tr-TR') +
    '</small></div><p><em class="kfD ' +
    d[1] +
    '">' +
    d[0] +
    '</em>' +
    (k.karar ? ' <small>' + esc(k.karar.ad) + ' · ' + hm(k.karar.t) + (k.karar.not ? ' – ' + esc(k.karar.not) : '') + '</small>' : '') +
    '</p>' +
    '<div class="adTab">' +
    (k.bakim ? '<div><span>Bakım</span><b>' + esc(k.bakim) + '</b></div>' : '') +
    Object.keys(k.alan || {})
      .filter(x => k.alan[x])
      .map(x => {
        const a = f && f.alanlar.find(y => y.k === x);
        return '<div><span>' + esc(a ? a.ad : x) + '</span><b>' + esc(k.alan[x]) + '</b></div>';
      })
      .join('') +
    '</div>' +
    (f
      ? f.bolumler
          .map(
            (b, bi) =>
              '<h3 class="frB">' +
              esc(b.ad) +
              '</h3>' +
              b.maddeler
                .map((m, mi) => {
                  const c = k.cev[bi + '-' + mi],
                    s = sec[c];
                  return (
                    '<div class="kdM' +
                    (s && s.kotu ? ' kotu' : '') +
                    '"><i>' +
                    (mi + 1) +
                    '</i><span>' +
                    esc(m.t) +
                    (k.not && k.not[bi + '-' + mi] ? '<small>📝 ' + esc(k.not[bi + '-' + mi]) + '</small>' : '') +
                    '</span><b>' +
                    esc(s ? s.ad : '–') +
                    '</b></div>'
                  );
                })
                .join('')
          )
          .join('')
      : '<p class="small">Form şablonu bulunamadı.</p>') +
    (f && f.ekler
      ? f.ekler
          .filter(x => k.ek && k.ek[x.k])
          .map(x => '<p><b>' + esc(x.ad) + ':</b> ' + esc(k.ek[x.k]) + '</p>')
          .join('')
      : '') +
    (k.ack ? '<p><b>Açıklama:</b> ' + esc(k.ack) + '</p>' : '') +
    (f && f.cikti === 'f110'
      ? '<button class="mbtn sec" id="kdCikti" style="width:100%;margin:8px 0">🖨 Kâğıt Form 110 (yazdır / PDF)</button>'
      : '') +
    (k.imza && (k.imza.s || k.imza.a)
      ? '<h3 class="frB">İmzalar</h3><div class="kdFoto">' +
        (k.imza.s
          ? '<figure><img src="' + k.imza.s + '" style="background:#fff;object-fit:contain"><figcaption>Sürücü</figcaption></figure>'
          : '') +
        (k.imza.a
          ? '<figure><img src="' + k.imza.a + '" style="background:#fff;object-fit:contain"><figcaption>Araç komutanı</figcaption></figure>'
          : '') +
        '</div>'
      : '') +
    (k.fotos && k.fotos.length
      ? '<h3 class="frB">Fotoğraflar</h3><div class="kdFoto">' +
        k.fotos.map(p => '<figure><img data-foto="' + esc(p.id) + '" alt=""><figcaption>' + esc(p.ad) + '</figcaption></figure>').join('') +
        '</div>'
      : '') +
    (zincirdeMi(k.birim) && k.kim.c !== kimBilgi().c && k.durum !== 'onayli'
      ? '<div class="adDug"><button class="mbtn pri" id="kdOn" style="background:#2f7d52">✅ Onayla</button><button class="mbtn sec" id="kdDz">↩ Düzeltme iste</button></div>'
      : '');
  fotolariYukleDOM($('kdIc'));
  if ($('kdCikti'))
    $('kdCikti').onclick = () => {
      $('ovKfD').classList.remove('open');
      formCikti(k, f);
    };
  if ($('kdOn')) {
    $('kdOn').onclick = () => kfKarar(k, 'onayli');
    $('kdDz').onclick = () => {
      const n = prompt('Neyin düzeltilmesi gerekiyor?');
      if (n != null) kfKarar(k, 'duzeltme', n);
    };
  }
  document.querySelectorAll('.ov.open').forEach(x => x.id !== 'ovKfD' && x.classList.remove('open'));
  o.classList.add('open');
}
async function kfKarar(k, durum, not) {
  const ben = kimBilgi();
  const yeni = Object.assign({}, k, { durum, karar: { ad: ben.ad, c: ben.c, t: Date.now(), not: not || '' } });
  if (!(await satirYaz('k' + k.id, yeni))) {
    toast('Kaydedilemedi');
    return;
  }
  FK[k.id] = { t: Date.now(), k: yeni };
  const m =
    k.tur === 'gorev'
      ? (durum === 'onayli'
          ? '✅ HAREKET İZNİ VERİLDİ – ' + k.plaka + ' (' + (k.varis || '') + '). İyi yolculuklar.'
          : '↩ GÖREV BAŞVURUSUNDA DÜZELTME – ' + k.plaka + (not ? ': ' + not : '')) +
        ' (' +
        ben.ad +
        ')'
      : (durum === 'onayli'
          ? '✅ ' + k.kisa + ' ONAYLANDI – ' + k.plaka + '. Göreve çıkabilirsiniz.'
          : '↩ ' + k.kisa + ' DÜZELTME İSTENDİ – ' + k.plaka + (not ? ': ' + not : '')) +
        ' (' +
        ben.ad +
        ')';
  await msjGonderEk(m, null, { kf: k.id });
  pushHedef(m, { kime: [k.kim.c] }, k.tur === 'gorev' ? 'HİSAR – Hareket izni' : 'HİSAR – Kontrol formu');
  $('ovKfD').classList.remove('open');
  toast(durum === 'onayli' ? 'Form onaylandı' : 'Düzeltme istendi');
  msjCiz();
}
async function formListeAc(plaka) {
  await msjOku();
  const ids = [
    ...new Set(
      MS.L.filter(m => m.kf)
        .map(m => m.kf)
        .reverse()
    )
  ];
  const L_ = [];
  for (const id of ids.slice(0, 30)) {
    const k = await kfAl(id, !!(FK[id] && FK[id].k && FK[id].k.durum === 'bekliyor'));
    if (k && (!plaka || k.plaka === plaka)) L_.push(k);
  }
  let o = $('ovKfL');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovKfL';
    document.body.append(o);
  }
  o.innerHTML =
    '<div class="sheet menu"><div class="mbas"><h2>📋 Kontrol formları' +
    (plaka ? ' · ' + esc(plaka) : '') +
    '</h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div><button class="mbtn pri" id="kflYeni" style="width:100%;background:#2f7d52;margin-bottom:10px">＋ Yeni kontrol formu doldur</button>' +
    (L_.map(k => {
      const d = KF_DURUM[k.durum] || KF_DURUM.bekliyor;
      return (
        '<button class="mbtn sec indS" data-k="' +
        esc(k.id) +
        '"><b>' +
        esc(k.kisa) +
        ' · ' +
        esc(k.plaka) +
        ' <em class="kfD ' +
        d[1] +
        '">' +
        d[0] +
        '</em></b><span>' +
        esc(k.kim.ad) +
        ' · ' +
        new Date(k.t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) +
        (k.kotu ? ' · ⚠️ ' + k.kotu + ' arıza' : '') +
        '</span></button>'
      );
    }).join('') || '<p class="small">Henüz gönderilmiş form yok.</p>') +
    '</div>';
  o.querySelectorAll('[data-k]').forEach(b => (b.onclick = () => kfDetay(b.dataset.k)));
  $('kflYeni').onclick = () => formAc();
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  o.classList.add('open');
}
