// ===== Arka plan takibi (Traccar Client uygulaması ile) =====
const IZCI_URL = SB + '/functions/v1/izci';
// Bu kurulumun arka plan izleyici kimliği ve okuma anahtarı
async function izciKimlik() {
  const k = await pushKimlik();
  if (!k) return null;
  const id = 'hisar-' + k.jeton.slice(0, 24) + (typeof DENEME !== 'undefined' && DENEME ? '-dn' : '');
  return { id, anahtar: hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))) };
}
const IZ = { son: 0, t: 0, zt: 0 };
// Sunucunun arka plan konumunda ölçtüğü havayı (daha yeniyse) hava kartına alır
function havaSunucu(hv) {
  try {
    if (!hv || !hv.om || typeof hv.om !== 'object' || !R.length) return;
    // sunucunun gönderdiği yalnız bilinen alanlarıyla alınır: sayılar sayıya çevrilir, ad bu telefonun yazısıdır (R3b-15)
    const sayi = v => (v != null && v !== '' && isFinite(+v) ? +v : undefined),
      t = sayi(hv.t),
      lat = sayi(hv.lat),
      lon = sayi(hv.lon),
      om = hv.om;
    if (t == null || lat == null || lon == null) return;
    if (HAVA && HAVA.t >= t) return;
    if (Date.now() - t > 20 * 60000) return;
    const l0 = {
      ad: HAVA && HAVA.l[0] && typeof HAVA.l[0].ad === 'string' ? HAVA.l[0].ad : 'Bulunulan yer',
      c: sayi(om.c),
      t: sayi(om.t),
      y: sayi(om.y) || 0,
      kar: sayi(om.kar) || 0,
      g: sayi(om.g),
      r: sayi(om.r) || 0
    };
    HAVA = { t, ll: [lat, lon], l: [l0].concat(HAVA ? HAVA.l.slice(1) : []) };
    if (hv.met && typeof hv.met === 'object') {
      const ml = Array.isArray(hv.met_ll) ? hv.met_ll.map(sayi) : [];
      MET.m = hv.met;
      MET.t = sayi(hv.met_t) || 0;
      MET.ll = ml.length === 2 && ml[0] != null && ml[1] != null ? ml : [lat, lon];
    }
    havaCiz();
    metarEkle([lat, lon]).catch(() => {});
  } catch (e) {}
}
// Arka plan izleyicisini bu kurulumun kanalına bağlar (sunucu, gelen konumu kanala yazar)
async function izciBagla() {
  if (IZ.bg || (typeof DENEME !== 'undefined' && DENEME)) return;
  IZ.bg = 1;
  try {
    const k = await pushKimlik();
    if (!k) {
      IZ.bg = 0;
      return;
    }
    const r = await fetch(IZCI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bagla: 1, kanal: k.kanal, jeton: k.jeton })
    });
    const o = await r.json();
    if (!o.bagli) IZ.bg = 0;
  } catch (e) {
    IZ.bg = 0;
  }
}
/* Arka plan konumunu okur: iz birleştirilir; takip telefonunun kendi konumu bayatsa konum takibe verilir, izleyen telefonda
   canlı yayın gelmiyorsa konvoyun yeri buradan güncellenir */
async function izciOku() {
  const ac = new AbortController(),
    to = setTimeout(() => ac.abort(), 10000);
  try {
    const z = await izciKimlik();
    if (!z) return;
    const r = await fetch(IZCI_URL + '?oku=' + z.anahtar + '&son=' + (IZ.son || Date.now() - 6 * 3600e3), {
      cache: 'no-store',
      signal: ac.signal
    });
    if (!r.ok) return;
    const j = await r.json();
    if (j.lat != null) izciBagla();
    if (j.hava) havaSunucu(j.hava);
    if (Array.isArray(j.iz) && j.iz.length) {
      // saati ileride (Traccar telefonunun saati yanlış) nokta alınmaz: IZ.son ileri kayıp sonraki noktaları dışarıda bırakmasın
      const yeni = j.iz.filter(p => p[2] > IZ.son && p[2] <= Date.now() + 60000);
      if (yeni.length) {
        izBirlestir(yeni);
        IZ.son = Math.max(...yeni.map(p => p[2]));
      }
    }
    if (j.lat == null) return;
    const t = new Date(j.t).getTime();
    IZ.t = t;
    if ($('izciDur'))
      yaz($('izciDur'), 'Arka plan konumu: saat ' + hm(t) + ' (' + Math.max(0, Math.round((Date.now() - t) / 60000)) + ' dk önce)');
    const izHiz = hizSeyrek(IZH, [j.lat, j.lon], t, j.dogruluk, j.hiz); /* izleyicinin bildirdiği hız, ancak konum da yol aldıysa geçerli */
    const kendiGeride = !lastFixT || t - lastFixT > 30000;
    if (!kendiGeride) return;
    if (watchId != null) {
      /* takibe yalnız zamanı makul konum girer (R3-17): saati ileride ya da 10 dk'dan eski konum, takibin saatini bozar
         (kendi GPS'inin sonraki konumları "geçmişten" gelmiş ve imkânsız sıçrama sayılıp reddedilir); durum satırında görünür */
      if (t > Date.now() + 60000 || Date.now() - t > 10 * 60000) return;
      if (izHiz > 0 && HZT) HZT.gitT = t;
      // onFix şehir içi yedek geçişi (izdenGecisSurekli) de kendisi çağırır
      onFix({ coords: { latitude: j.lat, longitude: j.lon, speed: izHiz, accuracy: j.dogruluk || 30 }, timestamp: t });
    } else if (CS.izle && (!CS.yayinAlT || t - CS.yayinAlT > 30000)) {
      lastFix = [j.lat, j.lon];
      lastFixT = t;
      speed = izHiz;
      const r_ = projeSurekli(lastFix, prog);
      if (r_.off < 40000 && r_.d > prog) prog = r_.d;
      CS.taban = { p: prog, t, sp: izHiz, al: Date.now() };
      RC.cizgi = '';
      render(false);
      kmtYaz();
      const el = $('kmtSon');
      if (el) yaz(el, 'Son konum (arka plan): saat ' + hm(t) + ' (' + Math.max(0, Math.round((Date.now() - t) / 60000)) + ' dk önce)');
    }
  } catch (e) {
  } finally {
    clearTimeout(to);
  }
}
/* Okuma aralığı (R3-09): takip telefonunda kendi konumu tazeyken 5 dk, bayatsa 15 sn; izleyen telefonda canlı yayın geliyorsa
   5 dk, gelmiyorsa arka plan konumu son 10 dakikada geldiyse 15 sn, gelmediyse 60 sn */
