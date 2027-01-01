// ===== Konum bildirimi (v242): konum paylaşılırken seçilen kişiye (ör. komutana) yer kendiliğinden bildirilir =====
/* Bu telefon konum paylaşırken (intikali yürütüyor, konvoyda araç ya da canlı konum açık) seçilen kişiye şifreli özel mesajla yer
   bildirilir: paylaşım başlayınca, her yeni ilçede ve paylaşım bitince. Kişi, paylaşım ilk başladığında bir kez sorulur ("Konumunuz
   kime bildirilsin?": rehber 690'ın seçim kipi); Menü → Konumum → "Konum bildirimi"nden değişir. Mesajlar'daki
   "📍 Konumumu gönder" aynı iletiyi açık konuşmaya elle (onaylı) gönderir.
   Güvenlik: yer adı, MGRS ve koordinat yalnız şifreli iletidedir (özel mesaj alıcının açık anahtarıyla şifrelenir, 190 msjYolla).
   Telefon bildirimi yalnız "📍 <ad> konumunu gönderdi" der (190 msjBildir): sunucu yeri görmez; gönderenle alıcıyı bildir isteğinden
   (haric, kime) zaten bilir. Yer telefondaki ilçe listesinden bulunur (484): konum hiçbir adres servisine gitmez.
   İleti biçimi: "📍 <başlık>: <yer> · saat SS.DD · MGRS … · konum <enlem>, <boylam>"; Mesajlar koordinattan "Haritada göster"
   düğmesini kurar (615), önizleme ve sesli okuma MGRS'yi ve koordinatı atar (konumMesajKisa).
   Gönderim mesaj kuyruğundandır (190 msjKuyruga): bağlantı yoksa bekler, gelince sırayla gider. Yeni ilçe: en yakın ilçe merkezi
   değişince, yenisi öncekinden en az 2 km daha yakınsa (sınırda gidip gelirken bildirim yağmasın) ve son bildirimden 3 dk geçtiyse.
   Durum her 10 sn'de, uygulamaya dönünce ve paylaşım durdurulduğu an okunur (kbBak); sayfa yenilenince süren paylaşım için "başladı"
   yeniden gitmez (it_kbPay). v259: "Durdur"a basıp telefonu hemen kilitleyenin, varınca telefonu cebine koyanın "bitti"si gitmiyordu;
   süren paylaşımın son yeri ve saati it_kbPay'de durur, paylaşım uygulama kapalıyken bittiyse "bitti" ilk açılışta o yer ve saatle gider.
   Konaklama (252): başlayınca ve sabah yola çıkınca birer ileti; gece boyunca paylaşım bitmiş sayılmaz. */
const KNB = {
  tur: null,
  bekleyen: '',
  bitiyor: false,
  soruldu: false,
  sonLL: null,
  sonT: 0,
  yazT: 0,
  kon: 0,
  p: null,
  sira: null,
  m: null,
  mZ: 0
};
const KNB_ESIK = 2000,
  KNB_ARALIK = 3 * 60000;

