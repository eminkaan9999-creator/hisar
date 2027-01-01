// ---- Telefona bildirim (Web Push) ----
// Eski sunucunun bildirim anahtarı; kendi sunucumuzda anahtar hesap durumuyla gelir (015 snDurum, it_bildAn)
const VAPID = 'BAYxhdMQEqDvD3VHqWLTi9L5SfR93Dv_QKIGGV-vw2-S7yyNPqJ6Zo3vBZu44a_aeNDXyXhiWwBpWXqlK-hYibA';
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
/* Canlı durumu sunucudaki konum satırına yazar. 10 sn zaman aşımı; yanıt denetlenir (R3-10): 429'da yayın 5 dakika seyrekleşir.
   Başarıda true döner. */
async function sbKonumGonder(veri, keep) {
  const ac = new AbortController(),
    to = setTimeout(() => ac.abort(), 10000);
  try {
    const k = await pushKimlik();
    if (!k) return false;
    const r = await snIste('konum', { govde: { kanal: k.kanal, jeton: k.jeton, veri, ek: '' }, keepalive: !!keep, signal: ac.signal });
    if (r.status === 429) CS.bekle = Date.now() + 5 * 60000;
    if (!r.ok) {
      CS.sbHata = r.status;
      return false;
    }
    CS.sbSon = Date.now();
    CS.sbHata = 0;
    return true;
  } catch (e) {
    CS.sbHata = -1;
    return false;
  } finally {
    clearTimeout(to);
  }
}
// Kanalın canlı durum satırını okur: { veri, t } (t: satırın sunucu zamanı, ms); satır yoksa null, okunamadıysa undefined. 10 sn'de
// kesilir (R3-10)
async function sbSatirOku() {
  const ac = new AbortController(),
    to = setTimeout(() => ac.abort(), 10000);
  try {
    const k = await pushKimlik();
    if (!k) return null;
    const r = await snIste('konum?select=veri,t&kanal=eq.' + k.kanal, { signal: ac.signal });
    if (!r.ok) return undefined;
    const L_ = await r.json();
    CS.satirT = Date.now();
    return L_ && L_[0] && L_[0].veri ? { veri: L_[0].veri, t: new Date(L_[0].t).getTime() || 0 } : null;
  } catch (e) {
    return undefined;
  } finally {
    clearTimeout(to);
  }
}
// Sunucudaki canlı durumu okur; satırın sunucu zamanı sıralama için uzakIsle'ye verilir (R3-06, R3-07)
async function sbKonumOku() {
  try {
    const s = await sbSatirOku();
    if (s) await uzakIsle(s.veri, s.t);
    // kanalda hiç yayın yok: izlenecek intikal yoktur (155 ve 202 ilk okumayı bekler)
    else if (s === null && CS.izle && !CS.izleOk) CS.izleOk = CS.baskaYol = 1;
  } catch (e) {}
}
/* Elle başlatılan takip, ilk yayınından önce kanaldaki son yayını bir kez okur (390 startStop). Orada başka bir cihaz, bu
   telefonun başlangıç damgasından büyük ya da eşit damgayla yayındaysa (onun saati ileride ya da bu telefon kanalı hiç
   izlemedi), bu telefonun damgası onunkinin bir fazlasına çekilir: "sonra başlatan kazanır" kuralı telefon saatlerine bağlı
   kalmaz (R3-06). Okuma bitene dek yayın bekler (080 yayinla) ve devralma kararı verilmez (uzakIsle). O an okunamadıysa (çekim yok)
   okunan ilk yayında düzeltilir (basTBak): yoksa saati geri olan telefon kendi başlattığı takibi bırakıyordu (v248). */
async function basTTazele() {
  CS.basTOkunuyor = 1;
  CS.basTBak = 0;
  try {
    const s = await sbSatirOku();
    if (s === undefined) CS.basTBak = 1;
    const o = s ? await coz(s.veri) : null;
    if (o) basTDuzelt(o);
  } catch (e) {
  } finally {
    CS.basTOkunuyor = 0;
  }
}
/* Açılışta kendiliğinden süren takip, ilk yayından önce kanaldaki son yayına bakar (en çok 5 sn; yayın onu bekler): uygulama kapalıyken
   intikali başka telefon devraldıysa bu telefon o satırın üstüne kendi eski ilerlemesini yazıyordu (v259). Devralan yayının yaşına
   bakılmaz: intikal onunladır. Dönüş: takip başka telefonda mı */
