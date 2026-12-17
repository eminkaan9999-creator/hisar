// ===== Konvoy durumu: komutan/izleyen için tüm araçlar tek listede =====
const KD = { dur: {}, uy: store.get('it_kdUy') || {} };
function kdOnce(t) {
  const d = Math.max(0, Math.round((Date.now() - t) / 60000));
  return d < 1 ? 'az önce' : d < 60 ? d + ' dk önce' : Math.floor(d / 60) + ' sa ' + (d % 60) + ' dk önce';
}
function kdDurTakip(o) {
  const d = KD.dur[o.c];
  if (!d || o.sp > 1.5 || hav(d.ll, o.ll) > 200) KD.dur[o.c] = { ll: o.ll, t0: o.t };
  else if (o.t < d.t0) d.t0 = o.t;
  if (o.dur0 && o.dur0 <= o.t && o.sp <= 1.5 && o.dur0 < KD.dur[o.c].t0) KD.dur[o.c].t0 = o.dur0;
  return o.sp > 1.5 ? 0 : Math.max(0, o.t - KD.dur[o.c].t0);
}
function kdAriza(c) {
  try {
    const L_ = (MS.L || []).filter(
      m => m.kim && m.kim.c === c && Date.now() - m.t < 6 * 3600e3 && /^\S+\s+[A-ZÇĞİÖŞÜ]{3}/.test(m.txt || '')
    );
    const s_ = L_[L_.length - 1];
    return s_ && /ARIZASI|KAZA VAR/.test(s_.txt) ? s_.t : 0;
  } catch (_) {
    return 0;
  }
}
function kdSatir(o) {
  const yas = Date.now() - o.t,
    r = { o, kopuk: yas > 10 * 60000, durMs: KD.dur[o.c] && o.sp <= 1.5 ? Math.max(0, o.t - KD.dur[o.c].t0) : 0 };
  let pr = null;
  try {
    if (o.tur !== 'bagimsiz' && o.tur !== 'kisi' && R.length) {
      const x = project(o.ll);
      if (x.off < 5000) pr = x;
    }
  } catch (_) {}
  const tot = R.length ? CUM[CUM.length - 1] : 0;
  if (r.kopuk) r.d = ['kopuk', 'Sinyal yok'];
  else if (pr && tot - pr.d < YAKIN) r.d = ['var', 'Varıldı'];
  else if ((x => x && (Date.now() - x < 30 * 60000 || !(o.sp > 1.5)))(kdAriza(o.c))) r.d = ['ariza', 'Arıza'];
  else if (r.durMs >= 3 * 60000) r.d = ['mola', (o._dis ? 'Duruyor · ' : 'Mola · ') + Math.round(r.durMs / 60000) + ' dk'];
  else if (o.tur === 'kisi') r.d = [o.sp > 0.7 ? 'yolda' : 'dur', o.sp > 0.7 ? 'Yürüyor' : 'Duruyor'];
  else r.d = [o.sp > 1.5 ? 'yolda' : 'dur', o.sp > 1.5 ? 'Yolda' : 'Duruyor'];
  if (pr && r.d[0] !== 'var') {
    let k = -1;
    for (let i = 0; i < WPD.length; i++)
      if (WPD[i] > pr.d + YAKIN) {
        k = i;
        break;
      }
    if (k >= 0) {
      const kal = WPD[k] - pr.d,
        v = o.sp > 3 ? Math.max(o.sp, 11) : 16.7;
      r.sir = kod(k) + ' ' + ad(k) + ' · ' + km(kal) + (r.kopuk || r.d[0] === 'mola' ? '' : ' · ~' + hm(Date.now() + (kal / v) * 1000));
    }
  } else if (o.tur === 'bagimsiz' && o.varis) r.sir = '→ ' + o.varis;
  return r;
}
function kdAna() {
  try {
    if (!R.length) return null;
    const tot = CUM[CUM.length - 1];
    if (watchId != null) return { ana: 1, ben: 1, ll: lastFix || pointAt(prog), sp: speed || 0, t: Date.now(), plaka: kendiPlaka() };
    if (CS.izle && CS.taban && CS.taban.t)
      return { ana: 1, ll: pointAt(prog), sp: CS.taban.sp || 0, t: CS.taban.t, plaka: kendiPlaka(), tot };
  } catch (_) {}
  return null;
}
function kdAnaSatir(a) {
  const tot = CUM[CUM.length - 1],
    r = { o: a, kopuk: !a.ben && Date.now() - a.t > 10 * 60000 };
  if (r.kopuk) r.d = ['kopuk', 'Sinyal yok'];
  else if (prog > 0 && tot - prog < YAKIN) r.d = ['var', 'Varıldı'];
  else if (typeof yolMola === 'function' && yolMola()) r.d = ['mola', 'Mola'];
  else r.d = [a.sp > 1.5 ? 'yolda' : 'dur', a.sp > 1.5 ? 'Yolda' : 'Duruyor'];
  try {
    const n = nextIdx();
    if (n >= 0 && r.d[0] !== 'var') {
      const e = eta(n);
      r.sir = kod(n) + ' ' + ad(n) + ' · ' + km(Math.max(0, WPD[n] - prog)) + (e && isFinite(e) && !r.kopuk ? ' · ~' + hm(e) : '');
    }
  } catch (_) {}
  return r;
}
function kdAc() {
  let o = $('ovKd');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovKd';
    o.innerHTML =
      '<div class="sheet menu"><div class="mbas"><h2>📋 Konvoy durumu</h2><button class="mx" aria-label="Kapat" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div><div id="kdIc"></div><p class="small" style="text-align:center;margin:8px 0 2px;color:#8fa1b5">Liste 10 saniyede bir kendiliğinden yenilenir. Bir araca dokunun: haritada gösterilir.</p></div>';
    document.body.append(o);
  }
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  try {
    cekmeceKapat();
  } catch (_) {}
  o.classList.add('open');
  kdCiz();
  try {
    araclarOku();
  } catch (_) {}
}
function kdCiz() {
  const el = $('kdIc');
  if (!el) return;
  const a = kdAna(),
    S = [];
  if (a) S.push(kdAnaSatir(a));
  (AR.L || []).forEach(o => S.push(kdSatir(o)));
  const say = k => S.filter(r => r.d[0] === k).length,
    yolda = S.filter(r => r.d[0] === 'yolda').length;
  if (!S.length) {
    el.innerHTML =
      '<div class="msjBos" style="padding:22px 8px;text-align:center;color:#9fb0c6">Şu an konum gönderen araç yok.<br><small>Araçlar "Bu telefon bir araçta" ile katıldığında burada görünür.</small></div>';
    return;
  }
  el.innerHTML =
    '<div class="kdUst"><div class="kdSay"><b>' +
    S.length +
    '</b>Araç</div><div class="kdSay"><b>' +
    yolda +
    '</b>Yolda</div><div class="kdSay"><b>' +
    say('mola') +
    '</b>Mola</div><div class="kdSay' +
    (say('kopuk') + say('ariza') ? ' r' : '') +
    '"><b>' +
    (say('kopuk') + say('ariza')) +
    '</b>Sorunlu</div></div>' +
    S.map((r, i) => {
      const o = r.o,
        ik = o.ana ? '🚌' : o.tur === 'kisi' ? '🧍' : '🚛';
      const hz = r.kopuk ? '–' : o.sp > 0.7 ? Math.round(o.sp * 3.6) : 0;
      return (
        '<div class="kdS' +
        (r.kopuk ? ' kopuk' : '') +
        '" data-i="' +
        i +
        '"><span class="kdIk">' +
        ik +
        '</span><div class="kdOrt"><div class="kdP"><b>' +
        esc(o.plaka || 'Araç') +
        '</b>' +
        (o.ana
          ? '<span class="kdD var" style="background:rgba(255,255,255,.08);color:#cfe3ff">' +
            (o.ben ? 'Siz · ana konvoy' : 'Ana konvoy') +
            '</span>'
          : '') +
        '<span class="kdD ' +
        r.d[0] +
        '">' +
        esc(r.d[1]) +
        '</span></div>' +
        (o.kom || o.ad ? '<small>' + esc(o.kom || o.ad) + '</small>' : '') +
        (r.sir ? '<small>Sıradaki: ' + esc(r.sir) + '</small>' : '') +
        '<small class="' +
        (r.kopuk ? 'r' : '') +
        '">Son konum: ' +
        (o.ben ? 'şimdi' : kdOnce(o.t)) +
        (o._rel ? ' · ' + esc(o._rel) : '') +
        (o._dis ? ' · ⚠️ rota dışında' : '') +
        '</small>' +
        (o.ben ? '' : '<button class="kdSor" data-s="' + i + '">❓ Durum sor</button>') +
        '</div><div class="kdHz">' +
        hz +
        '<span>km/sa</span></div></div>'
      );
    }).join('');
  el.querySelectorAll('.kdS').forEach(
    d =>
      (d.onclick = e => {
        if (e.target.closest('.kdSor')) return;
        const r = S[+d.dataset.i];
        if (!r || !r.o.ll) return;
        $('ovKd').classList.remove('open');
        try {
          follow = false;
          try {
            $('bFollow').lastChild.textContent = 'Otobüsü takip: Kapalı';
          } catch (_) {}
          $('bOrtala').hidden = false;
          map.setView(r.o.ll, Math.max(map.getZoom(), 14));
        } catch (_) {}
      })
  );
  el.querySelectorAll('.kdSor').forEach(
    b =>
      (b.onclick = e => {
        e.stopPropagation();
        const r = S[+b.dataset.s];
        if (r) durumSor(r.o);
      })
  );
}
async function durumSor(o) {
  if (!hesapVar()) {
    toast('Mesaj için hesabınızla giriş yapın');
    return;
  }
  const met = '❓ DURUM SORULUYOR – ' + (o.plaka || 'Araç') + ': Konumunuzu ve durumunuzu bildirin.';
  let kime = '';
  try {
    if (o.c && !o.ana) {
      await kisiYenile();
      if (MS.kisi && MS.kisi[o.c] && MS.kisi[o.c].pub) kime = o.c;
    }
  } catch (_) {}
  const ok = await msjGonder(met, kime);
  toast(ok ? '✅ Durum soruldu: ' + (o.plaka || 'araç') + (kime ? ' (özel)' : '') : 'Gönderilemedi, bağlantıyı kontrol edin');
}
// sakin uyarı: her olay için yalnız bir kez (sinyal kaybı / rota dışında uzun duruş)
function kdUyar(anah, metin, ll) {
  if (KD.uy[anah]) return;
  KD.uy[anah] = Date.now();
  const T0 = Date.now() - 24 * 3600e3;
  Object.keys(KD.uy).forEach(k => {
    if (KD.uy[k] < T0) delete KD.uy[k];
  });
  store.set('it_kdUy', KD.uy);
  const el = $('kdUy');
  if (!el) return;
  el.innerHTML =
    '<span>' + esc(metin) + '</span><button id="kdUyG">Göster</button><button class="x" id="kdUyX" aria-label="Kapat">✕</button>';
  el.hidden = false;
  $('kdUyX').onclick = () => {
    el.hidden = true;
  };
  $('kdUyG').onclick = () => {
    el.hidden = true;
    kdAc();
    if (ll)
      try {
      } catch (_) {}
  };
  clearTimeout(KD.uyT);
  KD.uyT = setTimeout(() => {
    el.hidden = true;
  }, 60000);
  try {
    navigator.vibrate && navigator.vibrate(120);
  } catch (_) {}
  try {
    if (document.hidden && window.Notification && Notification.permission === 'granted' && navigator.serviceWorker)
      navigator.serviceWorker.ready.then(r =>
        r.showNotification('HİSAR – Konvoy durumu', { body: metin, icon: 'icon-192.png', tag: 'kd-' + anah })
      );
  } catch (_) {}
}
function kdKontrol() {
  try {
    if (typeof AR !== 'undefined' && AR.w != null) return;
    if ($('ovKd') && $('ovKd').classList.contains('open')) kdCiz();
    if (arsivMi()) return; /* araç telefonuna diğer araçlar için uyarı yok */
    (AR.L || []).forEach(o => {
      const yas = Date.now() - o.t;
      if (yas > 10 * 60000 && yas < 2 * 3600e3)
        kdUyar(o.c + ':k:' + o.t, '📡 ' + (o.plaka || 'Araç') + ' – ' + Math.round(yas / 60000) + ' dakikadır konum gelmiyor.', o.ll);
      const d = KD.dur[o.c];
      if (o._dis && d && o.sp <= 1.5 && o.t - d.t0 >= 15 * 60000 && yas < 10 * 60000)
        kdUyar(
          o.c + ':d:' + d.t0,
          '🛑 ' + (o.plaka || 'Araç') + ' güzergah dışında ' + Math.round((o.t - d.t0) / 60000) + ' dakikadır duruyor.',
          o.ll
        );
    });
    if (CS.izle && watchId == null && CS.taban && CS.taban.t) {
      const yas = Date.now() - CS.taban.t,
        tot = R.length ? CUM[CUM.length - 1] : 0;
      if (yas > 10 * 60000 && yas < 2 * 3600e3 && !(prog > 0 && tot - prog < YAKIN))
        kdUyar('ana:k:' + CS.taban.t, '📡 Ana konvoydan ' + Math.round(yas / 60000) + ' dakikadır konum gelmiyor.', null);
    }
  } catch (_) {}
}
setInterval(() => {
  if (!document.hidden) kdKontrol();
}, 15000);
try {
  $('bKd').onclick = kdAc;
} catch (_) {}