// ---- ileti biçimi ----
// İletideki koordinat ("… konum 39.65000, 34.30000"; yolda bildir iletileri de bu biçimde): [enlem, boylam] ya da null
function konumMesajLL(t) {
  const m = /konum (-?\d{1,2}\.\d{3,6}), (-?\d{1,3}\.\d{3,6})(?![\d.])/.exec(String(t || ''));
  if (!m) return null;
  const la = +m[1],
    lo = +m[2];
  return Math.abs(la) <= 90 && Math.abs(lo) <= 180 && (la || lo) ? [la, lo] : null;
}
// Konum bildirimi iletisi mi (📍 ile başlar, koordinatı var)
function konumMesajiMi(t) {
  return /^📍 /.test(String(t || '')) && !!konumMesajLL(t);
}
// İletinin kısa hâli (önizleme, sesli okuma): MGRS ve koordinat atılır
function konumMesajKisa(t) {
  return String(t || '')
    .replace(/\s*·\s*(?:MGRS|konum) [^·]*/g, '')
    .trim();
}
// Telefon bildirimi: yalnız gönderen ve "konumunu gönderdi" (yer şifreli iletide; R3-04)
function konumBildirimMetni(a) {
  return '📍 ' + (adDuzelt((a && a.kim && a.kim.ad) || (kimBilgi() || {}).ad || '') || 'Personel') + ' konumunu gönderdi';
}
// Bulunulan yerin yazısı: ilçe merkezine 3 km'den yakınsa yalnız adı, değilse "… yakını (… km)"
function konumYerYazi(y) {
  if (!y) return 'yer adı bulunamadı';
  return y.d < 3000 ? y.ad : y.ad + ' yakını (' + Math.max(1, Math.round(y.d / 1000)) + ' km)';
}
// İletinin başlığı. konak: konaklama başladı · devam: konaklamadan yola çıkıldı
const KB_BAS = {
  basladi: 'Konum paylaşımı başladı',
  konum: 'Konumum',
  bitti: 'Konum paylaşımı bitti',
  konak: 'Konaklama',
  devam: 'Yola çıkıldı'
};
// "saat 22.50"; başka günse "21 Aralık saat 22.50"
function konumSaati(t) {
  return (gunFarki(t) ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' ' : '') + 'saat ' + hm(t);
}
// İleti metni. tur: KB_BAS'taki ad · t: yerin saati (yoksa şimdi) · ek: yerden sonra gelen söz
function konumMetni(tur, ll, y, t, ek) {
  let mg = '';
  try {
    mg = mgrsDen(+ll[0], +ll[1], 5);
  } catch (_) {}
  return (
    '📍 ' +
    (KB_BAS[tur] || KB_BAS.konum) +
    ': ' +
    konumYerYazi(y === undefined ? ilceYakin(ll) : y) +
    (ek ? ' · ' + ek : '') +
    ' · ' +
    konumSaati(t || Date.now()) +
    (mg ? ' · MGRS ' + mg : '') +
    ' · konum ' +
    (+ll[0]).toFixed(5) +
    ', ' +
    (+ll[1]).toFixed(5)
  );
}