async function acilisOku(sure = 5000) {
  const b0 = CS.basT;
  let baska = false;
  CS.basTOkunuyor = 1;
  try {
    const s = await Promise.race([sbSatirOku(), new Promise(r => setTimeout(r, sure))]),
      o = s ? await coz(s.veri) : null;
    CS.basTOkunuyor = 0;
    if (!o || typeof o.p !== 'number') return false;
    baska = baskaCihaz(o) && o.sb > b0 && !baskaIntikal(o);
    if (watchId == null) return baska;
    if (baska) await takibiDevret(o);
    else await uzakIsle(s.veri, s.t);
  } catch (_) {
  } finally {
    CS.basTOkunuyor = 0;
  }
  return baska;
}
/* Kilitli ya da çekimsiz kalan telefon (kanalı 3 dakikadır okuyamadı) sıradaki yayından önce yine bakar: arada takibi başka telefon almış
   olabilir. Uyanınca önce yayınlayan telefon devralanın satırını eziyor, o telefon da kilitliyse intikal ikisinde birden yürüyordu (v264) */
function kanalEski() {
  if (watchId == null || CS.basTOkunuyor || Date.now() - (CS.satirT || 0) < 3 * 60000) return;
  CS.basTOku = CS.basTBak ? basTTazele() : acilisOku(10000);
}
// Süren takibin başlangıç damgasını, kanaldaki başka cihazınkinden büyük yapar
function basTDuzelt(o) {
  if (o.sb > (CS.sbGor || 0)) CS.sbGor = o.sb;
  if (watchId == null || kendiYayinimMi(o) || !(o.sb >= (CS.basT || 0))) return;
  CS.basT = o.sb + 1;
  store.set('it_basT', CS.basT);
}
// Yayın bu cihazın mı (cihaz kimliğiyle; kimliksiz eski yayın başka cihazındır)
function kendiYayinimMi(o) {
  return !!(o && o.cid && o.cid === cihazKimlik());
}
// Kurulum anahtarından türeyen yazma jetonu ve kanal adı; kurulum değişince yeniden türetilir (R3-18)
async function pushKimlik() {
  if (!(CFG && CFG.c)) return null;
  const a = CFG.c.k;
  if (CS.pk && CS.pkK === a) return CS.pk;
  const k = await kanalTuret(a);
  CS.pkK = a;
  return (CS.pk = k);
}
async function kanalTuret(a) {
  const jeton = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(a + '|gonder'))),
    kanal = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(jeton))).slice(0, 24);
  return { jeton, kanal };
}
// Tarayıcı Web Push destekliyor mu
function pushVar() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
// Gruba telefon bildirimi gönderir (015 snBildir)
async function pushGonder(metin) {
  await snBildir(metin);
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
// Menüdeki "Bildirimler" satırının durum etiketi
function bildirimDugme() {
  gizle($('bBildirim'), true);
  const m = $('bBildM');
  if (!m) return;
  if (!(CFG && CFG.c)) {
    gizle(m, true);
    return;
  }
  gizle(m, false);
  const d = bildirimDurum();
  if (d === 'acik') menuDurum(m, true);
  else if (d === 'kapali') menuDurum(m, 'İzin kapalı', 'uyari');
  else if (d === 'yok') menuDurum(m, 'Desteklenmiyor');
  else menuDurum(m, false);
}
// Bildirim izni kapalıyken telefona uygun ayar yolu
function bildirimIzinYolu() {
  return KUR_IOS
    ? 'Bildirim izni kapalı. iPhone Ayarlar > Bildirimler > Hisar İntikal > Bildirimlere İzin Ver’i açın, sonra uygulamayı yeniden açın.'
    : 'Bildirim izni kapalı. Telefon ayarlarında (Uygulamalar > tarayıcı ya da Hisar İntikal > Bildirimler) ve tarayıcının site izinlerinde bildirimlere izin verin.';
}
// Bildirim aboneliğini kurar (izin yoksa ister) ve sunucuya kaydeder; sessiz: hata bildirimi gösterme
async function bildirimAc(sessiz) {
  sessiz = sessiz === true;
  if (!pushVar()) {
    if (!sessiz)
      toast(
        KUR_IOS
          ? 'Bildirim için uygulamayı ana ekrandaki simgesinden açın (Safari’de Paylaş > Ana Ekrana Ekle)'
          : 'Bu tarayıcı bildirimi desteklemiyor'
      );
    bildirimDugme();
    return;
  }
  try {
    let izin = Notification.permission;
    if (izin === 'default') izin = await Notification.requestPermission();
    if (izin !== 'granted') {
      if (!sessiz) toast(izin === 'denied' ? bildirimIzinYolu() : 'Bildirim izni verilmedi.');
      bildirimDugme();
      return;
    }
    const reg = await navigator.serviceWorker.ready;
    const ub = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), c => c.charCodeAt(0));
    // abonelik bir sunucu anahtarına bağlıdır: sunucu değiştiyse eskisi bırakılır, yenisi alınır (015)
    const an = SN.kendi ? store.get('it_bildAn') : VAPID;
    if (!an) return; // anahtar hesap durumuyla gelir, gelince yeniden denenir (snDurum)
    let sub = await reg.pushManager.getSubscription();
    if (sub && (store.get('it_pushAn') || VAPID) !== an) {
      await sub.unsubscribe();
      sub = null;
    }
    if (!sub) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ub(an) });
      store.set('it_pushAn', an);
    }
    const j = sub.toJSON(),
      k = await pushKimlik();
    if (SN.kendi) await snBildAnahtar(); // gelen bildirimi açacak anahtar hizmet işçisine
    const r = SN.kendi
      ? await snIste('bildir', {
          govde: { kanal: k.kanal, jeton: k.jeton, abone: 1, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }
        })
      : await snEskiAbone({ kanal: k.kanal, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (!SN.kendi && r.ok && store.get('it_pushEp') === j.endpoint && !bildirimAc.yeni) {
      // sunucu bu aboneliği silmiş (itme servisi "geçersiz" demiş): eskisi bırakılıp yenisi alınır, hesaba yeniden bağlanır
      bildirimAc.yeni = 1;
      store.del('it_aboneC');
      store.del('it_pushEp');
      await sub.unsubscribe();
      return bildirimAc(sessiz);
    }
    bildirimAc.yeni = 0;
    if (r.ok || r.status === 409) {
      store.set('it_push', (CFG && CFG.c).t);
      store.set('it_pushEp', j.endpoint);
      store.set('it_pushT', Date.now());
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
// İzin verilmiş ama abonelik kurulmamışsa (yeni kurulum, silinen kayıt) sessizce kurar; 10 dakikada bir denenir
function bildirimOto() {
  try {
    if (!(CFG && CFG.c) || !hesapVar() || bildirimDurum() !== 'bagsiz') return;
    if (bildirimOto.t && Date.now() - bildirimOto.t < 10 * 60000) return;
    bildirimOto.t = Date.now();
    bildirimAc(true);
  } catch (_) {}
}
/* Abonelik sağlığı (R4-11): "açık" görünen abonelik telefonda yoksa, servis çalışanı aboneliği yenilemişse ya da kayıt bir günden
   eskiyse sessizce yeniden kurulur ve sunucuya yazılır (izin zaten verildiği için soru çıkmaz). */
async function bildirimSaglik(zorla) {
  try {
    if (!(CFG && CFG.c) || !hesapVar() || !pushVar() || Notification.permission !== 'granted' || bildirimDurum() !== 'acik') return;
    const reg = await navigator.serviceWorker.ready,
      sub = await reg.pushManager.getSubscription();
    if (zorla || !sub || sub.endpoint !== store.get('it_pushEp') || Date.now() - (store.get('it_pushT') || 0) > 864e5) {
      store.set('it_pushT', Date.now());
      await bildirimAc(true);
    }
  } catch (_) {}
}
setTimeout(bildirimOto, 5000);
setTimeout(bildirimSaglik, 9000);
setInterval(() => {
  if (document.hidden) return;
  bildirimOto();
  bildirimSaglik();
}, 5 * 60000);
document.addEventListener(
  'click',
  () => {
    try {
      if (!(CFG && CFG.c) || !hesapVar() || bildirimDurum() !== 'sorulmadi') return;
      // konum izni sorulurken bildirim sorulmaz (iki telefon sorusu üst üste gelmesin): sonraki dokunuşta
      if (pencereAcikMi('ovKonumOn') || (!store.get('it_konumIzin') && Date.now() - (store.get('it_konumOn') || 0) < 20000)) return;
      if (Date.now() - (store.get('it_bildSor') || 0) < 7 * 864e5) return;
      store.set('it_bildSor', Date.now());
      bildirimAc(true);
    } catch (_) {}
  },
  true
);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // servis çalışanı aboneliğin değiştiğini bildirirse (pushsubscriptionchange) kayıt hemen yenilenir
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data === 'aboneDegisti') bildirimSaglik(true);
    else if (e.data && e.data.bildirim) bildirimdenAc(e.data.bildirim);
  });
}
// Yayın başka bir cihazın mı (aynı hesabın iki cihazı cihaz kimliğiyle ayrılır, R3-06); gönderen ya da bu telefon bilinmiyorsa değil
function baskaCihaz(o) {
  const ben = (kimBilgi() || {}).c;
  return !!(o && o.sc && ben) && (o.sc !== ben || (!!o.cid && o.cid !== cihazKimlik()));
}
/* Takip telefonu başka bir cihazın yayınını gördüğünde takibi bırakmalı mı (devralma). Kural v220 ile uyumlu: daha sonra
   başlayan (sb büyük) kazanır */
