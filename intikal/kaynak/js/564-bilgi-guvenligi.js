// ===== Bilgi güvenliği (v272) =====
/* "Bilgi güvenliği" penceresi komutana gösterilecek ekrandır: telefonun bu açılışta nereye bağlandığı sayılarak yazar (sayfanın başındaki BEKCI
   ile tarayıcının kendi kaydı), neyin nerede durduğu söylenir. Ölçülmeyen ya da doğru olmayan hiçbir şey yazılmaz.
   Kapalı intikalin (016) ekranları da buradadır: ana ekranda ve yolda "Kapalı" kutusu, o süre çalışamayan satırların gizlenmesi. */

// Örnek sürüşte konvoyun örnek araçları (399) vardır: konvoy ekranları ve soruları açıktır
const ornekYok = x => !ORNEK || !['bHm', 'bKonvoyIzle', 'bKd', 'konvoyNerede', 'aracNerede', 'geride'].includes(x);
// Kapalı intikalde ve örnek sürüşte çalışamayan satırlar: bağlantı ister (560 menuKurallar gizler)
const KAPALI_YOK = [
  'bGorev',
  'bAracKatil',
  'bHm',
  'bHz',
  'bAracDavet',
  'bCanli',
  'bKonumBildir',
  'bKonvoyIzle',
  'bKd',
  'bForm',
  'bIzl',
  'bYon',
  'bProfil',
  'bBildM',
  'bYolBildir',
  'bGuncel'
].filter(ornekYok);
// Sesle istenince de yapılamayan işler (780 asistanYap) ve söylenen
const KAPALI_IS = ['mesaj', 'kisiMesaj', 'sesliMesaj', 'mesajOku', 'bildir', 'konumGonder', 'konvoyNerede', 'aracNerede', 'geride'].filter(
  ornekYok
);
const KAPALI_SOZ = 'Kapalı intikal açık; uygulama hiçbir yere bağlanmıyor. Paylaşıma dönmek için “kapalı intikali kapat” deyin.';
const ORNEK_SOZ = 'Örnek sürüş açık; başka telefonlara bir şey gitmez, gelmez. Bitirmek için üstteki “Bitir”e basın.';
// Ana ekrandaki ve yoldaki kutular: "Konvoy" yerine "Kapalı" (örnek sürüşte Konvoy durur), "Mesajlar" yerine "Rapor"; "Yolda bildir" düğmesi yok
function kapaliEkran() {
  document.querySelectorAll('.kp-is').forEach(b => gizle(b, !(KAPALI || (ORNEK && b.id === 'anaRapor'))));
  if (!PAYSIZ) return;
  [ORNEK ? 'anaKapali' : 'anaIzle', 'anMesaj', 'fBildir'].forEach(id => gizle($(id), true));
  $('anaKapali').onclick = $('kapaliCip').onclick = guvenlikAc;
  $('anaRapor').onclick = () => $('bRapor').click();
}