// ---- kime bildirilir ----
// Bu hesabın seçimi: {c, ad} (c '' = kimseye) ya da hiç seçilmediyse null. Hesap kodu yazılmamış kayıt ({c: ''}) her hesapta geçerli
function kbKime() {
  const v = store.get('it_kbKime');
  if (!v || typeof v !== 'object') return null;
  if (v.hc && v.hc !== (kimBilgi() || {}).c) return null;
  return {
    c: typeof v.c === 'string' && /^[0-9a-z]{6,10}$/.test(v.c) ? v.c : '',
    ad: typeof v.ad === 'string' ? v.ad : '',
    pub: v.pub
  };
}
// Seçilen kişi mesaj kişilerinde kalsın (kisiYenile eski izleyen kaydını atmasın). Açık anahtarı seçimle birlikte saklanır: çekim
// yokken açılan uygulamada kişi listesi boştur, bildirim yine kuyruğa girer
function kbKisiTut(c) {
  if (!c) return;
  try {
    (MS.rehberSec = MS.rehberSec || new Set()).add(c);
    MS.kisi = MS.kisi || {};
    const s = store.get('it_kbKime') || {},
      k = (MS.rehber && MS.rehber[c]) || {},
      pub = k.pub || (MS.kisi[c] || {}).pub || (s.c === c ? s.pub : '');
    if (!pub) return;
    if (!MS.kisi[c] || !MS.kisi[c].pub)
      MS.kisi[c] = Object.assign({ c, ad: k.ad || s.ad || '', rol: k.rol || '' }, MS.kisi[c] || {}, { pub });
    if (s.c === c && JSON.stringify(s.pub) !== JSON.stringify(pub)) store.set('it_kbKime', Object.assign(s, { pub }));
  } catch (_) {}
}
// Seçimi yazar (c '' = kimseye); paylaşım sürüyorsa yeni kişiye hemen yer bildirilir
function kbKimeYaz(c) {
  const kim = kimBilgi();
  if (c) {
    const ad_ = kisiBilgi(c).ad;
    store.set('it_kbKime', { hc: kim.c, c, ad: ad_ });
    kbKisiTut(c);
    toast('📍 Konumunuz paylaşılırken ' + ad_ + ' bilgilendirilecek');
    const ll = kbTur() && kbKonum();
    if (ll) {
      const b = KNB.bekleyen || 'konum';
      KNB.bekleyen = '';
      kbGonder(b, ll);
    }
  } else {
    store.set('it_kbKime', { hc: kim.c, c: '' });
    KNB.bekleyen = '';
    toast('Konum bildirimi kapalı: konumunuz kimseye bildirilmez');
  }
  kbMenuYaz();
}
// "Konum kime bildirilsin?": rehber seçim kipinde açılır
function konumKimeAc() {
  if (!hesapVar()) {
    toast('Konum bildirimi için hesabınızla giriş yapın');
    hesapAc();
    return;
  }
  rehberAc('konum');
}
// Rehberin seçim kipindeki baş kısmı (690 rehberCiz): açıklama ve "Kimseye bildirme"
function kbRehberBas() {
  const k = kbKime();
  return (
    '<div class="bildiri bilgi ub-2">' +
    ik('bilgi') +
    '<div>Yola çıkınca, her yeni ilçede ve varınca yalnız bu kişiye bildirilir.' +
    (k && k.c ? '<br><b>Şu an: ' + esc(k.ad) + '</b>' : '') +
    '</div></div><div class="liste ub-3"><button type="button" class="satir" data-c=""><span class="avatar" aria-hidden="true">' +
    ik('kapat') +
    '</span><span class="satir-govde"><span class="satir-ad">Kimseye bildirme</span><span class="satir-alt">Konumunuz kimseye bildirilmez</span></span>' +
    (k && !k.c ? ik('onay', 'satir-ok') : '') +
    '</button></div>'
  );
}
// Menüdeki satırın durum etiketi: seçilen kişi ya da "Kapalı"
function kbMenuYaz() {
  const k = kbKime();
  menuDurum('bKonumBildir', k && k.c ? kisaAd(k.ad) : 'Kapalı', k && k.c ? 'olumlu' : '');
}
// Paylaşım ilk başladığında kişi bir kez sorulur (başka pencere açıksa o kapanınca; en çok 1 dk beklenir)
function kbSor() {
  if (KNB.soruldu || !hesapVar()) return;
  KNB.soruldu = true;
  let n = 0;
  const dene = () => {
    if (!kbTur() || kbKime()) return;
    if (PENCERE.yigin.length) {
      if (++n < 30) setTimeout(dene, 2000);
      return;
    }
    konumKimeAc();
  };
  setTimeout(dene, 1200);
}

