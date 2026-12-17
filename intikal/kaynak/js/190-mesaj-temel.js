// ===== Mesajlaşma (komutan ⇄ konvoy) =====
const MS = { L: [], yuk: false, t: 0 };
const benimRol = () => (typeof aracRol === 'function' && aracRol() ? 'a' : CS.izle ? 'k' : 'v');
function msjGorulen() {
  let g = store.get('it_msjGor');
  return Array.isArray(g) ? g : null;
}
async function silAnahtar(id) {
  const j = store.get('it_ecdh');
  if (!j || !j.priv || !j.priv.d) return null;
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hisar-sil|' + j.priv.d + '|' + id)));
}
const msjGizli = () => {
  const g = store.get('it_msjGiz');
  return { ids: Array.isArray(g && g.ids) ? g.ids : [], t: (g && g.t) || 0 };
};
const kurucuMu = () => {
  const h = store.get('it_hesap');
  return !!(h && h.kurucu);
};
async function kurucuSil(govde) {
  const k = await pushKimlik(),
    h = store.get('it_hesap'),
    o = store.get('it_oturum');
  if (!k || !h) return null;
  if (!o) {
    toast('Kurucu işlemi için bir kez yeniden giriş yapın');
    $('hsAd').value = h.ad;
    hesapAc();
    return null;
  }
  try {
    const r = await fetch(SB + '/functions/v1/konum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify(Object.assign({ kanal: k.kanal, jeton: k.jeton, sil: 1, kurucu: 1, c: h.c, oturum: o }, govde))
    });
    const j = await r.json();
    if (j.oturum === 0) {
      store.set('it_oturum', null);
      toast(j.hata);
      $('hsAd').value = h.ad;
      hesapAc();
      return null;
    }
    if (j.hata) {
      toast(j.hata);
      return null;
    }
    return j;
  } catch (_) {
    toast('Bağlantı hatası');
    return null;
  }
}
async function msjSil(m) {
  const benC = kimBilgi().c;
  if (kurucuMu() && /^[0-9a-z]{10}$/.test(m.id)) {
    if (!confirm('Kurucu: bu mesaj herkesten silinsin mi?')) return;
    const j = await kurucuSil({ ek: MSJ_EK + 'c' + m.id });
    if (!j) return;
    toast('Mesaj herkesten silindi');
    MS.L = MS.L.filter(x => x.id !== m.id);
    msjCiz();
    msjSerit();
    return;
  }
  if (msjBenim(m, benC) && /^[0-9a-z]{10}$/.test(m.id)) {
    if (!confirm('Bu mesaj herkesten silinsin mi?')) return;
    const a = await silAnahtar(m.id);
    const k = await pushKimlik();
    let ok = false;
    if (a && k) {
      try {
        const r = await fetch(SB + '/functions/v1/konum', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
          body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, sil: 1, ek: MSJ_EK + 'c' + m.id, anahtar: a })
        });
        const j = await r.json();
        ok = !!j.silindi;
        if (!ok && j.hata) toast(j.hata);
      } catch (_) {}
    }
    if (!ok) {
      if (!confirm('Sunucudan silinemedi (eski mesaj ya da bağlantı yok). Yalnız bu telefondan kaldırılsın mı?')) return;
    } else toast('Mesaj herkesten silindi');
  } else if (!confirm('Bu mesaj sizin ekranınızdan kaldırılsın mı? (Başkasının mesajı yalnız sizden gizlenir.)')) return;
  const g = msjGizli();
  g.ids.push(m.id);
  store.set('it_msjGiz', { ids: g.ids.slice(-500), t: g.t });
  MS.L = MS.L.filter(x => x.id !== m.id);
  msjCiz();
  msjSerit();
}
async function msjTemizle() {
  if (kurucuMu()) {
    if (!confirm('Kurucu: TÜM mesajlar herkesten silinsin mi?\n\nBu işlem geri alınamaz.')) return;
    const j = await kurucuSil({ hepsi: 1, onek: MSJ_EK });
    if (!j) return;
    store.set('it_msjGiz', { ids: [], t: 0 });
    store.set('it_msjLog', []);
    MS.L = [];
    msjCiz();
    msjSerit();
    msjRozet(0);
    toast('Tüm mesajlar herkesten silindi (' + j.silindi + ')');
    return;
  }
  const benC = kimBilgi().c,
    benim = MS.L.filter(m => msjBenim(m, benC) && /^[0-9a-z]{10}$/.test(m.id));
  if (
    !confirm(
      'Tüm mesajlar temizlensin mi?\n\nSizin gönderdiğiniz ' +
        benim.length +
        ' mesaj herkesten silinir; size gelenler yalnız bu ekrandan kaldırılır.'
    )
  )
    return;
  const k = await pushKimlik();
  let n = 0;
  for (const m of benim) {
    try {
      const a = await silAnahtar(m.id);
      if (!a || !k) continue;
      const r = await fetch(SB + '/functions/v1/konum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, sil: 1, ek: MSJ_EK + 'c' + m.id, anahtar: a })
      });
      const j = await r.json();
      if (j.silindi) n++;
    } catch (_) {}
  }
  store.set('it_msjGiz', { ids: [], t: Date.now() });
  store.set('it_msjLog', []);
  MS.L = [];
  msjCiz();
  msjSerit();
  msjRozet(0);
  toast('Temizlendi' + (n ? ' · ' + n + ' mesajınız herkesten silindi' : ''));
}
async function msjOku() {
  if (MS.yuk) return;
  MS.yuk = true;
  try {
    const k = await pushKimlik();
    if (!k) return;
    const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=like.' + k.kanal + MSJ_EK + 'c*&order=t.desc&limit=80', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const X = await r.json();
    const L_ = [],
      PN = [];
    const benC = kimBilgi().c;
    for (const x of X || []) {
      try {
        const o = await coz(x.veri);
        if (!o || !o.id) continue;
        if (o.oz && o.to) {
          const ben = o.kim && o.kim.c === benC,
            bana = o.to.c === benC;
          if (!ben && !bana) continue;
          const karsi = ben ? o.to.pub : o.kim && o.kim.pub;
          if (!karsi) continue;
          try {
            o.txt = await ozelCoz(karsi, o.oz);
            o.ozel = 1;
          } catch (_) {
            continue;
          }
        }
        if (o.pin) {
          if (!o.to || o.to.c === benC || (o.kim && o.kim.c === benC)) PN.push(o);
          continue;
        }
        if (o.txt && /^⚠️ HIZ SINIRI AŞIMI/.test(o.txt)) continue;
        if (o.txt || o.foto || o.kf || o.ses) L_.push(o);
      } catch (_) {}
    } /* yalnız sesli mesaj da listelensin */
    // eski sürümden kalan tek mesaj/cevap da akışta görünsün
    try {
      const m = await satirOku('m');
      if (m && m.id && !m.yeni && m.txt) L_.push({ id: 'L' + m.id, txt: m.txt, t: m.t, kim: m.kim || null, rol: 'k' });
      const a = await satirOku('a');
      if (a && a.id && a.cvp) L_.push({ id: 'A' + a.id + '_' + a.t, txt: a.cvp, t: a.t, kim: null, rol: 'v' });
    } catch (_) {}
    {
      const g = msjGizli();
      for (let i = L_.length - 1; i >= 0; i--) if (L_[i].t <= g.t || g.ids.includes(L_[i].id)) L_.splice(i, 1);
    }
    L_.sort((a, b) => a.t - b.t);
    MS.L = L_;
    MS.t = Date.now();
    MS.pinL = PN;
    let gor = msjGorulen();
    if (!gor) {
      gor = L_.filter(m => Date.now() - m.t > 30 * 60000).map(m => m.id);
      store.set('it_msjGor', gor);
    }
    const yeni = L_.filter(m => !gor.includes(m.id) && !msjBenim(m, benC));
    try {
      yeni.forEach(m => {
        if (Date.now() - m.t < 30 * 60000 && !(CS.durGor || (CS.durGor = new Set())).has(m.id)) {
          CS.durGor.add(m.id);
          komutanDurUyar(m);
        }
      });
    } catch (_) {}
    msjSerit();
    if ($('ovMsj').classList.contains('open')) {
      msjCiz();
      msjGorTum();
    } else {
      msjRozet(yeni.length);
      const son = yeni[yeni.length - 1];
      if (son && CS.msjGoster !== son.id && Date.now() - son.t < 6 * 3600e3) msjAcil(son);
    }
  } catch (e) {
  } finally {
    MS.yuk = false;
  }
}
async function kisiYenile() {
  const L_ = await izleyenler(),
    benC = kimBilgi().c,
    sel = $('msjKime');
  if (!sel) return;
  MS.kisi = {};
  const sec = sel.value;
  const ops = ['<option value="">👥 Herkes (link sahibi tüm hesaplar)</option>'];
  L_.filter(
    o => o.c !== benC && (Date.now() - o.st < 60 * 24 * 3600e3 || o.c === MS.th || (MS.rehberSec && MS.rehberSec.has(o.c)))
  ).forEach(o => {
    MS.kisi[o.c] = o;
    ops.push(
      '<option value="' +
        esc(o.c) +
        '">🔒 ' +
        (o.rol === 'v' ? 'Konvoy' : 'Komutan') +
        ' · ' +
        esc(o.ad || 'Adsız') +
        ' (' +
        esc(o.cz || 'cihaz') +
        ' · ' +
        esc(String(o.c).toUpperCase()) +
        ')' +
        (o.pub ? '' : ' – eski sürüm') +
        '</option>'
    );
  });
  sel.innerHTML = ops.join('');
  sel.value = MS.kisi[sec] || sec === '' ? sec : '';
  kimeYaz();
}
function kimeYaz() {
  const v = $('msjKime').value,
    o = MS.kisi && MS.kisi[v];
  $('msjGir').placeholder = o ? '🔒 Özel mesaj' : 'Konvoya mesaj';
  $('msjGonder').textContent = '➤';
}
function kimeSec(c) {
  const sel = $('msjKime');
  if (!sel) return;
  if (MS.kisi && MS.kisi[c]) {
    sel.value = c;
    kimeYaz();
  }
}
const msjBenim = (m, benC) => (m.kim && m.kim.c ? m.kim.c === benC : m.rol === benimRol());
function msjSerit() {
  const el = $('msjSon');
  if (!el) return;
  const benC = kimBilgi().c,
    L_ = MS.L.slice(-3);
  el.innerHTML = L_.length
    ? L_.map(m => {
        const ben = msjBenim(m, benC);
        const kim = ben ? 'Siz' : rolAd(m.rol) + (m.kim && m.kim.ad ? ' (' + m.kim.ad + ')' : '');
        return (
          '<div class="ms' +
          (ben ? ' ben' : '') +
          '"><i>' +
          hm(m.t) +
          '</i> <b>' +
          (m.ozel ? '🔒 ' : '') +
          esc(kim) +
          ':</b> ' +
          esc(m.txt || (typeof onizleMetni === 'function' ? onizleMetni(m) : '')) +
          '</div>'
        );
      }).join('')
    : '<div class="msjBos" style="padding:6px">Henüz mesaj yok</div>';
}
function msjRozet(n) {
  try {
    const r_ = $('anMsjR');
    if (r_) {
      r_.textContent = n > 9 ? '9+' : n || '';
      r_.style.display = n > 0 ? 'block' : 'none';
    }
  } catch (_) {}
  msjSerit();
  {
    const f = $('msjFab');
    if (f) {
      f.classList.toggle('yeni', n > 0);
      f.querySelector('b').textContent = n > 9 ? '9+' : n || '';
    }
  }
  {
    const e = $('msjYeni');
    if (e) {
      e.hidden = !(n > 0);
      e.textContent = n > 9 ? '9+ yeni' : n + ' yeni';
    }
  }
  $('msjSerit') && $('msjSerit').classList.toggle('yeni', n > 0);
  const b = $('bMsj');
  if (!b) return;
  b.classList.toggle('yeni', n > 0);
  b.querySelector('b').textContent = n > 9 ? '9+' : n || '';
}
function msjGorTum() {
  const g = new Set(msjGorulen() || []);
  MS.L.forEach(m => g.add(m.id));
  store.set('it_msjGor', [...g].slice(-300));
  msjRozet(0);
}
// Yüzen mesaj düğmesi (Hisar 360'taki gibi): sürüklenir, yeri hatırlanır, dokununca Mesajlar açılır
function fabKur() {
  const f = $('msjFab');
  if (!f || f.dataset.kuruldu) return;
  f.dataset.kuruldu = 1;
  f.hidden = !(CFG && CFG.c);
  const yer = () => {
    const p = store.get('it_fab');
    if (p && isFinite(p.x) && isFinite(p.y)) {
      const w = innerWidth - 62,
        h = innerHeight - 62;
      f.style.setProperty('--fx', Math.max(6, Math.min(p.x, w)) + 'px');
      f.style.setProperty('--fy', Math.max(6, Math.min(p.y, h)) + 'px');
      f.style.setProperty('--fr', 'auto');
      f.style.setProperty('--fb', 'auto');
    }
  };
  yer();
  addEventListener('resize', yer);
  let d = null;
  f.addEventListener('pointerdown', e => {
    const r = f.getBoundingClientRect();
    d = { x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, oyn: false };
    try {
      f.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  f.addEventListener('pointermove', e => {
    if (!d) return;
    if (!d.oyn && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return;
    d.oyn = true;
    f.classList.add('surukle');
    $('msjOnizle').hidden = true;
    const x = Math.max(6, Math.min(e.clientX - d.dx, innerWidth - 62)),
      y = Math.max(6, Math.min(e.clientY - d.dy, innerHeight - 62));
    f.style.setProperty('--fx', x + 'px');
    f.style.setProperty('--fy', y + 'px');
    f.style.setProperty('--fr', 'auto');
    f.style.setProperty('--fb', 'auto');
  });
  const bit = e => {
    if (!d) return;
    const oyn = d.oyn;
    d = null;
    f.classList.remove('surukle');
    if (oyn) {
      const r = f.getBoundingClientRect();
      const x = r.left + 28 < innerWidth / 2 ? 8 : innerWidth - 64;
      f.style.setProperty('--fx', x + 'px');
      store.set('it_fab', { x, y: r.top });
      try {
        navigator.vibrate && navigator.vibrate(8);
      } catch (_) {}
    } else {
      $('msjOnizle').hidden = true;
      msjAc();
    }
  };
  f.addEventListener('pointerup', bit);
  f.addEventListener('pointercancel', () => {
    d = null;
    f.classList.remove('surukle');
  });
  f.oncontextmenu = e => e.preventDefault();
}
function onizKisa(m) {
  const t_ = (typeof onizleMetni === 'function' ? onizleMetni(m) : m.txt) || '';
  return t_.length > 90 ? t_.slice(0, 90) + '…' : t_;
}
function fabOnizle(m) {
  let f = $('msjFab');
  const o = $('msjOnizle');
  if (!o) return;
  if (!f || f.hidden || getComputedStyle(f).display === 'none') {
    const t = document.querySelector('#altNav .anB[data-k=msj]');
    if (!t) return;
    const r = t.getBoundingClientRect();
    o.innerHTML =
      '<b>' + (m.ozel ? '🔒 ' : '') + esc(rolAd(m.rol) + (m.kim && m.kim.ad ? ' · ' + m.kim.ad : '')) + '</b>' + esc(onizKisa(m));
    o.hidden = false;
    o.style.left = '12px';
    o.style.right = '12px';
    o.style.top = r.top - 80 + 'px';
    o.onclick = () => {
      o.hidden = true;
      msjAc();
    };
    clearTimeout(fabOnizle.t);
    fabOnizle.t = setTimeout(() => (o.hidden = true), 8000);
    return;
  }
  const r = f.getBoundingClientRect();
  o.innerHTML = '<b>' + (m.ozel ? '🔒 ' : '') + esc(rolAd(m.rol) + (m.kim && m.kim.ad ? ' · ' + m.kim.ad : '')) + '</b>' + esc(onizKisa(m));
  o.hidden = false;
  const sol = r.left > innerWidth / 2;
  o.style.top = Math.max(8, r.top + 4) + 'px';
  if (sol) {
    o.style.right = innerWidth - r.left + 8 + 'px';
    o.style.left = 'auto';
  } else {
    o.style.left = r.right + 8 + 'px';
    o.style.right = 'auto';
  }
  o.onclick = () => {
    o.hidden = true;
    msjAc();
  };
  clearTimeout(fabOnizle.t);
  fabOnizle.t = setTimeout(() => (o.hidden = true), 8000);
}
setTimeout(fabKur, 1500);
setInterval(() => {
  const f = $('msjFab');
  if (f && f.dataset.kuruldu) f.hidden = !(CFG && CFG.c);
}, 5000);
// uzun mesajın tamamı sesli okunmaz; ilk kısmı okunur, devamı ekrandadır
function msjSesKisa(t) {
  t = String(t || '');
  if (t.length <= 220) return t;
  const c = t.slice(0, 220);
  const i = Math.max(c.lastIndexOf('. '), c.lastIndexOf(' '));
  return c.slice(0, i > 120 ? i : 220) + '. Devamı ekranda.';
}
function msjAcil(m) {
  fabOnizle(m);
  CS.msjGoster = m.id;
  CS.msjKaynak = 'yeni';
  if (true) {
    try {
      navigator.vibrate && navigator.vibrate([300, 100, 300]);
    } catch (e) {}
    if (!(m.kf && /HAREKET İZNİ VERİLDİ|GÖREV BAŞVURUSUNDA DÜZELTME/.test(m.txt || '')))
      soyle(
        (m.kim && subayMi(m.kim.ad) ? 'Komutan mesajı' : 'Mesaj') +
          (m.kim && m.kim.ad ? ', ' + m.kim.ad : '') +
          '. ' +
          (m.txt ? msjSesKisa(m.txt) : m.ses ? 'Sesli mesaj gönderdi.' : m.foto ? 'Fotoğraf gönderdi.' : ''),
        'msj' + m.id,
        720
      );
    return;
  }
  $('msjTxt').textContent = m.txt;
  CS.msjGon = m.ozel && m.kim ? m.kim.c : null;
  $('msjSaat').textContent = (m.ozel ? '🔒 Özel – ' : '') + (m.rol === 'k' ? 'Komutan mesajı' : 'Konvoydan mesaj') + ' · saat ' + hm(m.t);
  $('msjKim').textContent = 'Gönderen: ' + kimYaz(m.kim);
  $('msjKutu').classList.add('open');
  try {
    navigator.vibrate && navigator.vibrate([300, 100, 300, 100, 300]);
  } catch (e) {}
  soyle(
    (m.kim && subayMi(m.kim.ad) ? 'Komutan mesajı' : 'Mesaj') + (m.kim && m.kim.ad ? ', ' + m.kim.ad : '') + '. ' + msjSesKisa(m.txt),
    'msj' + m.id,
    720
  );
}
function msjCiz() {
  const el = $('msjAkis'),
    benC = kimBilgi().c,
    alt = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  if (!MS.L.length) {
    el.innerHTML = '<div class="msjBos">Henüz mesaj yok. Aşağıdan ilk mesajı yazabilirsiniz.</div>';
    return;
  }
  let gun = '';
  el.innerHTML = MS.L.map(m => {
    const ben = msjBenim(m, benC);
    const kim = ben ? 'Siz' : rolAd(m.rol) + (m.kim && m.kim.ad ? ' · ' + m.kim.ad : '');
    const oz = m.ozel ? (ben ? '🔒 Özel → ' + ((m.to && m.to.ad) || 'alıcı') + ' · ' : '🔒 Size özel · ') : '';
    return (
      '<div class="bal' +
      (ben ? ' ben' : '') +
      '"' +
      ' data-id="' +
      esc(m.id) +
      '"' +
      (!ben && m.kim && m.kim.c ? ' data-c="' + esc(m.kim.c) + '"' : '') +
      (m.ozel ? ' style="border:1px dashed #c9a55a"' : '') +
      '><small>' +
      esc(oz + kim) +
      ' · ' +
      hm(m.t) +
      (ben ? ' · ✓ iletildi' : '') +
      '</small>' +
      esc(m.txt) +
      '</div>'
    );
  }).join('');
  el.querySelectorAll('.bal').forEach(b => {
    const m = MS.L.find(x => x.id === b.dataset.id);
    if (!m) return;
    let t_ = null,
      uzun = false;
    const bas = () => {
        uzun = false;
        t_ = setTimeout(() => {
          uzun = true;
          try {
            navigator.vibrate && navigator.vibrate(15);
          } catch (_) {}
          msjSil(m);
        }, 600);
      },
      birak = () => clearTimeout(t_);
    b.addEventListener('pointerdown', bas);
    b.addEventListener('pointerup', birak);
    b.addEventListener('pointerleave', birak);
    b.addEventListener('pointercancel', birak);
    b.oncontextmenu = e => e.preventDefault();
    b.onclick = () => {
      if (uzun) return;
      if (b.classList.contains('ben')) return msjSil(m);
      if (b.dataset.c) {
        kimeSec(b.dataset.c);
        toast('Alıcı seçildi: ' + (MS.kisi[b.dataset.c] ? MS.kisi[b.dataset.c].ad || 'hesap' : 'bu hesap listede yok'));
      }
    };
  });
  if (alt || !el.dataset.ilk) {
    el.scrollTop = el.scrollHeight;
    el.dataset.ilk = 1;
  }
}
async function msjAc(kime) {
  $('msjTemiz').textContent = kurucuMu() ? '🗑 Herkesten tümünü sil' : '🗑 Tümünü temizle';
  kisiYenile().then(() => {
    if (kime) kimeSec(kime);
  });
  $('ovMenu').classList.remove('open');
  $('msjKutu').classList.remove('open');
  $('ovMsj').classList.add('open');
  $('msjAkis').dataset.ilk = '';
  msjCiz();
  msjGorTum();
  await msjOku();
  msjCiz();
  msjGorTum();
}
async function msjGonder(txt, kime) {
  txt = (txt || '').trim().slice(0, 2000);
  if (!txt) return false;
  const kim = kimSor(false);
  if (!kim) {
    toast('Mesaj göndermek için hesabınızla giriş yapın');
    return false;
  }
  const id =
    Date.now().toString(36).padStart(8, '0').slice(-8) +
    Array.from(crypto.getRandomValues(new Uint8Array(2)), b => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join('');
  const kc = kime !== undefined ? kime : $('msjKime') ? $('msjKime').value : '',
    hedef = kc && MS.kisi ? MS.kisi[kc] : null;
  if (kc && !hedef) {
    toast('Alıcı bulunamadı; listeyi yenileyip tekrar deneyin');
    return false;
  }
  if (hedef && !hedef.pub) {
    toast(hedef.ad + ' eski sürümde; özel mesaj için uygulamayı güncellemesi gerekiyor');
    return false;
  }
  const benPub = (await anahtarCifti()).pub;
  const o = { id, t: Date.now(), kim: { ad: kim.ad, c: kim.c, cz: kim.cz, pub: benPub }, rol: benimRol() };
  if (hedef) {
    o.to = { c: hedef.c, ad: hedef.ad || '', rol: hedef.rol || '', pub: hedef.pub };
    o.oz = await ozelSifrele(hedef.pub, txt);
  } else o.txt = txt;
  const sa = await silAnahtar(id),
    silh = sa ? hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sa))) : null;
  const ok = await satirYaz('c' + id, o, silh ? { silh } : null);
  if (!ok) {
    toast('Mesaj gönderilemedi, bağlantıyı kontrol edin');
    return false;
  }
  if (!hedef && o.rol === 'k') satirYaz('m', { id: o.t, txt, t: o.t, kim: o.kim, yeni: 1 });
  o.txt = txt;
  if (hedef) o.ozel = 1;
  MS.L.push(o);
  const g = new Set(msjGorulen() || []);
  g.add(id);
  store.set('it_msjGor', [...g]);
  msjCiz();
  msjSerit();
  toast(hedef ? '🔒 Özel mesaj gönderildi: ' + (hedef.ad || 'alıcı') : 'Mesaj gönderildi');
  try {
    pushGonder(hedef ? '🔒 ' + kim.ad + ' özel bir mesaj gönderdi' : rolAd(o.rol) + ' · ' + kim.ad + ': ' + txt);
  } catch (_) {}
  if (CS.izle) izleyenBildir();
  return true;
}
setInterval(() => {
  if (!document.hidden && CFG && CFG.c) msjOku();
}, 12000);
setInterval(() => {
  if (!document.hidden && $('ovMsj').classList.contains('open')) msjOku();
}, 5000);
setTimeout(() => {
  if (CFG && CFG.c) msjOku();
}, 4000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && CFG && CFG.c) setTimeout(msjOku, 1000);
});
async function komutanMesaj() {
  msjAc();
  return;
  const kim = kimSor(false);
  if (!kim) {
    toast('Mesaj göndermek için adınızı yazmalısınız');
    return;
  }
  const t = prompt('Konvoya gönderilecek mesaj:');
  if (!t || !t.trim()) return;
  const o = { id: Date.now(), txt: t.trim().slice(0, 300), t: Date.now(), kim: { ad: kim.ad, c: kim.c, cz: kim.cz } };
  izleyenBildir();
  toast((await satirYaz('m', o)) ? 'Mesaj gönderildi' : 'Mesaj gönderilemedi, tekrar deneyin');
  store.set('it_msjSon', o.id);
  mesajDurum();
}
async function mesajKontrol() {
  if (watchId != null) {
    const m = await satirOku('m');
    if (!m || !m.id || m.yeni || store.get('it_msjOk') === m.id || Date.now() - m.t > 6 * 3600e3) return;
    CS.msjKaynak = 'eski';
    if (CS.msjGoster === m.id) return;
    CS.msjGoster = m.id;
    $('msjTxt').textContent = m.txt;
    $('msjSaat').textContent = 'Komutan mesajı · saat ' + hm(m.t);
    $('msjKim').textContent = 'Gönderen: ' + kimYaz(m.kim);
    {
      const M = store.get('it_msjLog') || [];
      if (!M.some(x => x.id === m.id)) {
        M.push({ id: m.id, t: m.t, txt: m.txt, kim: m.kim || null });
        store.set('it_msjLog', M.slice(-50));
      }
    }
    $('msjKutu').classList.add('open');
    try {
      navigator.vibrate && navigator.vibrate([300, 100, 300, 100, 300]);
    } catch (e) {}
    soyle('Komutan mesajı' + (m.kim && m.kim.ad ? ', ' + m.kim.ad : '') + '. ' + msjSesKisa(m.txt), 'msj' + m.id, 720);
  } else if (CS.izle) mesajDurum();
}
async function mesajDurum() {
  const id = store.get('it_msjSon');
  if (!id) return;
  const a = await satirOku('a');
  const el = $('kmtCevap');
  if (!el) return;
  el.textContent = a && a.id === id ? 'Konvoy cevabı: ' + a.cvp + ' (saat ' + hm(a.t) + ')' : 'Mesaj gönderildi, cevap bekleniyor…';
}
async function mesajCevap(cvp) {
  const id = CS.msjGoster;
  {
    const M = store.get('it_msjLog') || [],
      x = M.find(z => z.id === id);
    if (x) {
      x.cvp = cvp;
      store.set('it_msjLog', M);
    }
  }
  $('msjKutu').classList.remove('open');
  store.set('it_msjOk', id);
  await satirYaz('a', { id, cvp, t: Date.now() });
  toast('Cevap gönderildi: ' + cvp);
}
$('msjTamam').onclick = async () => {
  $('msjKutu').classList.remove('open');
  if (CS.msjKaynak === 'eski') {
    await mesajCevap('Anlaşıldı');
    msjGonder('Anlaşıldı');
  } else {
    if (CS.msjGon) await kisiYenile();
    await msjGonder('Anlaşıldı', CS.msjGon && MS.kisi && MS.kisi[CS.msjGon] ? CS.msjGon : '');
    msjGorTum();
  }
};
$('msjSonra').onclick = () => {
  if (CS.msjKaynak === 'eski') store.set('it_msjOk', CS.msjGoster);
  msjAc(CS.msjGon || '');
  setTimeout(() => $('msjGir').focus(), 300);
};
$('msjSerit').onclick = msjAc;
$('msjYazHizli').onclick = e => {
  e.stopPropagation();
  msjAc();
  setTimeout(() => $('msjGir').focus(), 300);
};
$('msjKime').onchange = kimeYaz;
setTimeout(() => {
  $('araKapat').onclick = () => $('ovAra').classList.remove('open');
  $('araYt').onclick = () => {
    $('ovAra').classList.remove('open');
    ytAc();
  };
}, 0);
setTimeout(() => {
  $('bYon').onclick = yonAc;
  $('yonKapat').onclick = () => $('ovYon').classList.remove('open');
  $('yonKaydet').onclick = yonKaydet;
  $('yonHesaplar').onclick = () => {
    $('ovYon').classList.remove('open');
    izlAc();
  };
}, 0);
setTimeout(() => {
  $('hsDurumB').onclick = () => hesapDurumKontrol(false);
  $('hsCikB').onclick = () => {
    store.set('it_hesap', null);
    store.set('it_oturum', null);
    store.set('it_ecdh', null);
    hesapDurumGoster();
    hesapAc();
  };
  hesapDurumGoster();
}, 0);
setTimeout(() => {
  try {
    $('sapSec').value = String(sapEsik());
  } catch (_) {}
}, 0);
$('sapSec').onchange = e => {
  store.set('it_sapEsik', +e.target.value);
  toast(+e.target.value ? 'Rota dışı uyarısı: ' + kmYaz(+e.target.value) + ' sapınca' : 'Rota dışı uyarısı kapalı');
};
setTimeout(() => {
  katCipler($('mKat'), 'menu');
  katCipler($('ytKat'), 'yt');
  menuAraKur();
}, 0);
$('katKapat').onclick = () => $('ovKat').classList.remove('open');
$('katSek')
  .querySelectorAll('button')
  .forEach(
    b =>
      (b.onclick = () => {
        KS.sek = b.dataset.s;
        katCiz();
      })
  );
