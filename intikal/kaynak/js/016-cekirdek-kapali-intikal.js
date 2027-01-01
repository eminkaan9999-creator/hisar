/* ===== Kapalı intikal (v272) =====
   Açıkken bu telefon hiçbir yere bağlanmaz: konum, mesaj, hesap, bildirim, harita ve sürüm isteği çıkmaz. Engeli uygulamanın kendisi değil,
   sayfanın başında kurulan tarayıcı engeli sağlar (sablon.html, it_kapali); telefon uçak modundayken de aynı çalışır.
   Harita, yol tarifi, yer arama, takip, bilgi notu ve rapor telefondaki dosyalarla çalışır (kapaliGetir).
   Uygulama o süre paylaşımsız kurulum gibi davranır: kurulumun paylaşım bölümü (CFG.c) saklı durur (010, KAPALI_C), kaydı bozulmaz
   (000 store.set). Yeni bir özellik yazan ayrıca bir şey yapmaz: istek zaten çıkamaz, paylaşım isteyen iş CFG.c'ye bakar.
   Geçişte uygulama yeniden açılır (tarayıcının engeli ancak açılışta kurulur ya da kalkar); süren intikal kaldığı yerden sürer. */

// Sayfanın başındaki bekçi, kapalıyken uygulamanın kendi dosyalarını buradan ister: yalnız telefonda duran verilir, ağa çıkılmaz
window.kapaliGetir = async u => {
  const a = u.split(/[?#]/)[0],
    k = a.startsWith(TR_TABAN) ? hdAnah(a) : '';
  if (k) {
    const b = await hdIs('readonly', d => d.get(k)).catch(() => null);
    if (b) return new Response(b, { status: 200 });
  }
  const r = window.caches && !a.endsWith('/version.json') && (await caches.match(a, { ignoreSearch: true }).catch(() => null));
  if (r) return r;
  throw new TypeError('Kapalı intikal: dosya telefonda yok');
};
// Uydu görüntüsünün telefonda duran parçası (güzergahın ve bulunulan yerin çevresi kendiliğinden iner); yoksa null
async function uyduParca(u) {
  const m = /\/uydu\?k=i&z=(\d+)&x=(\d+)&y=(\d+)/.exec(u),
    a = m && 'https://hisar.yerel/services/World_Imagery/MapServer/tile/' + m[1] + '/' + m[3] + '/' + m[2];
  return (a && (await hdIs('readonly', d => d.get(hdAnah(a))).catch(() => null))) || null;
}
/* Çizim haritanın işçisi (MapLibre) istekleri kendisi yapar ve ağa çıkamaz: kapalıyken parçalar "kapali://" ile sayfadan istenir (030
   trIstek). Uydu görüntüsünün telefonda duran parçaları da böyle gelir */
const kapaliAdres = u => 'kapali://' + u;
function kapaliHarita() {
  if (!KAPALI || kapaliHarita.kuruldu || !window.maplibregl) return;
  kapaliHarita.kuruldu = true;
  maplibregl.addProtocol('kapali', async i => {
    const u = i.url.slice(9);
    let b;
    if (/\/uydu\?/.test(u)) {
      b = await uyduParca(u);
      if (!b) throw new Error('yok');
    } else {
      const r = await fetch(u);
      if (i.type === 'json') return { data: await r.json() };
      b = await r.arrayBuffer();
    }
    return { data: b };
  });
}
// Telefonun konuşma tanıması: sözü telefonun firması (Apple, Google) yazıya çevirir. Kapalı intikalde mikrofon hiç açılmaz; komut yazılır
const konusmaTanima = () => (KAPALI ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);

// ---- açma ve kapama ----
/* Kapalıya geçmeden telefonda olması gerekenler [adı, indi mi]: Türkiye haritası, yol ağı ve güzergahın ayrıntısı kendiliğinden iner (460).
   "Bilgi güvenliği" ekranı durumu gösterir; eksikse geçiş sorusu söyler, geçiş yine yapılabilir */
function kapaliHazir() {
  const K = store.get('it_trInd') || {},
    rk = store.get('it_trRota') || {},
    n = ((ROUTE && ROUTE.G) || []).length;
  return [
    ['Türkiye haritası', !!K.bitti],
    ['yol tarifinin yolları', yolAgiIndi()],
    ['güzergahın ayrıntılı haritası', !n || String(rk.s || '').endsWith('|' + n + '|' + yon)]
  ];
}
// ac: kapalıya geç / paylaşıma dön. neden: kapalıyken istenen ve bağlantı gerektiren iş (soruda söylenir)
async function kapaliDegis(ac, neden) {
  if (ornekteyse()) return;
  if (kapaliDegis.surer || !!ac === KAPALI) return;
  kapaliDegis.surer = true;
  try {
    const tk = watchId != null,
      pay = !KAPALI && !!(CFG && CFG.c),
      eksik = kapaliHazir()
        .filter(x => !x[1])
        .map(x => x[0])
        .join(', '),
      evet = ac
        ? await onay(
            'Kapalı intikale geçilsin mi?',
            'Uygulama hiçbir yere bağlanmaz: konum, mesaj ve bildirim gitmez, gelmez. Harita, yol tarifi, bilgi notu ve rapor telefonun içinde çalışır.' +
              (pay ? '\n\nKonvoydakiler ve komutanlar sizi göremez, siz de onları göremezsiniz.' : '') +
              (tk ? '\n\nSüren intikalin takibi bu telefonda sürer.' : '') +
              (eksik ? '\n\nTelefona henüz inmedi: ' + eksik + '. Uygulama internette birkaç dakika açık kalırsa kendiliğinden iner.' : ''),
            { evet: 'Kapalıya geç' }
          )
        : await onay(
            neden ? 'Kapalı intikal açık' : 'Paylaşıma dönülsün mü?',
            (neden ? neden + ' için bağlantı gerekir. Paylaşıma dönerseniz konumunuz' : 'Konumunuz') +
              ' ve mesajlarınız yeniden şifrelenerek konvoya ve komutanlara gider.' +
              (tk ? ' Süren intikalde şimdiye kadar gittiğiniz yol da görünür.' : ''),
            { evet: 'Paylaşıma dön' }
          );
    if (!evet) return;
    if (ac) {
      const arac = AR.w != null;
      if (pay) {
        await paylasimBitir(true, 'Kapalı intikale geçiliyor…'); // öbür telefonlar "takip durduruldu" görür
        await Promise.race([bildirimBirak(), new Promise(r => setTimeout(r, 3000))]);
      }
      if (tk) store.set('it_takip', 1); // takip bu telefonda sürer
      if (arac) store.set('it_kapaliArac', 1); // paylaşıma dönülünce araç yeniden katılır
      if (CS.izle) izlemeBit(); // izleme de biter; paylaşıma dönülünce konvoy yeniden kendiliğinden izlenir (560)
    } else if (store.get('it_kapaliArac')) {
      store.del('it_kapaliArac');
      store.set('it_aracAktif', 1);
    }
    store.set('it_kapali', ac ? 1 : 0);
    await kapaliIsci(ac);
    await yenile();
  } finally {
    kapaliDegis.surer = false;
  }
}
/* Hizmet işçisi de ağa çıkmaz (sw.js): çalışıyorsa hemen söylenir, deposuna da yazılır. Uygulama her açılışta yineler, paylaşımdayken de: geçiş
   anında deposu geç yanıt veren telefonda işçi kapalı kalıyor, uyandıkça bütün istekleri geri çeviriyordu */
async function kapaliIsci(ac) {
  try {
    navigator.serviceWorker.controller.postMessage({ tur: 'kapali', v: ac });
  } catch (_) {}
  try {
    await Promise.race([snBildDepo(ac ? 1 : null, 'kapali'), new Promise(r => setTimeout(r, 2000))]);
  } catch (_) {}
}
kapaliIsci(KAPALI);
// Kapalıyken yapılamayan iş istendi: nedeni ve çıkışı tek pencerede. true: kapalı intikal ya da örnek sürüş açık
function kapaliUyar(is) {
  if (!PAYSIZ) return false;
  if (ORNEK) toast('Örnek sürüşte kapalı: ' + is);
  else kapaliDegis(false, is);
  return true;
}
