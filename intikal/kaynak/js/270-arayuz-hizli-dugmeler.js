// ===== Harita üstü hızlı düğmeler (katman, ortala, yolda bildir) ve "Yolda bildir" penceresi (#ovBildir) =====
// Yolda bildir iki adımlıdır: önce durum seçilir, sonra "Bildir" ile gönderilir (yanlış dokunuşla konvoya bildirim gitmesin).
// Asistanın programla yaptığı tıklama (isTrusted değil) ve yoldaBildir(etiket) doğrudan gönderir. Bağlantı yoksa bildirim
// sıraya alınır (it_bdQ) ve bağlantı gelince kendiliğinden gönderilir. Giden metnin biçimi değişmez (630 bu biçimi okur).

// Bildirim türleri: [mesajdaki simge, ad]; sıra numarası penceredeki satırların data-no değeridir
const BD_TUR = [
  ['🎯', 'Kontrol noktasına vardık'],
  ['🪖', 'Personel sayımı tamam'],
  ['🛡️', 'Emniyet tedbiri alındı'],
  ['🚛', 'Araç geride kaldı'],
  ['🔧', 'Araç arızası'],
  ['🚑', 'Sağlık desteği gerekli'],
  ['📡', 'Haberleşme zayıf'],
  ['⛽', 'Yakıt ikmali'],
  ['☕', 'Mola veriyoruz'],
  ['🚦', 'Trafik yoğun'],
  ['💥', 'Kaza var'],
  ['🚧', 'Yol çalışması'],
  ['⛔', 'Yol kapalı'],
  ['👮', 'Jandarma/polis kontrolü'],
  ['🌫️', 'Görüş kötü'],
  ['🧊', 'Yol buzlu'],
  ['🐑', 'Yolda hayvan'],
  ['✅', 'Sorun yok, devam'],
  ['📸', 'Radar var']
];
// sec: seçili tür · oturum: pencerenin kaçıncı açılışı · aralik/sonrakiT: sıradakileri yeniden deneme beklemesi
const BD = { sec: -1, gonderiyor: false, oturum: 0, aralik: 0, sonrakiT: 0 };
// Ortala düğmesi: "Araca dön" ile aynı iş (280, intikal yokken telefonun konumuna götürecek biçimde sarar)
function ortala() {
  const b = $('bOrtala');
  if (b) b.click();
  else
    try {
      follow = true;
      navOrtala(lastFix || pointAt(prog));
    } catch (_) {}
}
// Yolda bildir penceresini açar (seçim sıfırlanır; hesap yoksa giriş çağrısı görünür)
function bildirAc() {
  if (kapaliUyar('Yolda bildir')) return;
  BD.sec = -1;
  BD.oturum++;
  bdSecimCiz();
  bdDurumCiz();
  pencereAc('ovBildir');
  yerBasaAl('ovBildir');
}
// aria-pressed yalnız değişince yazılır
function bdBasili(b, on) {
  const v = on ? 'true' : 'false';
  if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v);
}
// Seçimi simgelere (.secili, aria-pressed), başlığa ve "Bildir" düğmesine yansıtır
function bdSecimCiz() {
  $('bdIzgara')
    .querySelectorAll('button[data-no]')
    .forEach(b => {
      const on = +b.dataset.no === BD.sec;
      sinifYaz(b, 'secili', on);
      bdBasili(b, on);
    });
  $('bdGonder').disabled = BD.sec < 0 || BD.gonderiyor;
  if (hesapVar()) yaz($('bdSecilen'), BD.sec >= 0 ? 'Seçilen: ' + BD_TUR[BD.sec][1] : 'Durumu seçin, sonra Bildir’e dokunun');
}
// Hesap ve bekleyen bildirim durumları
function bdDurumCiz() {
  const h = hesapVar();
  gizle($('bdHesap'), h);
  gizle($('bdIzgara'), !h);
  gizle($('bdAlt'), !h);
  if (!h) yaz($('bdSecilen'), 'Bildirim için giriş gerekli');
  const Q = bdBenim().filter(q => Date.now() - q.t <= 6 * 3600e3);
  gizle($('bdBekleyen'), !Q.length);
  yaz($('bdBekSayi'), Q.length + ' bildirim gönderilmeyi bekliyor.');
}
// Pencereye dokunuş: tür seçimi (asistanın programla tıklaması doğrudan gönderir), giriş, sıradakileri şimdi gönderme
function bdTikla(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.is === 'giris') {
    pencereKapat('ovBildir');
    hesapAc();
    return;
  }
  if (b.dataset.is === 'kuyruk') {
    bdKuyrukGonder(true);
    return;
  }
  if (b.dataset.no == null || !b.closest('#bdIzgara')) return;
  const no = +b.dataset.no;
  if (!e.isTrusted) {
    bdGonder(no, true);
    return;
  }
  if (BD.gonderiyor) return;
  BD.sec = no;
  bdSecimCiz();
}
/* Bildirenin kendi yeri, yalnız tazeyse (2 dk; yoksa null): telefon kilitliyken kalan eski konum haritada "az önce" görünüyor, güzergahtan
   uzaktaki telefon "YKN-1 noktasına 4 km kala" yazıyordu (v259) */
