/* ===== Veri sunucusu (v272) =====
   Konum, araç, mesaj, güzergah, not, hesap ve bildirim istekleri tek yerden geçer: snIste. Başka dosyaya sunucu adresi yazılmaz (sozlesme.mjs
   bakar). Veriler kendi sunucumuzda durur: depo.hisar2024.com/intikal/api/. Satırların içi telefonda şifrelenir, sunucu açamaz; kimin hangi
   satırı okuyup yazacağına hesabın oturumuyla karar verir ("X-Hisar" başlığı). Reddedilen hesap o anda her şeyden kesilir.
   Eski sunucu (SB) yalnız geçiş içindir. Telefon kendiliğinden, kimseye bir şey sormadan geçer (snBak) ve geri dönmez:
     1. "hazir": sunucu programı yerinde mi; değilse eski düzen sürer, birkaç dakikada bir yeniden bakılır,
     2. "hesap durum": oturum tanındı mı; hesap ve satırlar o anda eski sunucudan alınır,
     3. kendi izleyen satırı yazılır, geri okunur, aynısı mı bakılır,
     4. it_sunucu = 1; bildirim aboneliği yeni anahtarla kurulur, kurulum hesabın kendi anahtarıyla sarılıp bırakılır.
   Uygulaması yenilenmemiş telefonun eski sunucuya yazdığını geçiş boyunca kendi sunucumuz alıp gösterir. */
const SB = 'https://tigavkeugtybmdtgzfhi.supabase.co',
  SBK =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRpZ2F2a2V1Z3R5Ym1kdGd6ZmhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NjMyNDQsImV4cCI6MjExMjUzOTI0NH0.bDE9VPEc4rpB6wilunyTVLOVFpN2Jf-luCTssKTOZKk',
  SN_KOK = 'https://depo.hisar2024.com/intikal/api/';
// kendi: veriler kendi sunucumuzda · tanit: süren tanıtma (tek) · gec: süren geçiş denemesi · bakT: son bakış · sorT: şifre en son soruldu
const SN = { kendi: store.get('it_sunucu') === 1, tanit: null, gec: null, bakT: 0, sorT: 0, sarT: 0, bildT: 0 };

// Bu telefondaki hesabın sunucuya gösterdiği kimlik (kod.oturum); oturum yoksa ''
function snKimlik() {
  const h = store.get('it_hesap'),
    o = store.get('it_oturum');
  return h && h.c && typeof o === 'string' && o ? h.c + '.' + o : '';
}
/* Sunucuya istek; fetch gibi Response döndürür, ağ hatasında hata verir.
   ad: 'konum?select=…' satır okur · 'havatr' hava tablosu · 'konum', 'hesap', 'kur', 'bildir' (sec.govde ile) işlem yapar
   sec: { govde, ms: en çok bekleme, signal, keepalive, kendi: hangi sunucu (verilmezse telefonun geçtiği) } */
