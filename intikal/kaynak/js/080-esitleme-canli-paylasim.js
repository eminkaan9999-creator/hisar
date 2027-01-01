// ---- Canlı paylaşım (şifreli) ----
let ILK = false;
const CS = { bekle: 0, aralik: 0, taban: null, key: null, son: 0, es: null, izle: false, uzakT: 0, izleIz: store.get('it_izleIz') };
/* Bu telefondaki ilerleme izlenen konvoyun mu (CS.izleIz; v261). İzleme bitince konvoy gider, kayıt yerinde durur: "Kalan 26 km" ve araç
   bırakılan yerde takılı kalıyordu, uygulama yeniden açılınca da. O durumda ana satır bütün yolu yazar, haritada araç çizilmez. İşaret başka
   telefonun yayını işlenince konur (090 uzakIsle), bu telefon yola çıkınca ya da ilerleme silinince kalkar (v266: konvoya katılıp ayrılan
   telefonun kendi yarım kalan intikali izlenmiş sayılmaz; izlenip biten intikali de yürüten telefon kaydeder, 370) */
const izleEski = () => watchId == null && !CS.izle && !!CS.izleIz && !varisVar();
function izleIzYaz(v) {
  if (!!CS.izleIz === !!v) return;
  CS.izleIz = v;
  if (v) store.set('it_izleIz', 1);
  else store.del('it_izleIz');
}
// Bayt dizisini base64'e çevirir; büyük veride (fotoğraf, ses) yığın taşmasın diye 32 KB'lık parçalarla (R3-01)
function b64(u) {
  const a = u instanceof Uint8Array ? u : new Uint8Array(u);
  let s = '';
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  return btoa(s);
}
const ub64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
// Kurulumun şifre anahtarı; kurulum değişince (yeni kurulum kodu) yeniden türetilir (R3-18)
async function anahtar() {
  if (!(CFG && CFG.c)) return null;
  const k = CFG.c.k;
  if (CS.key && CS.keyK === k) return CS.key;
  const key = await crypto.subtle.importKey('raw', ub64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  CS.key = key;
  CS.keyK = k;
  return key;
}
// Nesneyi kurulum anahtarıyla şifreler (iv + şifreli metin, base64)
async function sifrele(o) {
  const k = await anahtar(),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(o)));
  const a = new Uint8Array(12 + ct.byteLength);
  a.set(iv);
  a.set(new Uint8Array(ct), 12);
  return b64(a);
}
// Şifreli metni çözer
async function coz(t) {
  const k = await anahtar(),
    a = ub64(t);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, k, a.slice(12));
  return JSON.parse(new TextDecoder().decode(pt));
}
// Bu cihazın kalıcı rastgele kimliği: aynı hesabın iki cihazını ayırmak için yayına eklenir (R3-06)
function cihazKimlik() {
  let c = store.get('it_cid');
  if (typeof c !== 'string' || c.length < 8) {
    c = Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join('');
    store.set('it_cid', c);
  }
  return c;
}
/* Takip yeni başladı ya da telefonun kilidi yeni açıldı: hız daha doğrulanmamıştır (000 hizDogrula 10-20 saniyelik iz ister), 0 görünür. Telefonun
   bildirdiği hız varsa araç gidiyordur: komutana "Duruyor · 0 km/sa" yazılmaz */
const hizSinanir = () => {
  const L = (HZT && HZT.L) || [];
  return !(speed > 0) && CS.hamHiz > 4 && (!L.length || L[L.length - 1].t - L[0].t < 15000);
};
/* Satırların hız alanları (ana satır, araç 480, canlı konum 330). 30 saniyeden eski konumun hızı bilinmez, 0 yazılır; araç o sırada
   gidiyorsa (tünel, kilitlenen telefon) gd eklenir: bu 0 duruş değildir, okuyan "Duruyor" yazmaz (630 kdGider). Eski sürümler alanı
   görmezden gelir. Uygulama ekranda değilken konum kesilmiştir, 5 saniye beklenir: arkadan yeni satır gitmeyebilir.
   t: konumun anı, sp: o andaki hız, en: gidiyor sayılacağı hız (m/sn) */
const hizAlani = (t, sp, en = 1.5) =>
  t && Date.now() - t > (document.hidden ? 5000 : 30000) ? { sp: 0, gd: sp > en ? 1 : undefined } : { sp };
