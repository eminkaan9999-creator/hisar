// ===================== v133: Hisar 360 tarzı mesajlaşma, fotoğraf, araç görev/simge, kontrol formları, kurallar =====================
const yeniId = () =>
  Date.now().toString(36).padStart(8, '0').slice(-8) +
  Array.from(crypto.getRandomValues(new Uint8Array(2)), b => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join('');
const yoneticiMi = () => {
  const h = store.get('it_hesap') || {};
  return !!(h.kurucu || h.yetkili);
};
// adlardaki tekrarlanan rütbeyi temizle: "Tnk.Ütğm. Ütğm. Ahmet" → "Tnk.Ütğm. Ahmet"
function adDuzelt(ad) {
  let a = String(ad || '')
    .replace(/\s+/g, ' ')
    .trim();
  for (let i = 0; i < 3; i++) a = a.replace(/(^|[\s.])([A-Za-zÇĞİÖŞÜçğıöşü]{2,}\.)\s+\2(?=\s|$)/g, '$1$2');
  return a;
}
const basHarf = s => {
  const t = adDuzelt(s)
    .split(/\s+/)
    .filter(w => w && !w.includes('.'));
  return ((t[0] || '?')[0] + ((t[1] || '')[0] || '')).toLocaleUpperCase('tr-TR');
};
// --- bildirim aboneliğini hesaba bağla (kişiye özel bildirim için) ---
async function aboneBagla() {
  try {
    const h = store.get('it_hesap');
    if (!h || !h.c || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !reg.pushManager) return;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const k = await pushKimlik();
    if (!k) return;
    const j = sub.toJSON();
    if (store.get('it_aboneC') === h.c + '|' + j.endpoint.slice(-24)) return;
    const r = await fetch(SB + '/functions/v1/bildir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, abone: 1, endpoint: j.endpoint, c: h.c })
    });
    const o = await r.json();
    if (o.bagli) store.set('it_aboneC', h.c + '|' + j.endpoint.slice(-24));
  } catch (_) {}
}
async function pushHedef(metin, hedef, baslik) {
  const k = await pushKimlik();
  if (!k) return;
  try {
    await fetch(SB + '/functions/v1/bildir', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify(
        Object.assign({ kanal: k.kanal, jeton: k.jeton, baslik: baslik || 'HİSAR İntikal Takip', metin, haric: kimBilgi().c }, hedef || {})
      )
    });
  } catch (_) {}
}
// --- fotoğraf: küçült, şifreli kaydet, oku ---
const FOTO = {};
async function fotoKucult(dosya, maks, kal) {
  maks = maks || 1024;
  kal = kal || 0.6;
  const url = URL.createObjectURL(dosya);
  try {
    const img = await new Promise((ok, hata) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = hata;
      i.src = url;
    });
    const o = Math.min(1, maks / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * o);
    c.height = Math.round(img.naturalHeight * o);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let d = c.toDataURL('image/jpeg', kal);
    if (d.length > 520000) d = c.toDataURL('image/jpeg', 0.42);
    return d;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function fotoYukle(dataURL, hedef, ad_) {
  const id = yeniId();
  let o;
  if (hedef && hedef.pub) {
    o = {
      oz: await ozelSifrele(hedef.pub, dataURL),
      to: { c: hedef.c, pub: hedef.pub },
      kim: { c: kimBilgi().c, pub: (await anahtarCifti()).pub },
      ad: ad_ || ''
    };
  } else o = { img: dataURL, ad: ad_ || '', kim: { c: kimBilgi().c } };
  const ok = await satirYaz('r' + id, o);
  if (!ok) throw new Error('Fotoğraf yüklenemedi (bağlantı ya da boyut)');
  FOTO[id] = Promise.resolve(dataURL);
  return id;
}
function fotoAl(id) {
  if (!FOTO[id])
    FOTO[id] = (async () => {
      const o = await satirOku('r' + id);
      if (!o) return null;
      if (o.img) return o.img;
      if (o.oz) {
        const benC = kimBilgi().c;
        const karsi = o.kim && o.kim.c === benC ? o.to && o.to.pub : o.kim && o.kim.pub;
        if (!karsi) return null;
        try {
          return await ozelCoz(karsi, o.oz);
        } catch (_) {
          return null;
        }
      }
      return null;
    })().catch(() => null);
  return FOTO[id];
}
function fotoBak(src) {
  let v = $('fotoBak');
  if (!v) {
    v = document.createElement('div');
    v.id = 'fotoBak';
    v.innerHTML = '<img alt=""><button aria-label="Kapat">✕</button>';
    document.body.append(v);
    v.onclick = () => v.classList.remove('acik');
  }
  v.querySelector('img').src = src;
  v.classList.add('acik');
}
function fotolariYukleDOM(kok) {
  (kok || document).querySelectorAll('img[data-foto]:not([src])').forEach(im => {
    fotoAl(im.dataset.foto).then(s => {
      if (s) {
        im.src = s;
        im.onclick = e => {
          e.stopPropagation();
          fotoBak(s);
        };
      } else {
        im.alt = 'Fotoğraf açılamadı';
        im.classList.add('yok');
      }
    });
  });
}

// Bildirim aboneliğini tazeler: açılıştan 7 sn sonra, sonra sayfa görünürken 10 dakikada bir
// (v220'de ses dosyasında duruyordu; sahibine taşındı)
setTimeout(() => {
  if (CFG && CFG.c) aboneBagla();
}, 7000);
setInterval(() => {
  if (!document.hidden && CFG && CFG.c) aboneBagla();
}, 10 * 60000);