// ---- paylaşım durumu ----
// Süren paylaşım: 'intikal' | 'arac' | 'canli' | null
function kbTur() {
  try {
    if (watchId != null) return 'intikal';
  } catch (_) {}
  try {
    if (AR.w != null) return 'arac';
  } catch (_) {}
  try {
    if (CK.w != null) return 'canli';
  } catch (_) {}
  return null;
}
// Süren paylaşımın son konumu ve saati: {ll, t} (2 dakikadan eskiyse null)
function kbKonumT() {
  const al = (var_, ll, t) => (var_ != null && ll && t && Date.now() - t < 120000 ? { ll: [+ll[0], +ll[1]], t } : null);
  try {
    return al(watchId, lastFix, lastFixT) || al(AR.w, AR.ll, AR.ft) || al(CK.w, CK.ll, CK.t);
  } catch (_) {
    return null;
  }
}
function kbKonum() {
  const s = kbKonumT();
  return s && s.ll;
}
// Bu hesabın son bildirilen yeri: {ad, la, lo, il, t} ya da null
function kbSon() {
  const s = store.get('it_kbSon');
  return s && typeof s === 'object' && s.hc === (kimBilgi() || {}).c && isFinite(s.la) && isFinite(s.lo) ? s : null;
}
// Yer iletisini kuyruğa koyar (bağlantı yoksa bekler); konulduysa true. t, ek: konumMetni
async function kbGonder(tur, ll, y, t, ek) {
  const k = kbKime();
  if (!k || !k.c || !ll || !hesapVar()) return false;
  if (y === undefined) y = ilceYakin(ll);
  // önce yazılır: aynı ilçe için ikinci ileti çıkmasın. Kuyruğa giremezse geri alınır, 3 dakika sonra yeniden denenir
  const eski = store.get('it_kbSon');
  if (y) store.set('it_kbSon', { hc: kimBilgi().c, ad: y.ad, la: y.la, lo: y.lo, il: !!y.il, t: Date.now() });
  kbKisiTut(k.c);
  // iletiler sırayla girer: önceki paylaşımın "bitti"si ile hemen ardından gelen "başladı" yer değiştirmesin
  let ok = false,
    bitti;
  const onceki = KNB.sira;
  KNB.sira = new Promise(r => (bitti = r));
  try {
    await onceki;
    ok = await msjKuyruga({ tur: 'metin', txt: konumMetni(tur, ll, y, t, ek), kime: k.c });
  } catch (_) {}
  bitti();
  if (ok) kuyrukGitti(ok, 8000).then(g => toast((g ? '📍 Konumunuz bildirildi: ' : '📍 Bağlantı gelince bildirilecek: ') + k.ad));
  else {
    KNB.hataT = Date.now();
    if (tur === 'basladi' && KNB.tur) KNB.bekleyen = tur;
    if (y && eski) store.set('it_kbSon', eski);
    else if (y) store.del('it_kbSon');
  }
  return !!ok;
}
// Paylaşımın kaydı (it_kbPay): {tur, t: son görülen an, hc, ll, ft: son yer ve saati, kon: haberi verilen konaklama, son: 1 = bitti, "bitti"
// iletisi daha sıraya girmedi}; başka hesabınsa null
function kbPay() {
  const p = store.get('it_kbPay');
  return p && typeof p === 'object' && (!p.hc || p.hc === (kimBilgi() || {}).c) ? p : null;
}
function kbPayYaz(tur) {
  KNB.yazT = Date.now();
  store.set('it_kbPay', { tur, t: Date.now(), hc: kimBilgi().c, ll: KNB.sonLL, ft: KNB.sonT, kon: KNB.kon });
}
// "Bitti" iletisi: paylaşımın son yeri ve onun saati (bir günden eskiyse gitmez). Söz KNB.p'dedir: çıkışta beklenir (180 paylasimBitir).
// Kayıt, ileti sıraya girince silinir: "Durdur"a basar basmaz uygulaması kapanan telefonda ileti yitmesin, açılınca gitsin
function kbBitir(ll, t) {
  const p = kbPay(),
    k = kbKime();
  Object.assign(KNB, { tur: null, bekleyen: '', yazT: 0, kon: 0 });
  if (!k || !k.c || !Array.isArray(ll) || Date.now() - (+t || 0) > 24 * 3600e3) return store.del('it_kbPay');
  if (p) store.set('it_kbPay', Object.assign(p, { son: 1, ll, ft: +t }));
  KNB.bitiyor = true;
  KNB.p = kbGonder('bitti', ll, undefined, +t).then(ok => {
    KNB.bitiyor = false;
    if (ok && (store.get('it_kbPay') || {}).son) store.del('it_kbPay');
    return ok;
  });
}
/* Paylaşım başladı (bu oturumda). Yenilenen sayfada süren paylaşım yeni sayılmaz: intikalde başlangıç damgası kayıttan eskidir (390: "Yola
   çık" damgayı yeniler, açılışta sürdürme eskisini korur), öbürlerinde kayıt 12 saatten yenidir. Kişi seçilmediyse bir kez sorulur */
function kbBasladi(tur) {
  const p = kbPay();
  if (p && !p.son && (tur === 'intikal' ? (+CS.basT || 0) <= (+p.t || 0) : Date.now() - (+p.t || 0) < 12 * 3600e3)) {
    KNB.kon = +p.kon || 0;
    if (!KNB.sonLL && Array.isArray(p.ll)) {
      KNB.sonLL = p.ll;
      KNB.sonT = +p.ft || 0;
    }
    return;
  }
  if (p && !KNB.bitiyor) kbBitir(p.ll, p.ft);
  KNB.bekleyen = 'basladi';
  if (!kbKime()) kbSor();
}
/* İntikalin konaklaması: başlayınca kalkış saatiyle, bitince hareket saatiyle birer ileti. Geç yazılan konaklama (gece kendiliğinden:
   kalkışı yoktur) gece yarısı haber vermez, yalnız sabahki hareket bildirilir. İleti gittiyse true */
