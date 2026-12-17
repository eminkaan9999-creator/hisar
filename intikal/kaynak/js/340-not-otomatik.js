// ===== Bilgi notu: rotaya göre otomatik (geçilen noktalar, saatler); düzeltme kutusu ayrı =====
function notOtoDoldur(zorla) {
  const t = $('nyOtoMetin');
  if (!t) return;
  if (!zorla && t.dataset.elle === '1') return;
  let m = '';
  try {
    m = notMetni();
  } catch (e) {
    m = '';
  }
  if (!m) {
    t.value = '';
    return;
  }
  m = m
    .replace(/^Komutanım,\s*/, 'Komutanım Müsaadenizle;\n\n')
    .replace(/\n(OLAY(?: YERİ| ÖZETİ| TARİHİ)?);/g, '\n$1:')
    .replace(/\n\n\n+/g, '\n\n');
  if (!/OLAY TARİHİ/.test(m)) {
    let ts = Date.now();
    try {
      const st0 = EV.find(e => e.k === 0 && e.t === 'gec');
      if (st0) ts = st0.ts;
    } catch (_) {}
    m = m.replace(/\n\nOLAY ÖZETİ:/, '\n\nOLAY TARİHİ:\n' + dtgNot(ts) + '\n\nOLAY ÖZETİ:');
  }
  m = m.replace(/\n\nHava Durumu; *\nYağış: *\nGörüş Mesafesi: *\nYol durumu: *(?=\n|$)/, '');
  m = m.replace(/^(?!Komutanım)((?:\d+['’][a-zçğıöşü]+ )?[A-Za-zÇĞİÖŞÜçğıöşü .]{3,40});(?=\s)/gm, '$1:');
  if (document.body.classList.contains('arsiv')) m = m.replace(/intikale devam edilmektedir\./g, 'intikal tamamlanmıştır.');
  t.value = m;
  t.dataset.elle = '';
}
$('nyOtoMetin').addEventListener('input', () => {
  $('nyOtoMetin').dataset.elle = '1';
});
$('nyRota').onclick = () => {
  notOtoDoldur(true);
  toast('Rotaya göre hazırlandı');
};
$('nyOtoKopya').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('nyOtoMetin').value);
    toast('✅ Kopyalandı');
  } catch (_) {
    $('nyOtoMetin').select();
    toast('Seçildi, kopyalayın');
  }
};
$('nyOtoPaylas').onclick = async () => {
  const t = $('nyOtoMetin').value;
  try {
    if (navigator.share) {
      await navigator.share({ text: t });
      if (!$('nyGorsel').hidden) {
        toast('Şimdi görseli gönderin');
        try {
          $('nyOtoGorsel').scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch (_) {}
      }
    } else {
      await navigator.clipboard.writeText(t);
      toast('Kopyalandı');
    }
  } catch (_) {}
};
$('nyOtoGorsel').onclick = () => sadeceGorsel();
$('nyOtoKonvoy').onclick = async () => {
  if (await msjGonder($('nyOtoMetin').value.slice(0, 2000), '')) toast('Konvoya gönderildi');
};
new MutationObserver(() => {
  if ($('ovNot').classList.contains('open') && document.body.classList.contains('arsiv')) notOtoDoldur(false);
}).observe($('ovNot'), { attributes: true, attributeFilter: ['class'] });
// ===== Bilgi notundaki boşlukları doldurma: personel, komutan adı / telefonu / plakası (her yeni intikalde boş gelir) =====
const NB = { acik: false, kirli: !!store.get('it_nbKirli'), zO: 0, zG: 0, yeni: null };
function nbYaziyor() {
  try {
    const a = document.activeElement;
    return !!(a && $('nbKart').contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName));
  } catch (_) {
    return false;
  }
}
function nbGorunur() {
  try {
    const V = nbV();
    return nbOto(V) && !V.kayit && PTS.length > 1;
  } catch (_) {
    return false;
  }
}
function nbEksik() {
  const n = N();
  let c = nbPer(n).toplam == null ? 1 : 0;
  nbKomutanlar(n).forEach(a => {
    ['kom', 'tel', 'plaka'].forEach(k => {
      if (!a[k]) c++;
    });
  });
  return c;
}
function nbOnizle(t) {
  const on = $('notOn');
  if (!on) return;
  if (nbGorunur()) on.innerHTML = esc(t).replace(/\.{6,}/g, m => '<mark class="nbBos">' + m + '</mark>');
  else on.textContent = t;
}
function nbOzet() {
  const el = $('nbKart');
  if (!el) return;
  if (!nbGorunur()) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const c = nbEksik();
  el.classList.toggle('tam', !c);
  el.classList.toggle('acik', NB.acik);
  $('nbOz').textContent = c ? '✍️ Notta ' + c + ' boş yer var' : '✅ Notun bilgileri tam';
  $('nbOk').textContent = NB.acik ? 'Kapat' : c ? 'Doldur' : 'Düzenle';
  $('nbIc').hidden = !NB.acik;
}
function nbTazele() {
  try {
    nbOzet();
    if (NB.acik && !nbYaziyor()) nbForm();
    if ($('ovNot').classList.contains('open')) {
      const t = aktifMetin();
      $('notTxt').value = t;
      nbOnizle(t);
      if (document.body.classList.contains('arsiv')) notOtoDoldur(false);
    }
  } catch (_) {}
}
function nbKirli() {
  NB.kirli = true;
  store.set('it_nbKirli', 1);
  clearTimeout(NB.zG);
  NB.zG = setTimeout(nbGonder, 1800);
}
/* yazılan bilgi: hemen kaydet, notu yenile, diğer telefonlara gönder */
function nbDegisti() {
  const n = CFG.n;
  n.nv = Date.now();
  nbTuret(n);
  store.set('it_cfg', CFG);
  clearTimeout(NB.zO);
  NB.zO = setTimeout(() => {
    try {
      nbOzet();
      const t = aktifMetin();
      $('notTxt').value = t;
      nbOnizle(t);
      if (document.body.classList.contains('arsiv')) notOtoDoldur(false);
    } catch (_) {}
  }, 200);
  nbKirli();
}
async function nbGonder() {
  try {
    if (!NB.kirli || !(CFG && CFG.c) || !CFG.n) return;
    if ((await gzOku()) !== 1 || !NB.kirli) return;
    if (!CFG.pv) {
      nbPvAta(1);
      store.set('it_cfg', CFG);
    }
    if (await gzGonder()) {
      NB.kirli = false;
      store.del('it_nbKirli');
    }
  } catch (_) {}
}
setInterval(() => {
  if (NB.kirli && !document.hidden && !nbYaziyor()) nbGonder();
}, 45000);
function nbForm() {
  const n = CFG.n,
    ic = $('nbIc');
  if (!n || !ic) return;
  n.arac = Array.isArray(n.arac) ? n.arac : [];
  while (n.arac.length < 2) n.arac.push(nbBosArac());
  const A = n.arac,
    p = (n.per = n.per && typeof n.per === 'object' ? n.per : nbBosVeri().per),
    pp = nbPer(n);
  /* F: formdaki satırlar = yazılanlar + konvoya katılan (henüz elle dokunulmamış) araçlar; katılan araca yazı yazılırsa kalıcı satıra dönüşür */
  const EF = nbKomutanlar(N()),
    etk = (a, i) => {
      if (i < 1) return {};
      const p_ = nbPk(a.plaka);
      return (p_ && EF.find((x, j) => j > 0 && nbPk(x.plaka) === p_)) || {};
    };
  const K_ = EF.filter(a => a.katilan),
    dolu = A.slice(1).filter(a => !nbBosMu(a) || a === NB.yeni),
    F = [A[0]].concat(
      dolu.length || K_.length ? dolu : [A[1]],
      K_.map(a => ({ plaka: a.plaka, tip: a.tip, kom: a.kom, tel: a.tel, _k: 1 }))
    );
  const tipOpt = v =>
    '<option value="">Araç tipi (isteğe bağlı)</option>' +
    TIPLER.map(x => '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>').join('') +
    (v && !TIPLER.includes(v) ? '<option selected>' + esc(v) + '</option>' : '');
  let olayPh = '';
  try {
    olayPh = ad(0) + ' – ' + ad(last()) + ' İntikali';
  } catch (_) {}
  let kisiler = '';
  try {
    kisiler = personelAdlari()
      .map(x => '<option value="' + esc(x) + '">')
      .join('');
  } catch (_) {}
  ic.innerHTML =
    '<h4><span>PERSONEL SAYISI</span></h4><div class="nbP">' +
    [
      ['sb', 'Sb.'],
      ['asb', 'Asb.'],
      ['uzm', 'Uzm.Çvş.'],
      ['er', 'Söz.Er']
    ]
      .map(
        ([k, l]) =>
          '<label>' +
          l +
          '<input inputmode="numeric" pattern="[0-9]*" maxlength="4" data-p="' +
          k +
          '" value="' +
          esc(nbS(p[k])) +
          '"></label>'
      )
      .join('') +
    '<label>Toplam<input inputmode="numeric" pattern="[0-9]*" maxlength="5" data-p="top" value="' +
    (pp.toplam == null ? '' : pp.toplam) +
    '"' +
    (pp.kat ? ' readonly' : '') +
    '></label></div>' +
    F.map(
      (a, i) =>
        '<h4><span>' +
        (i === 0 ? 'KONVOY KOMUTANI' : (F.length > 2 ? sirali(i) + ' ' : '') + 'ARAÇ KOMUTANI') +
        (a._k ? ' <small>🔗 konvoya katılan araç</small>' : '') +
        '</span>' +
        (i > 0 && F.length > 2 && !a._k ? '<button type="button" class="nbSil" data-sil="' + i + '">✕ Kaldır</button>' : '') +
        '</h4>' +
        '<div class="nbK" data-i="' +
        i +
        '"' +
        (a === NB.yeni ? ' data-yeni="1"' : '') +
        '><div class="nbAdS"><input data-f="kom" list="nbKisi" placeholder="' +
        esc(etk(a, i).kom || 'Rütbe, ad SOYAD') +
        '" autocapitalize="words" autocomplete="off" value="' +
        esc(a.kom || '') +
        '"><button type="button" class="nbBen">Ben</button></div>' +
        '<div class="nbUc"><input data-f="tel" type="tel" inputmode="tel" placeholder="' +
        esc(etk(a, i).tel || 'Telefon') +
        '" autocomplete="off" value="' +
        esc(a.tel || '') +
        '"><input data-f="plaka" placeholder="Araç plakası" autocapitalize="characters" autocomplete="off" value="' +
        esc(a.plaka || '') +
        '"></div><select data-f="tip">' +
        tipOpt(nbS(a.tip)) +
        '</select></div>'
    ).join('') +
    '<button type="button" id="nbEkle">＋ Araç komutanı ekle</button>' +
    '<h4><span>OLAY <small>(isterseniz değiştirin)</small></span></h4><input data-konu="1" placeholder="' +
    esc(olayPh) +
    '" value="' +
    esc(n.konu || '') +
    '">' +
    '<datalist id="nbKisi">' +
    kisiler +
    '</datalist>' +
    '<p class="nbNot">Yazdıklarınız nota hemen işlenir ve konvoydaki diğer telefonlara da gider. Boş bıraktığınız yer notta noktalı kalır.</p>';
  ic.querySelectorAll('[data-p]').forEach(
    e_ =>
      (e_.oninput = () => {
        const k = e_.dataset.p;
        e_.value = e_.value.replace(/\D/g, '');
        p[k] = e_.value;
        const q = nbPer(n),
          tp = ic.querySelector('[data-p="top"]');
        if (q.kat) {
          p.top = '';
          tp.readOnly = true;
          tp.value = q.toplam;
        } else if (k !== 'top') {
          tp.readOnly = false;
          tp.value = nbS(p.top);
        }
        nbDegisti();
      })
  );
  ic.querySelectorAll('.nbK').forEach(kt => {
    const a = F[+kt.dataset.i],
      kalici = () => {
        if (a._k) {
          delete a._k;
          A.push(a);
        }
      };
    kt.querySelectorAll('[data-f]').forEach(e_ => {
      const yaz = () => {
        const f = e_.dataset.f;
        kalici();
        a[f] = f === 'plaka' ? e_.value.toLocaleUpperCase('tr') : e_.value;
        nbDegisti();
      };
      e_.oninput = yaz;
      e_.onchange = yaz;
    });
    kt.querySelector('.nbBen').onclick = () => {
      const ad_ = nbS(adDuzelt(kimBilgi().ad || ''));
      if (!ad_) {
        toast('Önce hesabınızla giriş yapın');
        return;
      }
      kalici();
      a.kom = ad_;
      kt.querySelector('[data-f="kom"]').value = ad_;
      nbDegisti();
    };
  });
  ic.querySelectorAll('[data-sil]').forEach(
    b =>
      (b.onclick = () => {
        const x = A.indexOf(F[+b.dataset.sil]);
        if (x > 0) A.splice(x, 1);
        nbDegisti();
        nbForm();
      })
  );
  $('nbEkle').onclick = () => {
    let x = A.slice(1).find(a => nbBosMu(a) && !F.includes(a));
    if (!x) {
      x = nbBosArac();
      A.push(x);
    }
    NB.yeni = x;
    nbForm();
    const y = [...ic.querySelectorAll('.nbK')].find(k => k.dataset.yeni);
    if (y) {
      y.scrollIntoView({ block: 'center' });
      y.querySelector('input').focus();
    }
  };
  ic.querySelector('[data-konu]').oninput = e => {
    n.konu = e.target.value;
    nbDegisti();
  };
}
function nbAc(odak) {
  if (!nbGorunur()) return;
  NB.acik = true;
  nbOzet();
  nbForm();
  if (odak) {
    const k = $('nbKart');
    try {
      k.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (_) {
      k.scrollIntoView();
    }
    const bos = [...$('nbIc').querySelectorAll('input:not([readonly]):not([data-konu])')].find(x => !x.value);
    if (bos)
      try {
        bos.focus({ preventScroll: true });
      } catch (_) {
        bos.focus();
      }
  }
}
$('nbBas').onclick = () => {
  if (NB.acik) {
    NB.acik = false;
    nbOzet();
  } else nbAc(false);
};
$('notOn').addEventListener('click', e => {
  const m = e.target && e.target.closest && e.target.closest('mark.nbBos');
  if (m) nbAc(true);
});