function devredilsinMi(o) {
  const b0 = CS.basT || store.get('it_basT') || 0;
  /* damgalar eşitse (ikisi de aynı eski yayına göre düzeltilmiş) kimliği büyük olan cihaz sürdürür: ikisi birden yürütüp aynı satıra
     yazmasın (v248) */
  if (!baskaCihaz(o) || !(o.sb > b0 || (o.sb === b0 && o.cid > cihazKimlik()))) return false;
  /* tazelik: sunucu zamanı varsa ona, yoksa (eski yol) gönderenin saatine bakılır. Sunucu zamanı bu telefonun saatiyle,
     kendi satırından ölçülen farkla (CS.saatFark) karşılaştırılır: saati ileri olan telefon da devralmayı görür (R3-06) */
  const yas = o._st ? Date.now() + saatFarki() - o._st : Date.now() - o.t;
  // geceyi konaklamada geçiren yayın eskidir, intikal yine onundur; ar'ı v271'e dek telefonu kilitliyken arka plandan konum gönderen yazar
  return yas < (o.ar ? 6 * 3600e3 : 10 * 60000) || konvoyKonakta(o);
}
// Takibi bırakır, devralan telefonu izler; aracı konvoyda görünmeyi sürdürür (480 aracDevir)
async function takibiDevret(o) {
  const a = aracDevirOnce();
  CS.devir = 1;
  try {
    await startStop();
  } finally {
    CS.devir = 0;
  }
  toast('Konvoy takibi ' + (o.sad || 'başka bir telefon') + ' tarafından devralındı');
  soyle('Konvoy takibi devredildi.');
  if (!CS.izle) izlemeBaslat();
  aracDevir(o, a);
}
/* İzlenen konvoyun yeni olayları duyurulur (v259): son 10 dakikanınkiler sırayla hepsi (hareket ve mola dahil); daha eskilerin, bu oturumda
   aynı intikalin yayını zaten işlenmişse yalnız sonuncusu. Önceden bir yayındaki olayların yalnız sonuncusu söyleniyor, ilk olay (hareket)
   hiç söylenmiyordu */
