/* ===== Veri sunucusu (v272, v280) =====
   Konum, araç, mesaj, güzergah, not, hesap ve bildirim istekleri tek yerden geçer: snIste. Başka dosyaya sunucu adresi yazılmaz (sozlesme.mjs
   bakar). Veriler yalnız kendi sunucumuzda durur: depo.hisar2024.com/intikal/api/. Satırların içi telefonda şifrelenir, sunucu açamaz; kimin
   hangi satırı okuyup yazacağına hesabın oturumuyla karar verir ("X-Hisar" başlığı). Reddedilen hesap o anda her şeyden kesilir.
   Başka veri sunucusu yoktur (v280): v279'a kadar kullanılan eski sunucu 1 Ocak 2027'de telefonlara kapandı, adresi uygulamadan çıktı. Orada
   kalmış hesap ilk isteğinde tanınır: kendi sunucumuz oturumu bir kez eskisine sorar, hesabı yanına alır; telefonun yapacağı bir iş yoktur. */
const SN_KOK = 'https://depo.hisar2024.com/intikal/api/';
// tanit: süren tanıtma (tek) · sorT: şifre en son soruldu · sarT: kurulumun sarılı kopyası en son bırakıldı
const SN = { tanit: null, sorT: 0, sarT: 0 };
/* Eski sunucudan gelen telefonun bildirim aboneliği oranın anahtarına bağlıdır: yenisi kurulur (090). İşaret, önceki sürüme dönülürse o sürümün
   de kendi sunucumuzda kalmasını sağlar */
if (store.get('it_sunucu') !== 1) {
  ['it_push', 'it_pushEp', 'it_pushAn', 'it_aboneC'].forEach(a => store.del(a));
  store.set('it_sunucu', 1);
}

// Bu telefondaki hesabın sunucuya gösterdiği kimlik (kod.oturum); oturum yoksa ''
function snKimlik() {
  const h = store.get('it_hesap'),
    o = store.get('it_oturum');
  return h && h.c && typeof o === 'string' && o ? h.c + '.' + o : '';
}
/* Sunucuya istek; fetch gibi Response döndürür, ağ hatasında hata verir.
   ad: 'konum?select=…' satır okur · 'havatr' hava tablosu · 'konum', 'hesap', 'kur', 'bildir' (sec.govde ile) işlem yapar
   sec: { govde, ms: en çok bekleme, signal, keepalive } */
async function snIste(ad, sec) {
  if (PAYSIZ) throw new TypeError(KAPALI ? 'Kapalı intikal' : 'Örnek sürüş'); // 016, 002
  const s = sec || {},
    a = { cache: 'no-store', headers: {} };
  if (s.govde) {
    a.method = 'POST';
    a.headers['Content-Type'] = 'application/json';
    a.body = JSON.stringify(s.govde);
    if (s.keepalive) a.keepalive = true;
  }
  if (s.signal) a.signal = s.signal;
  const iste = () => {
    if (ad !== 'kur' && snKimlik()) a.headers['X-Hisar'] = snKimlik(); // "kur": kurulumsuz telefon, hesabı daha yoktur
    return s.signal ? fetch(SN_KOK + ad, a) : msjIstek(SN_KOK + ad, a, s.ms);
  };
  if (ad === 'hesap' || ad === 'kur') return iste();
  if (!snKimlik()) {
    if (ad !== 'havatr') snOturumDustu();
    return new Response('{"oturum":0}', { status: 401 }); // oturumsuz istek boşuna gitmez
  }
  const r = await iste();
  // sunucu oturumu tanımadı: telefon kendini bir kez tanıtır (eski hesap o anda devralınır), istek yinelenir
  return r.status === 401 && (await snTanit()) ? iste() : r;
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
  const j = await snDurumSor();
  if (j === 0) snOturumDustu();
  if (!j) return false;
  if (j.onay !== 'onayli') {
    hesapDenetimPlanla(300); // onay kaldırılmış: ne yapılacağını hesap denetimi bilir (540)
    return false;
  }
  snDurum(j);
  return true;
}
// Hesabın sunucudaki durumu. 0: oturum tanınmadı · null: sorulamadı
async function snDurumSor() {
  const h = store.get('it_hesap'),
    k = await pushKimlik();
  if (!h || !h.c || !k) return null;
  if (!snKimlik()) return 0;
  const r = await snIste('hesap', { ms: 40000, govde: { islem: 'durum', kanal: k.kanal, jeton: k.jeton, c: h.c } }),
    j = await r.json().catch(() => null);
  if (r.status === 401 && j && j.oturum === 0) return 0;
  return r.ok && j && j.onay && hesapAyni(h.c) ? j : null;
}
/* Oturumsuz hiçbir veri alınıp verilemez: şifre bir kez sorulur. Araç hareket hâlindeyken sorulmaz (durunca sorulur) */
function snOturumDustu() {
  const h = store.get('it_hesap');
  if (!h || !h.c) return; // hesabı olmayan telefonda giriş ekranını 192 hesapIlk açar
  store.set('it_oturum', null);
  if (document.hidden || pencereAcikMi('ovHesap') || Date.now() - SN.sorT < 10 * 60000 || benimHareket().sp > 3) return;
  SN.sorT = Date.now();
  hesapYenidenGiris();
}

// Hesap durumuyla gelen bilgiler: bildirim anahtarı, uydu izni, kurulumun sarılı kopyası duruyor mu
function snDurum(j) {
  if (!j || j.onay !== 'onayli') return;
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

// ---- uydu görüntüsü ----
/* Uydu parçasını telefon hiçbir harita firmasından istemez: kendi sunucumuz kendi adına getirir. Resim isteği başlık taşıyamaz; izin, hesap
   durumuyla gelen ve iki gün geçen imzadır (it_uyduIz). Dizi yerinde değişir: STIL ve çevrimdışı indirme onu tutar */
function uyduAdresleri() {
  if (!GUV) return;
  const iz = '&a=' + (store.get('it_uyduIz') || '');
  ALTLIK.uydu.splice(0, 3, ...['i', 't', 'p'].map(k => SN_KOK + 'uydu?k=' + k + '&z={z}&x={x}&y={y}' + iz));
}
// Önceden kurulmuş harita stilindeki uydu adresi: imza değiştiyse şimdikiyle istenir (030 trIstek)
function uyduGuncel(u) {
  if (!GUV || !/\/uydu\?k=/.test(u)) return u;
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
// Telefondaki kurulum silinebilir mi: hesap yeniden girince kurulum sunucudan gelebilmeli
const snSarTamam = async () => !hesapVar() || snSarBirak();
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
  if (snSarTamamla.surer) return;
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
    return x && pubNormal(x.pub) ? { sar: await snSar(x.pub) } : {};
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
  ['it_push', 'it_pushEp', 'it_pushT', 'it_pushAn'].forEach(a => store.del(a));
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
// Telefonlara bildirim. hedef: { kime, yonetici, birim, haric }; verilmezse yazandan başka herkes. true: sunucu aldı
async function snBildir(metin, baslik, hedef) {
  const k = await pushKimlik();
  if (!k) return false;
  const b = baslik || 'HİSAR İntikal Takip';
  try {
    const r = await snIste('bildir', {
      keepalive: true,
      govde: Object.assign(
        { kanal: k.kanal, jeton: k.jeton, baslik: 'HİSAR İntikal Takip', metin: await snBildSifrele(b, metin) },
        { haric: (kimBilgi() || {}).c },
        hedef || {}
      )
    });
    return r.ok;
  } catch (_) {
    return false;
  }
}