$('bYt').onclick = () => ytAc();
$('ytKapat').onclick = ytKapat;
$('ytKapat2').onclick = ytKapat;
$('ytSw').onclick = () => {
  YT.n.reverse();
  ytUstCiz();
  ytHesapla();
};
$('bAracDavet').onclick = () => {
  $('ovMenu').classList.remove('open');
  aracDavet();
};
$('bAracKatil').onclick = () => {
  store.set('it_rol', 'arac');
  aracSecAc();
};
$('arcKapat').onclick = () => $('ovArac').classList.remove('open');
$('arcKaydet').onclick = aracKaydet;
$('bPoi').onclick = poiFiltreAc;
$('pfKapat').onclick = () => $('ovPoiF').classList.remove('open');
$('pfKaydet').onclick = poiFiltreKaydet;
$('pdKapat').onclick = () => $('ovPoi').classList.remove('open');
$('bPlan').onclick = plAc;
$('plGeriDz').onclick = () => {
  $('ovPlan').classList.remove('open');
  PL.ak = null;
  plTemizle();
  dzAc();
};
$('plKapat').onclick = () => {
  $('ovPlan').classList.remove('open');
  if (!PL.ekle) {
    PL.ak = null;
    plTemizle();
  }
};
$('plBitir').onclick = plHaritaBitir;
$('msjTemiz').onclick = msjTemizle;
$('msjKapat').onclick = () => $('ovMsj').classList.remove('open');
$('msjGonder').onclick = async () => {
  const t = $('msjGir').value;
  if (await msjGonder(t)) $('msjGir').value = '';
};
document.querySelectorAll('#ovMsj .hizli button').forEach(b => (b.onclick = () => msjGonder(b.dataset.h)));
$('bMesaj').onclick = komutanMesaj;
setInterval(() => {
  if (!document.hidden) mesajKontrol();
}, 15000);
setTimeout(mesajKontrol, 5000);