function olayDuyur(Y, o) {
  const once = CS.duyuruSb === o.sb,
    an = Date.now() + saatFarki(),
    ani = e => (e.t === 'mx' && e.bit) || e.ts;
  CS.duyuruSb = o.sb;
  const S = Y.filter(e => (e.t === 'var' || e.t === 'gec' || e.t === 'mx') && !(e.t === 'mx' && e.kon && e.oto && !e.bit)).sort(
      (a, b) => ani(a) - ani(b)
    ),
    T = S.filter(e => an - ani(e) < 10 * 60000);
  const L_ = T.length ? T.slice(-3) : once ? S.slice(-1) : [];
  if (L_.length) bildir(L_.map(evCumle).join(' '));
}
/* Yayının yaşı, sunucu zamanından: uygulama açılınca okunan eski satır "az önce" sayılmaz, konvoy tahminle ilerletilmez (v248). Yayıncının
   GPS'i kesildiyse (kt yayından 2 dakikadan eski) yaş, konumun yaşıdır: "Duruyor · az önce" değil "Konum yok" yazar (v259). Eski sürüm kt
   göndermez: aynı yer 5 dakikadır gelen yayın donmuş sayılır, yalnız yedek kaynak için (380). satAlT: yayının, yerAlT: içindeki konumun bu
   telefonun saatiyle anı (kt 0: yürüten uygulamayı yeni açtı, konumu daha yok; bilinen yer durur).
   Dönüş: [kt: kesilen GPS'in son konum anı, yoksa 0; al: konumun bu telefonun saatiyle anı] */
function uzakYas(o, st) {
  anaAracOku(o.av);
  if (st) CS.uzakST = Math.max(CS.uzakST || 0, st);
  const kt = +o.kt > 0 && o.t - o.kt > 2 * 60000 ? +o.kt : 0,
    yer = JSON.stringify(o.ll);
  if (yer !== CS.anaYer) {
    CS.anaYer = yer;
    CS.anaYerT = Date.now();
  }
  CS.anaDonuk = !!kt || (o.kt == null && Date.now() - CS.anaYerT > 5 * 60000);
  CS.yayinT = o.t;
  CS.yayinGelT = Date.now(); // bu telefona yeni yayın geldi (yaşı ne olursa olsun yayıncı susmuş değil: 380 odKontrol)
  CS.satAlT = st ? Math.min(Date.now(), st - saatFarki()) : Date.now();
  CS.yerAlT = o.kt === 0 ? 0 : CS.satAlT - (+o.kt > 0 ? Math.max(0, o.t - o.kt) : 0);
  CS.yayinAlT = CS.satAlT - (kt ? o.t - kt : 0);
  CS.izleOk = 1; // kanal okundu (155, 202)
  return [kt, CS.yayinAlT];
}
/* Yüklü güzergah bu yayının intikalinin değil ve onunki daha alınamadı (150 gzYayinUyar): geçişleri, kalan yolu ve varışı yazılmaz ama konvoyun
   yeri yine gösterilir (v259: yarınki plan bu telefona inmişse, yürütenin telefonu da kilitliyse araç haritada hiç yoktu) */
