// ===== v203 (mesajlaşma): uzun basış menüsü, alıntılı yanıt, sabitleme, okundu bilgisi, taslak, tarih ve okunmamış ayracı =====
MS.yt = null;
MS.pinL = MS.pinL || [];
MS.og = MS.og || {};
MS.okAyr = null;
const gunEtiket = t => {
  const d = new Date(t),
    b = new Date();
  b.setHours(0, 0, 0, 0);
  const g = new Date(d);
  g.setHours(0, 0, 0, 0);
  const f = Math.round((b - g) / 864e5);
  if (f === 0) return 'Bugün';
  if (f === 1) return 'Dün';
  if (f > 1 && f < 7) return d.toLocaleDateString('tr-TR', { weekday: 'long' });
  return d.getFullYear() === b.getFullYear()
    ? d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
    : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
};
// --- okundu bilgisi: her hesap kendi izleyen satırına ("w") sohbet başına son okuduğu mesaj zamanını yazar ---
function ogBenim() {
  const o = store.get('it_og');
  return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
}
function ogIsaretle(th) {
  if (th == null) return;
  const benC = kimBilgi().c,
    L_ = thMesajlari(th).filter(m => !msjBenim(m, benC));
  if (!L_.length) return;
  const t = L_[L_.length - 1].t,
    o = ogBenim();
  if ((o[th] || 0) >= t) return;
  o[th] = t;
  const y = {};
  Object.keys(o)
    .sort((a, b) => o[b] - o[a])
    .slice(0, 30)
    .forEach(k => (y[k] = o[k]));
  store.set('it_og', y);
  clearTimeout(MS.ogZ);
  MS.ogZ = setTimeout(() => {
    try {
      izleyenBildir();
    } catch (_) {}
  }, 1200);
}
async function ogYenile() {
  try {
    const L_ = await izleyenlerHam();
    const y = {};
    L_.forEach(o => {
      y[o.c] = { og: o.og && typeof o.og === 'object' ? o.og : null, st: o.st, ad: o.ad || '' };
    });
    MS.og = y;
    tikGuncelle();
  } catch (_) {}
}
function ogUyeler() {
  const benC = kimBilgi().c;
  return Object.entries(MS.og || {}).filter(([c, x]) => c !== benC && x.og && Date.now() - x.st < 7 * 864e5 && gercekAd(x.ad));
}
function tikDurum(m) {
  const benC = kimBilgi().c;
  if (!/^[0-9a-z]{10}$/.test(m.id || '')) return 1;
  if (m.to && m.to.c) {
    const x = (MS.og || {})[m.to.c];
    if (!x) return 1;
    if (x.og && (x.og[benC] || 0) >= m.t) return 3;
    return x.st > m.t + 2000 ? 2 : 1;
  }
  const U = ogUyeler();
  if (!U.length) return 1;
  const ok = U.filter(([c, x]) => (x.og[''] || 0) >= m.t).length;
  if (ok === U.length) return 3;
  return U.some(([c, x]) => x.st > m.t + 2000) || ok ? 2 : 1;
}
const tikHTML = d =>
  d === 1
    ? '<span class="tk tk1" title="Gönderildi">✓</span>'
    : '<span class="tk tk' + d + '" title="' + (d === 3 ? 'Okundu' : 'Ulaştı') + '">✓✓</span>';