// ---- nereye bağlanıldı ----
// Bağlanılan yerin okunur adı ve ne için bağlanıldığı
function gvYer(h) {
  const bizim = /(^|\.)hisar2024\.com$/.test(h);
  if (h === location.host)
    return bizim
      ? ['Sizin sunucunuz', SN.kendi ? 'Uygulama, harita dosyaları ve şifreli kayıtlar' : 'Uygulama ve harita dosyaları']
      : ['Uygulamanın sitesi', 'Uygulama ve harita dosyaları'];
  if (bizim)
    return ['Sizin sunucunuz', SN.kendi ? 'Şifreli konum, mesaj ve hesap kayıtları' : 'Kayıtlar oraya taşınacak; açıldı mı diye bakılır'];
  if (SB.endsWith('//' + h)) return ['Eski veri sunucusu', 'Supabase firması; kendi sunucunuz açılınca kendiliğinden bırakılır'];
  if (h === 'raw.githubusercontent.com') return ['Ses deposu', 'Uygulamanın doğal sesi, bir kez iner'];
  return [h, ''];
}
// Bu açılışta bağlanılan yerler, en çok bağlanılan başta: [[adres, sayı]]
function gvBaglanti() {
  const D = Object.assign({}, window.BEKCI.giden);
  if (!KAPALI)
    performance.getEntriesByType('resource').forEach(x => {
      // sayfanın kendi istekleri bekçide sayılır; resim, betik ve yazı tiplerini tarayıcı kendisi ister
      if (/^(fetch|xmlhttprequest|beacon)$/.test(x.initiatorType) || !/^https?:/.test(x.name)) return;
      const h = x.name.split('/')[2];
      D[h] = (D[h] || 0) + 1;
    });
  return Object.entries(D).sort((a, b) => b[1] - a[1]);
}
const gvSatir = (simge, ad, alt, son) =>
  '<div class="satir sikisik"><span class="satir-ik">' +
  ik(simge) +
  '</span><span class="satir-govde"><span class="satir-ad">' +
  ad +
  '</span><span class="satir-alt">' +
  alt +
  '</span></span>' +
  (son ? '<span class="etiket">' + son + '</span>' : '') +
  '</div>';