/* Takip telefonunun yayın yükü (biçim v220 ile ortak: {y,p,g,e,it,sil,kk,va,ll,sp,t,sc,sad,sb}; yeni alan: cid).
   kt: konumun alındığı an (t yayının anıdır; GPS'i kesilen telefonda eski konum "az önce" görünmesin, v259). Uygulama yeni açıldıysa ve konum
   daha gelmediyse 0, ll boş (540 fixGeri): izleyen telefon aracı bildiği yerde tutar
   iid: intikalin kimliği, gpv: güzergahının sürümü, gz: güzergahı ve notu (yalnız sunucudaki güzergah satırında yarınki plan dururken): başka
   intikalin geçişleri izleyenin yüklü güzergahına yazılmasın (150 gzYayinUyar).
   Not maddeleri (it/sil) uzun intikalde büyür: yalnız değiştiğinde, dakikada bir ya da tam yük istenince eklenir (R2-31).
   Eski izleyiciler it alanı olmayan iletide maddelerini korur; olaylar (e) her iletide gider (eski izleyici e'siz iletide olayları siler). */
function durumYuku(tam, ek) {
  const k = kimBilgi() || {};
  const o = {
    y: yon,
    p: Math.round(prog),
    g: [...gecilen],
    e: EV,
    // yolu daha hesaplanıyorsa (100) düz çizginin uzunluğu gitmez: izleyen kendi hesapladığını yazar
    kk: (() => {
      try {
        return kalanBekler() ? null : Math.round(kalanYol(CUM[CUM.length - 1]));
      } catch (_) {
        return null;
      }
    })(),
    va: (() => {
      try {
        return kalanBekler() ? null : Math.round(eta(last()));
      } catch (_) {
        return null;
      }
    })(),
    ll: fixGeri() ? null : lastFix,
    ...hizAlani(lastFixT, speed),
    ...(hizSinanir() ? { gd: 1 } : 0),
    t: Date.now(),
    kt: fixGeri() ? 0 : lastFixT || 0,
    sc: k.c || '',
    sad: k.ad || '',
    sb: CS.basT || store.get('it_basT') || 0,
    cid: cihazKimlik(),
    iid: gzIid(),
    gpv: +CFG.pv || 0,
    av: aracimYayin(), // bu telefonun aracı: izleyenler aynı aracı görsün (531)
    oy: gkOnceYayin() // sesi kesilen önceki yürütenlerin son yeri (632)
  };
  const imza = JSON.stringify([IT, SIL]);
  if (tam || imza !== CS.itImza || Date.now() - (CS.itT || 0) > 60000) {
    o.it = IT;
    o.sil = SIL;
    CS.itImza = imza;
    CS.itT = Date.now();
    const gz = gzYayina();
    if (gz && JSON.stringify([o, gz]).length < 36000) o.gz = gz; // satır sınırı 60.000 harf (şifrelenince 4/3'ü olur)
  }
  return Object.assign(o, ek || {});
}
/* Durumu canlı yayınlar (sunucudaki satır + ntfy). Giderken 12 sn'de, dururken 25 sn'de birden sık gitmez (izleyen telefon aradaki yeri
   hızla ilerletir); geçiş, mola, varış beklemez (hemen). Süren gönderim bitmeden yenisi başlamaz, arada gelen istek gönderim bitince bir
   kez yapılır. Sunucu "çok sık" (429) derse 5 dakika seyrek gönderilir (R2-31, R3-10). */
async function yayinla(hemen) {
  if (!(CFG && CFG.c) || watchId == null || (CS.alindi && !CS.konumVar)) return; // konvoy ilk konumla devralınır (392 devralSor)
  const ara = Date.now() < CS.bekle ? Math.max(60000, CS.aralik || 60000) : speed > 1.5 ? 12000 : 25000;
  if (hemen || Date.now() - CS.son >= ara) kanalEski();
  // elle başlatılan takipte ilk yayın, kanaldaki son yayın okunup başlangıç damgası düzeltilene dek bekler (090 basTTazele)
  if (CS.basTOkunuyor) {
    await CS.basTOku;
    if (watchId == null) return;
  }
  if (CS.devralBak && !(await devralGec())) return; // başka telefon yürütüyorsa önce sorulur (392)
  if (CS.alindi) await devralTazele();
  if (CS.yayinSuruyor) {
    CS.yayinBekle = hemen ? 2 : CS.yayinBekle || 1;
    return;
  }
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
  CS.yayinSuruyor = 1;
  agTik(true); // verici zaten uyandı: vakti yaklaşan okumalar da şimdi
  try {
    const yuk = durumYuku(hemen),
      body = await sifrele(yuk);
    await Promise.all([sbKonumGonder(body), ntfyGonder(body, yuk)]);
  } catch (e) {
  } finally {
    CS.yayinSuruyor = 0;
    const b = CS.yayinBekle;
    CS.yayinBekle = 0;
    if (b && watchId != null) setTimeout(() => yayinla(b === 2), 300);
  }
}
/* Takip durdurulurken (390 startStop) son konum ve ilerleme bir kez daha gider: yayın aralığı dolmamış olabilir, izleyen telefon geride
   kalmasın. Takibi başka telefon devraldıysa (CS.devir) ya da bu telefon daha konum almadıysa (CS.alindi) gitmez: onun yayınının üstüne yazılmaz. Telefon yeni uyandıysa kanal daha okunuyordur
   (090 kanalEski): sonucu beklenir */