function kbKonakBak() {
  const m = konaklama();
  if (m) {
    if (KNB.kon === m.ts) return false;
    KNB.kon = m.ts;
    kbPayYaz('intikal');
    if (!m.kalk || !m.ll) return false;
    kbGonder('konak', m.ll, undefined, m.ts, 'kalkış ' + (gunFarki(m.kalk, m.ts) ? konumSaati(m.kalk).replace('saat ', '') : hm(m.kalk)));
    return true;
  }
  if (!(KNB.kon > 0)) return false;
  const e = EV.find(x => x.t === 'mx' && x.ts === KNB.kon && x.bit),
    h = EV.find(x => x.k === 0 && x.t === 'gec'),
    cik = e && molaSahte(e, h);
  if (cik && !h) return false; // çıkışta konaklandı: konaklama elle bitirilse de "Yola çıkıldı" hareket yazılınca, o saatle gider
  KNB.kon = 0;
  kbPayYaz('intikal');
  if (!e || !e.ll) return false;
  kbGonder('devam', e.ll, undefined, cik ? h.ts : e.bit);
  return true;
}
// Yeni ilçeye girildiyse bildirir
function kbIlceBak(ll) {
  const y = ilceYakin(ll),
    s = kbSon();
  if (!y) return;
  if (!s) {
    kbGonder('konum', ll, y);
    return;
  }
  if ((s.ad === y.ad && Math.abs(s.la - y.la) < 0.002 && Math.abs(s.lo - y.lo) < 0.002) || Date.now() - (+s.t || 0) < KNB_ARALIK) return;
  if (ilceSkor(ll, s) - ilceSkor(ll, y) < KNB_ESIK) return;
  kbGonder('konum', ll, y);
}
/* Durum okuma: paylaşım başladı / sürüyor / bitti; konaklama; yeni ilçe. gizli: uygulama arkaya alınıyor, kayıt hemen yazılır. Kapalı intikalde
   (016) ve örnek sürüşte konum paylaşılmaz: kişi sorulmaz, bildirim denenmez, kayıt tutulmaz; kapalıyken gidilen yer paylaşıma dönülünce de bildirilmez (v277) */
function kbBak(gizli) {
  if (PAYSIZ) return;
  try {
    const tur = kbTur(),
      s = kbKonumT(),
      ll = s && s.ll;
    if (tur) {
      if (!KNB.tur) kbBasladi(tur);
      if (s) {
        KNB.sonLL = ll;
        KNB.sonT = s.t;
      }
      KNB.tur = tur;
      if (gizli === true || Date.now() - KNB.yazT > 60000) kbPayYaz(tur);
      const k = kbKime();
      if (!k || !k.c || !ll || Date.now() - (KNB.hataT || 0) < KNB_ARALIK) return;
      if (KNB.bekleyen) {
        const b = KNB.bekleyen;
        KNB.bekleyen = '';
        kbGonder(b, ll);
        return;
      }
      if (tur === 'intikal' && kbKonakBak()) return;
      kbIlceBak(ll);
    } else if (KNB.tur) {
      const b = KNB.bekleyen;
      if (b === 'basladi') {
        // "başladı" daha gitmeden bitti (konum hiç gelmedi): "bitti" de gitmez
        Object.assign(KNB, { tur: null, bekleyen: '', yazT: 0, kon: 0 });
        store.del('it_kbPay');
      } else kbBitir(KNB.sonLL, KNB.sonT);
    } else if (
      performance.now() > 30000 &&
      hesapVar() &&
      store.get('it_kbPay') &&
      !KNB.bitiyor &&
      Date.now() - (KNB.hataT || 0) > KNB_ARALIK
    ) {
      // uygulama kapalıyken bitmiş (açılışta sürdürülmedi) ya da iletisi sıraya girememiş paylaşım
      const p = kbPay();
      if (p) kbBitir(p.ll, p.ft);
      else store.del('it_kbPay');
    }
  } catch (_) {}
}
setInterval(kbBak, 10000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(kbBak, 1500);
  else kbBak(true);
});
window.addEventListener('pagehide', () => kbBak(true));