async function snIste(ad, sec) {
  if (PAYSIZ) throw new TypeError(KAPALI ? 'Kapalı intikal' : 'Örnek sürüş'); // 016, 002
  const s = sec || {},
    kendi = s.kendi == null ? SN.kendi : !!s.kendi,
    kimlikli = kendi && ad !== 'kur',
    a = { cache: 'no-store', headers: {} };
  if (s.govde) {
    a.method = 'POST';
    a.headers['Content-Type'] = 'application/json';
    a.body = JSON.stringify(s.govde);
    if (s.keepalive) a.keepalive = true;
  }
  if (s.signal) a.signal = s.signal;
  if (!kendi) {
    a.headers.apikey = SBK;
    a.headers.Authorization = 'Bearer ' + SBK;
  }
  const u = kendi ? SN_KOK + ad : SB + (s.govde || ad === 'havatr' ? '/functions/v1/' : '/rest/v1/') + ad,
    iste = () => {
      if (kimlikli && snKimlik()) a.headers['X-Hisar'] = snKimlik();
      return s.signal ? fetch(u, a) : msjIstek(u, a, s.ms);
    };
  if (kimlikli && ad !== 'hesap' && ad !== 'havatr' && !snKimlik()) {
    snOturumDustu();
    return new Response('{"oturum":0}', { status: 401 }); // oturumsuz istek boşuna gitmez
  }
  const r = await iste();
  // sunucu oturumu tanımadı: telefon kendini bir kez tanıtır (hesabı eski sunucudan o anda alınır), istek yinelenir
  if (kimlikli && r.status === 401 && ad !== 'hesap' && (await snTanit())) return iste();
  return r;
}
// Aynı anda "tanınmadı" yanıtı alan istekler tek tanıtmayı bekler. true: oturum tanındı, hesap onaylı
function snTanit() {
  if (!SN.tanit)
    SN.tanit = snTanitYap()
      .catch(() => false)
      .then(s => {
        setTimeout(() => (SN.tanit = null), s ? 0 : 5000);
        return s;
      });
  return SN.tanit;
}
async function snTanitYap() {
  const j = await snDurumSor(true);
  if (j === 0) snOturumDustu();
  if (!j) return false;
  if (j.onay !== 'onayli') {
    hesapDenetimPlanla(300); // onay kaldırılmış: ne yapılacağını hesap denetimi bilir (540)
    return false;
  }
  snDurum(j);
  return true;
}
// Hesabın kendi sunucumuzdaki durumu. 0: oturum tanınmadı · null: sorulamadı
async function snDurumSor() {
  const h = store.get('it_hesap'),
    k = await pushKimlik();
  if (!h || !h.c || !k) return null;
  if (!snKimlik()) return 0;
  const r = await snIste('hesap', { kendi: true, ms: 40000, govde: { islem: 'durum', kanal: k.kanal, jeton: k.jeton, c: h.c } }),
    j = await r.json().catch(() => null);
  if (r.status === 401 && j && j.oturum === 0) return 0;
  return r.ok && j && j.onay && hesapAyni(h.c) ? j : null;
}
// Kendi sunucumuz çalışıyor mu (sunucu programı yerinde değilse, site kapalıysa ya da çekim yoksa false)
async function snHazirMi(ms) {
  try {
    const r = await msjIstek(SN_KOK + 'hazir', { cache: 'no-store' }, ms || 8000),
      j = r.ok ? await r.json() : null;
    return !!(j && j.hisar === 1 && j.hazir === true);
  } catch (_) {
    return false;
  }
}
/* Oturumsuz hiçbir veri alınıp verilemez: şifre bir kez sorulur. Araç hareket hâlindeyken sorulmaz (durunca sorulur) */
function snOturumDustu() {
  store.set('it_oturum', null);
  if (document.hidden || pencereAcikMi('ovHesap') || Date.now() - SN.sorT < 10 * 60000 || benimHareket().sp > 3) return;
  SN.sorT = Date.now();
  hesapYenidenGiris('Kayıtlarınız kendi sunucumuzda. Bir kez şifrenizi yazıp giriş yapın.');
}

