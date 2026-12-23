// ===== Mesajlaşma · veri: sunucu satırları, kimlik, uçtan uca şifreleme, gelen kayıtların doğrulanması =====
// Sunucudaki satır biçimleri v220 ile birebir aynıdır (eski ve yeni sürümler aynı sohbette birlikte çalışır):
//   c<id>  mesaj  {id, t, kim:{ad,c,cz,pub}, rol, txt}; özel mesajda txt yerine to:{c,ad,rol,pub} + oz:{iv,ct} (ECDH → AES-GCM)
//          ekler: foto (r satırı) · ses + sn (r satırı) · kf (form) · yt:{id,ad,oz?} (alıntılı yanıt) · sabitleme {pin: id|'-'}
//          yz: bağlantı yokken yazılıp sonradan giden mesajın yazıldığı an (v259; eski sürümler okumaz)
//   r<id>  ek     {img, ad, kim:{c}} ya da özel {oz, to:{c,pub}, kim:{c,pub}, ad}
//   m, a   çok eski sürümlerin tek komutan mesajı ve cevabı
// Silme: satır, yazanın silme anahtarının özetiyle (silh) yazılır; silerken anahtarın kendisi gönderilir.
const MSJ_EK = typeof DENEME !== 'undefined' && DENEME ? 'dn' : '';
const MSJ_ID = /^[0-9a-z]{10}$/, // mesaj, ek ve form kimliği
  MSJ_C = /^[0-9a-z]{6,12}$/, // hesap (cihaz) kodu
  MSJ_PUB = /^[A-Za-z0-9_-]{43}$/; // P-256 açık anahtarının x / y bileşeni

// Mesajlaşmanın bellekteki durumu. Başka alanlar da okur: L (mesajlar), kisi, rhHam, rehber, rehberSec (hesap), suz.
const MS = {
  L: [], // görünen mesajlar, zamana göre sıralı
  yuk: false, // okuma sürüyor mu
  yukP: null, // süren okumanın sözü (ikinci çağıran aynı sonucu bekler)
  t: 0, // son başarılı okuma
  th: null, // açık konuşma: '' konvoy, '<kod>' kişi, null: sohbet listesi
  kisi: Object.create(null), // mesaj yazılabilen kişiler (izleyen kayıtlarından): c → {c, ad, pub, rol, st …}
  suz: 'tum', // sohbet listesi süzgeci
  pinL: [], // sabitleme kayıtları
  og: Object.create(null), // başkalarının okundu bilgisi: c → {og, st, ad}
  yt: null, // yanıtlanan mesaj
  okAyr: null, // konuşmadaki "okunmamış" ayracı
  araQ: '' // konuşma içi arama (katlanmış)
};

// Zaman aşımlı istek (bağlantı yokken telefon sonsuza dek beklemesin)
async function msjIstek(url, sec, ms) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const z = ac ? setTimeout(() => ac.abort(), ms || 15000) : 0;
  try {
    return await fetch(url, Object.assign({}, sec, ac ? { signal: ac.signal } : {}));
  } finally {
    clearTimeout(z);
  }
}
// Bir satırı şifreleyip sunucuya yazar; {ok, durum, hata} döndürür (hata: 'kurulum' | 'baglanti' | 'buyuk' | sunucu iletisi)
async function satirGonder(ek, obj, ekstra) {
  try {
    const k = await pushKimlik();
    if (!k) return { ok: false, hata: 'kurulum' };
    let veri;
    try {
      veri = await sifrele(obj);
    } catch (e) {
      return { ok: false, hata: e && e.name === 'RangeError' ? 'buyuk' : 'sifre' };
    }
    const r = await msjIstek(
      SB + '/functions/v1/konum',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify(Object.assign({ kanal: k.kanal, jeton: k.jeton, veri, ek: MSJ_EK + ek }, ekstra || {}))
      },
      25000
    );
    if (r.ok) return { ok: true, durum: r.status };
    let j = null;
    try {
      j = await r.json();
    } catch (_) {}
    return { ok: false, durum: r.status, hata: r.status === 413 ? 'buyuk' : (j && typeof j.hata === 'string' && j.hata) || 'sunucu' };
  } catch (_) {
    return { ok: false, hata: 'baglanti' };
  }
}
// Bir satırı yazar; başarılıysa true (başka alanların kullandığı kısa biçim)
async function satirYaz(ek, obj, ekstra) {
  return (await satirGonder(ek, obj, ekstra)).ok;
}
// Tek bir satırı okuyup çözer; yoksa ya da okunamazsa null
async function satirOku(ek) {
  const s = await satirOkuT(ek);
  return s && s.o;
}
/* İleti duyurulacak kadar yeni mi (sure, ms). Konaklamada gece gelen emir sabah da duyurulur (252): süre konaklamanın başından sayılır.
   22.15'te gelen emir 06.45'te ne bildiriliyor ne de kutusu açılıyordu (v259) */