function yayinSon() {
  try {
    if (!(CFG && CFG.c) || watchId == null || CS.devir || CS.devralBak || CS.alindi) return;
    const oku = CS.basTOkunuyor && CS.basTOku;
    clearTimeout(CS.yayT);
    CS.yayT = 0;
    const yuk = durumYuku(true, { sp: 0, son: 1 }), // son: takip durduruldu (392) · hız 0: izleyen telefon konvoyu tahminle ilerletmesin (090)
      k = CFG.c.k;
    CS.son = Date.now();
    /* az önce yayın gittiyse de gider: "son" gitmezse durdurulmuş intikal başka telefonda yürüyor görünür, "Yola çık" orada boşuna "başka
       telefon yürütüyor" diye sorardı (v248). Süren yayın varsa onun üstüne yazılsın diye bitmesi beklenir */
    (async () => {
      const b = await sifrele(yuk);
      if (oku && (await oku) !== false) return;
      for (let i = 0; CS.yayinSuruyor && i < 40; i++) await new Promise(r => setTimeout(r, 250));
      // bu arada yeniden başlatıldıysa ya da başka kuruluma geçildiyse (hızlı konvoy: onun kanalı) yazılmaz
      if (watchId == null && CFG && CFG.c && CFG.c.k === k) await Promise.all([sbKonumGonder(b, true), ntfyGonder(b, yuk)]);
    })().catch(() => {});
  } catch (_) {}
}
// Güvenli modda (sablon.html ve 001: window.GUV) bildirim aracısına (ntfy) istek gitmez; yayın, izleme ve telefon bildirimi
// kendi sunucumuzdan sürer
function ntfyKapali() {
  return !!window.GUV;
}
/* Yayının ntfy kopyası (izleyenlere anlık ulaşır). ntfy 4 KB'tan uzun iletiyi ek dosyaya çevirdiği için uzun yük maddesiz
   gönderilir (maddeler sunucudaki satırdan okunur); 429'da 5 dakika ntfy'ye yazılmaz. */
async function ntfyGonder(body, yuk, keep) {
  if (ntfyKapali() || Date.now() < (CS.ntfyBekle || 0) || !(CFG && CFG.c)) return false;
  if (body.length > 3900 && yuk && yuk.it) {
    const kisa = Object.assign({}, yuk);
    delete kisa.it;
    delete kisa.sil;
    delete kisa.gz;
    body = await sifrele(kisa);
    if (body.length > 3900) return false;
  }
  const ac = new AbortController(),
    to = setTimeout(() => ac.abort(), 10000);
  try {
    const r = await fetch(disAdres('bildirim') + CFG.c.t, { method: 'POST', body, keepalive: !!keep, signal: ac.signal });
    if (r.status === 429) CS.ntfyBekle = Date.now() + 5 * 60000;
    return r.ok;
  } catch (_) {
    return false;
  } finally {
    clearTimeout(to);
  }
}
// yayıncı telefon dururken iPhone yeni konum göndermeyebilir: komutan ekranında konvoy "eski" görünmesin, yarım dakikada bir canlılık gönder
setInterval(() => {
  try {
    if (watchId != null && lastFix && !document.hidden && Date.now() - (CS.son || 0) > 30000) yayinla(true);
  } catch (_) {}
}, 10000);
// Bildirim kanalı (ntfy uygulaması ile abone olunur; kurulum anahtarından türetilir, kurulum değişince yenilenir: R3-18)
async function bildirimKanali() {
  if (!(CFG && CFG.c)) return null;
  const k = CFG.c.k;
  if (CS.bk && CS.bkK === k) return CS.bk;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k + '|bildirim')));
  CS.bk = 'itb' + b64(h).replace(/\+/g, 'x').replace(/\//g, 'y').replace(/=/g, '').slice(0, 20);
  CS.bkK = k;
  return CS.bk;
}
// Takip sürerken izleyenlere bildirim (telefon bildirimi + ntfy kanalı)
async function bildirimGonder(metin, oncelik) {
  if (watchId == null) return;
  pushGonder(metin);
  const t = ntfyKapali() ? null : await bildirimKanali();
  if (!t) return;
  try {
    await fetch(disAdres('bildirim') + t, {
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