// ---- geçiş ----
// Kendi sunucumuz hazır mı, hazırsa geçilir. İntikalde ve izlerken dakikada bir, öbür zamanlarda beş dakikada bir bakılır
function snBak(simdi) {
  if (PAYSIZ || SN.kendi || SN.gec || document.hidden || navigator.onLine === false || !(CFG && CFG.c) || !hesapVar()) return;
  if (!simdi && Date.now() - SN.bakT < (surenIs() ? 60000 : 5 * 60000)) return;
  SN.bakT = Date.now();
  SN.gec = snGec()
    .catch(() => false)
    .then(s => {
      SN.gec = null;
      return s;
    });
}
async function snGec() {
  if (!(await snHazirMi())) return false;
  const j = await snDurumSor();
  if (j === 0) {
    snOturumDustu();
    return false;
  }
  if (!j || j.onay !== 'onayli' || !(await snDene())) return false;
  snGecildi();
  snDurum(j);
  return true;
}
// Kanıt: kendi izleyen satırımız kendi sunucumuza yazılıp geri okunur; okunan, yazılanın aynısı olmalıdır
async function snDene() {
  const k = await pushKimlik(),
    b = kimBilgi(),
    ek = MSJ_EK + 'w' + b.c,
    t = Date.now(),
    oku = async () => {
      const r = await snIste('konum?select=veri,t&kanal=eq.' + k.kanal + ek, { kendi: true }),
        L = r.ok ? await r.json() : null;
      return Array.isArray(L) ? (L[0] ? await coz(L[0].veri) : {}) : null;
    },
    eski = await oku();
  if (!eski) return false;
  const veri = await sifrele(Object.assign({ ad: b.ad || '', cz: b.cz, rol: 'v' }, eski, { c: b.c, t })),
    r = await snIste('konum', { kendi: true, govde: { kanal: k.kanal, jeton: k.jeton, ek, veri } });
  if (!r.ok) return false;
  const yeni = await oku();
  return !!yeni && yeni.t === t && yeni.c === b.c && hesapAyni(b.c);
}
// Bu andan sonra bütün istekler kendi sunucumuza gider; süren okumalar hemen yenilenir
function snGecildi() {
  if (SN.kendi) return;
  SN.kendi = true;
  store.set('it_sunucu', 1);
  ['it_push', 'it_pushEp', 'it_aboneC'].forEach(a => store.del(a)); // bildirim aboneliği yeni sunucuda yeniden kurulur
  uyduAdresleri();
  AG.L.forEach(i => (i.t = 0));
  agTik(true);
  if (watchId != null) yayinla(true);
  if (AR.w != null) aracGonder();
}
// Hesap durumuyla gelen bilgiler: bildirim anahtarı, uydu izni, kurulumun sarılı kopyası duruyor mu
function snDurum(j) {
  if (!SN.kendi || !j || j.onay !== 'onayli') return;
  if (typeof j.uydu === 'string' && j.uydu !== store.get('it_uyduIz')) {
    store.set('it_uyduIz', j.uydu);
    uyduAdresleri();
  }
  if (typeof j.bildirim === 'string' && j.bildirim !== store.get('it_bildAn')) {
    store.set('it_bildAn', j.bildirim);
    store.del('it_push');
  }
  if (bildirimDurum() === 'bagsiz') bildirimOto();
  if (!j.sar && Date.now() - SN.sarT > 10 * 60000) {
    SN.sarT = Date.now();
    snSarBirak();
  }
}
// Giriş ve başvuru hangi sunucuya yapılacak: hazırsa kendi sunucumuza (yeni telefon baştan orada başlar)
async function snGirisKendi() {
  return SN.kendi || (await snHazirMi(5000));
}

// ---- uydu görüntüsü ----
/* Uydu parçasını telefon hiçbir harita firmasından istemez: kendi sunucumuz (geçişten önce eski sunucu) kendi adına getirir. Resim isteği başlık
   taşıyamaz; izin, hesap durumuyla gelen ve iki gün geçen imzadır (it_uyduIz). Dizi yerinde değişir: STIL ve çevrimdışı indirme onu tutar */
function uyduAdresleri() {
  if (!GUV) return;
  const kok = SN.kendi ? SN_KOK : SB + '/functions/v1/',
    iz = SN.kendi ? '&a=' + (store.get('it_uyduIz') || '') : '';
  ALTLIK.uydu.splice(0, 3, ...['i', 't', 'p'].map(k => kok + 'uydu?k=' + k + '&z={z}&x={x}&y={y}' + iz));
}
// Önceden kurulmuş harita stilindeki uydu adresi: sunucu ya da imza değiştiyse şimdikiyle istenir (030 trIstek)
function uyduGuncel(u) {
  if (!GUV || !SN.kendi || !/\/uydu\?k=/.test(u)) return u;
  return SN_KOK + 'uydu?' + u.split('?')[1].replace(/&a=[^&]*/, '') + '&a=' + (store.get('it_uyduIz') || '');
}