function msjTaze(m, sure) {
  if (Date.now() - m.t < sure) return true;
  const k = konakSon(3 * 3600e3);
  return !!k && m.t > k.ts;
}
// Satırı sunucu zamanıyla okur: {o, t}; satır yoksa (ya da çözülemiyorsa) o null. Sunucuya ulaşılamadıysa null
async function satirOkuT(ek) {
  try {
    const k = await pushKimlik();
    if (!k) return null;
    const r = await msjIstek(SB + '/rest/v1/konum?select=veri,t&kanal=eq.' + encodeURIComponent(k.kanal + MSJ_EK + ek), {
        headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
        cache: 'no-store'
      }),
      L_ = r.ok ? await r.json() : null;
    if (!Array.isArray(L_)) return null;
    let o = null;
    try {
      if (L_[0]) o = await coz(L_[0].veri);
    } catch (_) {}
    return { o, t: L_[0] ? Date.parse(L_[0].t) || 0 : 0 };
  } catch (_) {
    return null;
  }
}
/* Telefonun saati yanlışsa (v259): sunucunun saatiyle fark (sunucu − telefon, ms), bu telefonun kendi yazdığı satır geri okununca ölçülür
   (ana yayın: 090 uzakIsle · izleyen kaydı: 180 izleyenBildir, dakikada bir). Ölçüm 10 dakikadan eskiyse 0 sayılır: saat düzeltilmiş olabilir.
   Saati 15 dakika ileri telefonda konvoy "15 dk önce" görünüyor, "Temizle" sonraki 15 dakikanın emirlerini gizliyordu */
function saatFarkYaz(sunucu, telefon) {
  if (!(sunucu > 0 && telefon > 0)) return;
  CS.saatFark = sunucu - telefon;
  CS.saatFarkT = Date.now();
}
const saatFarkiVar = () => !!CS.saatFarkT && Math.abs(Date.now() - CS.saatFarkT) < 10 * 60000;
function saatFarki() {
  return saatFarkiVar() ? CS.saatFark : 0;
}
// Silme isteği (yazanın anahtarıyla); sunucu satırı sildiyse true
async function satirSil(ek) {
  try {
    const k = await pushKimlik(),
      id = ek.slice(1),
      a = MSJ_ID.test(id) ? await silAnahtar(id) : null;
    if (!k || !a) return false;
    const r = await msjIstek(SB + '/functions/v1/konum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, sil: 1, ek: MSJ_EK + ek, anahtar: a })
    });
    const j = await r.json();
    return !!(j && j.silindi);
  } catch (_) {
    return false;
  }
}

// ---- kimlik ----
// Telefonun türü (gönderen satırında "cihaz" olarak görünür)
function cihazAdi() {
  const u = navigator.userAgent;
  return /iPhone/.test(u)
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
}
// Bu telefonun mesajlaşma kimliği: hesap varsa hesabın adı ve kodu, yoksa telefona özgü rastgele kod (adsız)
function kimBilgi() {
  const h = store.get('it_hesap');
  if (h && h.c) return { ad: h.ad, c: h.c, hesap: 1, cz: cihazAdi() };
  const o = store.get('it_kim') || {};
  o.ad = '';
  if (!o.c || !/^[0-9a-z]{6}$/.test(o.c)) {
    o.c = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join('');
    store.set('it_kim', o);
  }
  o.cz = cihazAdi();
  return o;
}
// Mesaj yazmak için hesap gerekir: hesap varsa kimliği döndürür, yoksa giriş penceresini açar ve null döndürür
function kimSor() {
  const k = kimBilgi();
  if (k.hesap) return k;
  hesapAc();
  return null;
}
// Yeni mesaj/ek kimliği: zaman (8) + rastgele (2) — v220 ile aynı biçim
const yeniId = () =>
  Date.now().toString(36).padStart(8, '0').slice(-8) +
  Array.from(crypto.getRandomValues(new Uint8Array(2)), b => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join('');
// Kurucu hesap mı
const kurucuMu = () => {
  const h = store.get('it_hesap');
  return !!(h && h.kurucu);
};
// Adlardaki tekrarlanan rütbeyi temizler: "Tnk.Ütğm. Ütğm. Ahmet" → "Tnk.Ütğm. Ahmet"
function adDuzelt(ad) {
  let a = String(ad || '')
    .replace(/\s+/g, ' ')
    .trim();
  for (let i = 0; i < 3; i++) a = a.replace(/(^|[\s.])([A-Za-zÇĞİÖŞÜçğıöşü]{2,}\.)\s+\2(?=\s|$)/g, '$1$2');
  return a;
}
// Adın baş harfleri (rütbe kısaltmaları atlanır): "Tnk.Yzb. Kemal AYDIN" → "KA"
const basHarf = s => {
  const t = adDuzelt(s)
    .split(/\s+/)
    .filter(w => w && !w.includes('.'));
  return ((t[0] || '?')[0] + ((t[1] || '')[0] || '')).toLocaleUpperCase('tr-TR');
};

// ---- uçtan uca şifreleme (özel mesaj): ECDH P-256 → AES-GCM ----
const AK = { k: null },
  OZ = Object.create(null); // açık anahtar → türetilmiş AES anahtarı (hesap değişince 180 boşaltır)
// Bu telefonun anahtar çifti (yoksa üretilip it_ecdh'e yazılır)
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
// Karşı tarafın açık anahtarıyla ortak AES anahtarını türetir (önbellekli; bozuk anahtar hata verir)
async function ozelAnahtar(pub) {
  if (!pubNormal(pub)) throw new Error('Geçersiz açık anahtar');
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
// Metni karşı tarafa özel şifreler: {iv, ct}
async function ozelSifrele(pub, txt) {
  const k = await ozelAnahtar(pub),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(txt));
  return { iv: b64(iv), ct: b64(ct) };
}
// Özel şifreli metni çözer (anahtar ya da veri bozuksa hata verir)
async function ozelCoz(pub, oz) {
  const k = await ozelAnahtar(pub);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(oz.iv) }, k, ub64(oz.ct));
  return new TextDecoder().decode(pt);
}
// Mesajın silme anahtarı: yalnız bu telefonun özel anahtarından türetilir (v220 ile aynı)
async function silAnahtar(id) {
  const j = store.get('it_ecdh');
  if (!j || !j.priv || !j.priv.d) return null;
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hisar-sil|' + j.priv.d + '|' + id)));
}
// Satırla birlikte sunucuya giden silme anahtarı özeti (silh)
async function silOzet(id) {
  const a = await silAnahtar(id);
  return a ? hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(a))) : null;
}