function tikGuncelle() {
  document.querySelectorAll('#msjAkis [data-tk]').forEach(s => {
    const m = MS.L.find(x => x.id === s.dataset.tk);
    if (m) s.innerHTML = tikHTML(tikDurum(m));
  });
}
{
  const eski = thOkundu;
  thOkundu = function () {
    eski();
    try {
      if (document.visibilityState === 'visible' && $('ovMsj').classList.contains('open')) ogIsaretle(MS.th);
    } catch (_) {}
  };
}
setInterval(() => {
  if (!document.hidden && MS.th != null && $('ovMsj') && $('ovMsj').classList.contains('open')) ogYenile();
}, 10000);
// --- sabitlenen mesaj: herkes görsün diye küçük bir "denetim" satırı (eski sürümler metin içermediği için görmezden gelir) ---
function pinSatirlari(th) {
  const benC = kimBilgi().c;
  return (MS.pinL || [])
    .filter(o =>
      th === '' ? !o.to : o.to && ((o.kim && o.kim.c === benC && o.to.c === th) || (o.kim && o.kim.c === th && o.to.c === benC))
    )
    .sort((a, b) => a.t - b.t);
}
function pinOf(th) {
  const L_ = pinSatirlari(th),
    s = L_[L_.length - 1];
  return s && s.pin && s.pin !== '-' ? s : null;
}
async function pinYaz(th, mid) {
  const kim = kimSor(false);
  if (!kim) {
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  const id = yeniId(),
    o = { id, t: Date.now(), kim: { ad: kim.ad, c: kim.c }, rol: benimRol(), pin: mid || '-' };
  if (th) {
    const k = kisiBilgi(th);
    o.to = { c: th, ad: k.ad || '' };
  }
  const sa = await silAnahtar(id),
    silh = sa ? hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sa))) : null;
  if (!(await satirYaz('c' + id, o, silh ? { silh } : null))) {
    toast('Kaydedilemedi, bağlantıyı kontrol edin');
    return;
  }
  MS.pinL = (MS.pinL || []).concat([o]);
  pinCiz();
  msjCiz();
  toast(mid ? '📌 Mesaj sabitlendi' : 'Sabitleme kaldırıldı');
}
function pinCiz() {
  const el = $('msjPin');
  if (!el) return;
  const p = MS.th == null ? null : pinOf(MS.th);
  if (!p) {
    el.hidden = true;
    return;
  }
  const m = MS.L.find(x => x.id === p.pin);
  el.hidden = false;
  el.innerHTML =
    '<span class="pnIk">📌</span><span class="pnM"><b>Sabitlenmiş mesaj</b><span>' +
    esc(m ? onizleMetni(m).slice(0, 110) : 'Eski mesaj (artık listede yok)') +
    '</span></span><button class="pnX" aria-label="Sabitlemeyi kaldır">✕</button>';
  el.querySelector('.pnM').onclick = () => mesajaGit(p.pin);
  el.querySelector('.pnX').onclick = async e => {
    e.stopPropagation();
    if (await onay('Sabitleme kaldırılsın mı?', 'Mesaj sohbetten silinmez, yalnız üstteki şeritten kalkar.')) pinYaz(MS.th, '');
  };
}
function mesajaGit(id) {
  const b = document.querySelector('#msjAkis .bal[data-id="' + CSS.escape(id) + '"]');
  if (!b) {
    toast('Mesaj artık listede yok');
    return;
  }
  b.scrollIntoView({ block: 'center', behavior: 'smooth' });
  b.classList.remove('parla');
  void b.offsetWidth;
  b.classList.add('parla');
}
// --- alıntılı yanıt ---
function alintiHTML(yt) {
  const m = MS.L.find(x => x.id === yt.id);
  const ad = m ? (msjBenim(m, kimBilgi().c) ? 'Siz' : adDuzelt(m.kim && m.kim.ad) || rolAd(m.rol)) : yt.ad || 'Mesaj';
  const met = m ? onizleMetni(m) : yt.oz || 'Önceki mesaj';
  return (
    '<div class="ytAl" data-git="' +
    esc(yt.id) +
    '"><b>' +
    esc(ad) +
    '</b><span>' +
    esc(met.length > 120 ? met.slice(0, 120) + '…' : met) +
    '</span></div>'
  );
}
function yanitla(m) {
  const benC = kimBilgi().c;
  MS.yt = { id: m.id, ad: msjBenim(m, benC) ? kimBilgi().ad || '' : (m.kim && m.kim.ad) || rolAd(m.rol) };
  if (MS.th === '') MS.yt.oz = onizleMetni(m).slice(0, 90);
  const el = $('msjYt');
  el.hidden = false;
  el.querySelector('b').textContent = '↩︎ ' + (msjBenim(m, benC) ? 'Kendi mesajınıza yanıt' : adDuzelt(MS.yt.ad));
  el.querySelector('span').textContent = onizleMetni(m).slice(0, 120);
  setTimeout(() => $('msjGir').focus(), 50);
}
function yanitKapat() {
  MS.yt = null;
  const el = $('msjYt');
  if (el) el.hidden = true;
}
async function msjKopyala(t) {
  try {
    await navigator.clipboard.writeText(t);
    toast('Kopyalandı');
  } catch (_) {
    const a = document.createElement('textarea');
    a.value = t;
    a.style.cssText = 'position:fixed;opacity:0';
    document.body.append(a);
    a.select();
    try {
      document.execCommand('copy');
      toast('Kopyalandı');
    } catch (__) {
      toast('Kopyalanamadı');
    }
    a.remove();
  }
}
// --- uzun basış menüsü ---
function msjMenu(m, b) {
  const benC = kimBilgi().c,
    ben = msjBenim(m, benC),
    th = MS.th,
    p = pinOf(th),
    pinli = p && p.pin === m.id,
    gercek = /^[0-9a-z]{10}$/.test(m.id || '');
  let o = $('msjMenu');
  if (o) o.remove();
  o = document.createElement('div');
  o.id = 'msjMenu';
  const kopya = b.cloneNode(true);
  kopya.classList.remove('parla', 'araSecili');
  kopya.removeAttribute('data-id');
  o.innerHTML =
    '<div class="mmOn"></div><div class="mmL">' +
    (gercek ? '<button data-a="yt">↩︎<span>Yanıtla</span></button>' : '') +
    (m.txt ? '<button data-a="kp">⧉<span>Kopyala</span></button>' : '') +
    (gercek ? '<button data-a="pn">📌<span>' + (pinli ? 'Sabitlemeyi kaldır' : 'Sabitle') + '</span></button>' : '') +
    (ben && gercek ? '<button data-a="bl">ⓘ<span>Bilgi</span></button>' : '') +
    '<button data-a="sl" class="mmSil">🗑<span>' +
    (ben || kurucuMu() ? 'Herkesten sil' : 'Benden gizle') +
    '</span></button></div>';
  o.querySelector('.mmOn').append(kopya);
  document.body.append(o);
  requestAnimationFrame(() => o.classList.add('acik'));
  const kapat = () => {
    o.classList.remove('acik');
    setTimeout(() => o.remove(), 160);
  };
  o.onclick = e => {
    if (e.target === o || e.target.classList.contains('mmOn')) kapat();
  };
  o.querySelectorAll('[data-a]').forEach(
    x =>
      (x.onclick = () => {
        kapat();
        const a = x.dataset.a;
        if (a === 'yt') yanitla(m);
        else if (a === 'kp') msjKopyala(m.txt);
        else if (a === 'pn') pinYaz(th, pinli ? '' : m.id);
        else if (a === 'bl') msjBilgi(m);
        else if (a === 'sl') msjSil(m);
      })
  );
}
async function msjBilgi(m) {
  await ogYenile();
  const benC = kimBilgi().c,
    d = tikDurum(m);
  let h = '';
  if (m.to && m.to.c) {
    const x = MS.og[m.to.c];
    h =
      '<p class="mbS">' +
      (d === 3
        ? '<span class="tk tk3">✓✓</span> Okundu'
        : d === 2
          ? '<span class="tk tk2">✓✓</span> Cihazına ulaştı, henüz okumadı'
          : '<span class="tk tk1">✓</span> Gönderildi') +
      '</p>' +
      (x
        ? '<p class="mbA">Son görülme: ' + esc(listeZamani(x.st)) + '</p>'
        : '<p class="mbA">Karşı tarafın uygulaması okundu bilgisi göndermiyor olabilir (eski sürüm).</p>');
  } else {
    const U = ogUyeler(),
      ok = U.filter(([c, x]) => (x.og[''] || 0) >= m.t),
      ok2 = U.filter(([c, x]) => !((x.og[''] || 0) >= m.t));
    const sat = ([c, x]) =>
      '<div class="mbK"><span class="shAv">' +
      esc(basHarf(adDuzelt(x.ad))) +
      '</span><span><b>' +
      esc(adDuzelt(x.ad)) +
      '</b><small>son görülme ' +
      esc(listeZamani(x.st)) +
      '</small></span></div>';
    h =
      '<p class="mbB"><span class="tk tk3">✓✓</span> Okuyanlar · ' +
      ok.length +
      '</p>' +
      (ok.map(sat).join('') || '<p class="mbA">Henüz okuyan yok.</p>') +
      '<p class="mbB"><span class="tk tk2">✓✓</span> Henüz okumayanlar · ' +
      ok2.length +
      '</p>' +
      (ok2.map(sat).join('') || '<p class="mbA">Herkes okudu.</p>') +
      '<p class="mbA">Yalnız okundu bilgisi gönderen güncel sürümdeki hesaplar sayılır.</p>';
  }
  let o = $('ovMsjBilgi');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovMsjBilgi';
    document.body.append(o);
  }
  o.innerHTML =
    '<div class="sheet menu"><div class="mbas"><h2>Mesaj bilgisi</h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div><div class="mbMsj">' +
    esc(onizleMetni(m)) +
    '</div><p class="mbA">Gönderildi: ' +
    esc(new Date(m.t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) +
    '</p>' +
    h +
    '</div>';
  o.onclick = e => {
    if (e.target === o) o.classList.remove('open');
  };
  o.classList.add('open');
}
// --- taslaklar ---
function taslaklar() {
  const t = store.get('it_taslak');
  return t && typeof t === 'object' ? t : {};
}
function taslakYaz(th, v) {
  if (th == null) return;
  const t = taslaklar();
  v = (v || '').slice(0, 2000);
  if (v.trim()) t[th] = v;
  else delete t[th];
  store.set('it_taslak', t);
}
// --- balon ve akış (öncekinin yerine) ---
balonHTML = function (m, benC, grup) {
  const ben = msjBenim(m, benC);
  const kim = ben ? '' : grup ? '<b class="bKim">' + esc(adDuzelt(m.kim && m.kim.ad) || rolAd(m.rol)) + '</b>' : '';
  let ic = '';
  if (m.yt && m.yt.id) ic += alintiHTML(m.yt);
  if (m.foto) ic += '<img class="mFoto" data-foto="' + esc(m.foto) + '" alt="Fotoğraf">';
  if (m.kf) ic += '<div class="kfKart" data-kf="' + esc(m.kf) + '"><span>📋 Kontrol formu yükleniyor…</span></div>';
  if (m.ses) ic += sesBalon(m);
  if (m.txt) ic += '<span class="bMet">' + vurgula(m.txt) + '</span>';
  const p = MS.th != null ? pinOf(MS.th) : null;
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
    (p && p.pin === m.id ? '📌 ' : '') +
    hm(m.t) +
    (ben ? ' <span data-tk="' + esc(m.id) + '">' + tikHTML(tikDurum(m)) + '</span>' : '') +
    '</small></div>'
  );
};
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
  pinCiz();
  if (!L_.length) {
    el.innerHTML =
      '<div class="msjBos">' +
      (MS.th
        ? '<b>🔒</b><strong>Özel sohbet</strong>Bu konuşmayı yalnız ikiniz görürsünüz. İlk mesajı yazın.'
        : '<b>💬</b><strong>Henüz mesaj yok</strong>İlk mesajı yazın ya da hazır cevaplardan birini seçin.') +
      '</div>';
    return;
  }
  const ay = MS.okAyr && MS.okAyr.th === MS.th ? MS.okAyr : null;
  let gun = '';
  el.innerHTML = L_.map(m => {
    const g = gunEtiket(m.t);
    const a = g !== gun ? '<div class="gunAyr"><span>' + esc(g) + '</span></div>' : '';
    gun = g;
    return (
      a +
      (ay && ay.id === m.id ? '<div class="okAyr" id="okAyr"><span>' + ay.n + ' okunmamış mesaj</span></div>' : '') +
      balonHTML(m, benC, MS.th === '')
    );
  }).join('');
  fotolariYukleDOM(el);
  kfKartlari(el);
  el.querySelectorAll('.ytAl').forEach(
    a =>
      (a.onclick = e => {
        e.stopPropagation();
        const bb = a.closest('.bal');
        if (bb && Date.now() - (+bb.dataset.uzun || 0) < 900) return;
        mesajaGit(a.dataset.git);
      })
  );
  el.querySelectorAll('.bal').forEach(b => {
    const m = L_.find(x => x.id === b.dataset.id);
    if (!m) return;
    let t_ = null,
      x0 = 0,
      y0 = 0,
      dx = 0,
      kay = false,
      uzun = false;
    const bitir = () => {
      clearTimeout(t_);
      if (kay) {
        b.style.transition = 'transform .18s';
        b.style.transform = '';
        if (dx > 58 && /^[0-9a-z]{10}$/.test(m.id)) yanitla(m);
      }
      kay = false;
      dx = 0;
    };
    b.addEventListener('pointerdown', e => {
      if (e.target.closest('.sesB,img')) return;
      x0 = e.clientX;
      y0 = e.clientY;
      dx = 0;
      kay = false;
      uzun = false;
      b.style.transition = '';
      t_ = setTimeout(() => {
        uzun = true;
        b.dataset.uzun = Date.now();
        try {
          navigator.vibrate && navigator.vibrate(15);
        } catch (_) {}
        msjMenu(m, b);
      }, 500);
    });
    b.addEventListener('pointermove', e => {
      const ddx = e.clientX - x0,
        ddy = e.clientY - y0;
      if (Math.abs(ddx) > 8 || Math.abs(ddy) > 8) clearTimeout(t_);
      if (!kay && ddx > 14 && Math.abs(ddx) > Math.abs(ddy) * 1.6) kay = true;
      if (kay) {
        dx = Math.max(0, Math.min(90, ddx));
        b.style.transform = 'translateX(' + dx + 'px)';
      }
    });
    b.addEventListener('pointerup', bitir);
    b.addEventListener('pointercancel', bitir);
    b.addEventListener('pointerleave', () => {
      clearTimeout(t_);
      if (kay) bitir();
    });
    b.oncontextmenu = e => {
      e.preventDefault();
      if (!uzun) {
        clearTimeout(t_);
        msjMenu(m, b);
      }
    };
  });
  if (alt || !el.dataset.ilk) {
    const a = ay && $('okAyr');
    if (a && !el.dataset.ilk) el.scrollTop = Math.max(0, a.offsetTop - 70);
    else el.scrollTop = el.scrollHeight;
    el.dataset.ilk = 1;
  }
};
// --- konuşma açma/kapama: okunmamış ayracı, taslak, okundu tazeleme ---
{
  const eskiAc = konusmaAc,
    eskiKap = konusmaKapat;
  konusmaAc = function (th) {
    try {
      if (MS.th != null && MS.th !== th) taslakYaz(MS.th, $('msjGir').value);
    } catch (_) {}
    const benC = kimBilgi().c,
      gor = new Set(msjGorulen() || []),
      O = thMesajlari(th).filter(m => !gor.has(m.id) && !msjBenim(m, benC));
    MS.okAyr = O.length ? { th, id: O[0].id, n: O.length } : null;
    yanitKapat();
    $('msjGir').value = taslaklar()[th] || '';
    try {
      $('msjGir').dispatchEvent(new Event('input'));
    } catch (_) {}
    eskiAc(th);
    ogYenile();
  };
  konusmaKapat = function () {
    try {
      taslakYaz(MS.th, $('msjGir').value);
    } catch (_) {}
    $('msjGir').value = '';
    yanitKapat();
    MS.okAyr = null;
    eskiKap();
  };
}
{
  const eskiSc = sohbetCiz;
  sohbetCiz = function () {
    eskiSc();
    const t = taslaklar(),
      el = $('msjSohbetler');
    if (!el) return;
    el.querySelectorAll('[data-th]:not([data-mid])').forEach(b => {
      const th = b.dataset.th,
        o = b.querySelector('.hmO');
      if (!o) return;
      if (t[th] && t[th].trim() && th !== MS.th) {
        o.innerHTML = '<span class="tslk">Taslak: </span>' + esc(t[th].trim().slice(0, 80));
      } else {
        const tk = o.querySelector('.tk');
        if (tk) {
          const S_ = thMesajlari(th),
            son = S_[S_.length - 1];
          if (son && msjBenim(son, kimBilgi().c)) {
            const d = tikDurum(son);
            tk.outerHTML = tikHTML(d);
          }
        }
      }
    });
  };
}
// --- gönderme: yanıt bilgisi eklenir, taslak silinir ---
thGonder = async function () {
  const t = $('msjGir').value.trim();
  if (!t) return;
  const yt = MS.yt ? Object.assign({}, MS.yt) : null;
  $('msjGir').value = '';
  let ok;
  if (yt) ok = await msjGonderEk(t, MS.th || '', { yt });
  else ok = MS.th ? await msjGonderEk(t, MS.th) : await msjGonder(t, '');
  if (!ok) {
    $('msjGir').value = t;
  } else {
    yanitKapat();
    taslakYaz(MS.th, '');
    MS.okAyr = null;
    msjCiz();
  }
  try {
    $('msjGir').dispatchEvent(new Event('input'));
  } catch (_) {}
};
// --- fotoğraf: tam ekran, iki dokunuşla yakınlaştır, aşağı kaydırıp kapat, paylaş/kaydet ---
fotoBak = function (src) {
  let v = $('fotoBak');
  if (v) v.remove();
  v = document.createElement('div');
  v.id = 'fotoBak';
  v.innerHTML =
    '<img alt="Fotoğraf"><div class="fbUst"><button class="fbP" aria-label="Paylaş veya kaydet">⤓ Kaydet</button><button class="fbX" aria-label="Kapat">✕</button></div>';
  document.body.append(v);
  const im = v.querySelector('img');
  im.src = src;
  requestAnimationFrame(() => v.classList.add('acik'));
  let z = 1,
    y0 = null,
    dy = 0,
    son = 0;
  const kapat = () => {
    v.classList.remove('acik');
    setTimeout(() => v.remove(), 180);
  };
  v.querySelector('.fbX').onclick = e => {
    e.stopPropagation();
    kapat();
  };
  v.querySelector('.fbP').onclick = async e => {
    e.stopPropagation();
    try {
      const bl = await (await fetch(src)).blob(),
        f = new File([bl], 'hisar-foto.jpg', { type: bl.type || 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
      else {
        const a = document.createElement('a');
        a.href = src;
        a.download = 'hisar-foto.jpg';
        a.click();
      }
    } catch (_) {}
  };
  v.onclick = e => {
    if (e.target === v) kapat();
  };
  im.addEventListener('click', e => {
    e.stopPropagation();
    const n = Date.now();
    if (n - son < 320) {
      if (z === 1) {
        const r = im.getBoundingClientRect();
        im.style.transformOrigin = ((e.clientX - r.left) / r.width) * 100 + '% ' + ((e.clientY - r.top) / r.height) * 100 + '%';
        z = 2.4;
      } else z = 1;
      im.style.transform = 'scale(' + z + ')';
    }
    son = n;
  });
  v.addEventListener(
    'touchstart',
    e => {
      if (z === 1 && e.touches.length === 1) {
        y0 = e.touches[0].clientY;
        dy = 0;
        im.style.transition = 'none';
      }
    },
    { passive: true }
  );
  v.addEventListener(
    'touchmove',
    e => {
      if (y0 == null || z !== 1) return;
      dy = e.touches[0].clientY - y0;
      im.style.transform = 'translateY(' + dy + 'px)';
      v.style.background = 'rgba(0,0,0,' + Math.max(0.3, 0.94 - Math.abs(dy) / 500) + ')';
    },
    { passive: true }
  );
  v.addEventListener('touchend', () => {
    if (y0 == null) return;
    y0 = null;
    im.style.transition = '';
    if (Math.abs(dy) > 110) kapat();
    else {
      im.style.transform = '';
      v.style.background = '';
    }
  });
};
// --- sesli mesaj: hız (1x/1,5x/2x) ve dalgaya dokunarak ileri-geri sarma ---
const sesHiz = () => {
  const h = +store.get('it_sesHiz');
  return h === 1.5 || h === 2 ? h : 1;
};
const _sesBalon = sesBalon;
sesBalon = function (m) {
  return _sesBalon(m).replace(
    '</em></div>',
    '</em><button class="sesHiz" aria-label="Oynatma hızı">' + String(sesHiz()).replace('.', ',') + 'x</button></div>'
  );
};
document.addEventListener(
  'play',
  e => {
    try {
      if (SMC.a && e.target === SMC.a) SMC.a.playbackRate = sesHiz();
    } catch (_) {}
  },
  true
);
document.addEventListener(
  'click',
  e => {
    const h = e.target.closest && e.target.closest('.sesHiz');
    if (h) {
      e.stopPropagation();
      e.preventDefault();
      const y = sesHiz() === 1 ? 1.5 : sesHiz() === 1.5 ? 2 : 1;
      store.set('it_sesHiz', y);
      document.querySelectorAll('.sesHiz').forEach(x => (x.textContent = String(y).replace('.', ',') + 'x'));
      try {
        if (SMC.a) SMC.a.playbackRate = y;
      } catch (_) {}
      return;
    }
    const d = e.target.closest && e.target.closest('.sesDalga');
    if (!d) return;
    const kut = d.closest('.sesB');
    if (!kut) return;
    e.stopPropagation();
    const r = d.getBoundingClientRect(),
      f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    if (SMC.b === kut && SMC.a) {
      const du = SMC.a.duration && isFinite(SMC.a.duration) ? SMC.a.duration : +kut.dataset.sn || 0;
      if (du) SMC.a.currentTime = f * du;
      if (SMC.a.paused) SMC.a.play().catch(() => {});
    } else {
      kut.dataset.atla = f;
      kut.querySelector('.sesOyn').click();
    }
  },
  true
);
setInterval(() => {
  try {
    if (SMC.a && SMC.b && SMC.b.dataset.atla != null && SMC.a.readyState >= 1) {
      const f = +SMC.b.dataset.atla,
        du = isFinite(SMC.a.duration) && SMC.a.duration ? SMC.a.duration : +SMC.b.dataset.sn || 0;
      delete SMC.b.dataset.atla;
      if (du) SMC.a.currentTime = f * du;
    }
    if (SMC.a && !SMC.a.paused && SMC.a.playbackRate !== sesHiz()) SMC.a.playbackRate = sesHiz();
  } catch (_) {}
}, 150);
// --- olay bağlantıları ---
setTimeout(() => {
  try {
    $('msjGeri').onclick = konusmaKapat;
    $('msjGonder').onclick = thGonder;
    $('msjGir').onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        thGonder();
      }
    };
    document.querySelectorAll('#ovMsj .hizli button').forEach(
      b =>
        (b.onclick = () => {
          $('msjGir').value = b.dataset.h;
          thGonder();
        })
    );
    $('msjGir').maxLength = 2000;
    let tz = null;
    $('msjGir').addEventListener('input', () => {
      clearTimeout(tz);
      const th = MS.th,
        v = $('msjGir').value;
      tz = setTimeout(() => {
        if (MS.th === th) taslakYaz(th, v);
      }, 400);
    });
    $('msjYt').querySelector('button').onclick = yanitKapat;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && MS.th != null && $('ovMsj').classList.contains('open'))
        setTimeout(() => {
          thOkundu();
          ogYenile();
        }, 1500);
    });
  } catch (e) {
    console.error(e);
  }
}, 60);