// ---- "📍 Konumumu gönder" (Mesajlar'daki hızlı yanıt): açık konuşmaya, onaylı ----
/* Bu telefonun şimdiki konumu: süren paylaşımdan ya da haritanın GPS kipinden; yoksa bir kez sorulur (en çok 15 sn). Eski konum alınmaz
   (v259; iPhone ilk yanıtta saatler önceki yeri verebiliyor: 140 km ötedeki yer "şimdi" diye gidiyordu) */
async function konumumuAl() {
  const p = kbKonum();
  if (p) return p;
  if (GM.ll && Date.now() - GM.t < 120000) return [+GM.ll[0], +GM.ll[1]];
  const s = await benimKonum(15000, 60);
  if (!s && konumKapaliMi()) konumIzinYok(); // izin yok: nasıl açılacağı yazılır (302)
  return s && s.ll;
}
async function konumumuGonder() {
  const th = MS.th;
  if (th == null) return;
  const kim = th ? kisiBilgi(th).ad : 'Konvoydaki herkes';
  if (
    !(await onay('Konumunuz gönderilsin mi?', kim + ' yerinizi haritada görür. Bildirimde yer yazmaz.', {
      evet: 'Gönder'
    }))
  )
    return;
  const ll = await konumumuAl();
  if (!ll) {
    if (!konumKapaliMi()) toast('Konum alınamadı: açık alana çıkıp yeniden deneyin');
    return;
  }
  // konum beklenirken konuşmadan çıkılmış olabilir: ileti yine sorulan kişiye gider
  thGonder(konumMetni('konum', ll), th);
}

// ---- alan: konum iletisini haritada göster ----
// İletideki yeri haritada işaretler ve ayrıntısını (kuş uçuşu uzaklık, yol tarifi) açar; GPS kipinin kendine dönmesi bir süre bekler
function konumGoster(ll, ad_, alt) {
  if (!ll || !isFinite(ll[0]) || !isFinite(ll[1])) return;
  if (pencereAcikMi('ovMsj')) pencereKapat('ovMsj');
  try {
    map.fire('dragstart'); // kullanıcı haritayı kaydırmış gibi: araç takibi bırakılır
  } catch (_) {}
  try {
    GM.elle = Date.now() + 60000;
  } catch (_) {}
  try {
    if (KNB.m) map.removeLayer(KNB.m);
    clearTimeout(KNB.mZ);
    KNB.m = L.marker(ll, {
      icon: L.divIcon({ className: 'kb-isaret', html: '<i></i>', iconSize: [28, 28], iconAnchor: [14, 14] }),
      keyboard: false,
      interactive: false,
      zIndexOffset: 900
    }).addTo(map);
  } catch (_) {}
  poiDetay({ ll: ll.slice(), tur: 'yer', ad: ad_ || 'Gönderilen konum', alt: alt || 'Konum iletisi' });
  yerOdakla(ll); // yer, kartın üstünde kalan haritanın ortasına gelir (v264; ekranın ortasına konunca kartın arkasında kalabiliyordu)
}
// Konum iletisi (m) için ayrıntı: gönderen adı ve saat
function konumMesajGoster(m) {
  const ll = m && konumMesajLL(m.txt);
  if (!ll) return;
  const ad_ = msjBenim(m, kimBilgi().c) ? 'Gönderdiğiniz konum' : msjKimAd(m, kimBilgi().c);
  konumGoster(ll, ad_, konumMesajKisa(m.txt).replace(/^📍 /, '').slice(0, 140));
}

// ---- bağlantılar ----
try {
  $('bKonumBildir').onclick = () => konumKimeAc();
  $('msjHizli').addEventListener('click', e => {
    if (e.target.closest('[data-is="konum"]')) konumumuGonder();
  });
  $('ovPoi').addEventListener('pencere:kapandi', () => {
    // ayrıntı kapanınca işaret 2 dakika daha haritada kalır
    clearTimeout(KNB.mZ);
    if (KNB.m)
      KNB.mZ = setTimeout(() => {
        try {
          map.removeLayer(KNB.m);
        } catch (_) {}
        KNB.m = null;
      }, 120000);
  });
} catch (_) {}
kbMenuYaz();
setTimeout(() => {
  const k = kbKime();
  if (k && k.c) kbKisiTut(k.c);
  kbBak();
}, 3000);
