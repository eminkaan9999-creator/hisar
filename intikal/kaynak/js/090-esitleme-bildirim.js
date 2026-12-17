// ---- Telefona bildirim (Web Push, Supabase) ----
const SB = 'https://tigavkeugtybmdtgzfhi.supabase.co',
  SBK =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRpZ2F2a2V1Z3R5Ym1kdGd6ZmhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NjMyNDQsImV4cCI6MjExMjUzOTI0NH0.bDE9VPEc4rpB6wilunyTVLOVFpN2Jf-luCTssKTOZKk',
  VAPID = 'BAYxhdMQEqDvD3VHqWLTi9L5SfR93Dv_QKIGGV-vw2-S7yyNPqJ6Zo3vBZu44a_aeNDXyXhiWwBpWXqlK-hYibA';
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function sbKonumGonder(veri, keep) {
  try {
    const k = await pushKimlik();
    if (!k) return;
    await fetch(SB + '/functions/v1/konum', {
      method: 'POST',
      keepalive: !!keep,
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, veri, ek: '' })
    });
    CS.sbSon = Date.now();
  } catch (e) {}
}
async function sbKonumOku() {
  try {
    const k = await pushKimlik();
    if (!k) return;
    const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=eq.' + k.kanal + '', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const L_ = await r.json();
    if (L_ && L_[0] && L_[0].veri) await uzakIsle(L_[0].veri);
  } catch (e) {}
}
async function pushKimlik() {
  if (!(CFG && CFG.c)) return null;
  if (CS.pk) return CS.pk;
  const jeton = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode((CFG && CFG.c).k + '|gonder')));
  const kanal = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(jeton))).slice(0, 24);
  return (CS.pk = { jeton, kanal });
}
function pushVar() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
async function pushGonder(metin, keep) {
  const k = await pushKimlik();
  if (!k) return;
  try {
    await fetch(SB + '/functions/v1/bildir', {
      method: 'POST',
      keepalive: !!keep,
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, baslik: 'HİSAR İntikal Takip', metin })
    });
  } catch (e) {}
}
/* Bildirimler (v217): ana ekranda düğme yok. İzin verilmişse abonelik kendiliğinden kurulur; izin hiç sorulmamışsa uygulamadaki
   ilk dokunuşta bir kez sorulur (telefon bu soruyu yalnız dokunuş anında gösterir). Durum Menü → Ayarlar → Bildirimler'de görünür. */