function guvenlikYaz() {
  const pay = !!(CFG && CFG.c),
    B = gvBaglanti(),
    eksik = kapaliHazir()
      .filter(x => !x[1])
      .map(x => x[0]),
    engel = Object.values(window.BEKCI.engel).reduce((a, b) => a + b, 0),
    durum = ORNEK
      ? [
          'Örnek sürüş açık',
          'Başka telefonlara bir şey gitmez, gelmez',
          'Konum örnektir, telefonunki okunmaz. Gerçek kayıtlara dokunulmaz; bitince uygulama bıraktığınız gibi açılır.'
        ]
      : KAPALI
        ? [
            'Kapalı intikal açık',
            'Uygulama hiçbir yere bağlanmıyor',
            'Harita, yol tarifi, yer arama, bilgi notu ve rapor telefonun içinde çalışır.'
          ]
        : [
            'Kapalı intikal',
            'Uygulama hiçbir yere bağlanmaz',
            'Konum, mesaj ve bildirim gitmez, gelmez. Harita, yol tarifi, bilgi notu ve rapor çalışmaya devam eder.'
          ],
    sunucu = !pay
      ? ''
      : SN.kendi
        ? gvSatir(
            'kilit',
            'Sunucu',
            'Konum, mesaj ve hesaplar kendi sunucunuzda (hisar2024.com) durur. Sunucu konumun ve mesajın içini açamaz; ad, rütbe ve görevi okur.'
          )
        : gvSatir(
            'kilit',
            'Sunucu',
            'Konum ve mesajlar şimdilik eski sunucuda (Supabase firması) şifreli; ad, rütbe ve görev açık durur. Kendi sunucunuz açılınca telefon kendiliğinden oraya geçer.'
          );
  htmlYaz(
    pencereKur('ovGuvenlik').querySelector('.p-govde'),
    '<div class="yigin"><div class="kart' +
      (KAPALI ? ' olumlu' : '') +
      '"><div class="yigin"><div class="kart-bas"><span class="satir-ik' +
      (KAPALI ? ' olumlu' : '') +
      '">' +
      ik('kilit') +
      '</span><h3 class="kart-ad">' +
      durum[0] +
      '<small>' +
      durum[1] +
      '</small></h3></div><p class="aciklama">' +
      durum[2] +
      '</p>' +
      (ORNEK
        ? ''
        : '<button type="button" class="dugme ana tam" data-is="kapali">' +
          (KAPALI ? 'Paylaşıma dön' : 'Kapalı intikale geç') +
          '</button>') +
      '</div></div>' +
      '<section><h3 class="bolum-bas">Bu açılışta bağlanılan yerler</h3><div class="yigin dar"><div class="liste">' +
      (B.length
        ? B.map(([h, n]) => {
            const [ad, alt] = gvYer(h);
            return gvSatir(/sunucu/i.test(ad) ? 'kilit' : 'dis-baglanti', esc(ad), esc(alt || h), n + ' istek');
          }).join('')
        : gvSatir('onay-daire', 'Hiçbir yer', 'Uygulamanın her bağlantısını tarayıcının kendi engeli keser', '0 istek')) +
      (engel ? gvSatir('yasak', 'Engellenen deneme', 'Bağlantı kurulmadan kesildi', String(engel)) : '') +
      '</div>' +
      (KAPALI || !GUV
        ? ''
        : '<p class="dipnot">Başka bir yere bağlanmayı tarayıcının kendi engeli keser. Harita, arama ve hava firmalarına istek çıkmaz.</p>') +
      '</div></section>' +
      '<section><h3 class="bolum-bas">Ne nerede durur</h3><div class="liste">' +
      gvSatir(
        'harita',
        'Harita ve yol tarifi',
        'Telefonun içinde çalışır, yer arama da. Aradığınız yer ' +
          (KAPALI ? 've güzergahınız dışarı çıkmaz.' : 'hiçbir yere gönderilmez.') +
          (eksik.length ? ' İnmesi beklenen: ' + eksik.join(', ') + '.' : ''),
        eksik.length ? '' : 'Telefonda'
      ) +
      (pay
        ? gvSatir(
            'konum',
            'Konum, mesaj, güzergah',
            'Telefondan çıkmadan şifrelenir.' + (SN.kendi ? ' Yalnız konvoydakiler ve izleyen komutanlar açar.' : '')
          )
        : KAPALI
          ? gvSatir('konum', 'Konum ve güzergah', 'Yalnız bu telefonda durur.')
          : '') +
      sunucu +
      (pay && hesaplaGirer()
        ? gvSatir(
            'baglanti',
            'Davet ve izleme linki',
            'İçinde anahtar yoktur: açan kendi hesabıyla girer, onaylı değilse hiçbir şey görmez.'
          )
        : '') +
      (pay && SN.kendi ? gvSatir('zil', 'Bildirimler', 'Metni telefonda şifrelenir; taşıyan firma okuyamaz.') : '') +
      gvSatir('belge', 'Bilgi notu ve rapor', 'Telefonda hazırlanır; kime gideceğini siz seçersiniz.') +
      gvSatir(
        'mikrofon',
        'Sesli komut',
        KAPALI
          ? 'Mikrofon açılmaz; komutu yazarak verirsiniz.'
          : 'Konuşmayı telefonun kendi tanıyıcısı yazıya çevirir (Apple, Google). Kapalı intikalde mikrofon açılmaz.'
      ) +
      '</div></section>' +
      (KAPALI
        ? '<section><h3 class="bolum-bas">Uçak modu</h3><p class="aciklama">Telefonun kendi bağlantılarını da kesmek için uçak modunu açın. Yeriniz uydulardan alınır; harita ve yol tarifi çalışmaya devam eder. Uçak modu kapalıyken tarayıcı, uygulamanın yeni sürümü var mı diye kendisi bakabilir; bu istekte konum ya da bilgi yoktur.</p></section>'
        : '') +
      (ORNEK
        ? ''
        : '<section><h3 class="bolum-bas">Telefon el değiştirirse</h3><div class="yigin dar"><p class="aciklama">' +
          (pay
            ? 'Kaybolan telefonun hesabından onayı kaldırın: o telefondaki bilgiler ilk bağlantısında silinir.'
            : 'Telefonu başkasına vermeden önce içindeki bilgileri silin.') +
          '</p><button type="button" class="dugme sessiz tehlike tam" data-is="sil">Bu telefondaki bilgileri sil</button></div></section>') +
      '</div>'
  );
}
function guvenlikAc() {
  const ov = pencereKur('ovGuvenlik', { tur: 'tam', baslik: 'Bilgi güvenliği' });
  if (!ov._gv) {
    ov._gv = 1;
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-is]');
      if (!b) return;
      if (b.dataset.is === 'kapali') kapaliDegis(!KAPALI);
      else telefonSil();
    });
  }
  guvenlikYaz();
  pencereAc(ov);
  clearInterval(ov._t);
  ov._t = setInterval(() => (pencereAcikMi(ov) ? guvenlikYaz() : clearInterval(ov._t)), 3000);
}

