// ---- Canlı paylaşım (şifreli) ----
let ILK = false;
const CS = { bekle: 0, aralik: 0, taban: null, key: null, son: 0, es: null, izle: false, uzakT: 0 };
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))),
  ub64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function anahtar() {
  if (CS.key) return CS.key;
  if (!(CFG && CFG.c)) return null;
  CS.key = await crypto.subtle.importKey('raw', ub64((CFG && CFG.c).k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return CS.key;
}
async function sifrele(o) {
  const k = await anahtar(),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(o)));
  const a = new Uint8Array(12 + ct.byteLength);
  a.set(iv);
  a.set(new Uint8Array(ct), 12);
  return b64(a);
}
async function coz(t) {
  const k = await anahtar(),
    a = ub64(t);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, k, a.slice(12));
  return JSON.parse(new TextDecoder().decode(pt));
}
async function yayinla(hemen) {
  if (!(CFG && CFG.c) || watchId == null) return;
  const ara = Date.now() < CS.bekle ? Math.max(60000, CS.aralik || 60000) : 8000;
  if (!hemen && Date.now() - CS.son < ara) {
    // kısıtlamaya takılan son durum kaybolmasın: aralık dolunca bir kez daha yayınla (araç durunca telefon yeni konum göndermeyebilir)
    if (!CS.yayT)
      CS.yayT = setTimeout(
        () => {
          CS.yayT = 0;
          yayinla(true);
        },
        Math.max(500, ara - (Date.now() - CS.son) + 200)
      );
    return;
  }
  if (CS.yayT) {
    clearTimeout(CS.yayT);
    CS.yayT = 0;
  }
  CS.son = Date.now();
  try {
    const body = await sifrele({
      y: yon,
      p: Math.round(prog),
      g: [...gecilen],
      e: EV,
      it: IT,
      sil: SIL,
      kk: (() => {
        try {
          return Math.round(kalanYol(CUM[CUM.length - 1]));
        } catch (_) {
          return null;
        }
      })(),
      va: (() => {
        try {
          return Math.round(eta(last()));
        } catch (_) {
          return null;
        }
      })(),
      ll: lastFix,
      sp: lastFixT && Date.now() - lastFixT > 30000 ? 0 : speed,
      t: Date.now(),
      sc: (kimBilgi() || {}).c || '',
      sad: (kimBilgi() || {}).ad || '',
      sb: CS.basT || store.get('it_basT') || 0
    });
    sbKonumGonder(body);
    const r = await fetch('https://ntfy.sh/' + (CFG && CFG.c).t, { method: 'POST', body });
  } catch (e) {}
}
// yayıncı telefon dururken iPhone yeni konum göndermeyebilir: komutan ekranında konvoy "eski" görünmesin, yarım dakikada bir canlılık gönder
setInterval(() => {
  try {
    if (watchId != null && lastFix && !document.hidden && Date.now() - (CS.son || 0) > 30000) yayinla(true);
  } catch (_) {}
}, 10000);
// Bildirim kanalı (ntfy uygulaması ile abone olunur; kurulum anahtarından türetilir)
async function bildirimKanali() {
  if (!(CFG && CFG.c)) return null;
  if (CS.bk) return CS.bk;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode((CFG && CFG.c).k + '|bildirim')));
  CS.bk = 'itb' + b64(h).replace(/\+/g, 'x').replace(/\//g, 'y').replace(/=/g, '').slice(0, 20);
  return CS.bk;
}
async function bildirimGonder(metin, oncelik) {
  if (watchId == null) return;
  pushGonder(metin);
  const t = await bildirimKanali();
  if (!t) return;
  try {
    await fetch('https://ntfy.sh/' + t, {
      method: 'POST',
      body: metin,
      headers: {
        'Title': '=?UTF-8?B?' + b64(new TextEncoder().encode('HİSAR İntikal Takip')) + '?=',
        'Tags': 'bus',
        'Priority': String(oncelik || 4),
        'Click': location.origin + location.pathname
      }
    });
  } catch (e) {}
}