function bildirimDurum() {
  if (!pushVar()) return 'yok';
  const p = Notification.permission;
  if (p === 'denied') return 'kapali';
  if (p === 'granted') return store.get('it_push') === ((CFG && CFG.c) || {}).t ? 'acik' : 'bagsiz';
  return 'sorulmadi';
}
function bildirimDugme() {
  const b = $('bBildirim');
  if (b) b.hidden = true;
  const m = $('bBildM');
  if (!m) return;
  if (!(CFG && CFG.c)) {
    m.hidden = true;
    return;
  }
  m.hidden = false;
  const d = bildirimDurum();
  m.querySelector('span').textContent = 'Bildirimler: ' + (d === 'acik' ? 'Açık' : d === 'kapali' ? 'İzin kapalı' : 'Kapalı');
}
async function bildirimAc(sessiz) {
  sessiz = sessiz === true;
  if (!pushVar()) {
    if (!sessiz)
      toast(
        /iPhone|iPad/.test(navigator.userAgent)
          ? 'Bildirim için uygulamayı ana ekrandaki simgesinden açın (Safari’de Paylaş > Ana Ekrana Ekle)'
          : 'Bu tarayıcı bildirimi desteklemiyor'
      );
    return;
  }
  try {
    let izin = Notification.permission;
    if (izin === 'default') izin = await Notification.requestPermission();
    if (izin !== 'granted') {
      if (!sessiz)
        toast(
          izin === 'denied'
            ? 'Bildirim izni kapalı. iPhone Ayarlar → Bildirimler → Hisar İntikal → Bildirimlere İzin Ver’i açın, sonra uygulamayı yeniden açın.'
            : 'Bildirim izni verilmedi.'
        );
      bildirimDugme();
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    const ub = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), c => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ub(VAPID) });
    const j = sub.toJSON(),
      k = await pushKimlik();
    const r = await fetch(SB + '/rest/v1/push_abone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK, Prefer: 'return=minimal' },
      body: JSON.stringify({ kanal: k.kanal, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth })
    });
    if (r.ok || r.status === 409) {
      store.set('it_push', (CFG && CFG.c).t);
      if (!sessiz) toast('Bildirimler açık');
      try {
        aboneBagla();
      } catch (_) {}
    } else if (!sessiz) toast('Bildirim kaydı yapılamadı, tekrar deneyin');
  } catch (e) {
    if (!sessiz) toast('Bildirim açılamadı: ' + (e.message || e));
  }
  bildirimDugme();
}
function bildirimOto() {
  try {
    if (!(CFG && CFG.c) || !hesapVar() || bildirimDurum() !== 'bagsiz') return;
    if (bildirimOto.t && Date.now() - bildirimOto.t < 10 * 60000) return;
    bildirimOto.t = Date.now();
    bildirimAc(true);
  } catch (_) {}
}
setTimeout(bildirimOto, 5000);
setInterval(() => {
  if (!document.hidden) bildirimOto();
}, 5 * 60000);
document.addEventListener(
  'click',
  () => {
    try {
      if (!(CFG && CFG.c) || !hesapVar() || bildirimDurum() !== 'sorulmadi') return;
      if (Date.now() - (store.get('it_bildSor') || 0) < 7 * 864e5) return;
      store.set('it_bildSor', Date.now());
      bildirimAc(true);
    } catch (_) {}
  },
  true
);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
async function uzakIsle(txt) {
  let o;
  try {
    o = await coz(txt);
  } catch (e) {
    return;
  }
  if (watchId != null) {
    try {
      const ben = (kimBilgi() || {}).c,
        b0 = CS.basT || store.get('it_basT') || 0;
      if (o && o.sc && ben && o.sc !== ben && o.sb > b0 && Date.now() - o.t < 10 * 60000) {
        await startStop();
        toast('Konvoy takibi ' + (o.sad || 'başka bir telefon') + ' tarafından devralındı');
        soyle('Konvoy takibi devredildi.');
        try {
          if (!CS.izle && typeof izlemeBaslat === 'function') izlemeBaslat();
        } catch (_) {}
      }
    } catch (_) {}
    return;
  }
  if (!o || o.t <= (CS.uzakT || 0)) return;
  CS.uzakT = o.t; /* aynı satırı her okumada yeniden işleme: tahmini ilerleme geri sıçramasın */
  if (o.y !== yon) {
    yon = o.y;
    store.set('it_yon', yon);
    setupYon();
  }
  const once = new Set(EV.map(e => e.k + e.t));
  let pp = o.p,
    uzak = false;
  if (o.ll) {
    const r = project(o.ll);
    if (r.off < 3000 && Math.abs(r.d - o.p) < 20000) pp = Math.max(o.p, r.d);
    else uzak = true;
  }
  CS.yayinT = o.t;
  CS.yayinSp = o.sp || 0;
  if (CS.yedekT && Date.now() - CS.yedekT < 3 * 60000) {
    if (pp < prog - 500) {
      pp = prog;
      o.ll = lastFix;
      o.sp = speed;
    }
    o.g = [...new Set([...(o.g || []), ...gecilen])];
    const ek = EV.filter(e => !(o.e || []).some(x => x.k === e.k && x.t === e.t));
    o.e = (o.e || []).concat(ek);
  }
  prog = pp;
  gecilen = new Set(o.g);
  EV = o.e || [];
  if (Array.isArray(o.it)) {
    IT = o.it;
    SIL = o.sil || SIL;
    CS.itUzak = 1;
  }
  CS.uzakKK = o.kk != null ? { d: o.kk, va: o.va, p: pp, t: Date.now() } : null;
  lastFix = o.ll;
  if (o.ll) izEkle(o.ll);
  lastFixT = o.t;
  let sp_ = o.sp;
  {
    const b0 = CS.taban;
    if (sp_ == null && b0 && o.t > b0.t + 20000 && pp > b0.p) {
      const v = (pp - b0.p) / ((o.t - b0.t) / 1000);
      if (v > 1 && v < 40) sp_ = v;
    }
  }
  speed = sp_;
  offRoute = false;
  CS.taban = { p: pp, t: o.t, sp: sp_ };
  let yeni = null;
  EV.forEach(e => {
    if (!once.has(e.k + e.t) && (Array.isArray(o.it) ? true : itEkle(e))) yeni = e;
  });
  saveProg();
  if (yeni && once.size) bildir(evCumle(yeni));
  $('gps').className = 'dot izle';
  render(false);
  kmtYaz();
  $('alt').textContent = ($('alt').textContent.split(' · ')[0] || '') + (o.va ? ' · Varış ~' + hm(o.va) : '') + ' · Canlı: ' + hm(o.t);
}
function izlemeBaslat(sessiz) {
  if (CFG && CFG.c && !hesapVar()) {
    hesapAc();
    return;
  }
  if (!(CFG && CFG.c)) {
    toast('Bu kurulumda uzaktan izleme yok; yeni kurulum linkini kullanın');
    return;
  }
  if (watchId != null) startStop();
  document.body.classList.add('komutan');
  $('kmt').hidden = false;
  $('bMenu').before($('bIzle'));
  store.set('it_izle', 1);
  $('bIzle').querySelector('span').textContent = 'Çık';
  $('bIzle').classList.add('on');
  clearInterval(CS.sbPoll);
  CS.sbPoll = setInterval(() => {
    if (!document.hidden) sbKonumOku();
  }, 6000);
  sbKonumOku();
  setTimeout(() => {
    if (!store.get('it_hesap')) hesapAc();
    izleyenBildir();
  }, 1200);
  if (CS.es) return;
  CS.izle = true;
  kmtYaz();
  $('panel').scrollTop = 0;
  if (!sessiz) toast('Komutan ekranı açık');
  fetch('https://ntfy.sh/' + (CFG && CFG.c).t + '/json?poll=1&since=12h')
    .then(r => r.text())
    .then(async t => {
      const satir = t
        .trim()
        .split('\n')
        .filter(Boolean)
        .map(l => {
          try {
            return JSON.parse(l);
          } catch (e) {
            return null;
          }
        })
        .filter(m => m && m.event === 'message');
      if (satir.length) await uzakIsle(satir[satir.length - 1].message);
    })
    .catch(() => {});
  try {
    CS.es = new EventSource('https://ntfy.sh/' + (CFG && CFG.c).t + '/sse');
    CS.es.onmessage = ev => {
      try {
        const m = JSON.parse(ev.data);
        if (m.event === 'message') uzakIsle(m.message);
      } catch (e) {}
    };
  } catch (e) {}
}
setInterval(() => {
  const b = CS.taban;
  if (!CS.izle || watchId != null || !b || !(b.sp > 1.5) || (lastFix && Date.now() - (lastFixT || 0) < 15000)) return;
  const dt = (Date.now() - b.t) / 1000;
  if (dt < 1 || dt > 300) return;
  const n = nextIdx(),
    tavan = n >= 0 ? WPD[n] - YAKIN - 50 : CUM[CUM.length - 1];
  const yp = Math.min(b.p + b.sp * dt, Math.max(b.p, tavan));
  if (yp > prog) {
    prog = yp;
    lastFix = null;
    render(false);
  }
}, 2000);