// ---- gelen kayıtların doğrulanması (başka kullanıcıdan gelen hiçbir alan doğrulanmadan ekrana çıkmaz) ----
const msjMetin = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');
// Açık anahtar biçimi doğruysa yalın kopyasını, değilse null döndürür
function pubNormal(p) {
  return p && typeof p === 'object' && MSJ_PUB.test(p.x) && MSJ_PUB.test(p.y) ? { kty: 'EC', crv: 'P-256', x: p.x, y: p.y } : null;
}
// Gönderen/alıcı bilgisini doğrular: {ad, c, cz, pub, rol}
function kisiNormal(k) {
  if (!k || typeof k !== 'object') return null;
  const o = { ad: msjMetin(k.ad, 80) };
  if (typeof k.c === 'string' && MSJ_C.test(k.c)) o.c = k.c;
  if (typeof k.cz === 'string') o.cz = msjMetin(k.cz, 20);
  if (typeof k.rol === 'string') o.rol = msjMetin(k.rol, 2);
  const p = pubNormal(k.pub);
  if (p) o.pub = p;
  return o.c || o.ad ? o : null;
}
// Çözülmüş mesaj satırını beklenen biçime indirger; kimliği ya da zamanı geçersizse null (R3b-01, R3b-18)
function msjNormal(o) {
  if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !MSJ_ID.test(o.id)) return null;
  const t = +o.t;
  if (!isFinite(t) || t <= 0) return null;
  const m = { id: o.id, t, rol: o.rol === 'k' || o.rol === 'a' || o.rol === 'v' ? o.rol : '', kim: kisiNormal(o.kim) };
  if (+o.yz > 0 && +o.yz < t) m.yz = +o.yz; // internetsiz yazılmış: yazıldığı an (190 kuyrukGonder)
  if (typeof o.txt === 'string') m.txt = o.txt.slice(0, 4000);
  if (o.to) {
    const to = kisiNormal(o.to);
    if (!to || !to.c) return null; // alıcısı belirsiz özel kayıt gösterilmez
    m.to = to;
  }
  if (o.oz && typeof o.oz === 'object' && typeof o.oz.iv === 'string' && typeof o.oz.ct === 'string') m.oz = { iv: o.oz.iv, ct: o.oz.ct };
  for (const a of ['foto', 'ses', 'kf']) if (typeof o[a] === 'string' && MSJ_ID.test(o[a])) m[a] = o[a];
  if (m.ses) m.sn = Math.max(0, Math.min(3600, Math.round(+o.sn) || 0));
  if (o.yt && typeof o.yt === 'object' && typeof o.yt.id === 'string' && MSJ_ID.test(o.yt.id)) {
    m.yt = { id: o.yt.id, ad: msjMetin(o.yt.ad, 80) };
    if (typeof o.yt.oz === 'string') m.yt.oz = o.yt.oz.slice(0, 200);
  }
  if (o.pin != null) {
    if (o.pin !== '-' && !(typeof o.pin === 'string' && MSJ_ID.test(o.pin))) return null;
    m.pin = o.pin;
  }
  return m;
}
// Ek (fotoğraf/ses) verisi yalnız bu uygulamanın ürettiği biçimde bir veri adresiyse kullanılır (R3b-11: uzak adres yüklenmez)
const VERI_URL =
  /^data:(?:image\/(?:jpeg|png|webp)|audio\/(?:mp4|aac|webm|ogg|mpeg|wav|x-m4a))(?:;codecs=[\w.,-]+)?;base64,[A-Za-z0-9+/]+=*$/;
function veriURL(s, tur) {
  if (typeof s !== 'string' || s.length > 1500000 || !VERI_URL.test(s)) return null;
  if (tur && s.slice(5, 5 + tur.length) !== tur) return null; // 'image' ya da 'audio'
  return s;
}