function bdYer() {
  try {
    return kbKonum() || (GM.ll && Date.now() - GM.t < 120000 && GM.ll) || null;
  } catch (_) {
    return null;
  }
}
// Bildirenin adı: konvoy aracının ya da katılan aracın plakası, değilse kişi
function bdKim() {
  try {
    return (watchId != null || AR.w != null ? kendiPlaka() : adDuzelt((kimBilgi() || {}).ad)) || '';
  } catch (_) {
    return '';
  }
}
// Giden metin: simge, TÜR – bildiren · saat, sıradaki noktaya uzaklık, konum (630 bu biçimi okur). bz: bildirenin yeri (yoksa yazılmaz)
function bdMetin(x, bz) {
  let yer = '';
  try {
    const r = bz ? projeKonvoy(bz) : null,
      n = r && r.off < 5000 ? WPD.findIndex(w => w > r.d + 200) : -1;
    if (n >= 0) yer = ' · ' + kod(n) + ' ' + ad(n) + ' noktasına ' + Math.max(0, Math.round((WPD[n] - r.d) / 1000)) + ' km kala';
  } catch (_) {}
  const ll = bz ? ' · konum ' + (+bz[0]).toFixed(4) + ', ' + (+bz[1]).toFixed(4) : '',
    pl = bdKim();
  return x[0] + ' ' + x[1].toLocaleUpperCase('tr') + (pl ? ' – ' + pl : '') + ' · saat ' + hm(Date.now()) + yer + ll;
}
// Bildirimi gönderir; bağlantı yoksa ya da 20 sn'de sonuç gelmezse sıraya alır. Gittiyse true döner.
// dogrudan: pencere beklemeden (asistan, yoldaBildir)
async function bdGonder(no, dogrudan) {
  const x = BD_TUR[no];
  if (!x) return false;
  if (!hesapVar()) {
    toast('Bildirim için hesabınızla giriş yapın');
    return false;
  }
  const oturum = BD.oturum,
    b = $('bdGonder');
  const kapat = () => {
    if (!dogrudan && oturum === BD.oturum) pencereKapat('ovBildir');
  };
  const bekle = acik => {
    if (dogrudan) return;
    BD.gonderiyor = acik;
    sinifYaz(b, 'yukleniyor', acik);
    if (acik) b.disabled = true;
    else bdSecimCiz();
  };
  bekle(true);
  // konum izni verilmiş ama taze konum yoksa kısa süre beklenir
  const bz = bdYer() || (store.get('it_konumIzin') ? ((await benimKonum(4000, 100)) || {}).ll : null),
    met = bdMetin(x, bz),
    q = { met, t: Date.now(), id: yeniId(), hc: kimBilgi().c };
  if (navigator.onLine === false) {
    bdKuyruk(met, x[1], q);
    bekle(false);
    kapat();
    return false;
  }
  let bitti = false,
    sirada = false;
  const t1 = setTimeout(() => {
    if (bitti || !pencereAcikMi('ovBildir')) return;
    kapat();
    toast('Bildirim gönderiliyor; bağlantı yavaş');
  }, 8000);
  const t2 = setTimeout(() => {
    if (bitti) return;
    sirada = true;
    bdKuyruk(met, x[1], q);
  }, 20000);
  let ok = false;
  try {
    ok = await msjGonder(met, '', q.id);
  } catch (_) {}
  bitti = true;
  clearTimeout(t1);
  clearTimeout(t2);
  bekle(false);
  if (ok) {
    if (sirada) bdKuyrukSil(q);
    toast('Bildirildi: ' + x[1]);
  } else if (!sirada) bdKuyruk(met, x[1], q);
  kapat();
  return ok;
}
// Bildirimi adıyla gönderir (asistan için): yoldaBildir('Kaza var') → Promise<boolean>
function yoldaBildir(etiket) {
  const e = String(etiket || '');
  const i = e ? BD_TUR.findIndex(x => x[1] === e || x[1].includes(e)) : -1;
  return i < 0 ? Promise.resolve(false) : bdGonder(i, true);
}
// Bağlantı yokken bildirim kaybolmasın: sıraya alınır (en çok 20), bağlantı gelince gönderilir
function bdKuyruk(met, ad_, q) {
  const Q = store.get('it_bdQ') || [];
  Q.push(q || { met, t: Date.now() });
  store.set('it_bdQ', Q.slice(-20));
  toast('“' + ad_ + '” bildirimi sıraya alındı; bağlantı gelince gönderilecek');
  if (pencereAcikMi('ovBildir')) bdDurumCiz();
}
// Bu hesabın sıradaki bildirimleri: telefondan çıkan kişininkiler yeni girenin adıyla gitmez (hc; eski kayıtta yok)
function bdBenim() {
  const c = kimBilgi().c;
  return (store.get('it_bdQ') || []).filter(q => q && (!q.hc || q.hc === c));
}
// Geç de olsa gönderilen bildirimin sıradaki kopyasını siler
function bdKuyrukSil(q) {
  const Q = store.get('it_bdQ') || [];
  const k = Q.filter(y => !(y && y.t === q.t && y.met === q.met));
  if (k.length !== Q.length) store.set('it_bdQ', k);
}
// Sıradaki bildirimleri gönderir (1 dk'dan eskiler "gecikmeli" işaretli; 6 saatten eskiler atılır). Gönderilemeyen olursa
// gerisi denenmez ve yeniden deneme aralığı ikiye katlanır (en çok 5 dk). Gönderim sırasında sıraya eklenenler korunur.
// hemen: "Şimdi dene" (aralık beklenmez; telefon bağlantısızsa denenmez; gönderildi/gönderilemedi kişiye söylenir)
async function bdKuyrukGonder(hemen) {
  if (bdKuyrukGonder.yuk || (!hemen && Date.now() < BD.sonrakiT)) return;
  const Q = bdBenim();
  if (!Q.length || !hesapVar()) return;
  if (hemen && navigator.onLine === false) {
    toast('Bağlantı yok; bildirimler bağlantı gelince gönderilecek');
    return;
  }
  bdKuyrukGonder.yuk = 1;
  const sil = new Set(),
    key = q => q.t + '|' + q.met;
  let giden = 0,
    gec = 0,
    hata = false;
  try {
    for (const q of Q) {
      if (Date.now() - q.t > 6 * 3600e3) {
        sil.add(key(q));
        gec++;
        continue;
      }
      let ok = false;
      try {
        ok = await msjGonder(q.met + (Date.now() - q.t > 60000 ? ' (gecikmeli iletildi)' : ''), '', q.id);
      } catch (_) {}
      if (!ok) {
        hata = true;
        break;
      }
      sil.add(key(q));
      giden++;
    }
    const kalan = (store.get('it_bdQ') || []).filter(q => q && !sil.has(key(q)));
    store.set('it_bdQ', kalan);
    if (hata) {
      BD.aralik = Math.min(300000, (BD.aralik || 10000) * 2);
      BD.sonrakiT = Date.now() + BD.aralik;
    } else {
      BD.aralik = 0;
      BD.sonrakiT = 0;
    }
    if (gec) toast(gec + ' bildirim 6 saatten uzun süre bağlantı olmadığı için gönderilmedi');
    else if (giden && !bdBenim().length) toast('Bekleyen bildirimler gönderildi');
    else if (hata && hemen) toast('Gönderilemedi; bağlantı gelince yeniden denenecek'); // "Şimdi dene" sessiz kalmasın
  } finally {
    bdKuyrukGonder.yuk = 0;
    if (pencereAcikMi('ovBildir')) bdDurumCiz();
  }
}
setInterval(() => {
  if (!document.hidden && navigator.onLine !== false) bdKuyrukGonder();
}, 20000);
window.addEventListener('online', () => {
  BD.sonrakiT = 0;
  setTimeout(bdKuyrukGonder, 1500);
});