function uzakYer(o, st, kim) {
  if (!o.ll || !gzYayinSurer(o) || kim === CS.yerKim) return;
  CS.yerKim = kim;
  if (arsivMi()) arsivKaldir(); // biten intikalden sonra başka bir intikal izleniyor
  const [kt, al] = uzakYas(o, st);
  CS.baskaYol = 1;
  CS.yanYol = true; // çizginin değil altındaki yolun üstünde çizilir (026)
  CS.rotaD = null;
  lastFix = o.ll;
  lastFixT = kt || o.t;
  speed = o.gd ? null : kt ? 0 : o.sp;
  CS.taban = { p: prog, t: lastFixT, sp: 0, al };
  if (GM.w != null && !gpsAktifOlmali()) gpsDurdur();
  $('gps').className = 'dot izle';
  render(false);
  izleGit();
  kmtYaz();
}
// İzleme açılınca harita ilk yayında konvoya gelir (yol tarifi açıksa o kapanınca: kendi yolunda gidenin haritası konvoya kayıyordu, v269)
function izleGit() {
  if (!CS.izleIlk || document.hidden || YT.acik) return;
  CS.izleIlk = 0;
  if (follow) navOrtala(lastFix || pointAt(prog), Math.max(map.getZoom(), 12));
}
/* Kanaldan gelen canlı durumu işler. Takip telefonunda yalnız devralma denetlenir; izleyen telefonda ilerleme, olaylar ve
   maddeler alınır. Sıra ve yineleme denetimi sunucu zamanıyla yapılır: saati geri olan yeni yayıncı da işlenir (R3-06/07).
   al: takip bu telefona alınıyor (392 devralSor). Okuma sürerken takip ya da izleme kapandıysa yayın işlenmez (v260): yürütenin telefonu
   varışı yazıp takibi kapatıyor, o sırada okunmakta olan kendi eski yayını yazılan varışı ve geçiş saatlerini siliyordu */