// ---- telefondaki bilgilerin silinmesi ----
/* Telefondaki kayıtlar: hesap, kurulum (grup anahtarı), güzergah, ilerleme, bilgi notları ve kişi numaraları. Duranlar görünüm ve ses
   tercihleri ile bütün Türkiye'nin haritasıdır (nereye gidildiğini söylemez). Yeni bir "it_" kaydı kendiliğinden silinenler arasındadır;
   durması gereken buraya eklenir. Aynı adresteki öbür uygulamaların kayıtlarına dokunulmaz. 010 da çağırır (uygulama yüklenmeden) */
function yerelTemizle() {
  const KALAN =
    /^it_(temizle|linkYok|tema|temaSon|altlik|altlikElle|gunduz|gg|3b|izgara|kucuk|kure|yaka|ses|sesKur|sesTur|sesHiz|sesAra|sesAdi|sesEski|sesRtf|sesOto156|konusmaHiz|yonT|yonYukari|cizim|vkGeri|vkSorun|vkGoc|trInd|trIndir|trYer|trSil242|yolAg|yabSil256|eskiSil224|yolSil261|depoTam|otoIndir|konumIzin|konumOn|srYok|sunucu)$/;
  try {
    Object.keys(localStorage).forEach(k => k.startsWith('it_') && !KALAN.test(k) && localStorage.removeItem(k));
    Object.keys(sessionStorage).forEach(k => k.startsWith('it_') && k !== 'it_red' && sessionStorage.removeItem(k));
  } catch (_) {}
}
/* Telefonun veri depoları: geçmiş intikaller, mesajlar, bildirim anahtarı ve haritanın yalnız güzergahın ve gezilen yerin çevresinde inen
   ayrıntısı (11. kademeden sonrası, uydu parçaları, yer listesinin bölgeleri: onlar da nereye gidildiğini söyler) */
async function telefonDepoTemizle() {
  // her iş en çok 4 saniye beklenir; true: bitti
  const sureli = (p, tamam) =>
      Promise.race([
        Promise.resolve(p).then(
          x => !tamam || tamam(x),
          () => false
        ),
        new Promise(r => setTimeout(r, 4000, false))
      ]),
    bos = x => x === 0;
  const L = await Promise.all([
    sureli(bildirimBirak()),
    sureli(snBildDepo(null)),
    sureli(kapaliIsci(false)), // boşalan telefon giriş ekranıyla açılır: kapalı intikal de biter
    sureli(caches.delete(FORM_ONB)), // yarım kalan formların fotoğrafları (650, 670)
    sureli(
      gcSirada(() => gcIs('readwrite', (k, l) => (k.clear(), l.clear(), l.count())).then(n => (gcIs.son = n))).then(() => gcIs.son),
      n => n === null // tanımsız: depo yanıt vermedi (205)
    ),
    ...['satir', 'kuyruk'].map(d =>
      sureli(
        depoIs(d, 'readwrite', s => (s.clear(), s.count())),
        bos
      )
    ),
    sureli(
      hdIs('readwrite', d => {
        const sil = a => d.delete(IDBKeyRange.bound(a, a + '\uffff'));
        for (let z = 11; z < 20; z++) [z + '/', 'dem/' + z + '/'].forEach(sil);
        sil(YVR.k + 'b/');
        return sil('hisar-');
      })
    )
  ]);
  return L.every(Boolean);
}
/* Telefonu boşaltır; uygulama kurulumsuz açılır. it_temizle: silme yarıda kalırsa (uygulama kapandı) sonraki açılış tamamlar (010, aşağıda).
   red { ad, ne }: giriş ekranı nedenini yazar (180 HS_RED_SOZ); yoksa kişi kendisi sildi ya da çıkış yaptı */