// ---- kurulumun sarılı kopyası ----
/* Grup anahtarı sunucuya hiç gitmez. Yeni telefona, hesabın açık anahtarıyla sarılı gider: { v, p: saranın açık anahtarı, iv, ct }. Onu yalnız
   hesabın gizli anahtarı açar, o da hesabın şifresinden türeyen anahtarla kilitlidir. Saran: hesabın kendi telefonu ya da başvuruyu onaylayan */
async function snSar(pub) {
  let k = JSON.stringify(CFG);
  if (k.length > 30000) k = JSON.stringify(Object.assign({}, CFG, { p: [CFG.p[0], CFG.p[CFG.p.length - 1]] })); // güzergahın son hâli kanaldan gelir (150)
  return JSON.stringify(Object.assign({ v: 1, p: (await anahtarCifti()).pub }, await ozelSifrele(pub, k)));
}
// Bu hesabın kurulumunu kendisi için sarıp bırakır (aynı hesapla yeni telefona girilebilsin)
async function snSarBirak() {
  try {
    const h = store.get('it_hesap'),
      pub = (await anahtarCifti()).pub;
    if (!h || !h.c || !(CFG && CFG.c)) return false;
    const j = await hesapIstek({ islem: 'sarKaydet', c: h.c, oturum: store.get('it_oturum') || '', pub, sar: await snSar(pub) });
    return !!(j && j.tamam);
  } catch (_) {
    return false;
  }
}
/* Telefondaki kurulum silinebilir mi: hesap yeniden girince kurulum sunucudan gelebilmeli. Eski sunucuda kurulum hesapla zaten gelir */
const snSarTamam = async () => !SN.kendi || !hesapVar() || snSarBirak();
/* Listedeki açık anahtar gerçekten o kişinin mi: konvoyun şifreli kayıtlarında (mesaj, izleyen satırı) kendisinin duyurduğuyla aynıysa. Yalnız
   sunucunun sözüne bakılsa, sunucuyu ele geçiren biri listeye uydurma hesap koyup grup anahtarını alabilirdi */
function snPubTamam(x) {
  const p = pubNormal(x.pub),
    k = (MS.kisi && MS.kisi[x.c]) || {},
    q = pubNormal(k.pub);
  return !!p && !!q && p.x === q.x && p.y === q.y;
}
// Onaylı olup kurulumu daha sarılmamış hesaplar (yönetici telefonunda, liste geldikçe; bir seferde en çok beş)
async function snSarTamamla(L) {
  if (!SN.kendi || snSarTamamla.surer) return;
  snSarTamamla.surer = 1;
  try {
    const h = store.get('it_hesap');
    for (const x of L.filter(x => x.onay === 'onayli' && !x.sar && x.c !== h.c && snPubTamam(x)).slice(0, 5))
      await hesapIstek({ islem: 'sarKaydet', c: h.c, oturum: store.get('it_oturum') || '', hedef: x.c, sar: await snSar(x.pub) });
  } catch (_) {
  } finally {
    snSarTamamla.surer = 0;
  }
}
// Onaylama isteğine katılacak sarılı kurulum
async function snSarOnay(x) {
  try {
    return SN.kendi && x && pubNormal(x.pub) ? { sar: await snSar(x.pub) } : {};
  } catch (_) {
    return {};
  }
}
/* Yeni telefonda: sunucudan gelen { sar, gizli } ve şifreden türeyen anahtarla (180 hesapTuret .sar) kurulumu açar. Açılamazsa hata verir */
async function snKurulumAc(j, anahtar) {
  const a = ub64(j.gizli),
    s = JSON.parse(j.sar),
    egri = { name: 'ECDH', namedCurve: 'P-256' },
    jwk = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, anahtar, a.slice(12)))),
    priv = await crypto.subtle.importKey('jwk', jwk, egri, false, ['deriveKey']),
    P = await crypto.subtle.importKey('jwk', pubNormal(s.p), egri, false, []),
    k = await crypto.subtle.deriveKey({ name: 'ECDH', public: P }, priv, { name: 'AES-GCM', length: 256 }, false, ['decrypt']),
    m = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(s.iv) }, k, ub64(s.ct));
  return telDuzelt(kurulumDenetle(JSON.parse(new TextDecoder().decode(m))));
}