function kmtYaz() {
  if (!CS.izle) return;
  const b = CS.taban,
    el = $('kmtSon');
  if (b && b.t) {
    const dk = Math.round((Date.now() - b.t) / 60000);
    el.textContent = 'Son konum: saat ' + hm(b.t) + (dk >= 1 ? ' (' + dk + ' dk önce)' : ' (az önce)');
    el.classList.toggle('eski', dk >= 15);
  } else {
    el.textContent = 'Konvoydan konum bekleniyor…';
    el.classList.remove('eski');
  }
  const s = IT.slice()
    .sort((x, y) => x.ts - y.ts)
    .pop();
  $('kmtMadde').textContent = s ? 'Son madde: ' + s.txt : '';
}
setInterval(kmtYaz, 30000);
async function haritaIndir() {
  const kKoy = karoKoy;
  const katlar = trKatlar();
  const tx = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z),
    ty = (lat, z) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
    };
  const set = new Set();
  for (let z = 5; z <= 12; z++) {
    const pay = 1;
    let son = null;
    const ekle = (lat, lng) => {
      const x = tx(lng, z),
        y = ty(lat, z);
      for (let dx = -pay; dx <= pay; dx++) for (let dy = -pay; dy <= pay; dy++) set.add(z + '/' + (x + dx) + '/' + (y + dy));
    };
    ROUTE.G.forEach(ll => {
      if (son) {
        const d = hav(son, ll),
          n = Math.ceil(d / 2000);
        for (let j = 1; j <= n; j++) ekle(son[0] + ((ll[0] - son[0]) * j) / n, son[1] + ((ll[1] - son[1]) * j) / n);
      } else ekle(ll[0], ll[1]);
      son = ll;
    });
  }
  const urls = [];
  set.forEach(k => {
    const [z, x, y] = k.split('/');
    katlar.forEach(u => {
      if (/openstreetmap|World_Street_Map/.test(u) && +z > 11) return;
      urls.push(u.replace('{z}', z).replace('{x}', x).replace('{y}', y));
    });
  });
  if (
    !(await onay(
      'Haritayı çevrimdışı indir',
      'Güzergah boyunca ' +
        urls.length +
        ' harita parçası (yaklaşık ' +
        Math.round(urls.length * 0.025) +
        ' MB) indirilecek. Mümkünse Wi-Fi kullanın. Başlansın mı?'
    ))
  )
    return;
  const b = $('bIndir');
  let i = 0,
    tamam = 0,
    hata = 0;
  b.disabled = true;
  const isci = async () => {
    while (i < urls.length) {
      const u = urls[i++];
      try {
        const r = await fetch(u, { mode: 'cors' });
        if (r.ok) {
          tamam++;
          await kKoy(u, r);
        } else hata++;
      } catch (e) {
        hata++;
      }
      if ((tamam + hata) % 20 === 0) b.lastChild.textContent = 'İndiriliyor… %' + Math.round(((tamam + hata) / urls.length) * 100);
    }
  };
  await Promise.all(Array.from({ length: 16 }, isci));
  b.disabled = false;
  b.lastChild.textContent = 'Haritayı çevrimdışı indir';
  store.set('it_indir', Date.now());
  toast(
    hata > urls.length * 0.2
      ? 'İndirme yarım kaldı (' + tamam + '/' + urls.length + '). Bağlantı varken tekrar deneyin.'
      : 'Harita indirildi. Çekmeyen yerlerde de görünür.'
  );
}