async function telefonTemizle(red) {
  if (telefonTemizle.surer || ornekteyse()) return; // örnekte gerçek depolara dokunulmaz
  telefonTemizle.surer = true;
  document.body.classList.add('siliniyor');
  const iz = store.get('it_kodham'),
    yok = store.get('it_linkYok') || [];
  if (iz) store.set('it_linkYok', yok.concat(izOzet(iz)).slice(-20));
  store.set('it_temizle', 1);
  await telefonDepoTemizle();
  try {
    sessionStorage.setItem('it_red', JSON.stringify(red || { ne: 'cikis' }));
  } catch (_) {}
  await geriBitti();
  yerelTemizle();
  Storage.prototype.setItem = () => {}; // sayfa kapanırken yazılan ilerleme silineni geri getirmesin
  location.replace(location.pathname + '?v=' + Date.now() + '&s=' + SURUM);
}
/* Kurulum sunucudan geri gelir mi: kendi sunucumuzda hesabın yedeği yazılmışsa (015), eski sunucuda birliğin ana kanalıysa. Gelmezse kişi
   bilerek siler: başka telefonu olmayan konvoyun kurulumu bir daha açılamaz */
async function kurulumDonerMi() {
  const c = (CFG && CFG.c) || window.KAPALI_C; // kapalı intikalde saklı duran bölüm (016)
  if (!c) return true;
  if (SN.kendi) return KAPALI ? hesapVar() : snSarTamam();
  return (await kanalTuret(c.k)).kanal === VARS_KANAL;
}
// Kişinin isteğiyle silme (çıkış ya da "Bu telefondaki bilgileri sil"): süren paylaşım biter, telefon boşaltılır
async function telefonBirak(yazi) {
  toast(yazi);
  if (
    !(await kurulumDonerMi()) &&
    !(await onay(
      'Yine de silinsin mi?',
      'Bu kurulum sunucuda yedekli değil: yeniden girmek için kurulum linki gerekir. Konvoyunuzda başka telefon yoksa bir daha açılamaz.',
      { evet: 'Yine de sil', tehlike: true }
    ))
  )
    return;
  await paylasimBitir(true, yazi);
  await telefonTemizle();
}
async function telefonSil() {
  if (ornekteyse()) return;
  const evet = await onay(
    'Bu telefondaki bilgiler silinsin mi?',
    'Güzergah, mesajlar, bilgi notları, geçmiş intikaller ve hesap bu telefondan silinir. Hesabınız durur; adınız ve şifrenizle yeniden girebilirsiniz.',
    { evet: 'Sil', tehlike: true }
  );
  if (evet) await telefonBirak('Siliniyor…');
}
/* Silmeden sonraki ilk açılış: yarım kalan silme tamamlanır, nedeni ya da sonucu yazılır. Telefonun deposu yanıt vermediyse, giriş yapılmadıkça
   yeniden denenir; giriş yapan yeni kişinin kayıtlarına dokunulmaz. Sonraki parçaların adlarını kullanır (650): açılış bitince başlar */
function temizleSur(n) {
  if (!store.get('it_temizle')) return;
  if (hesapVar()) return store.del('it_temizle');
  telefonDepoTemizle().then(t => {
    if (t) store.del('it_temizle');
    else if (n < 20) setTimeout(temizleSur, 15000, n + 1);
  });
}
setTimeout(temizleSur, 0, 0);
try {
  const r = JSON.parse(sessionStorage.getItem('it_red') || 'null');
  sessionStorage.removeItem('it_red');
  if (r && HS_RED_SOZ[r.ne]) {
    HS_RED = String(r.ad || '');
    HS_RED_NE = r.ne;
  } else if (r) setTimeout(() => toast('Bu telefondaki bilgiler silindi', 4000), 900);
} catch (_) {}

menuDurum('bKapali', KAPALI ? true : null);
$('bKapali').onclick = () => kapaliDegis(!KAPALI);
$('bGuvenlik').onclick = guvenlikAc;
kapaliEkran();
