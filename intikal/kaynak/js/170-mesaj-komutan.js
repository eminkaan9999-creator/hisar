// ===== Komutan mesajı =====
const MSJ_EK = typeof DENEME !== 'undefined' && DENEME ? 'dn' : '';
async function satirYaz(ek, obj, ekstra) {
  try {
    const k = await pushKimlik();
    if (!k) return false;
    const veri = await sifrele(obj);
    const r = await fetch(SB + '/functions/v1/konum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify(Object.assign({ kanal: k.kanal, jeton: k.jeton, veri, ek: MSJ_EK + ek }, ekstra || {}))
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}
async function satirOku(ek) {
  try {
    const k = await pushKimlik();
    if (!k) return null;
    const r = await fetch(SB + '/rest/v1/konum?select=veri&kanal=eq.' + k.kanal + MSJ_EK + ek, {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const L_ = await r.json();
    return L_ && L_[0] ? await coz(L_[0].veri) : null;
  } catch (e) {
    return null;
  }
}
function kimBilgi() {
  const h = store.get('it_hesap');
  if (h && h.c) {
    const u_ = navigator.userAgent;
    return {
      ad: h.ad,
      c: h.c,
      hesap: 1,
      cz: /iPhone/.test(u_)
        ? 'iPhone'
        : /iPad/.test(u_)
          ? 'iPad'
          : /Android/.test(u_)
            ? 'Android'
            : /Macintosh/.test(u_)
              ? 'Mac'
              : /Windows/.test(u_)
                ? 'Windows'
                : 'Cihaz'
    };
  }
  let o = store.get('it_kim') || {};
  o.ad = '';
  if (!o.c || !/^[0-9a-z]{6}$/.test(o.c)) {
    o.c = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join('');
    store.set('it_kim', o);
  }
  const u = navigator.userAgent;
  o.cz = /iPhone/.test(u)
    ? 'iPhone'
    : /iPad/.test(u)
      ? 'iPad'
      : /Android/.test(u)
        ? 'Android'
        : /Macintosh/.test(u)
          ? 'Mac'
          : /Windows/.test(u)
            ? 'Windows'
            : 'Cihaz';
  return o;
}
function kimSor(zorla) {
  const h_ = kimBilgi();
  if (h_.hesap) return h_;
  hesapAc();
  return null;
}
function kimSorEski(zorla) {
  const o = kimBilgi();
  if (o.ad && !zorla) return o;
  const a = prompt('Adınız ve rütbeniz (konvoy ekranında görünecek):', o.ad || '');
  if (a && a.trim().length >= 2) {
    o.ad = a.trim().slice(0, 40);
    store.set('it_kim', { ad: o.ad, c: o.c });
  }
  return o.ad ? o : null;
}
const AK = { k: null },
  OZ = {};
async function anahtarCifti() {
  if (AK.k) return AK.k;
  const j = store.get('it_ecdh');
  if (j && j.priv && j.pub) {
    try {
      const priv = await crypto.subtle.importKey('jwk', j.priv, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
      return (AK.k = { priv, pub: j.pub });
    } catch (_) {}
  }
  const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey),
    pb = await crypto.subtle.exportKey('jwk', kp.publicKey);
  const pub = { kty: 'EC', crv: 'P-256', x: pb.x, y: pb.y };
  store.set('it_ecdh', { priv, pub });
  return (AK.k = { priv: kp.privateKey, pub });
}
async function ozelAnahtar(pub) {
  const id = pub.x + '.' + pub.y;
  if (OZ[id]) return OZ[id];
  const { priv } = await anahtarCifti();
  const P = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x: pub.x, y: pub.y },
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  return (OZ[id] = await crypto.subtle.deriveKey({ name: 'ECDH', public: P }, priv, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt'
  ]));
}
async function ozelSifrele(pub, txt) {
  const k = await ozelAnahtar(pub),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(txt));
  return { iv: b64(iv), ct: b64(ct) };
}
async function ozelCoz(pub, oz) {
  const k = await ozelAnahtar(pub);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(oz.iv) }, k, ub64(oz.ct));
  return new TextDecoder().decode(pt);
}