async function uzakIsle(txt, sunucuT, al) {
  let o;
  try {
    o = await coz(txt);
  } catch (e) {
    return;
  }
  if (!o || typeof o.p !== 'number') return; // yeri olmayan satır ana yayın değildir
  const st = +sunucuT || 0;
  if (st) o._st = st;
  if (o.sb > (CS.sbGor || 0)) CS.sbGor = o.sb;
  // kendi satırı: yazım anındaki telefon saati (o.t) ile satırın sunucu zamanı arasındaki fark (ağ gecikmesi kadar pay)
  if (st && Math.abs(Date.now() - o.t) < 5 * 60000 && kendiYayinimMi(o)) saatFarkYaz(st, +o.t);
  if (watchId != null) {
    // başlatırken kanal okunurken karar verilmez: damga henüz düzeltilmemiş olabilir (basTTazele)
    if (CS.basTOkunuyor) return;
    if (CS.basTBak) {
      CS.basTBak = 0;
      return basTDuzelt(o);
    }
    try {
      if (devredilsinMi(o)) await takibiDevret(o);
    } catch (_) {}
    return;
  }
  if (!CS.izle && !al) return;
  // aynı yayın iki kanaldan (Supabase + ntfy) gelebilir; sunucuya göre daha eski yayın işlenmez
  const kim = (o.sc || '') + '|' + (o.cid || '') + '|' + o.t;
  if (kim === CS.uzakKim) return;
  if (st && CS.uzakST && st < CS.uzakST - 1000) return;
  if (!st && o.t <= (CS.uzakT || 0) && (o.sc || '') === (CS.uzakSc || '')) return;
  const uyar = await gzYayinUyar(o);
  if (watchId != null || (!CS.izle && !al)) return;
  if (!uyar) return uzakYer(o, st, kim); // yüklü güzergah bu yayının intikalinin değil (150)
  if (gcYeniMi(o)) gcBak(1); // ekrandaki öbür intikaldi: raporu ilerlemesi değişmeden saklanır (205)
  if (CS.baskaYol || o.y !== yon) CS.taban = null; // önceki yeri başka çizginin metresiyle ölçülmüştü
  CS.baskaYol = 0;
  CS.uzakKim = kim;
  CS.uzakT = o.t; /* aynı satırı her okumada yeniden işleme: tahmini ilerleme geri sıçramasın */
  CS.uzakSc = o.sc || '';
  const [kt, alT] = uzakYas(o, st);
  gkAnaSatir(o); // takip başka araca geçtiyse önceki yürüten konvoydan kaybolmasın (632)
  if (o.y !== yon) {
    yon = o.y;
    store.set('it_yon', yon);
    if (ROUTE) ROUTE = rotaHizli(); // dönüşün yolu ayrıdır (050 bacakYolAnah)
    setupYon();
    setTimeout(rotaArkadaTamamla, 0);
  }
  // yürüten uygulamayı yeni açtı, konumu daha yok: konvoyun bilinen (ya da iki yayın arasında tahminle yürüyen: lastFix yok) yeri durur
  const once = new Set(EV.map(olayAdi)),
    eski = !o.ll && !!CS.taban && CS.duyuruSb === o.sb;
  let pp = o.p;
  if (!eski) {
    CS.yanYol = false;
    CS.rotaD = null;
    CS.kenar = 0;
  }
  let r_ = null;
  if (o.ll) {
    const r = (r_ = projeSurekli(o.ll, o.p));
    if (!eski) CS.yanYol = r.off > 150;
    // gidilen yola uyarlanmış güzergahta (393) yayıncının çizgisi birkaç km farklı uzunlukta olabilir: aracın yeri bu telefonun çizgisinden
    if (r.off < 3000 && Math.abs(r.d - o.p) < 20000) pp = r.off < 400 && syYon() ? r.d : Math.max(o.p, r.d);
  }
  CS.yayinSp = o.sp || 0;
  CS.uzakSon = !!o.son; // takip durduruldu: bu son yayındır (080 yayinSon)
  CS.anaP = { p: o.p, a: arsivAnah() }; // yayıncının kendi ilerlemesi: tahminle ya da yedek kaynakla ilerletilen prog değil (370)
  if (!CS.anaDonuk) CS.yedekT = CS.yedekUy = 0; // ana araçtan yeni konum geldi: yedek kaynağın görüntüsü bırakılır
  if (CS.yedekT && Date.now() - CS.yedekT < 3 * 60000) {
    if (pp < prog - 500) {
      pp = prog;
      o.ll = lastFix;
      o.sp = speed;
      o.gd = 0;
    }
    o.g = [...new Set([...(o.g || []), ...gecilen])];
    const ek = EV.filter(e => !(o.e || []).some(x => x.k === e.k && x.t === e.t && (e.t !== 'mx' || x.ts === e.ts)));
    o.e = (o.e || []).concat(ek);
  }
  /* aynı yönde yeni bir intikal (hareketi silinmiş ya da 10 dakikadan çok sonraya yazılmış): öncekinin geçilen yolu çizilmez (v259: gidiş,
     dönüş ve ikinci gidişten sonra haritada kilometrelerce fazla çizgi kalıyordu) */
  const hrk = L_ => (L_ || []).find(e => e.k === 0 && e.t === 'gec'),
    h0 = hrk(EV),
    h1 = hrk(o.e);
  if (h0 && (!h1 || h1.ts - h0.ts > 600000)) izSifirla();
  if (!eski) prog = pp;
  const bicim0 = syBicim();
  gecilen = new Set(o.g);
  EV = o.e || [];
  /* aracın gittiği yolun kaydı ancak bu intikalin hareketi bilinince geçerlidir (393 syYon): kayıt hareketten önce okunduysa (uygulama yolda
     açıldı, konvoya yolda katılındı) çizgi seçilen yolda kalıyor, arkadaki araca boşuna "rota dışı" deniyordu */
  if (syBicim() !== bicim0) setTimeout(syBicimGeldi, 0);
  if (Array.isArray(o.it)) {
    IT = o.it;
    SIL = o.sil || SIL;
    CS.itUzak = 1;
  }
  if (CS.izle && !al) izleIzYaz(!kendiYayinimMi(o)); // ekrandaki ilerleme artık izlenen konvoyun (080)
  CS.uzakKK = o.kk != null ? { d: o.kk, va: o.va, p: pp, t: Date.now(), al: CS.satAlT } : null;
  offRoute = false;
  if (eski) {
    gorYayin(o);
    izlenenGecis();
    izlenenVaris();
  } else {
    const kt_ = kt || o.t,
      b0 = CS.taban;
    lastFix = o.ll;
    lastFixT = kt_;
    let sp_ = kt ? 0 : o.sp;
    if (sp_ == null && b0 && kt_ > b0.t + 20000 && pp > b0.p) {
      const v = (pp - b0.p) / ((kt_ - b0.t) / 1000);
      if (v > 1 && v < 40) sp_ = v;
    }
    speed = o.gd ? null : sp_; // giderken kesildi (080 hizAlani): hızı bilinmez, göstergeler "–" yazar
    gorYayin(o, 1);
    if (r_) rotaYeriYaz(r_, 20);
    // al: yayının alındığı an (tahmini ilerleme gönderenin saatinden bağımsız yürür); off: bu telefonun çizgisine uzaklığı, ll ve hiz:
    // aracın konumu ve hızı (632)
    CS.taban = { p: pp, t: kt_, sp: sp_, gd: o.gd ? 1 : 0, al: alT, off: r_ ? r_.off : 0, ll: o.ll, hiz: sp_ };
    if (o.ll) izYaz(); // geçilen yol: yola oturtulmuş yeriyle (100)
  }
  // mola veren araç yürütülmez: "Konaklama" yazarken son hızı göstergede ve haritada sürüyordu (v260)
  if (yolMola()) speed = CS.taban.sp = CS.taban.gd = 0;
  const bit = bitisAn();
  if (bit) izKes(bit); // varıştan sonra gidilen yol intikalin değildir (380)
  const yeni = EV.filter(e => !once.has(olayAdi(e)) && (Array.isArray(o.it) || e.t === 'mx' ? true : itEkle(e)));
  saveProg();
  olayDuyur(yeni, o);
  if (GM.w != null && !gpsAktifOlmali()) gpsDurdur(); // konvoy canlı: haritanın GPS kipi beklenmeden kapanır (280)
  $('gps').className = 'dot izle';
  // yanlışlıkla ya da eski sürümde "tamamlandı" görünen intikal sürüyorsa kart kalkar (370)
  const kart = arsivMi();
  if (
    kart &&
    !varisVar() &&
    (CS.arsivBak ? gzYayinSurer(o) : o.sp > 2 && !kt && Date.now() - alT < 3 * 60000 && CUM[CUM.length - 1] - o.p > yakinM() + 500)
  )
    arsivKaldir();
  // öbür yöne ya da başka güzergaha geçildi (biten intikalin kartı kalkar); ekrandan kalkmış güzergahla konvoy yola çıktı (155)
  else if ((!kart && document.body.classList.contains('arsiv')) || (CS.eskiRota && !gzEskiMi())) arsivUygula();
  CS.arsivBak = 0;
  render(false);
  izleGit();
  kmtYaz();
  $('alt').textContent =
    ($('alt').textContent.split(' · ')[0] || '') + (o.va ? ' · Varış ~' + saatGun(o.va) : '') + ' · Canlı: ' + hm(lastFixT);
}
// "Uzaktan izle" düğmesinin yazısı ve görünümü
function izleDugmeYaz(acik) {
  const b = $('bIzle');
  yaz(b.querySelector('span'), acik ? 'İzlemeden çık' : 'Uzaktan izle');
  sinifYaz(b, 'on', acik);
  b.setAttribute('aria-pressed', acik ? 'true' : 'false');
  anaYolYaz(); // ana ekranın ilk düğmesi izlerken "İzlemeyi bırak" olur (560)
}
// Komutan (uzaktan izleme) kipini açar: kanal 6 sn'de bir okunur, ntfy'den anlık iletiler dinlenir
function izlemeBaslat(sessiz) {
  if (PAYSIZ) return sessiz ? undefined : kapaliUyar('Konvoyu izlemek');
  if (CFG && CFG.c && !hesapVar()) {
    if (!iosKurulum()) hesapAc(); // iPhone'un tarayıcısı: giriş ana ekrandaki uygulamada yapılır
    return;
  }
  if (!(CFG && CFG.c)) {
    toast('Bu kurulumda uzaktan izleme yok; yeni kurulum linkini kullanın');
    return;
  }
  if (watchId != null) startStop();
  if (!CS.izle) {
    izlemeTemiz(); // 231
    if (!store.get('it_izleAc')) store.set('it_izleAc', Date.now()); // ne zamandır açık (560 konvoyOtoIzle)
  }
  CS.arsivBak = arsivMi(); // biten intikalin kartı, konvoyun yeni yayını gelince kalkar (uzakIsle)
  document.body.classList.add('komutan');
  // ilk yayında harita konvoya gelir (uzakIsle)
  CS.izleIlk = 1;
  if (YT.acik) YT.takip = true;
  else follow = true;
  elle = 0;
  takipYaz();
  gizle($('kmt'), false);
  $('bMenu').before($('bIzle'));
  store.set('it_izle', 1);
  izleDugmeYaz(true);
  sbKonumOku();
  setTimeout(() => {
    /* hesap penceresi zaten açıksa yeniden açılmaz: açmak durum satırını siler (ör. o anda yazılan "Şifre yanlış") */
    if (!store.get('it_hesap') && !pencereAcikMi('ovHesap')) hesapAc();
    izleyenBildir();
  }, 1200);
  // dinleme zaten kurulu (güvenli modda ntfy yok: izleme açıksa kurulu sayılır)
  if (CS.es || (CS.izle && ntfyKapali())) return;
  CS.izle = true;
  gzSilDugme(); // izlerken güzergah silinmez (155)
  kmtYaz();
  $('panel').scrollTop = 0;
  if (!sessiz) toast('Komutan ekranı açık');
  // ntfy'den anlık iletiler (güvenli modda yok: kanal 6 sn'de bir kendi sunucumuzdan okunur)
  if (ntfyKapali()) return;
  fetch(disAdres('bildirim') + (CFG && CFG.c).t + '/json?poll=1&since=12h')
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
      if (satir.length) {
        const m = satir[satir.length - 1];
        await uzakIsle(m.message, (m.time || 0) * 1000);
      }
    })
    .catch(() => {});
  try {
    CS.es = new EventSource(disAdres('bildirim') + (CFG && CFG.c).t + '/sse');
    CS.es.onmessage = ev => {
      try {
        const m = JSON.parse(ev.data);
        if (m.event === 'message') uzakIsle(m.message, (m.time || 0) * 1000);
      } catch (e) {}
    };
  } catch (e) {}
}
/* İzlerken iki yayın arasında konvoyun yerini son hızla tahmin eder (sıradaki noktanın önünde durur); yayın 5 dakikadır
   gelmiyorsa tahmin yapılmaz. Tahmin, yayının bu telefonda alındığı andan yürür (gönderenin saati yanlış olabilir).
   Tahmin, gönderenin geçildi demediği ilk noktayı aşmaz: noktanın "noktadayız" bölgesine girmez; son yayın o bölgedeyse
   noktanın kendisinde durur (v220'de bölgedeki nokta atlanıp tahmin noktayı geçiyor, ekranda "Sıradaki" geride kalıyordu) */
