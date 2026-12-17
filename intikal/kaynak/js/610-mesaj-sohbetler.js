// --- sohbetler (Hisar 360 tarzı) ---
MS.th = null;
function thMesajlari(th) {
  const benC = kimBilgi().c;
  return MS.L.filter(m =>
    th === '' ? !m.ozel && !m.to : (m.ozel || m.to) && ((msjBenim(m, benC) && m.to && m.to.c === th) || (m.kim && m.kim.c === th))
  );
}
function kisiBilgi(c) {
  const k = (MS.kisi || {})[c] || (MS.rhHam || {})[c] || {};
  const v = ((typeof AR !== 'undefined' && AR.L) || []).find(o => o.c === c);
  let ad_ = k.ad || (v && v.ad) || '';
  if (!ad_) {
    const m = MS.L.find(m => m.kim && m.kim.c === c);
    ad_ = m ? m.kim.ad : '';
    if (!ad_) {
      const m2 = MS.L.find(m => m.to && m.to.c === c);
      ad_ = m2 ? m2.to.ad : '';
    }
  }
  const st = k.st || (v ? v.t : 0);
  return {
    c,
    ad: adDuzelt(ad_) || 'Hesap ' + String(c).toUpperCase(),
    pub: k.pub || (v && v.pub) || '',
    rol: k.rol,
    arac: v,
    cev: st && Date.now() - st < 3 * 60000,
    st
  };
}
function sohbetler() {
  const benC = kimBilgi().c,
    gor = new Set(msjGorulen() || []);
  const cler = new Set();
  Object.keys(MS.kisi || {}).forEach(c => c !== benC && cler.add(c));
  ((typeof AR !== 'undefined' && AR.L) || []).forEach(o => o.c && o.c !== benC && cler.add(o.c));
  MS.L.forEach(m => {
    if (!(m.ozel || m.to)) return;
    if (m.kim && m.kim.c && m.kim.c !== benC) cler.add(m.kim.c);
    if (m.to && m.to.c && m.to.c !== benC) cler.add(m.to.c);
  });
  const sat = th => {
    const L_ = thMesajlari(th),
      son = L_[L_.length - 1];
    return { th, son, okunmamis: L_.filter(m => !gor.has(m.id) && !msjBenim(m, benC)).length };
  };
  const S = [Object.assign(sat(''), { ad: 'Konvoy – herkes', alt: 'Kuruluma bağlı tüm hesaplar', grup: 1 })];
  const fav_ = new Set(store.get('it_fav') || []);
  cler.forEach(c => {
    const k = kisiBilgi(c),
      nm = thMesajlari(c).length;
    if (!nm && !k.arac && !fav_.has(c)) return;
    if (!gercekAd(k.ad) && !nm) return;
    S.push(
      Object.assign(sat(c), {
        ad: k.ad,
        alt: k.arac
          ? '🚛 ' + (k.arac.plaka || 'Araç') + (k.arac.gorev ? ' · ' + k.arac.gorev : '')
          : kisiEtiket(k.ad) + (k.rol === 'a' ? ' · araç' : ''),
        cev: k.cev,
        arac: !!k.arac,
        pub: k.pub
      })
    );
  });
  return S.sort(
    (a, b) =>
      (b.grup ? 1 : 0) - (a.grup ? 1 : 0) ||
      (b.okunmamis > 0) - (a.okunmamis > 0) ||
      (b.son ? b.son.t : 0) - (a.son ? a.son.t : 0) ||
      a.ad.localeCompare(b.ad, 'tr')
  );
}
function onizleMetni(m) {
  if (!m) return '';
  if (m.ses && !m.txt) return '🎤 Sesli mesaj (' + sesSure(m.sn) + ')';
  return (
    (m.kf && !/^📋/.test(m.txt || '') ? '📋 ' : m.foto ? '📷 ' : m.ses ? '🎤 ' : '') +
    (m.txt || (m.foto ? 'Fotoğraf' : m.kf ? 'Kontrol formu' : ''))
  );
}
function sohbetCiz() {
  const el = $('msjSohbetler');
  if (!el) return;
  const q = (($('msjAra') && $('msjAra').value) || '').trim().toLocaleLowerCase('tr');
  const S = sohbetler().filter(s => !q || (s.ad + ' ' + s.alt).toLocaleLowerCase('tr').includes(q));
  el.innerHTML =
    S.map(
      s =>
        '<button class="shS' +
        (s.okunmamis ? ' yeni' : '') +
        '" data-th="' +
        esc(s.th) +
        '"><span class="shAv' +
        (s.grup ? ' g' : s.arac ? ' a' : '') +
        '">' +
        (s.grup ? '👥' : s.arac ? '🚛' : esc(basHarf(s.ad))) +
        (s.cev ? '<i></i>' : '') +
        '</span><span class="shOrta"><b>' +
        esc(s.ad) +
        '</b><small>' +
        esc(
          s.son
            ? (msjBenim(s.son, kimBilgi().c)
                ? 'Siz: '
                : s.grup && s.son.kim && s.son.kim.ad
                  ? s.son.kim.ad.split(' ').slice(-2).join(' ') + ': '
                  : '') + onizleMetni(s.son)
            : s.alt
        ) +
        '</small></span><span class="shSag">' +
        (s.son ? '<time>' + hm(s.son.t) + '</time>' : '') +
        (s.okunmamis ? '<em>' + (s.okunmamis > 9 ? '9+' : s.okunmamis) + '</em>' : '') +
        '</span></button>'
    ).join('') || '<p class="small" style="padding:12px">Kişi bulunamadı.</p>';
  if (!S.length && q) el.innerHTML = '';
  if (q) {
    const qq = katla(q),
      benC = kimBilgi().c,
      M_ = MS.L.filter(m => m.txt && katla(m.txt).includes(qq))
        .sort((a, b) => b.t - a.t)
        .slice(0, 40);
    if (M_.length) {
      if (!S.length) el.innerHTML = '';
      el.insertAdjacentHTML(
        'beforeend',
        '<p class="araBas">Mesajlar · ' +
          M_.length +
          '</p>' +
          M_.map(m => {
            const th = m.ozel || m.to ? (msjBenim(m, benC) ? m.to && m.to.c : m.kim && m.kim.c) : '',
              k = th ? kisiBilgi(th) : null,
              ad = th ? k.ad : 'Konvoy – herkes';
            return (
              '<button class="shS araM" data-th="' +
              esc(th || '') +
              '" data-mid="' +
              esc(m.id) +
              '"><span class="shAv' +
              (th ? '' : ' g') +
              '">' +
              (th ? esc(basHarf(ad)) : '👥') +
              '</span><span class="shOrta"><b>' +
              esc(ad) +
              '</b><small>' +
              (msjBenim(m, benC) ? 'Siz: ' : '') +
              vurgula(m.txt.length > 90 ? m.txt.slice(0, 90) + '…' : m.txt, qq) +
              '</small></span><span class="shSag"><time>' +
              esc(new Date(m.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })) +
              '</time></span></button>'
            );
          }).join('')
      );
    } else if (!S.length) el.innerHTML = '<div class="araYok"><b>🔍</b>"' + esc(q) + '" için kişi ya da mesaj bulunamadı.</div>';
  }
  el.querySelectorAll('.shS').forEach(
    b =>
      (b.onclick = () => {
        konusmaAc(b.dataset.th);
        if (b.dataset.mid) {
          thAraAc(($('msjAra').value || '').trim(), b.dataset.mid);
        }
      })
  );
}
function konusmaAc(th) {
  MS.th = th;
  $('msjKonusV').hidden = false;
  $('msjKok').dataset.gorunum = 'sohbet';
  const sel = $('msjKime');
  if (th && !(MS.kisi || {})[th]) {
    const k = kisiBilgi(th);
    if (k.pub) {
      MS.kisi = MS.kisi || {};
      MS.kisi[th] = { c: th, ad: k.ad, pub: k.pub, rol: k.rol || '' };
    }
  }
  if (sel) {
    if (th && !sel.querySelector('option[value="' + th + '"]')) {
      const o = document.createElement('option');
      o.value = th;
      o.textContent = th;
      sel.append(o);
    }
    sel.value = th;
  }
  const k = th ? kisiBilgi(th) : null;
  $('msjBaslik').textContent = th ? k.ad : 'Konvoy – herkes';
  $('msjAlt').textContent = th
    ? (k.arac ? '🚛 ' + (k.arac.plaka || '') + (k.arac.gorev ? ' · ' + k.arac.gorev : '') + ' · ' : '') +
      (k.cev ? 'çevrimiçi' : k.st ? 'son görülme ' + hm(k.st) : '🔒 uçtan uca şifreli')
    : 'Herkes görür';
  $('msjAv').textContent = th ? (k.arac ? '🚛' : basHarf(k.ad)) : '👥';
  $('msjAv').className = 'shAv' + (th ? (k.arac ? ' a' : '') : ' g');
  $('msjKonumB').hidden = !(k && k.arac && k.arac.ll);
  $('msjGir').placeholder = th ? '🔒 Özel mesaj' : 'Konvoya mesaj';
  $('msjAkis').dataset.ilk = '';
  msjCiz();
  thOkundu();
}
function konusmaKapat() {
  MS.th = null;
  $('msjKok').dataset.gorunum = 'liste';
  setTimeout(() => {
    if (MS.th == null) $('msjKonusV').hidden = true;
  }, 230);
  sohbetCiz();
}
function thOkundu() {
  if (MS.th == null) return;
  const g = new Set(msjGorulen() || []);
  thMesajlari(MS.th).forEach(m => g.add(m.id));
  store.set('it_msjGor', [...g].slice(-400));
  msjRozet(toplamOkunmamis());
}
function toplamOkunmamis() {
  const benC = kimBilgi().c,
    gor = new Set(msjGorulen() || []);
  return MS.L.filter(m => !gor.has(m.id) && !msjBenim(m, benC)).length;
}
function balonHTML(m, benC, grup) {
  const ben = msjBenim(m, benC);
  const kim = ben ? '' : grup ? '<b class="bKim">' + esc(adDuzelt(m.kim && m.kim.ad) || rolAd(m.rol)) + '</b>' : '';
  let ic = '';
  if (m.foto) ic += '<img class="mFoto" data-foto="' + esc(m.foto) + '" alt="Fotoğraf">';
  if (m.kf) ic += '<div class="kfKart" data-kf="' + esc(m.kf) + '"><span>📋 Kontrol formu yükleniyor…</span></div>';
  if (m.ses) ic += sesBalon(m);
  if (m.txt) ic += '<span class="bMet">' + vurgula(m.txt) + '</span>';
  return (
    '<div class="bal' +
    (ben ? ' ben' : '') +
    (m.foto && !m.txt ? ' sadeceFoto' : '') +
    (m.ses && !m.txt ? ' sadeceSes' : '') +
    (MS.araQ && m.txt && katla(m.txt).includes(MS.araQ) ? ' araEsles' : '') +
    '" data-id="' +
    esc(m.id) +
    '">' +
    kim +
    ic +
    '<small>' +
    hm(m.t) +
    (ben ? ' <span class="tk">✓✓</span>' : '') +
    '</small></div>'
  );
}
msjCiz = function () {
  if (!$('msjSohbetler')) return;
  if (MS.th == null) {
    sohbetCiz();
    return;
  }
  const el = $('msjAkis'),
    benC = kimBilgi().c,
    alt = el.scrollHeight - el.scrollTop - el.clientHeight < 80,
    L_ = thMesajlari(MS.th);
  if (!L_.length) {
    el.innerHTML =
      '<div class="msjBos">' +
      (MS.th
        ? '<b>🔒</b><strong>Uçtan uca şifreli</strong>Bu konuşmayı yalnız ikiniz görürsünüz. İlk mesajı yazın.'
        : '<b>💬</b><strong>Henüz mesaj yok</strong>İlk mesajı yazın ya da hazır cevaplardan birini seçin.') +
      '</div>';
    return;
  }
  let gun = '';
  el.innerHTML = L_.map(m => {
    const g = new Date(m.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
    const ay = g !== gun ? '<div class="gunAyr"><span>' + esc(g) + '</span></div>' : '';
    gun = g;
    return ay + balonHTML(m, benC, MS.th === '');
  }).join('');
  fotolariYukleDOM(el);
  kfKartlari(el);
  el.querySelectorAll('.bal').forEach(b => {
    const m = L_.find(x => x.id === b.dataset.id);
    if (!m) return;
    let t_ = null;
    const bas = () => {
        t_ = setTimeout(() => {
          try {
            navigator.vibrate && navigator.vibrate(15);
          } catch (_) {}
          msjSil(m);
        }, 650);
      },
      birak = () => clearTimeout(t_);
    b.addEventListener('pointerdown', bas);
    b.addEventListener('pointerup', birak);
    b.addEventListener('pointerleave', birak);
    b.addEventListener('pointercancel', birak);
    b.oncontextmenu = e => e.preventDefault();
  });
  if (alt || !el.dataset.ilk) {
    el.scrollTop = el.scrollHeight;
    el.dataset.ilk = 1;
  }
};
msjGorTum = function () {
  if (MS.th != null) thOkundu();
  else msjRozet(toplamOkunmamis());
};
msjAc = async function (kime) {
  $('ovMenu').classList.remove('open');
  $('msjKutu') && $('msjKutu').classList.remove('open');
  document.querySelectorAll('.ov.open').forEach(x => x.id !== 'ovMsj' && x.classList.remove('open'));
  $('ovMsj').classList.add('open');
  try {
    $('msjTemiz').textContent = kurucuMu() ? '🗑' : '🗑';
  } catch (_) {}
  if (typeof kime === 'string') konusmaAc(kime);
  else konusmaKapat();
  kisiYenile().then(() => {
    if (MS.th == null) sohbetCiz();
  });
  await msjOku();
  msjCiz();
  msjGorTum();
};
async function msjGonderEk(txt, kime, ek) {
  // metin + fotoğraf/form ekli mesaj
  txt = (txt || '').trim().slice(0, 2000);
  const kim = kimSor(false);
  if (!kim) {
    toast('Önce hesabınızla giriş yapın');
    return false;
  }
  const hedef = kime && MS.kisi ? MS.kisi[kime] : null;
  if (kime && (!hedef || !hedef.pub)) {
    toast('Bu kişiye özel mesaj gönderilemiyor (uygulaması eski ya da çevrimdışı)');
    return false;
  }
  const id = yeniId(),
    benPub = (await anahtarCifti()).pub;
  const o = Object.assign({ id, t: Date.now(), kim: { ad: kim.ad, c: kim.c, cz: kim.cz, pub: benPub }, rol: benimRol() }, ek || {});
  if (hedef) {
    o.to = { c: hedef.c, ad: hedef.ad || '', rol: hedef.rol || '', pub: hedef.pub };
    o.oz = await ozelSifrele(hedef.pub, txt);
  } else o.txt = txt;
  const sa = await silAnahtar(id),
    silh = sa ? hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sa))) : null;
  if (!(await satirYaz('c' + id, o, silh ? { silh } : null))) {
    toast('Gönderilemedi, bağlantıyı kontrol edin');
    return false;
  }
  o.txt = txt;
  if (hedef) o.ozel = 1;
  MS.L.push(o);
  const g = new Set(msjGorulen() || []);
  g.add(id);
  store.set('it_msjGor', [...g]);
  msjCiz();
  msjSerit();
  const kisa = kim.ad.split(' ').slice(-2).join(' ');
  if (hedef)
    pushHedef('🔒 ' + kisa + ': ' + (ek && ek.ses ? '🎤 sesli mesaj gönderdi' : ek && ek.foto ? '📷 fotoğraf gönderdi' : 'yeni mesaj'), {
      kime: [hedef.c]
    });
  else if (!(ek && ek.kf)) pushHedef(kisa + ': ' + (ek && ek.ses ? '🎤 Sesli mesaj' : (ek && ek.foto ? '📷 ' : '') + (txt || 'Fotoğraf')));
  return true;
}
async function thGonder() {
  const t = $('msjGir').value.trim();
  if (!t) return;
  $('msjGir').value = '';
  const ok = MS.th ? await msjGonderEk(t, MS.th) : await msjGonder(t, '');
  if (!ok) $('msjGir').value = t;
  else msjCiz();
}
async function thFoto(dosya) {
  if (!dosya) return;
  toast('Fotoğraf hazırlanıyor…');
  try {
    const d = await fotoKucult(dosya);
    const hedef = MS.th ? MS.kisi && MS.kisi[MS.th] : null;
    if (MS.th && (!hedef || !hedef.pub)) {
      toast('Bu kişiye özel fotoğraf gönderilemiyor');
      return;
    }
    const rid = await fotoYukle(d, hedef);
    const t = $('msjGir').value.trim();
    $('msjGir').value = '';
    await msjGonderEk(t, MS.th || '', { foto: rid });
    toast('Fotoğraf gönderildi');
  } catch (e) {
    toast(e.message || 'Fotoğraf gönderilemedi');
  }
}

// Mesajlar penceresinin arama kutusu, fotoğraf seçimi ve "aracın konumu" düğmesi
// (v220'de ses dosyasında duruyordu; sahibine taşındı)
setTimeout(() => {
  try {
    $('msjAra').oninput = sohbetCiz;
  } catch (_) {}
  try {
    $('msjFotoIn').onchange = e => {
      thFoto(e.target.files[0]);
      e.target.value = '';
    };
  } catch (_) {}
  try {
    $('msjKonumB').onclick = () => {
      const k = kisiBilgi(MS.th);
      if (k.arac) {
        pencereKapat('ovMsj');
        aracDetay(k.arac);
      }
    };
  } catch (_) {}
}, 0);