function izciAralik() {
  const an = Date.now();
  if (watchId != null) return !lastFixT || an - lastFixT > 30000 ? 15000 : 5 * 60000;
  if (CS.yayinAlT && an - CS.yayinAlT < 90000) return 5 * 60000;
  return IZ.t && an - IZ.t < 10 * 60000 ? 15000 : 60000;
}
// Bir sonraki arka plan konumu okumasını kurar (tek zamanlayıcı; sayfa gizliyken okunmaz)
function izciZamanla(ms) {
  clearTimeout(IZ.zt);
  IZ.zt = setTimeout(async () => {
    if (!document.hidden && (watchId != null || CS.izle)) await izciOku();
    izciZamanla(izciAralik());
  }, ms);
}
izciZamanla(6000);
// takip sürerken başka telefonun devralıp almadığını görmek için kanal okunur
setInterval(() => {
  if (!document.hidden && watchId != null) sbKonumOku();
}, 20000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  izciZamanla(800);
  if (watchId != null || CS.izle) setTimeout(() => havaGetir(Date.now() - havaT > 2 * 60000), 3000);
});
// "Arka plan takibi" penceresini açar: kimlik, sunucu adresi ve Traccar'ı kendiliğinden ayarlayan bağlantı yazılır
async function izciAc() {
  const z = await izciKimlik();
  if (!z) {
    toast('Bu kurulumda arka plan takibi yok; kurulum linkiyle kurulum yapın');
    return;
  }
  yaz($('izId'), z.id);
  yaz($('izUrl'), IZCI_URL);
  $('izOto').href =
    'org.traccar.client://config?url=' +
    encodeURIComponent(IZCI_URL) +
    '&id=' +
    encodeURIComponent(z.id) +
    '&interval=10&distance=50&accuracy=high&buffer=true';
  gizle($('izMagIos'), !KUR_IOS);
  gizle($('izMagAnd'), KUR_IOS);
  pencereAc('ovIzci');
  izciOku();
}
// Metni panoya kopyalar
async function kopya(t) {
  try {
    await navigator.clipboard.writeText(t);
    toast('Kopyalandı');
  } catch (e) {
    toast('Basılı tutup kopyalayın');
  }
}
$('bIzci').onclick = izciAc;
$('izIdK').onclick = () => kopya($('izId').textContent);
$('izUrlK').onclick = () => kopya($('izUrl').textContent);
/* Açılışta hesap denetimi: hesapsız telefonda hesap penceresi BİR KEZ açılır; oturumu düşmüş hesapta bir kez yeniden giriş
   istenir. Açık pencere ya da menü varken açılmaz (hesapAc öbür pencereleri kapatır): kapanınca yeniden bakılır. Kullanıcı hesap
   penceresini kapatırsa yeniden açılmaz; menüdeki hesap satırından açılır (mesaj alanı İstek 5) */
function hesapIlk() {
  clearTimeout(CS.hesapIlkT);
  if (!(CFG && CFG.c)) return;
  const h = store.get('it_hesap'),
    hesapsiz = !h || !h.c;
  if (hesapsiz ? CS.hesapSoruldu : store.get('it_oturum') || CS.oturumSoruldu) return;
  const ck = $('cekmece');
  if (document.querySelector('.ov.open') || (ck && ck.classList.contains('acik'))) {
    CS.hesapIlkT = setTimeout(hesapIlk, 4000);
    return;
  }
  if (hesapsiz) {
    CS.hesapSoruldu = 1;
    hesapAc();
  } else hesapYenidenGiris('Güvenlik güncellemesi: şifrenizi bir kez girip Giriş yap’a basın.');
}
setTimeout(hesapIlk, 1500);
document.addEventListener('pencere:kapandi', () => setTimeout(hesapIlk, 400));
// Komutan (uzaktan izleme) kipini kapatır
function izlemeDurdur() {
  clearInterval(CS.sbPoll);
  document.body.classList.remove('komutan');
  gizle($('kmt'), true);
  $('bMenu').before($('bIzle'));
  if (CS.es) {
    CS.es.close();
    CS.es = null;
  }
  CS.izle = false;
  store.set('it_izle', 0);
  izleDugmeYaz(false);
  if (watchId == null) $('gps').className = 'dot';
}