// ---- bildirim ----
// Bildirim aboneliğini bırakır (kapalı intikal, telefondaki bilgilerin silinmesi). İzin durur: paylaşıma dönülünce yeniden kurulur (090)
async function bildirimBirak() {
  ['it_push', 'it_pushEp', 'it_pushT', 'it_pushAn', 'it_aboneC'].forEach(a => store.del(a));
  try {
    const r = await navigator.serviceWorker.getRegistration(),
      s = r && r.pushManager && (await r.pushManager.getSubscription());
    if (s) await s.unsubscribe();
  } catch (_) {}
}
/* Bildirim metni de telefonda şifrelenir: sunucu ve bildirimi taşıyan aracı (Apple, Google) yalnız anlamsız bir yazı görür. Alan telefonda
   hizmet işçisi açar (sw.js bildirimCoz); anahtar, dışa aktarılamaz biçimde telefonun deposundadır (hisar-bildirim) */
const SN_BILD_IM = '§1:';
async function snBildAnahtar() {
  const k = CFG && CFG.c && CFG.c.k;
  if (!k) return null;
  if (snBildAnahtar.k && snBildAnahtar.o === k) return snBildAnahtar.k;
  const ham = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k + '|bildirim')),
    a = await crypto.subtle.importKey('raw', ham, 'AES-GCM', false, ['encrypt', 'decrypt']);
  await snBildDepo(a).catch(() => {});
  snBildAnahtar.o = k;
  return (snBildAnahtar.k = a);
}
// Hizmet işçisinin okuyacağı yere bir kayıt koyar (k: bildirim anahtarı, kapali: kapalı intikal açık); a yoksa siler
function snBildDepo(a, ad) {
  return new Promise((tamam, hata) => {
    const r = indexedDB.open('hisar-bildirim', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('a');
    r.onerror = () => hata(r.error);
    r.onsuccess = () => {
      const db = r.result,
        i = db.transaction('a', 'readwrite');
      if (a) i.objectStore('a').put(a, ad || 'k');
      else i.objectStore('a').delete(ad || 'k');
      i.oncomplete = () => (db.close(), tamam());
      i.onerror = () => (db.close(), hata(i.error));
    };
  });
}
async function snBildSifrele(baslik, metin) {
  const k = await snBildAnahtar(),
    iv = crypto.getRandomValues(new Uint8Array(12)),
    c = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        k,
        new TextEncoder().encode(JSON.stringify([baslik, String(metin).slice(0, 700)]))
      )
    ),
    a = new Uint8Array(12 + c.length);
  a.set(iv);
  a.set(c, 12);
  return SN_BILD_IM + b64(a);
}
// Eski sunucuya bildirim aboneliği (geçişe dek)
const snEskiAbone = satir =>
  msjIstek(SB + '/rest/v1/push_abone', {
    method: 'POST',
    headers: { apikey: SBK, Authorization: 'Bearer ' + SBK, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(satir)
  });
// Telefonlara bildirim. hedef: { kime, yonetici, birim, haric }; verilmezse yazandan başka herkes. true: sunucu aldı
async function snBildir(metin, baslik, hedef) {
  const k = await pushKimlik();
  if (!k) return false;
  const b = baslik || 'HİSAR İntikal Takip';
  try {
    const r = await snIste('bildir', {
      keepalive: true,
      govde: Object.assign(
        { kanal: k.kanal, jeton: k.jeton },
        SN.kendi ? { baslik: 'HİSAR İntikal Takip', metin: await snBildSifrele(b, metin) } : { baslik: b, metin },
        { haric: (kimBilgi() || {}).c },
        hedef || {}
      )
    });
    return r.ok;
  } catch (_) {
    return false;
  }
}

setTimeout(() => snBak(true), 3500);
setInterval(snBak, 15000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(() => snBak(Date.now() - SN.bakT > 60000), 1200);
});
window.addEventListener('online', () => setTimeout(() => snBak(true), 1500));