setInterval(() => {
  const b = CS.taban;
  if (!CS.izle || watchId != null || !b || !(b.sp > 1.5) || document.hidden) return;
  // araç güzergahın çizildiği yolda değil: ilerleme uydurulmaz, araç yalnız altındaki yol boyunca en çok 330 m kayar (026)
  if (!rotaYolunda()) {
    const y = YO.on && !haritaOrtulu() && yolYeri();
    if (y) {
      busGit(y.ll, 1800);
      izUcu(y.ll, y.ara);
    }
    return;
  }
  if (lastFix && Date.now() - (lastFixT || 0) < 15000) return;
  const dt = (Date.now() - (b.al || b.t)) / 1000;
  if (dt < 1 || dt > 300) return;
  const Y = yakinM(),
    n = WPD.findIndex((d, k) => k > 0 && st(k) !== 'gec'),
    tavan = n < 0 ? CUM[CUM.length - 1] : b.p > WPD[n] - Y ? WPD[n] - 50 : WPD[n] - Y - 50;
  const yp = Math.min(b.p + b.sp * dt, Math.max(b.p, tavan));
  if (yp > prog) {
    prog = yp;
    lastFix = null;
    render(false);
  }
}, 2000);

// Komutan kartındaki son konum saati ve son not maddesi
function kmtYaz() {
  if (!CS.izle) return;
  const b = CS.taban,
    el = $('kmtSon');
  sinifYaz(el, 'izle-son', true);
  sinifYaz($('kmtMadde'), 'izle-madde', true);
  if (b && b.t) {
    const dk = Math.round((Date.now() - (b.al || b.t)) / 60000),
      uyku = konakUykusu() || gorVaris(), // konaklayan ya da varmış konvoyun telefonları uyur: eski konum uyarı değildir (252, 380)
      durdu = takipDurdu(); // yürüten takibi durdurdu (100)
    yaz(
      el,
      (durdu ? 'Takip durduruldu. ' : '') +
        'Son konum: ' +
        (gunFarki(b.t) ? saatGun(b.t) : 'saat ' + hm(b.t)) +
        (dk < 1 ? ' (az önce)' : uyku ? '' : ' (' + sureYaz(dk * 60000) + ' önce)')
    );
    sinifYaz(el, 'izle-eski', dk >= 15 && !uyku && !durdu);
  } else {
    yaz(el, 'Konvoydan konum bekleniyor…');
    sinifYaz(el, 'izle-eski', false);
  }
  const s = siraliIT().pop(),
    m = $('kmtMadde');
  // ilk madde gelince altındaki liste bir kez iner: o anda dokunan parmak başka satıra basmış sayılmasın (005)
  if (!s !== !m._yz && !document.body.classList.contains('panel-kucuk')) katDegisti(true);
  yaz(m, s ? 'Son madde: ' + s.txt : '');
}
setInterval(() => {
  if (!document.hidden) kmtYaz();
}, 30000);
