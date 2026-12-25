/*
 * Ana sayfa: ekranlar, kamera, poz modeli, canlı sayım, videodan sayma.
 * Grup testinin akışı test-sayfa.js'te, geçmiş ve barajlar gecmis-sayfa.js'te, koşu kosu-sayfa.js'te, grup yerleşimi (kişileri bulma) grup-sayfa.js'te, sonuç kartı ve tekrar
 * izleme kart.js'te, çizimler cizim.js'te. Tek kişide ve telefonda modeller bu iş parçacığında, bilgisayarda grup sayılırken işçilerde (havuz.js) çalışır.
 *
 * Hesap, giriş ve sunucu yoktur. Kamera görüntüsü yalnız bu sayfada, bellekte işlenir; kaydedilmez, hiçbir yere gönderilmez. Poz modeli ve çalışma zamanı (MediaPipe 0.10.35, kullanım
 * ölçümü göndermeyen sürüm) uygulamanın kendi dosyalarıdır (vendor/). Sayfanın güvenlik kuralı başka hiçbir adrese istek yapılmasına izin vermez;
 * sitede tek ayrık yer, seçilirse görüntüsü okunan yerel Wi-Fi kameradır (cams3.js).
 * Cihazda kalanlar (ortam.js, "sayim." anahtarları): tercihler, kamera/elle sayı karşılaştırması, süren test ve geçmiş testler (yelek numarası, yaş grubu, cinsiyet, sonuç). "Eklem kaydını
 * dosya olarak al" yalnız kullanıcı dokununca eklem koordinatlarını (görüntü değil) kullanıcının seçtiği yere verir.
 * Sesli yönlendirme yalnız cihazda kurulu (localService) Türkçe sesle yapılır; yoksa kısa ses tonu kullanılır.
 */
const C = window.SayimCekirdek, Z = window.SayimCizim, K = window.SayimKart, Y = window.SayimYerlesim, { Havuz } = window.SayimHavuz, { Izleyici } = window.SayimIzleyici, W = window.SayimCams3;
const { el, dakika, KAYIT_NOKTA } = K, O = window.SayimOrtam;
const $ = (s, k = document) => k.querySelector(s);
const kok = $('#sayim');
const durumP = $('[data-ks-durum]');
const icerik = $('[data-ks-icerik]');
const MP = 'vendor/mediapipe-0.10.35/', MODEL = 'vendor/pose_landmarker_lite.task';
const GERI_SAYIM = 5;
const HAZIR_SN = 1.5;       // başlangıç konumunda kesintisiz kalınca sayım kendiliğinden başlar
const HAZIR_ONDEN_SN = 5;   // mekikte kamera tam ayak ucundaysa önce uyarılır; kişi duruşunu bu kadar korursa yine başlar
const VIDEO_KARE = 15;      // videodan saniyede işlenen kare
const ISINMA = 1.5;         // videonun bu kadar başı (sn) önce sondan başa izlenir (bkz. isin)
const VIDEO_EN_UZUN = 600;  // sn
const KISI_YOK_SN = 1.0;
const YER_YOK_SN = 3;       // grupta yeri ayrılmış kişi bu kadar görünmezse sayım başlamadan herkes yeniden aranır
const UZAK_SN = 2.5;        // tek kişi bütün görüntüde bu kadar görünmezse (ya da küçük kalırsa) yeri karo karo aranır
const EN_AZ_HIZ = 8;        // kişi başına saniyede en az ölçüm; altında hızlı tekrar kaçabilir
const TELEFON_EN_COK = 4, BILGISAYAR_EN_COK = 20;

/** Söz ya da zaman aşımı; zamanlayıcı her durumda temizlenir. */
function sureli(soz, ms) {
  let z = 0;
  return Promise.race([soz, new Promise((_, red) => { z = setTimeout(() => red(new Error('zaman aşımı')), ms); })]).finally(() => clearTimeout(z));
}


// ── Ekranlar ──
/** ad: [başlık, geri hedefi, geri adı]. Adres çubuğunda yalnız HASHLI olanlar durur; canlı ekranlar sayfa yenilenince açılmaz. */
const EKRAN = { ana: [O.AD, null, ''], serbest: ['Serbest sayım', 'ana', 'Geri'], kur: ['Yeni test', 'ana', 'Geri'], test: ['Test', 'ana', 'Geri'], onay: ['Grup sonucu', 'test', 'Test'],
  dokum: ['Sonuçlar', 'test', 'Test'], gecmis: ['Geçmiş testler', 'ana', 'Geri'], kayitli: ['Test', 'gecmis', 'Geçmiş'], baraj: ['Barajlar', 'ana', 'Geri'], sonuc: ['Sonuç', 'serbest', 'Geri'], sahne: ['Sayım', null, ''], kosu: ['Koşu', null, ''],
  teknik: ['Koşu tekniği', 'ana', 'Geri'], 'teknik-sahne': ['Koşu tekniği', null, ''], 'teknik-sonuc': ['Koşu tekniği', 'teknik', 'Geri'], tahta: ['Skor tahtası', null, ''] };
const TESTLI = ['kur', 'test', 'dokum', 'gecmis', 'kayitli', 'baraj'], HASHLI = ['serbest', 'tahta', 'teknik', ...TESTLI], TAM = ['sahne', 'kosu', 'tahta', 'teknik-sahne'];
let adres = location.href, ekran = 'ana', test = null, gecmis = null, kosu = null, teknik = null, ornek = null, barajDon = 'ana';
function goster(ad, { baslik = null, odak = false } = {}) {
  if (ad === 'baraj' && ekran !== 'baraj') barajDon = ['kur', 'test', 'dokum'].includes(ekran) ? ekran : 'ana'; // barajlardan, açıldığı ekrana dönülür
  ekran = ad; const [b, geri, geriAd] = ad === 'teknik' && teknik?.testten() ? [EKRAN.teknik[0], 'test', 'Test'] : ad === 'baraj' ? [EKRAN.baraj[0], barajDon, 'Geri'] : EKRAN[ad], tam = TAM.includes(ad);
  for (const s of icerik.querySelectorAll('[data-ks-ekran]')) s.hidden = s.dataset.ksEkran !== ad;
  $('[data-ks-bas]').hidden = tam; $('[data-ks-bas]').dataset.ana = ad === 'ana' ? '1' : '0'; document.body.classList.toggle('ks-kilit', tam);
  $('[data-ks-baslik]').textContent = baslik || b; document.title = ad === 'ana' ? O.AD : `${baslik || b} · ${O.AD}`;
  const g = $('[data-ks-geri]'); g.hidden = !geri; g.href = geri && geri !== 'ana' ? '#' + geri : '#'; g.dataset.hedef = geri || ''; $('[data-ks-geri-ad]').textContent = geriAd;
  $('[data-ks-ayar-ac]').hidden = tam; dogrulukYaz();
  if (ad === 'ana') ornek?.basla(); else ornek?.dur();
  if (!tam) scrollTo(0, 0);
  if (odak) $('[data-ks-baslik]').focus({ preventScroll: true });
}
/** Adresli ekrana geçer (telefonda geri hareketi çalışır). */
function git(ad, { degistir = false, odak = true } = {}) {
  const u = location.pathname + location.search + (ad === 'ana' ? '' : '#' + ad);
  if (location.pathname + location.search + location.hash !== u) history[degistir ? 'replaceState' : 'pushState'](null, '', u);
  yonlendir(odak);
}
function yonlendir(odak = false) {
  const h = location.hash.slice(1), ad = HASHLI.includes(h) ? h : 'ana'; adres = location.href;
  if (asama !== 'kapali' || aciliyor) kapat(); // açılmakta olan kamera da bırakılır; geri dönülen ekranın üstüne sahne gelmez
  if (kosu?.surer()) return; // süren koşu ekranda kalır
  teknik?.durdur();
  hataGoster('');
  if (test && TESTLI.includes(ad)) { test.ac(ad, odak); return; }
  if (ad === 'ana') test?.yarimYaz(); if (ad === 'teknik') teknik?.hazirlik();
  goster(ad, { odak });
}

// ── Ayarlar (cihazda; yalnız tercih) ──
const secili = (ad) => icerik.querySelector(`input[name="${ad}"]:checked`)?.value;
const isaretli = (ad) => !!icerik.querySelector(`input[name="${ad}"]`)?.checked;
const aygitS = $('[data-ks-aygit]'), islemS = $('[data-ks-islem]');
function ayarYukle() {
  try {
    const a = O.oku('ayar') || {};
    for (const ad of ['tur', 'sure', 'kamera', 'kisi']) { const i = a[ad] != null && icerik.querySelector(`input[name="${ad}"][value="${CSS.escape(String(a[ad]))}"]`); if (i) i.checked = true; }
    for (const ad of ['iskelet', 'ses', 'titresim', 'konusma', 'oto']) if (typeof a[ad] === 'boolean') icerik.querySelector(`input[name="${ad}"]`).checked = a[ad];
    if (['oto', 'CPU', 'GPU'].includes(a.islem)) islemS.value = a.islem;
  } catch { /* yok */ }
}
function ayarKaydet() {
  O.yaz('ayar', { tur: secili('tur'), sure: Number(secili('sure')), kamera: secili('kamera'), kisi: secili('kisi'), konusma: isaretli('konusma'), oto: isaretli('oto'), iskelet: isaretli('iskelet'), aygit: aygitS.value, islem: islemS.value, ses: isaretli('ses'), titresim: isaretli('titresim') });
}

// ── Model ──
const modelP = $('[data-ks-model]');
const hataP = $('[data-ks-hata]');
const acDugme = $('[data-ks-ac]');
let vision = null, modelVerisi = null, wasm = null, wasmAdresi = null, yukleyici = null, hazirSoz = null;
const modelDurum = (adim, metin) => { modelP.dataset.ksModel = adim; modelP.textContent = $('[data-ks-model-yazi]').textContent = metin; };
const hataGoster = (m) => { hataP.textContent = m; hataP.hidden = !m; if (m) test?.hata(m); };

/** Çalışma zamanı (wasm) gzip'li durur (11 MB → 3,3 MB); tarayıcıda açılır, bellekteki blob adresinden yüklenir. Sunucu dosyayı kendisi açarak (Content-Encoding) gönderirse içerik
 *  zaten wasm'dır. Açılan bayt npm 0.10.35 paketindekiyle aynıdır (yap.py SHA-256 ile doğrular). */
async function wasmHazirla() {
  let b = await O.baytlar(MP + 'wasm/vision_wasm_internal.wasm.gz');
  if (b[0] === 0x1f && b[1] === 0x8b) {
    if (typeof DecompressionStream !== 'function') { const e = new Error('gzip'); e.kod = 'destek'; throw e; }
    b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  if (!(b[0] === 0 && b[1] === 0x61 && b[2] === 0x73 && b[3] === 0x6d)) throw new Error('wasm biçimi');
  wasm = new Blob([b], { type: 'application/wasm' }); return URL.createObjectURL(wasm);
}
async function modelIndir() { let son = 0; return O.baytlar(MODEL, (u) => { const y = Math.floor(u * 100); if (y >= son + 5) { son = y; modelDurum('iniyor', `Sayaç hazırlanıyor: %${y}`); } }); }
function hazirla() {
  return hazirSoz || (hazirSoz = (async () => {
    modelDurum('iniyor', 'Sayaç hazırlanıyor…');
    vision = await import(O.adres(MP + 'vision_bundle.mjs'));
    if (!(await vision.FilesetResolver.isSimdSupported())) {
      const e = new Error('simd'); e.kod = 'destek'; throw e;
    }
    yukleyici = O.adres(MP + 'wasm/vision_wasm_internal.js'); wasmAdresi ||= await wasmHazirla(); modelVerisi ||= await modelIndir();
    // Isınma: çalışma zamanı derlenir ve model açılır; her deneme kendi örneğini yeniden kurar (prototip notu).
    const l = await yeniIsaretleyici();
    l.close();
    window.SayimYelek.hazirla().catch((e) => console.warn('Sayım: yelek okuyucu kurulamadı', e)); // olmazsa numara elle girilir, sayım sürer
    modelDurum('hazir', '');
    acDugme.disabled = false; videoD.disabled = yerD.disabled = false;
  })().catch((e) => {
    hazirSoz = null; O.depoSil(); // saklanan dosya bozulmuş olabilir: sonraki açılışta yeniden iner
    acDugme.disabled = true; videoD.disabled = yerD.disabled = true;
    modelDurum('hata', e && e.kod === 'destek'
      ? 'Bu tarayıcı sayacın gerektirdiği özellikleri desteklemiyor; sayaç bu cihazda çalışmaz.'
      : 'Sayaç yüklenemedi. Bağlantınızı denetleyip sayfayı yeniden açın.');
    throw e;
  }));
}
async function yeniIsaretleyici(poz = 1, delege = 'CPU', kip = 'VIDEO') {
  // FilesetResolver yerine dosya kümesi elle verilir: yükleyici kendi kökenden, wasm bellekteki blob adresinden.
  const fs = { wasmLoaderPath: yukleyici, wasmBinaryPath: wasmAdresi };
  return vision.PoseLandmarker.createFromOptions(fs, {
    baseOptions: { modelAssetBuffer: modelVerisi, delegate: delege }, runningMode: kip, numPoses: poz,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
}
/** Ekran kartı mı işlemci mi? Kendiliğinden seçimde ikisi de o anki görüntüde ölçülür; ekran kartı ancak belirgin hızlıysa seçilir.
 *  Telefonda ve 1–2 kişide ölçülmez (işlemci yeter). */
let delegeKarar = null;
async function delegeSec(kisi) {
  if (islemS.value !== 'oto') return islemS.value;
  if (kisi < 3 || telefon()) return 'CPU';
  if (delegeKarar) return delegeKarar;
  const olc = async (d) => {
    let m = null;
    try { m = await yeniIsaretleyici(1, d); let t = 0; for (let i = 0; i < 4; i++) { const a = performance.now(); m.detectForVideo(video, i * 50 + 1); if (i > 1) t += performance.now() - a; await new Promise((c) => setTimeout(c, 0)); } return t / 2; } catch { return Infinity; } finally { try { m?.close(); } catch { /* yok */ } }
  };
  const cpu = await olc('CPU'), gpu = await sureli(olc('GPU'), 8000).catch(() => Infinity);
  return (delegeKarar = gpu < cpu * 0.75 ? 'GPU' : 'CPU');
}

const telefon = () => matchMedia('(pointer: coarse)').matches;
/** Bu cihazda aynı anda en çok kaç kişi sayılır: telefonda 4, bilgisayarda belleğe göre 10 ya da 20. */
const enCokKisi = () => (telefon() ? TELEFON_EN_COK : !Havuz.isciSayisi() ? 8 : navigator.deviceMemory && navigator.deviceMemory <= 4 ? 10 : BILGISAYAR_EN_COK);

// ── Çok çekirdek: bilgisayarda grup sayılırken modeller işçilerde ──
let havuz = null, havuzKapanis = 0, havuzKusur = 0;
/** Havuz hazır döner; bu cihazda kullanılmıyorsa ya da kurulamıyorsa null (modeller bu iş parçacığında çalışır). */
async function havuzAl() {
  clearTimeout(havuzKapanis); if (telefon() || islemS.value === 'GPU' || havuzKusur > 1 || !Havuz.isciSayisi()) return null; if (havuz && !havuz.bozuk) return havuz;
  let h = null;
  try { h = new Havuz({ adres: O.adres('isci.js'), izleyici: O.parca('izleyici.js'), vision: O.parca(MP + 'vision_bundle.mjs'), yukleyici: O.parca(MP + 'wasm/vision_wasm_internal.js'), wasm: O.BICIM === 'dosya' ? wasm : wasmAdresi, model: modelVerisi, isci: Havuz.isciSayisi() }); await h.kur(); return (havuz = h); } catch (e) { havuzKusur++; console.warn('Sayım: işçiler kurulamadı, tek çekirdekle sürülüyor', e); return null; }
}
/** Sayım bitince havuz bir süre sıcak kalır (sıradaki grup beklemez), sonra belleği bırakılır. */
const havuzBirak = (hemen = false) => { clearTimeout(havuzKapanis); if (!havuz) return; const kapa = () => { havuz?.kapat(); havuz = null; }; if (hemen) kapa(); else havuzKapanis = setTimeout(kapa, 180000); };

/** Kişi başına bir izleyici model (izleyici.js): çoklu kişide her bölme ayrı izlenir. */
async function modelleriKur(kisi) {
  const l = [], d = await delegeSec(kisi);
  try { for (let i = 0; i < kisi; i++) l.push(new Izleyici(await yeniIsaretleyici(1, d))); return l; } catch (e) { modelleriKapat(l); if (d === 'GPU') { delegeKarar = 'CPU'; islemS.value = 'oto'; return modelleriKur(kisi); } throw e; }
}
/** Karedeki herkesi bulan ikinci model; ara sıra çalışır, doğru kişinin izlendiğini denetler (bkz. C.Takip). Kurulamazsa sayım onsuz sürer. */
let arayici = null;
async function arayiciKur(n) {
  if (arayici || (kisiSayisi > 2 && telefon())) return; // telefonda üç, dört model zaten açık: bellek zorlanmasın
  let m = null;
  try { m = await yeniIsaretleyici(4, 'CPU', 'IMAGE'); if (n === nesil) { arayici = m; m = null; } } catch (e) { console.warn('Sayım: kişi arama kurulamadı', e); } finally { if (m) modelleriKapat([m]); }
}
const modelleriKapat = (l) => { for (const m of l) { try { m.close(); } catch { /* yok */ } } };

// ── Kamera ve sayım ──
const sahne = $('[data-ks-sahne]');
const goruntu = $('[data-ks-goruntu]');
const video = $('video', goruntu);
const tuval = $('canvas', goruntu);
const cx = tuval.getContext('2d');
const geriSayimEl = $('[data-ks-geri-sayim]'), geriSayimR = geriSayimEl.firstElementChild;
const birimEl = $('[data-ks-birim]'), grupEl = $('[data-ks-grup]'), sureEl = $('[data-ks-sure]'), sureAd = $('[data-ks-sure-ad]');
const kisiEl = $('[data-ks-kisi]'), isikEl = $('[data-ks-isik]'), kadrajEl = $('[data-ks-kadraj]'), hizEl = $('[data-ks-hiz]'), ipucuEl = $('[data-ks-ipucu]');
const baslaD = $('[data-ks-basla]'), bitirD = $('[data-ks-bitir]'), cevirD = $('[data-ks-cevir]'), kapatD = $('[data-ks-kapat]'), azaltD = $('[data-ks-azalt]');
const videoD = $('[data-ks-video-say]'), videoG = $('[data-ks-video-sec]'), yerD = $('[data-ks-yer-dene]');
const seritEl = $('[data-ks-seritler]'), ilerleB = $('[data-ks-ilerleme]');
const olcum = document.createElement('canvas'); olcum.width = 32; olcum.height = 24;
const olcumCx = olcum.getContext('2d', { willReadFrequently: true });

// nesil: her kapatmada artar. Kamera/model beklenirken kapatma, çevirme, sayfa gizlenmesi olursa geç gelen akış bağlanmaz.
let nesil = 0;
let akis = null, isaretleyiciler = [], takipler = [], hucreler = [], dongu = 0, asama = 'kapali', sayaclar = [], kisiSayisi = 1, yoklama = [], hazirBas = 0, tampon = [], kayit = [], kaynak = 'canli', sonSonuc = null, baslangic = 0, sureSn = 120, sonKisi = 0;
let geriSayimZaman = 0, sonIsik = 0, kareSayisi = 0, kilit = null, sesBaglami = null, sonIpucu = '', sonMetin = '', durduruldu = '', gec = 0, sonKadraj = 0, kadrajSon = '', kadrajMetin = '', kadrajKod = '', sonOzet = [], cizimDurum = [];
/** plan: grup testinde { tur, sure, duzen, grup, seritler: [{ id, no, ad, baraj }], bitti(sonuclar, bilgi), vazgec(), azalt(k) }; serbest sayımda null. */
let plan = null;
/** grup: kişilerin görüntüdeki yerini kendisi bulur (grup-sayfa.js). yol: modeller nerede çalışıyor. yerlesik: bölgeler ayrıldı mı (tek kişide hep). */
let grup = null, yol = 'yerel', yerlesik = true, yelekler = [], yokBas = 0, uzakBas = 0, hazirT = [], otoYer = false, ipucuKilit = 0;
/** secim: serbest sayımda "Kamerayı aç"a (ya da videoya) dokunulduğu andaki seçim. Kamera hazırlanırken ekrandaki seçim değişse de sayım bununla
 *  yapılır. aciliyor: kamera ya da video açılıyor, sahne daha gelmedi; bu sırada geri dönülürse açılış iptal olur. */
let secim = null, aciliyor = false;
/** yerKipi: "Kameranın yerini dene" ile açıldı: sayılmaz, yalnız kameranın yeri ve cihazın hızı denetlenir. { tur, sayi: kaç kişi sayılacak, don: kapanınca dönülecek ekran, hiz } */
let yerKipi = null;
const otoBasla = () => isaretli('oto') && !yerKipi;
const hareket = () => plan?.tur || secim.tur;
const asamaYap = (a) => { asama = a; sahne.dataset.ksAsama = a; tahtaYay(); };
const cip = (e, durum, metin) => { if (e.dataset.durum !== durum || e.textContent !== metin) { e.dataset.durum = durum; e.textContent = metin; } };

function kameraHatasi(e) {
  const ad = e && e.name;
  if (e?.kaynak === W.KIMLIK) return e.message;
  if (ad === 'NotAllowedError' || ad === 'SecurityError') return O.BICIM === 'cerceve' ? 'Kamera burada açılamadı. Sayfayı Safari ya da Chrome\'da açıp kameraya izin verin ya da telefonla video çekip videodan saydırın.' : 'Kamera izni verilmedi. Tarayıcı ya da telefon ayarlarından bu uygulama için kamera iznini açıp yeniden deneyin.';
  if (ad === 'NotFoundError' || ad === 'OverconstrainedError' || ad === 'DevicesNotFoundError') return 'Bu cihazda kullanılabilir kamera bulunamadı.';
  if (ad === 'NotReadableError' || ad === 'AbortError' || ad === 'TrackStartError') return 'Kamera açılamadı; başka bir uygulama kullanıyor olabilir. Onu kapatıp yeniden deneyin.';
  return 'Kamera açılamadı' + (ad ? ` (${ad})` : '') + '.';
}

const IPTAL = Object.freeze({ iptal: true });
/** Beklemeden sonra hâlâ geçerli mi? (aynı nesil ve sayfa görünür) */
const gecerli = (n) => n === nesil && document.visibilityState !== 'hidden';
const durdur = (s) => { if (s) for (const t of s.getTracks()) t.stop(); };

/** Bağlı kameralar (USB, yakalama kartı, sanal kamera). Adlar ancak kamera izni verilince görünür. */
async function aygitlariYaz() {
  try {
    const l = (await navigator.mediaDevices.enumerateDevices()).filter((a) => a.kind === 'videoinput' && a.deviceId);
    let eski = aygitS.value; if (!eski) eski = O.oku('ayar')?.aygit || '';
    aygitS.replaceChildren(new Option('Kendiliğinden (ön / arka seçimi)', ''), ...l.map((a, i) => new Option(a.label || `Kamera ${i + 1}`, a.deviceId)), ...(W.varMi ? [new Option(W.AD, W.KIMLIK)] : []));
    aygitS.value = [...aygitS.options].some((o) => o.value === eski) ? eski : '';
  } catch { /* liste alınamadı; ön/arka seçimi geçerli */ }
  aygitGorunum();
}
const aygitGorunum = () => { $('[data-ks-yon]').hidden = !!aygitS.value; $('[data-ks-cams3]').hidden = aygitS.value !== W.KIMLIK; };
/** Seçili kameranın kısıtı; genis: çok kişi ve koşu için yüksek çözünürlük. */
const kameraKisit = (yon, genis = false) => ({ ...(aygitS.value ? { deviceId: { exact: aygitS.value } } : { facingMode: { ideal: yon } }),
  width: { ideal: genis ? (telefon() ? 1280 : 1920) : 640 }, height: { ideal: genis ? (telefon() ? 720 : 1080) : 480 }, frameRate: { ideal: 30 } });

/** Seçili kameranın akışı: cihazın kamerası ya da Wi-Fi kamera. */
const kameraAl = (kisit) => (aygitS.value === W.KIMLIK ? W.ac() : navigator.mediaDevices.getUserMedia({ audio: false, video: kisit }));

async function kameraAc(yon, n) {
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    throw Object.assign(new Error('Bu tarayıcı bu sayfada kamera erişimi vermiyor (güvenli bağlantı ya da tarayıcı desteği gerekir).'), { hazir: true });
  }
  const yeni = await kameraAl(kameraKisit(yon, !yerlesik || kisiSayisi > 1));
  aygitlariYaz();
  if (!gecerli(n)) { durdur(yeni); throw IPTAL; }
  kameraKapat();
  akis = yeni;
  video.srcObject = akis;
  akis.getVideoTracks()[0]?.addEventListener('ended', () => { if (akis === yeni) kameraKoptu(); });
  await video.play().catch(() => {});
  if (!video.videoWidth) await new Promise((c) => video.addEventListener('loadedmetadata', c, { once: true }));
  if (!gecerli(n) || akis !== yeni) { if (akis === yeni) kameraKapat(); else durdur(yeni); throw IPTAL; }
  tuvalBoyu();
  const ayar = akis.getVideoTracks()[0]?.getSettings?.() || {};
  goruntu.dataset.ayna = !aygitS.value && (ayar.facingMode || yon) === 'user' ? '1' : '0';
  return ayar;
}
function kameraKapat() {
  const a = akis; akis = null; durdur(a); video.srcObject = null;
  if (videoAdres) { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(videoAdres); videoAdres = null; }
}
/** Kablo çıktı ya da başka uygulama kamerayı aldı: sayılanlar kaybolmaz. */
function kameraKoptu() {
  if (asama === 'sayim' || asama === 'geri-sayim') bitirSayim('Kamera bağlantısı kesildiği için sayım durdu.');
  else if (asama === 'onizleme') { ayaraDon(); hataGoster('Kamera bağlantısı kesildi. ' + (aygitS.value === W.KIMLIK ? 'Wi-Fi bağlantısını' : 'Kabloyu') + ' denetleyip kamerayı yeniden açın.'); }
}

/** Sahneyi açar; canlı ve video aynı görünümü kullanır. */
function sahneAc() {
  birimEl.textContent = { sinav: 'Şınav', mekik: 'Mekik', barfiks: 'Barfiks' }[hareket()]; grupEl.textContent = yerKipi ? 'Kameranın yeri' : plan?.grup || (kaynak === 'video' ? 'Video sayılıyor' : '');
  sahne.dataset.yerKipi = yerKipi ? '1' : '0'; baslaD.textContent = yerKipi ? 'Tamam' : 'Başla'; bakisSifirla();
  sureAd.textContent = 'Kalan süre'; ilerleB.value = 0; delete sureEl.dataset.son;
  baslaD.hidden = false; bitirD.hidden = true; cevirD.hidden = !!aygitS.value; kapatD.hidden = false; azaltD.hidden = true;
  kisiEl.dataset.durum = ''; cip(kisiEl, 'bekliyor', 'Kişi aranıyor…'); cip(isikEl, 'bekliyor', 'Işık ölçülüyor…'); isikEl.hidden = kaynak === 'video'; kadrajEl.hidden = hizEl.hidden = true;
  sonIpucu = ''; ipucuYaz('Hazırlanıyor…'); gec = 0; bakHakki = kaynak === 'video' ? VIDEO_BAK : 1; kadrajSon = kadrajMetin = kadrajKod = ''; cizimDurum = [];
  seritKur(); aciliyor = false; acilisYaz(''); goster('sahne');
}
/** Canlı ve video için ortak başlangıç: önceki açılış ya da sayım kapanır, seçim dondurulur. Dönen nesil geçerliyken açılış sürer. */
function acilis(yeniPlan, k, yer = null) {
  hataGoster(''); kapat(); ayarKaydet(); yerKipi = yer && { ...yer, sayi: Math.min(yer.sayi || enCokKisi(), enCokKisi()), hiz: null };
  plan = yeniPlan; kaynak = k; secim = { tur: yer?.tur || (secili('tur') === 'kosu' ? 'sinav' : secili('tur')), sure: Number(secili('sure')) || 120 };
  kisiSayisi = plan ? plan.seritler.length : 1; yerlesik = plan ? kisiSayisi === 1 : !yer?.don && secili('kisi') === '1'; otoYer = !yerlesik; yol = 'yerel'; yelekler = []; ipucuKilit = 0; los = false; losBos = true; sonIsik = -Infinity; grup.dur();
  sayaclar = []; sonOzet = []; kareSayisi = 0; durduruldu = '';
  aciliyor = true; acDugme.disabled = videoD.disabled = yerD.disabled = true; acilisYaz(k === 'video' ? 'Video açılıyor…' : 'Kamera açılıyor…');
  return ++nesil;
}
const acilisYaz = (m) => { if (modelP.dataset.ksModel === 'hazir') $('[data-ks-model-yazi]').textContent = m; };
async function ac(yeniPlan = null, yer = null) {
  const n = acilis(yeniPlan, 'canli', yer); sesHazirla();
  let l = null;
  try {
    await hazirla();
    if (!gecerli(n)) throw IPTAL;
    await kameraAc(secili('kamera'), n);
    if (yerlesik) l = await modelleriKur(1).catch((x) => { throw Object.assign(new Error('Sayaç başlatılamadı; sayfayı yeniden açıp deneyin.'), { hazir: true, neden: x }); });
    else await grupHazirla();
    if (!gecerli(n)) throw IPTAL;
    isaretleyiciler = l || [];
  } catch (e) {
    if (l) modelleriKapat(l);
    if (n !== nesil) return false; // vazgeçildi ya da daha yeni bir açılış başladı: ona dokunulmaz, eski hata gösterilmez
    kapat();
    if (e !== IPTAL) hataGoster(modelP.dataset.ksModel === 'hata' ? modelP.textContent : e && e.hazir ? e.message : kameraHatasi(e));
    return false;
  }
  sureSn = plan?.sure || secim.sure; Z.led(sureEl, dakika(sureSn), 0); sonKisi = performance.now();
  sahneAc(); asamaYap('onizleme'); kilitAl();
  if (yerlesik) {
    onizlemeSifirla(); ipucuYaz(yerKipi ? YER_IPUCU : otoBasla() ? 'Başlangıç konumuna geçin; sayım kendiliğinden başlar.' : 'Konumunuzu alın; hazır olunca "Başla"ya dokunun.');
    donguBaslat(); arayiciKur(n);
  } else yerlestir();
  baslaD.focus({ preventScroll: true });
  return true;
}
const takipKur = (en) => { takipler = hucreler.map((b) => new C.Takip(hareket(), { en: b ? en * b.w / b.h : en, canli: kaynak !== 'video' })); kurtarma = new Y.Kurtarma(hareket(), en); };
/** Bölgeler belli (tek kişide görüntünün tamamı): izleyiciler ve başlangıç konumu yoklaması yeniden kurulur. */
function onizlemeSifirla(bolgeler = [BUTUN]) {
  const en = video.videoWidth / video.videoHeight;
  hucreler = bolgeler; hazirBas = 0; hazirT = []; tampon = []; yokBas = uzakBas = 0; etiketYer = []; bolgeT = []; takipKur(en);
  yoklama = Array.from({ length: kisiSayisi }, () => new C.Sayac(hareket(), { en, siki: true })); yakinlas();
}
/** Uzaktaki tek kişi ekranda da büyütülür: görüntü onun bölgesine yakınlaşır (telefon çevrilince ya da bölge genişleyince yeniden hesaplanır). Görüntünün dışına bakılmaz. */
let yakinKat = 1;
/** Çizim görüntünün boyuna eşitlenir. Yatay görüntü dik telefonda yalnız kendi boyu kadar yer tutar, kalan yer sayılara geçer (sayfa.css). */
function tuvalBoyu() { const w = video.videoWidth, h = video.videoHeight; tuval.width = w; tuval.height = h; goruntu.dataset.yatay = w > h ? '1' : '0'; goruntu.parentElement.style.setProperty('--ks-oran', (w / h || 1).toFixed(4)); }
function yakinlas() {
  yakinKat = 1; const b = yerlesik && kisiSayisi === 1 && hucreler[0] !== BUTUN && hucreler[0], w0 = video.clientWidth, h0 = video.clientHeight, en = video.videoWidth / video.videoHeight; if (!b || !w0 || !h0 || !en) { delete goruntu.dataset.yakin; return; }
  const w = Math.min(w0, h0 * en), h = w / en, s = Math.max(1, Math.min(8, w0 / (b.w * w), h0 / (b.h * h))), kay = (orta, uzun, kutu) => { const pay = Math.max(0, (uzun * s - kutu) / 2); return Math.max(-pay, Math.min(pay, (0.5 - orta) * uzun * s)); };
  goruntu.style.setProperty('--ks-yk', s.toFixed(3)); goruntu.style.setProperty('--ks-yx', `${((goruntu.dataset.ayna === '1' ? -1 : 1) * kay(b.x + b.w / 2, w, w0)).toFixed(1)}px`); goruntu.style.setProperty('--ks-yy', `${kay(b.y + b.h / 2, h, h0).toFixed(1)}px`);
  yakinKat = s; goruntu.dataset.yakin = s.toFixed(1).replace('.', ',');
}

// ── Grup: kişilerin yeri kendiliğinden bulunur (grup-sayfa.js) ──
/**
 * Yer denenirken bir kez: bu cihaz bu kadar kişiye yetişir mi? Bulunan kişilerin bölgeleri istenen kişi sayısına çoğaltılır, sayımdaki modellerle art arda ölçülür (sonuç
 * test gününden önce bilinsin). Sonra arama sürer.
 */
async function hizOlc(kisiler) {
  const n = nesil, sayi = yerKipi.sayi, B = grup.bolgeler(kisiler).map((q) => q.bolge).filter(Boolean), sure = []; if (!B.length) return; yerKipi.hiz = { sayi, saniyede: null }; grup.dur(); cx.clearRect(0, 0, tuval.width, tuval.height); ipucuYaz(`${sayi} kişi için hız ölçülüyor…`);
  try {
    kisiSayisi = sayi; hucreler = Array.from({ length: sayi }, (_, i) => B[i % B.length]); takipKur(video.videoWidth / video.videoHeight); if (yol === 'havuz') await havuz.seritler(sayi); else { if (sayi > 2 && telefon()) { modelleriKapat([arayici]); arayici = null; } const m = await modelleriKur(sayi); if (n !== nesil) { modelleriKapat(m); return; } isaretleyiciler = m; }
    for (let i = 0; i < 9 && n === nesil; i++) {
      const a = performance.now(); if (yol === 'havuz') { kareyiDondur(); await Promise.all(hucreler.map((_, j) => havuz.izle(j, kisiResmi(j).resim))); } else { kareKaynagi = video; hucreler.forEach((_, j) => isaretleyiciler[j].kare(hucreResmi(j))); }
      sure.push(performance.now() - a); await new Promise((c) => setTimeout(c, 0));
    }
  } catch (e) { console.warn('Sayım: hız ölçülemedi', e); }
  if (n !== nesil) return; const s = sure.slice(3).sort((x, y) => x - y), ms = s.length ? s[s.length >> 1] + 6 : null; // 6 ms: sayım ve çizim
  if (ms) { const hiz = 1000 / ms, yeter = hiz >= EN_AZ_HIZ, k = Math.max(1, Math.floor(sayi * hiz / EN_AZ_HIZ)); yerKipi.hiz.saniyede = hiz; hizEl.hidden = false; cip(hizEl, yeter ? 'iyi' : 'uyari', yeter ? `${sayi} kişi için hız yeterli (saniyede ${Math.floor(hiz)} ölçüm)` : `${sayi} kişi için hız yetersiz, en çok ${k} kişi sayın`); }
  yerlestir();
}
/** Aramanın modelleri: bilgisayarda işçiler, olmazsa bu iş parçacığındaki tek arayıcı. */
async function grupHazirla() {
  const h = await havuzAl(); yol = 'yerel';
  if (h) try { await h.arayicilar(); yol = 'havuz'; return; } catch (e) { havuzKusur++; console.warn('Sayım: işçilerde arama kurulamadı', e); }
  if (!arayici) arayici = await yeniIsaretleyici(4, 'CPU', 'IMAGE').catch((x) => { throw Object.assign(new Error('Sayaç başlatılamadı; sayfayı yeniden açıp deneyin.'), { hazir: true, neden: x }); });
}
/** Karoların her birinde herkes aranır. l: hedef tuvali alıp karoyu çizen işlevler. */
const araMotoru = {
  async ara(l) {
    if (yol === 'havuz') return havuz.ara(l.map((ciz2) => () => { const c = new OffscreenCanvas(1, 1); ciz2(c); return c.transferToImageBitmap(); }));
    const r = [], n = nesil; for (const ciz2 of l) { if (n !== nesil || !arayici) return r; r.push(arayici.detect(ciz2(hucreTuval)).landmarks); await new Promise((c) => setTimeout(c, 0)); } return r; // karolar arasında ekran ve düğmeler çalışır
  },
};
/** Tek kişide önce bütün görüntüye bakılır. Görünmüyorsa ya da küçük görünüyorsa (uzakta) model onu seçemez: yeri karo karo aranır, sonra bölgesi büyütülerek izlenir. */
const uzakMi = (lm) => { const k = lm && Y.kutu(lm); return !k || Math.max(k[2] - k[0], k[3] - k[1]) < 0.3; };
const grupAyar = () => ({ tur: hareket(), sayi: plan ? plan.seritler.length : secili('kisi') === '1' ? 1 : null, enCok: enCokKisi(), numaralar: plan ? plan.seritler.map((x) => x.no) : null, motor: araMotoru, degisti: grupYaz, hata: grupHata });
/** Kişi aramaya (yeniden) başlar. */
async function yerlestir() {
  dongu++; yerlesik = false; modelleriKapat(isaretleyiciler); isaretleyiciler = []; hucreler = []; takipler = []; sonOzet = []; kisiSayisi = plan ? plan.seritler.length : 0; yakinlas(); seritKur(); goruntu.dataset.yerlesim = '1';
  baslaD.hidden = false; cip(kisiEl, 'bekliyor', 'Kişiler aranıyor…'); ipucuYaz(grupAyar().sayi === 1 ? 'Bütün vücuduyla görüntüye girsin. Yerini uygulama bulur.' : 'Herkes görüntüye girsin. Kişileri uygulama kendisi bulur.'); isigaBak(performance.now()); if (!plan) bulunanYaz(0, 0);
  if (yol !== 'havuz' && !arayici) { const n = nesil; try { await grupHazirla(); } catch (e) { if (n === nesil) { ayaraDon(); hataGoster(e.message); } return; } if (n !== nesil) return; } // telefonda grup izlenirken arayıcı kapatılmıştı
  grup.basla(grupAyar());
}
/** Serbest sayımda, yerler ayrılmadan önce: kaç kişi bulundu, kaçı hazır. */
function bulunanYaz(n, hazir) {
  let li = seritEl.querySelector('.ks-bulunan'); if (!li) { li = el('li', null, 'ks-bulunan'); li.append(el('output', '0'), el('div')); li.lastChild.append(el('b', ''), el('small', '')); seritEl.dataset.n = '0'; seritEl.dataset.boy = 'az'; seritEl.replaceChildren(li); }
  const yaz = (e, m) => { if (e.textContent !== m) e.textContent = m; }; Z.led(li.firstChild, n); yaz(li.querySelector('b'), 'kişi bulundu'); yaz(li.querySelector('small'), n ? `${hazir} kişi hazır` : 'Arama sürüyor');
}
/** Arama her turda durumu bildirir. */
function grupYaz(k) {
  if (yerlesik) return; const simdi = performance.now(), K = k.kisiler.length, sayi = plan ? plan.seritler.length : 0, oto = otoBasla(); isigaBak(simdi); if (kaynak === 'video') return;
  bakisBak(k.kisiler.map((q) => q.z?.lm || null), simdi, true);
  cip(kisiEl, !K ? 'bekliyor' : k.hazir && k.hazir >= sayi ? 'iyi' : 'bekliyor', !K ? 'Kişiler aranıyor…' : sayi ? `${Math.min(k.hazir, sayi)}/${sayi} kişi hazır` : K === 1 ? (k.hazir ? '1 kişi hazır' : '1 kişi bulundu') : `${K} kişi bulundu, ${k.hazir} kişi hazır`);
  if (!plan) bulunanYaz(K, k.hazir);
  if (plan) { const l = k.kisiler.length ? grup.bolgeler(grup.yer().sirala(k.kisiler.filter((q) => q.hazir).map((q) => q.z), goruntu.dataset.ayna === '1').slice(0, sayi)) : []; plan.seritler.forEach((x, i) => seritYaz(i, { durum: l[i]?.z ? 'hazir' : 'bekliyor', metin: l[i]?.z ? (l[i].okundu ? 'Yeleği okundu' : 'Hazır') : 'Yeri bekleniyor' })); }
  if (k.secili && oto) { bolgeleriAyir(k.secili); return; }
  if (yerKipi && !yerKipi.hiz && k.hazir && !k.fazla) { hizOlc(k.kisiler.filter((q) => q.hazir).map((q) => q.z)); return; }
  if (yerKipi) { yonSoyle('', simdi); ipucuYaz(K ? bakisG?.oneri || (bakisG ? 'Kameranın yeri uygun.' : YER_IPUCU) : C.IPUCU.kisiYok); return; }
  ipucuYaz(k.fazla ? `Bu cihaz aynı anda en çok ${enCokKisi()} kişi sayar. Kalabalığı bilgisayarla sayın.` : !K ? C.IPUCU.kisiYok : oto ? (k.hazir ? (sayi ? `${sayi - k.hazir} kişi daha yerini alsın.` : 'Yerler belirleniyor, kıpırdamayın…') : C.IPUCU[hareket() + 'Basla']) : `${K > 1 ? 'Saymak istemediğiniz kişiye dokunun. ' : ''}Hazır olunca "Başla"ya dokunun.`);
}
/** Arama yapılamadı (işçi düştü): bir kez bu iş parçacığında denenir; o da olmazsa ayar ekranına dönülür. */
function grupHata(e) {
  console.warn('Sayım: kişi araması yapılamadı', e); const n = nesil; if (yol === 'havuz') { havuzKusur++; havuzBirak(true); }
  grupHazirla().then(() => { if (n === nesil) yerlestir(); }).catch(() => { if (n === nesil) { ayaraDon(); hataGoster('Kişi araması bu cihazda çalışmadı. "Tek kişi" seçip yeniden deneyin.'); } });
}
/**
 * Ayrılan bölgede kişi gerçekten bulunuyor mu? Yerleşimin son karesinde, bölgeye kırpılmış görüntüde yeniden aranır. Bulunan poz yerleşimdeki kişiyi tutmuyorsa (bölge dar kalmış,
 * model gövdenin bir parçasını kişi sanıyor) daha geniş ve daha dar bölgeler denenir, kişiyi en iyi tutan seçilir.
 */
async function bolgeDene(l, yer, n) {
  const P = l.filter((q) => q.z?.lm && q.z.kacir === 0).map((q) => ({ q, S: yer.secenekler(q.z), en: 0, uyum: -Infinity, poz: null }));
  const bak = async (d) => {
    const r = await araMotoru.ara(d.map(([p, s]) => (hedef) => grup.kes(hedef, p.S[s]))); if (n !== nesil) return;
    d.forEach(([p, s], i) => { const L = (r[i] || []).map((lm) => C.bolmedenCikar(lm, p.S[s])), u = yer.uyum(p.q.z, L) - (s ? 0.1 : 0); if (u > p.uyum) { p.uyum = u; p.en = s; p.poz = L[0]; } });
  };
  await bak(P.map((p) => [p, 0])); if (n !== nesil) return;
  await bak(P.filter((p) => p.uyum < Y.ESIK.uyum).flatMap((p) => p.S.slice(1).map((_, s) => [p, s + 1]))); if (n !== nesil) return;
  // Bölgede daha büyük ölçülen kişinin bölgesi ona göre büyür, yeniden bakılır (en çok iki kez).
  for (let k = 0; k < 2; k++) {
    const B = P.filter((p) => p.en === 0 && p.poz && p.uyum >= Y.ESIK.uyum && yer.tazele(p.q.z, p.poz, p.S[0])); for (const p of B) { p.S = yer.secenekler(p.q.z); p.uyum = -Infinity; p.poz = null; } if (B.length) await bak(B.map((p) => [p, 0])); if (n !== nesil) return;
  }
  for (const p of P) p.q.bolge = p.S[p.en];
}
/** Sayılacak kişiler belli: her birine bölgesi ve modeli ayrılır. Döner: başarılı mı. */
async function bolgeleriAyir(secili) {
  const n = nesil, l = grup.bolgeler(secili), yer = grup.yer(), sayilan = l.map((q) => q.z).filter(Boolean); grup.dur(); delete goruntu.dataset.yerlesim; yerlesik = true;
  if (l.length === 1 && l[0].bolge && Math.max(l[0].bolge.w, l[0].bolge.h) > 0.6) l[0].bolge = BUTUN; // tek kişi yakındaysa görüntünün tamamı izlenir; uzaktaysa kendi bölgesi büyütülür
  kisiSayisi = l.length; yelekler = l.map((q) => q.okundu); seritKur(); cx.clearRect(0, 0, tuval.width, tuval.height); ipucuYaz('Yerler belirlendi. Kıpırdamayın…');
  try {
    if (l[0].bolge !== BUTUN) { await bolgeDene(l, yer, n); if (n !== nesil) return false; }
    if (kisiSayisi === 1) { yol = 'yerel'; const kur = arayiciKur(n); if (kaynak === 'video') { await kur; if (n !== nesil) return false; } } // tek kişiyi izlemek için ayrı çekirdek gerekmez
    if (yol === 'havuz') await havuz.seritler(kisiSayisi); else { const m = await modelleriKur(kisiSayisi); if (n !== nesil) { modelleriKapat(m); return false; } modelleriKapat(isaretleyiciler); isaretleyiciler = m; if (kisiSayisi > 2 && telefon() && arayici) { modelleriKapat([arayici]); arayici = null; } }
  } catch (e) { if (n === nesil) grupHata(e); return false; }
  if (n !== nesil) return false;
  onizlemeSifirla(l.map((q) => q.bolge));
  // Bölgede sayılmayacak biri varsa (ayak tutan yardımcı, hakem) baştan örtülür; model kendi kişisinden başlar.
  l.forEach(({ z, bolge: b }, i) => { if (!b) return; const yan = yer.yandakiler(z, sayilan, b).map((lm) => bolmeye(lm, b)); if (b !== BUTUN || yan.length) takipler[i].basla(z.lm && bolmeye(z.lm, b), kaynak === 'video' ? -Infinity : performance.now() / 1000, yan, yer.basYonu(z)); });
  if (kaynak !== 'video') donguBaslat(); return true;
}
/** Bütün görüntüye göre noktalar → bölmeye göre. */
const bolmeye = (lm, b) => lm.map((p) => ({ ...p, x: (p.x - b.x) / b.w, y: (p.y - b.y) / b.h }));
function kisiYaz(gorunen, simdi) {
  if (gorunen || !hucreler.length) sonKisi = simdi;
  const yok = (simdi - sonKisi) / 1000 > KISI_YOK_SN;
  if (yok) cip(kisiEl, 'uyari', 'Kişi görünmüyor');
  else if (gorunen) cip(kisiEl, gorunen < kisiSayisi ? 'uyari' : 'iyi', kisiSayisi > 1 ? `${gorunen}/${kisiSayisi} kişi görünüyor` : isaretli('iskelet') && takipler[0].digerleri.length ? 'Çizgili kişi sayılır' : 'Kişi görünüyor');
  return yok;
}

const tuvalAc = () => { const t = document.createElement('canvas'); return [t, t.getContext('2d', { willReadFrequently: true })]; };
const [hucreTuval, hucreCx] = tuvalAc(), [perdeTuval, perdeCx] = tuvalAc(), [ortuTuval, ortuCx] = tuvalAc();
const olculer = (r) => [r.videoWidth || r.width, r.videoHeight || r.height];
/** Görüntünün bir bölgesini tuvale çizer (uzun kenar en çok 640 piksel). Döner: bölgenin bütün görüntüye göre çizim ölçüsü. */
function bolgeCiz(tuval2, cx2, resim, R) {
  const [w, h] = olculer(resim), k = Math.min(1, 640 / Math.max(w * R.w, h * R.h)), W = w * k, H = h * k;
  tuval2.width = Math.max(1, Math.round(W * R.w)); tuval2.height = Math.max(1, Math.round(H * R.h)); cx2.imageSmoothingQuality = 'high'; cx2.drawImage(resim, w * R.x, h * R.y, w * R.w, h * R.h, 0, 0, tuval2.width, tuval2.height); return { W, H };
}
const BUTUN = Object.freeze({ x: 0, y: 0, w: 1, h: 1 });
/** Karede başkaları varken modele verilen görüntü: sayılacak kişinin olduğu yer, ötekilerin gövdesi örtülü. bos: tamamı boş (model eski kişiyi bırakır). */
function perdele(resim, T) {
  const R = T.bolge || BUTUN, { W, H } = bolgeCiz(perdeTuval, perdeCx, resim, R), w = perdeTuval.width, h = perdeTuval.height;
  if (T.bos) { perdeCx.fillStyle = Z.ORTU; perdeCx.fillRect(0, 0, w, h); return perdeTuval; }
  ortuTuval.width = w; ortuTuval.height = h; ortuCx.setTransform(1, 0, 0, 1, -R.x * W, -R.y * H); Z.ortu(ortuCx, T.perde, T.asil?.lm, { W, H }); perdeCx.drawImage(ortuTuval, 0, 0); return perdeTuval;
}
let aramaMs = 0, aramaBitti = 0, aramaSure = 0; // bu karede kişi aramaya giden süre; son aramanın bitişi ve süresi (ms)
/** i. bölmedeki herkesi arar, sonucu o bölmenin izleyicisine (C.Takip) verir. Döner: bulunan kişi sayısı. */
function kisiAra(resim, i, t) {
  const a = performance.now(); let l = null;
  try {
    l = arayici.detect(resim).landmarks; const R = takipler[i].bosBolge(l, t); // ayaktaki kişi bulundu, hareketi yapan bulunamadı: boş kalan bölgeye yakından bakılır
    if (R) { bolgeCiz(perdeTuval, perdeCx, resim, R); l = [...l, ...arayici.detect(perdeTuval).landmarks.map((lm) => C.bolmedenCikar(lm, R))]; }
  } catch (e) { console.warn('Sayım: kişi araması yapılamadı', e); modelleriKapat([arayici]); arayici = null; }
  aramaBitti = performance.now(); aramaMs = aramaSure = aramaBitti - a; if (l) takipler[i].arama(l, t, aramaMs / 1000); return l ? l.length : 0;
}
/**
 * Loş ışık: görüntü kumlanır, model kişiyi bulamaz. Art arda gelen kareler yarı yarıya harmanlanır (kum azalır), küçültülür ve aydınlatılır; ekrandaki görüntü değişmez.
 * Denemede (karartılıp kumlandırılmış gerçek klipler) hiç sayılamayan bir klipte 14 tekrarın 11'i sayıldı, ötekilerde sayı bozulmadı. Işık yeterliyse kullanılmaz.
 */
let los = false, losBos = true; const [harmanTuval, harmanCx] = tuvalAc(), [losTuval, losCx] = tuvalAc();
function losResmi(enCok, harman = true) {
  const k = Math.min(1, enCok / Math.max(video.videoWidth, video.videoHeight)), w = Math.max(1, Math.round(video.videoWidth * k)), h = Math.max(1, Math.round(video.videoHeight * k));
  if (harmanTuval.width !== w || harmanTuval.height !== h) { harmanTuval.width = losTuval.width = w; harmanTuval.height = losTuval.height = h; losBos = true; }
  harmanCx.globalAlpha = harman && !losBos ? 0.5 : 1; harmanCx.drawImage(video, 0, 0, w, h); losBos = !harman;
  losCx.globalCompositeOperation = 'copy'; losCx.drawImage(harmanTuval, 0, 0); losCx.globalCompositeOperation = 'screen'; losCx.drawImage(losTuval, 0, 0); losCx.drawImage(losTuval, 0, 0); return losTuval;
}
/** Bir an bulunamayan kişinin son görüldüğü yere yakından bakılır (yerlesim.js Kurtarma). Canlıda bu iş sürenin üçte birini aşmaz; tek kişi sayılırken onu bulmaktan başka iş yoktur, her karede bakılır. */
let kurtarma = null, kurtarBitti = 0, kurtarSure = 0;
const kayiplar = (serit, t) => kurtarma.kayip(serit, t, kaynak === 'video' ? 20 : kisiSayisi === 1 || performance.now() - kurtarBitti >= 2 * kurtarSure ? 2 : 0);
function kurtar(serit, y, pozlar, t) { const b = hucreler[y.i], T = takipler[y.i], lm = kurtarma.sec(y, pozlar, t, T.perde.map((p) => (b === BUTUN ? p : C.bolmedenCikar(p, b))), T.yonu); if (lm) serit[y.i] = lm; }
let kareKaynagi = null; // bu karede kişilerin kesildiği resim: video ya da loş ışıkta aydınlatılmış hâli
/** Kişinin bölmesi: yakındaki tek kişide görüntünün tamamı, ötekilerde bölmenin büyütülmüş resmi. */
function hucreResmi(i) {
  const r = kareKaynagi || video; if (hucreler[i] === BUTUN) return r;
  const b = hucreler[i], [W, H] = olculer(r), w = W * b.w, h = H * b.h, k = 640 / Math.max(w, h);
  hucreTuval.width = Math.round(w * k); hucreTuval.height = Math.round(h * k);
  hucreCx.imageSmoothingQuality = 'high'; hucreCx.drawImage(r, W * b.x, H * b.y, w, h, 0, 0, hucreTuval.width, hucreTuval.height); return hucreTuval;
}
/** Aynı kareye en çok kaç kez bakılsın (izleyici.js)? Videoda acele yoktur. Canlıda cihaz kameradan ne kadar hızlıysa o kadar: yetişemeyen cihazda yeni kareye bakmak yeğdir. */
let bakHakki = 1;
const VIDEO_BAK = 3, bakAyarla = () => { bakHakki = gec > 45 ? Math.max(1, bakHakki - 1) : gec * (bakHakki + 1) / bakHakki < 33 ? Math.min(3, bakHakki + 1) : bakHakki; };
/** Kişi sırasına göre pozlar (yoksa null); modeller bu iş parçacığında. */
function pozlariBul(ms) {
  const t = ms / 1000; aramaMs = 0; kareKaynagi = los ? losResmi(hucreler[0] === BUTUN ? 640 : 1280) : video; let ara = -1; // bir karede en çok bir bölmede aranır: sırası en çok gecikmiş olanda. Canlıda aramalar sürenin dörtte birini aşmaz.
  if (arayici && (kaynak === 'video' || performance.now() - aramaBitti >= 3 * aramaSure)) takipler.forEach((T, i) => { if (hucreler[i] && T.aranacak(t) && (ara < 0 || T.sonArama < takipler[ara].sonArama)) ara = i; });
  komsulariYaz(t);
  const serit = hucreler.map((b, i) => {
    if (!b) return null; // gruptaki bu kişi görüntüde bulunamadı
    const resim = hucreResmi(i), T = takipler[i]; if (i === ara) kisiAra(resim, i, t);
    const R = T.perde.length ? T.bolge : null, r = isaretleyiciler[i].kare(T.bos || T.perde.length ? perdele(resim, T) : resim, T.bos ? 1 : bakHakki), lm = T.kare(r ? (R ? C.bolmedenCikar(r, R) : r) : null, t);
    return lm && b !== BUTUN ? C.bolmedenCikar(lm, b) : lm;
  });
  for (const y of arayici ? kayiplar(serit, t) : []) {
    const a = performance.now(); try { bolgeCiz(perdeTuval, perdeCx, kareKaynagi, y.R); kurtar(serit, y, arayici.detect(perdeTuval).landmarks, t); } catch (e) { console.warn('Sayım: yakından bakılamadı', e); }
    kurtarBitti = performance.now(); kurtarSure = kurtarBitti - a; aramaMs += kurtarSure;
  }
  return serit;
}
/** Dar kalan bölge genişler (bkz. yerlesim.js BolgeDenetimi). Ölçüler bütün görüntüye göre olduğundan sayım sürer; yalnız izleyici yeni bölgeye taşınır. */
let bolgeT = [];
function bolgeDenetimi(serit, t, sayac) {
  if (hucreler[0] !== BUTUN) hucreler.forEach((b, i) => {
    const y = b && (bolgeT[i] ||= new Y.BolgeDenetimi(t, hareket(), video.videoWidth / video.videoHeight)).kare(b, serit[i], sayac[i].durum !== 'bekle', t, () => takipler.map((T, j) => { const h = hucreler[j]; return j === i || !h ? null : (T.asil && Y.kutu(C.bolmedenCikar(T.asil.lm, h))) || [h.x, h.y, h.x + h.w, h.y + h.h]; })); if (!y) return;
    hucreler[i] = y; takipler[i] = takipler[i].tasi(video.videoWidth / video.videoHeight * y.w / y.h, (lm) => bolmeye(C.bolmedenCikar(lm, b), y)); yakinlas();
  });
}
/** Yandaki kişilerin son ölçüleri (kendi modelleri izliyor): bölgeme giren gövdeleri örtülür, modelim onlara kayarsa anlaşılır. */
function komsulariYaz(t) {
  if (kisiSayisi < 2) return;
  const son = takipler.map((T, i) => (hucreler[i] && T.asil && Math.abs(t - T.asil.t) < 1 ? C.bolmedenCikar(T.asil.lm, hucreler[i]) : null)), kutu = son.map((lm) => lm && Y.kutu(lm));
  takipler.forEach((T, i) => { const b = hucreler[i]; if (b) T.komsu(son.filter((lm, j) => lm && j !== i && kutu[j] && kutu[j][0] < b.x + b.w && kutu[j][2] > b.x && kutu[j][1] < b.y + b.h && kutu[j][3] > b.y).map((lm) => bolmeye(lm, b))); });
}
const isTuvali = []; let kareTuval = null;
/** O anki kare: bütün kişilerin resmi aynı andan kesilir. */
function kareyiDondur(harman = true) { const w = video.videoWidth, h = video.videoHeight; kareTuval ||= new OffscreenCanvas(1, 1); if (kareTuval.width !== w || kareTuval.height !== h) { kareTuval.width = w; kareTuval.height = h; } kareTuval.getContext('2d').drawImage(los ? losResmi(1920, harman) : video, 0, 0, w, h); }
const bosResim = () => { const c = new OffscreenCanvas(32, 32); c.getContext('2d').fillRect(0, 0, 32, 32); return c.transferToImageBitmap(); };
/** i. kişinin işçiye verilecek resmi (uzun kenar en çok 640 piksel). ham: örtüsüz, kırpılmamış bölge (arama için). */
function kisiResmi(i, ham = false) {
  const b = hucreler[i], T = takipler[i], R = (!ham && T.perde.length && T.bolge) || BUTUN, vw = kareTuval.width, vh = kareTuval.height, w = vw * b.w * R.w, h = vh * b.h * R.h, k = Math.min(1, 640 / Math.max(w, h));
  const c = (isTuvali[i] ||= new OffscreenCanvas(1, 1)); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  if (!ham && T.bos) { x.fillStyle = Z.ORTU; x.fillRect(0, 0, c.width, c.height); } else {
    x.drawImage(kareTuval, vw * (b.x + R.x * b.w), vh * (b.y + R.y * b.h), w, h, 0, 0, c.width, c.height);
    if (!ham && T.perde.length) { const W = vw * b.w * k, H = vh * b.h * k; ortuTuval.width = c.width; ortuTuval.height = c.height; ortuCx.setTransform(1, 0, 0, 1, -R.x * W, -R.y * H); Z.ortu(ortuCx, T.perde, T.asil?.lm, { W, H }); x.drawImage(ortuTuval, 0, 0); }
  }
  return { resim: c.transferToImageBitmap(), R };
}
/** Dondurulmuş karenin bir yeri (uzun kenar en çok 640 piksel). */
function yerResmi(R) { const w = kareTuval.width * R.w, h = kareTuval.height * R.h, k = Math.min(1, 640 / Math.max(w, h)), c = new OffscreenCanvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(kareTuval, kareTuval.width * R.x, kareTuval.height * R.y, w, h, 0, 0, c.width, c.height); return c.transferToImageBitmap(); }
/** Aynısı, modeller işçilerde: bütün kişiler aynı anda ölçülür. Her karede en çok bir kişinin bölgesi aranır; önce şüpheli olan, sonra en çok bekleyen. */
async function pozlariBulHavuz(ms) {
  const t = ms / 1000, H0 = hucreler, T0 = takipler; aramaMs = 0; kareyiDondur();
  komsulariYaz(t); let ara = -1; const once = (a, b) => (T0[a].supheli !== T0[b].supheli ? T0[a].supheli : T0[a].sonArama < T0[b].sonArama);
  if (kaynak === 'video' || performance.now() - aramaBitti >= 2 * aramaSure) T0.forEach((T, i) => { if (H0[i] && T.aranacak(t) && (ara < 0 || once(i, ara))) ara = i; });
  const R = [], soz = H0.map((b, i) => { if (!b) return null; const r = kisiResmi(i); R[i] = r.R; return havuz.izle(i, r.resim, T0[i].bos ? 1 : bakHakki); });
  if (ara >= 0) { const a = performance.now(); soz.push(havuz.araBir(kisiResmi(ara, true).resim).then((l) => { aramaBitti = performance.now(); aramaSure = aramaBitti - a; return l; })); }
  const L = await Promise.all(soz); if (T0 !== takipler) return T0.map(() => null);
  const serit = H0.map((b, i) => { if (!b) return null; const lm = T0[i].kare(L[i] && R[i] !== BUTUN ? C.bolmedenCikar(L[i], R[i]) : L[i], t); return lm && C.bolmedenCikar(lm, b); });
  if (ara >= 0) T0[ara].arama(L[H0.length], t, 0);
  const kayip = kayiplar(serit, t);
  if (kayip.length) { const a = performance.now(), l = await Promise.all(kayip.map((y) => havuz.araBir(yerResmi(y.R)))); if (T0 !== takipler) return T0.map(() => null); kayip.forEach((y, k) => kurtar(serit, y, l[k], t)); kurtarBitti = performance.now(); aramaMs = kurtarSure = kurtarBitti - a; }
  return serit;
}
/** İşçiler durdu: bir kez yeniden kurulur, sayılanlar sürer. Olmazsa sayım orada biter, sayılanlar kaybolmaz. */
async function havuzDustu(e) {
  console.warn('Sayım: işçiler durdu', e); const n = nesil, once = asama; havuzKusur++; havuz = null; ipucuYaz('İzleme yeniden başlatılıyor…');
  const h = await havuzAl(); if (n !== nesil) return; try { if (!h) throw new Error('havuz yok'); await h.arayicilar(); await h.seritler(kisiSayisi); } catch (x) { if (n !== nesil) return; if (asama === 'sayim') bitirSayim('Bu cihazda izleme durduğu için sayım yarıda kaldı.'); else { ayaraDon(); hataGoster('Bu cihaz bu kadar kişiyi izleyemedi. Daha az kişiyle deneyin.'); } return; }
  if (n === nesil && asama === once) donguBaslat();
}
/** Videonun başına önden bakılır: karede başkaları varsa sayılacak kişi sayım başlamadan bulunur, ilk tekrarlar kaçmaz. */
async function onBakis(n, sure) {
  if (yol === 'havuz') { // grupta: her bölge birlikte
    for (let k = 0; k < 5 && k * 0.25 < sure; k++) {
      if (!(await gitAn(k * 0.25 + 0.001)) || n !== nesil) return; kareyiDondur(false); const l = await havuz.ara(hucreler.map((b, i) => () => (b ? kisiResmi(i, true).resim : bosResim()))); if (n !== nesil) return;
      hucreler.forEach((b, i) => { if (b) takipler[i].arama(l[i], k * 0.25 - 3 - ISINMA); });
    }
    return;
  }
  for (let k = 0, cok = false; arayici && k < 13 && k * 0.2 < sure; k++) {
    if (k > 9 && !cok) return; if (k % 3 && !cok) continue; // karede tek kişi görünüyorsa dört kare yeter
    if (!(await gitAn(k * 0.2 + 0.001)) || n !== nesil) return; kareKaynagi = los ? losResmi(hucreler[0] === BUTUN ? 640 : 1280, false) : video;
    for (let i = 0; i < kisiSayisi && arayici; i++) cok = kisiAra(hucreResmi(i), i, k * 0.2 - 3 - ISINMA) > 1 || cok;
  }
}
/** Model kişiyi videonun ilk karelerinde oturtamayabilir, kayıt da harekete başlarken açılmış olabilir. Videonun başı önce sondan başa izlenir (sayılmaz): sayım ilk kareden, kişinin yeri bilinerek başlar. */
async function isin(n, toplam) {
  for (let i = Math.min(Math.round(ISINMA * VIDEO_KARE), toplam - 1); i > 0; i--) {
    const oldu = await gitAn(i / VIDEO_KARE); if (n !== nesil) return; if (!oldu) continue; const ms = -Math.round(i / VIDEO_KARE * 1000);
    try { if (yol === 'havuz') await pozlariBulHavuz(ms); else pozlariBul(ms); } catch (e) { console.warn('Sayım: videonun başı izlenemedi', e); return; } if (n !== nesil) return;
  }
}
function ipucuYaz(m, tur = '') { if (performance.now() < ipucuKilit) return; if (m !== sonIpucu || ipucuEl.dataset.tur !== tur) { sonIpucu = m; ipucuEl.dataset.tur = tur; ipucuEl.textContent = m; } }

function donguBaslat() {
  const no = ++dongu;
  const sonraki = () => {
    if (no !== dongu) return;
    if (typeof video.requestVideoFrameCallback === 'function') video.requestVideoFrameCallback(adim); else requestAnimationFrame(adim);
  };
  const adim = async () => {
    if (no !== dongu || !akis) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const simdi = performance.now(); let serit = null, g = 0;
      try { if (yol === 'havuz') { serit = await pozlariBulHavuz(simdi); g = performance.now() - simdi - aramaMs; } else { serit = pozlariBul(simdi); g = performance.now() - simdi - aramaMs; } }
      catch (e) { if (no !== dongu || !akis) return; if (yol === 'havuz') { havuzDustu(e); return; } console.warn('Sayım: kare işlenemedi', e); }
      if (no !== dongu || !akis) return; // beklerken kapatıldı
      try { if (serit) kare(simdi, serit, g); } catch (e) { console.warn('Sayım: kare işlenemedi', e); }
    }
    sonraki();
  };
  sonraki();
}

/** Grupta kişinin görüntüdeki uzun kenarı bundan kısaysa eklemler seçilmez. */
const EN_AZ_PIKSEL = 90;
const KADRAJ = { onden: 'Kamerayı biraz yana alın', uzak: 'Kamerayı yaklaştırın', tasiyor: 'Kamerayı uzaklaştırın, vücut taşıyor', eksik: 'Bütün vücut görünmüyor' };
/** Önizlemede yarım saniyede bir: her kişinin kadrajı ve cihazın hızı. */
function kadrajBak(serit, simdi) {
  if (simdi - sonKadraj < 500) return; sonKadraj = simdi;
  const en = video.videoWidth / video.videoHeight; let kod = '', kim = 0;
  serit.forEach((lm, i) => { if (kod || !lm) return; let r = C.kadraj(lm, hareket(), en); if (r === 'uzak' && hucreler[i] !== BUTUN) { const k = Y.kutu(lm); r = k && Math.max((k[2] - k[0]) * video.videoWidth, (k[3] - k[1]) * video.videoHeight) < EN_AZ_PIKSEL ? 'uzak' : ''; } if (r && r !== 'yok') { kod = r; kim = i; } });
  const m = kod ? (kisiSayisi > 1 ? `${seritAdi(kim)}: ` : '') + KADRAJ[kod] : '';
  kadrajMetin = m && m === kadrajSon ? m : ''; kadrajKod = kadrajMetin && kod; kadrajSon = m; // tek karelik yanılma gösterilmez
  kadrajEl.hidden = false; cip(kadrajEl, kadrajMetin ? 'uyari' : 'iyi', kadrajMetin ? KADRAJ[kod] : 'Kadraj uygun');
  if (kareSayisi < 12 || kisiSayisi === 1) return;
  const hiz = 1000 / (gec + 4), sigan = Math.max(1, Math.floor(1000 / EN_AZ_HIZ / ((gec + 4) / kisiSayisi))), yavas = hiz < EN_AZ_HIZ && sigan < kisiSayisi;
  hizEl.hidden = !yavas; azaltD.hidden = !yavas || !plan || asama !== 'onizleme';
  if (yavas) { cip(hizEl, 'uyari', `Bu cihaz ${kisiSayisi} kişiye yetişmiyor`); const k = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1].find((x) => x <= sigan); azaltD.textContent = k === 1 ? 'Tek tek say' : `${k} kişiyle say`; azaltD.dataset.kisi = String(k); }
}
// ── Kameranın yeri (önizlemede): nereden bakılıyor, buradan hangi hatalar görülür ──
const bakisEl = $('[data-ks-bakis]'), YER_IPUCU = 'Bir kişi hareketin başlangıç konumunu alsın.', KADRAJ_SOYLE = { onden: 'Kamerayı yana al', uzak: 'Kamerayı yaklaştır', tasiyor: 'Kamerayı uzaklaştır', eksik: 'Bütün vücut görünmüyor' };
let bakisL = [], bakisT = 0, bakisG = null, yonSon = { metin: '', bas: 0, t: -Infinity };
function bakisSifirla() { bakisL = []; bakisT = 0; bakisG = null; yonSon = { metin: '', bas: 0, t: -Infinity }; bakisEl.replaceChildren(); bakisEl.hidden = kaynak === 'video'; if (kaynak !== 'video') bakisYaz([]); }
/** serit: kişilerin bütün görüntüye göre noktaları. Hareketin duruşunda olmayan (ayakta bekleyen) kişi ölçülmez. Son 1,5 saniyenin ortancası yazılır; aramada (tek) her tur kendi başınadır. */
function bakisBak(serit, simdi, tek = false) {
  const tur = hareket(), en = video.videoWidth / video.videoHeight, S = new C.KisiSec(tur, { en }), l = serit.map((lm) => (lm && S.kisi(lm)?.uygun ? C.bakis(lm, tur, en) : null));
  if (tek || (bakisL.length && bakisL[0][1].length !== l.length)) bakisL = []; bakisL.push([simdi, l]); while (simdi - bakisL[0][0] > 1500) bakisL.shift();
  if (simdi - bakisT < 400) return; bakisT = simdi; bakisYaz(l.map((_, i) => C.bakisOrtanca(bakisL.map((x) => x[1][i]))));
}
function bakisYaz(l) {
  const tur = hareket(), v = l.filter(Boolean), n = v.length, G = v.map((b) => C.gorus(b, tur)), orta = n ? v.slice().sort((x, y) => x.aci - y.aci)[n >> 1] : null, ad = orta && C.gorus(orta, tur).ad, kotu = G.find((g) => g.duzey === 'zayif') || G.find((g) => g.duzey === 'orta');
  bakisG = n ? { duzey: kotu ? kotu.duzey : 'iyi', oneri: kotu?.oneri || '', soyle: kotu?.soyle || '' } : null;
  let kap = bakisEl.querySelector('div'); if (!kap) { kap = el('div'); kap.append(el('b'), el('ul'), el('p', null, 'ks-kucuk')); bakisEl.replaceChildren(kap); }
  Z.bakisCiz(bakisEl, tur, orta, { duzey: bakisG?.duzey || '', ayna: goruntu.dataset.ayna === '1' }); bakisEl.dataset.duzey = bakisG?.duzey || '';
  const yaz = (e, m) => { if (e.textContent !== m) e.textContent = m; }, [b, ul, p] = kap.children; yaz(b, !n ? 'Kameranın yeri' : `Kamera ${n < 2 ? '' : G.every((g) => g.ad === ad) ? 'herkese ' : 'çoğuna '}${ad} bakıyor`);
  yaz(p, !n ? yerYazi(tur, plan?.seritler.length || 1).split('. ')[0].replace(/\.?$/, '.') : yerKipi ? '' : bakisG.oneri); p.hidden = !p.textContent; // yer denenirken öneri görüntünün üstünde yazar
  const satir = n ? [['Sayım', G.filter((g) => g.duzey !== 'zayif').length], ...C.TARANAN[tur].map(([k, m]) => [m, G.filter((g) => !g.gorulmeyen.includes(k) && !g.ekYok.includes(k)).length])] : [], im = satir.map((x) => x.join()).join('|') + n; if (ul.dataset.im === im) return; ul.dataset.im = im;
  ul.replaceChildren(...satir.map(([m, k]) => { const li = el('li', n > 1 ? `${m} ${k}/${n}` : m); li.dataset.durum = k === n ? 'iyi' : m === 'Sayım' ? 'uyari' : 'yok'; if (n < 2) li.append(el('span', k ? ' görülür' : m === 'Sayım' ? ' şaşabilir' : ' görülmez', 'ks-gizli')); return li; }));
}
/** Telefonu kurup tek başına konum alan kişi ekranı göremez: iki saniye süren uyarı sesle de söylenir. Kameranın yeri denenirken yerin uygun olduğu da söylenir. */
function yonSoyle(kadraj, simdi) {
  const m = !bakisG ? '' : kadraj || (bakisG.duzey === 'zayif' || yerKipi ? bakisG.soyle || (yerKipi ? 'Kameranın yeri uygun' : '') : ''); if (kisiSayisi > 1 && !yerKipi) return;
  if (m !== yonSon.metin) { yonSon.metin = m; yonSon.bas = simdi; yonSon.soylendi = false; return; }
  if (!m || simdi - yonSon.bas < 2000 || simdi - yonSon.t < (yonSon.soylendi ? (/uygun/.test(m) ? Infinity : 8000) : 2500)) return; yonSon.t = simdi; yonSon.soylendi = true; konus(m);
}

const seritAdi = (i) => (plan ? `${plan.seritler[i].no} numara` : `${i + 1}. sıra`);

/** Işık: saniyede bir, 32×24 küçültülmüş görüntünün ortalama ışıklılığı (yalnız bellekte). isikSay: sayım boyunca [ölçüm, karanlık çıkan]. */
let isikSay = [0, 0];
function isigaBak(simdi) {
  if (simdi - sonIsik <= 1000 || video.readyState < 2) return; sonIsik = Math.min(simdi, performance.now());
  try { olcumCx.drawImage(video, 0, 0, olcum.width, olcum.height); const p = C.parlaklik(olcumCx.getImageData(0, 0, olcum.width, olcum.height).data);
    if (los ? p.ortalama > C.ESIK.isik.dusuk * 1.25 : p.duzey !== 'iyi') { los = !los; losBos = true; }
    if (asama === 'sayim' || asama === 'video') { isikSay[0]++; isikSay[1] += p.duzey !== 'iyi'; } if (kaynak === 'video') return;
    cip(isikEl, p.duzey === 'iyi' ? 'iyi' : 'uyari', p.duzey === 'iyi' ? 'Işık yeterli' : p.duzey === 'dusuk' ? 'Işık düşük, sayım şaşabilir' : 'Çok karanlık, sayım güvenilmez');
  } catch { /* ölçülemedi */ }
}
/** Bir kare: serit kişilerin noktaları, g0: bu kareyi ölçmeye giden süre (ms). */
function kare(simdi, serit, g0) {
  if (tuval.width !== video.videoWidth || tuval.height !== video.videoHeight) tuvalBoyu();
  gec = gec ? gec * 0.9 + g0 * 0.1 : g0;
  if (++kareSayisi % 20 === 0) bakAyarla();
  isigaBak(simdi);
  const yok = kisiYaz(serit.filter(Boolean).length, simdi); let yuksek = false;
  if (asama === 'onizleme' || asama === 'geri-sayim') {
    if (asama === 'onizleme') { kadrajBak(serit, simdi); bakisBak(serit, simdi); }
    // Herkes başlangıç konumunda mı? (yoklama sayaçları yalnız konumu izler; sayıları kullanılmaz)
    tampon.push([simdi, serit]); while (tampon.length && simdi - tampon[0][0] > 900) tampon.shift();
    const konum = yoklama.map((c, i) => { yuksek = c.kare(serit[i], simdi / 1000).ipucu === C.IPUCU.kameraYuksek || yuksek; return !!serit[i] && (c.durum === 'ust' || c.durum === 'alt'); });
    bolgeDenetimi(serit, simdi / 1000, yoklama);
    // Kalabalıkta birinin konumu bir an okunmayabilir: son 1,2 saniyede hazır görünen hazırdır.
    konum.forEach((v, i) => { if (v) hazirT[i] = simdi; if (kisiSayisi > 1 && simdi - (hazirT[i] ?? -Infinity) < 1200) konum[i] = true; });
    konum.forEach((v, i) => seritYaz(i, { durum: !hucreler[i] || !serit[i] ? 'uyari' : v ? 'hazir' : 'bekliyor', metin: !hucreler[i] ? 'Bulunamadı' : !serit[i] ? 'Görünmüyor' : v ? (yelekler[i] ? 'Hazır, yeleği okundu' : 'Hazır') : 'Konum bekleniyor' }));
    hazirBas = konum.every((v, i) => v || !hucreler[i]) ? hazirBas || simdi : 0;
    // Yeri ayrılmış biri ortadan kaybolduysa (yer değiştirdi, gitti) herkes yeniden aranır.
    yokBas = hucreler.some((b, i) => b && !serit[i]) ? yokBas || simdi : 0; if (asama === 'onizleme' && otoYer && yokBas && simdi - yokBas > YER_YOK_SN * 1000) { yerlestir(); return; }
    uzakBas = asama === 'onizleme' && !otoYer && uzakMi(serit[0]) ? uzakBas || simdi : 0; if (uzakBas && simdi - uzakBas > UZAK_SN * 1000) { otoYer = true; yerlestir(); return; }
  }

  if (asama === 'geri-sayim') {
    const kalan = Math.ceil(GERI_SAYIM - (simdi - geriSayimZaman) / 1000);
    if (kalan <= 0) sayimBaslat(simdi);
    else if (geriSayimR.textContent !== String(kalan)) { Z.led(geriSayimR, kalan, 1); ipucuYaz(''); }
  }
  if (asama === 'onizleme' && otoBasla() && hazirBas && (simdi - hazirBas) / 1000 >= (kadrajKod === 'onden' || bakisG?.duzey === 'zayif' ? HAZIR_ONDEN_SN : HAZIR_SN)) { sayimBaslat(simdi); ciz(serit); return; }
  if (asama === 'sayim') {
    const t = (simdi - baslangic) / 1000;
    const c = kareyiSay(serit, t); bolgeDenetimi(serit, t, sayaclar);
    c.forEach((s, i) => { if (DUYUR.has(s.olay)) geriBildirim(s, i); });
    const metin = yok ? C.IPUCU.kisiYok : kisiSayisi === 1 ? c[0].ipucu : '';
    if (metin !== sonMetin) { sonMetin = metin; ipucuYaz(metin, /sayılmadı/.test(metin) ? 'yok' : ''); }
    const kalan = sureSn - t, km = dakika(Math.max(0, Math.ceil(kalan)));
    if (sureEl.textContent !== km) { Z.led(sureEl, km, 0); ilerleB.value = Math.min(1, t / sureSn); if (kalan <= 10) sureEl.dataset.son = '1'; }
    if (kalan <= 0) { bitirSayim(''); return; }
    sureDuyur(kalan);
  } else if (asama === 'onizleme') {
    if (yok) ipucuYaz(C.IPUCU.kisiYok);
    else if (hazirBas && otoBasla() && kadrajKod !== 'onden' && bakisG?.duzey !== 'zayif') ipucuYaz('Konum tamam, kıpırdamayın…');
    else if (yuksek) ipucuYaz(C.IPUCU.kameraYuksek + '.');
    else if (kadrajMetin) ipucuYaz(kadrajMetin + '.');
    else if (bakisG?.duzey === 'zayif') ipucuYaz(bakisG.oneri);
    else if (yerKipi) ipucuYaz(bakisG ? bakisG.oneri || 'Kameranın yeri uygun.' : YER_IPUCU);
    else if (kisiSayisi > 1 && isaretli('oto') && serit.some(Boolean)) { const b = hucreler.map((h, i) => (h && simdi - (hazirT[i] ?? -Infinity) >= 1200 ? seritAdi(i) : '')).filter(Boolean); ipucuYaz(b.length > 3 ? `${b.length} kişi daha hazır değil.` : `Hazır değil: ${b.join(', ')}. Beklenmeyecekse "Başla"ya dokunun.`); }
    else if (serit.some(Boolean)) ipucuYaz(otoBasla() ? C.IPUCU[hareket() + 'Basla'] : 'Kişi görünüyor. Hazır olunca "Başla"ya dokunun.');
    yonSoyle(yok ? '' : kadrajKod ? KADRAJ_SOYLE[kadrajKod] : '', simdi);
  }
  ciz(serit);
}

let etiketYer = []; // grupta kişinin üstündeki etiketin yeri: yavaş izler, tekrarla birlikte oynamaz
function ciz(serit) {
  const W = tuval.width, H = tuval.height, simdi = performance.now(), ayna = goruntu.dataset.ayna === '1', tur = hareket(), kalabalik = kisiSayisi > 4;
  cx.clearRect(0, 0, W, H);
  const flas = serit.map((_, i) => (cizimDurum[i] && simdi < cizimDurum[i].son ? cizimDurum[i].ad : ''));
  serit.forEach((lm, i) => {
    const o = sonOzet[i], b = hucreler[i]; if (!b) return;
    if (lm && isaretli('iskelet')) Z.iskelet(cx, lm, { W, H, tur, k: Math.max((kalabalik ? 2.5 : 4) / yakinKat, Math.min(W * b.w, H * b.h * 1.6) / 90), kusur: cizimDurum[i]?.kusur, durum: flas[i] || (o && o.ilerleme >= 1 ? 'iyi' : '') });
    if (o && asama !== 'onizleme' && !kalabalik) Z.gosterge(cx, b, o.ilerleme || 0, { W, H, asagi: tur === 'sinav', tam: o.ilerleme >= 1, ayna, kat: yakinKat });
  });
  if (kisiSayisi > 1) hucreler.forEach((h, i) => { // kişinin üstünde numarası ve sayısı
    if (!h) return; const k = serit[i] && Y.kutu(serit[i]), e = etiketYer[i]; if (k) etiketYer[i] = e ? [e[0] + (k[0] - e[0]) * 0.04, e[1] + (k[1] - e[1]) * 0.04, e[2] + (k[2] - e[2]) * 0.04] : k.slice(0, 3);
    const y = etiketYer[i] || [h.x, h.y, h.x + h.w], b = Math.max(15, H / (kalabalik ? 38 : 28)), renk = flas[i] === 'yok' ? Z.RENK.yok : !serit[i] ? Z.RENK.kusur : flas[i] === 'iyi' ? Z.RENK.iyi : '#ffffff';
    Z.etiket(cx, ayna ? W - y[2] * W : y[0] * W, y[1] * H - b * 1.9, String(seritNo(i)), { b, W, ayna, renk, sayi: asama === 'sayim' || asama === 'video' ? sayaclar[i]?.sayi ?? 0 : null, gecti: !!seritBaraj(i) && (sayaclar[i]?.sayi ?? 0) >= seritBaraj(i) });
  });
}

function ton(frekans, sn = 0.12) {
  if (!sesBaglami) return;
  try {
    const o = sesBaglami.createOscillator(), g = sesBaglami.createGain(), t = sesBaglami.currentTime;
    o.frequency.value = frekans; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + sn);
    o.connect(g).connect(sesBaglami.destination); o.start(t); o.stop(t + sn + 0.02);
  } catch { /* ses yok */ }
}
// ── Konuşma: yalnız cihazdaki Türkçe ses ──
let sonUyari = { metin: '', t: -Infinity };
function trSes() {
  try { return speechSynthesis.getVoices().find((v) => v.localService && /^tr\b/i.test(v.lang)) || null; } catch { return null; }
}
/** Söyler; cihazda Türkçe ses yoksa false döner. */
function konus(metin) {
  if (!isaretli('konusma')) return false;
  const ses = trSes(); if (!ses) return false;
  try {
    const u = new SpeechSynthesisUtterance(metin); u.voice = ses; u.lang = 'tr-TR'; u.rate = 1.2;
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); // geride kalmasın: hep en son olay söylenir
    speechSynthesis.speak(u); return true;
  } catch { return false; }
}
const sus = () => { try { speechSynthesis.cancel(); } catch { /* yok */ } };
/** iOS sesi ancak dokunma içinde açar: "Kamerayı aç" dokunuşunda ses bağlamı ve konuşma hazırlanır. */
function sesHazirla() {
  if ((isaretli('ses') || isaretli('konusma')) && !sesBaglami) { try { const A = window.AudioContext || window.webkitAudioContext; if (A) sesBaglami = new A(); } catch { sesBaglami = null; } }
  if (sesBaglami && sesBaglami.state === 'suspended') sesBaglami.resume().catch(() => {});
  if (isaretli('konusma')) { try { speechSynthesis.getVoices(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; const v = trSes(); if (v) { u.voice = v; speechSynthesis.speak(u); } } catch { /* yok */ } }
}
const { SOYLE } = C;
const seritBaraj = (i) => plan?.seritler[i]?.baraj ?? null;
function geriBildirim(s, i) {
  if (kisiSayisi > 4) { kalabalikBildirim(s, i); return; }
  const tam = s.olay === 'sayildi', tek = kisiSayisi === 1, barajTamam = tam && s.sayi === seritBaraj(i), no = seritNo(i);
  if (isaretli('titresim') && tek && typeof navigator.vibrate === 'function') { try { navigator.vibrate(tam ? 60 : [30, 60, 30]); } catch { /* yok */ } }
  if (isaretli('ses') && (tek || !tam)) ton(tam ? 880 : 330);
  const uyari = barajTamam ? 'baraj tamam' : tam ? (C.KURULUS[s.kurulus] || C.KUSUR[s.kusur])?.soyle : SOYLE[hareket()][s.olay];
  const simdi = performance.now(), metin = uyari ? (tek ? '' : `${no} numara, `) + uyari : '';
  // Sayılan tekrardaki kusur uyarısı 6 sn'de birden sık yinelenmez; sayılmayan tekrarın nedeni her seferinde söylenir.
  const soyle = metin && !(tam && metin === sonUyari.metin && simdi - sonUyari.t < 6000);
  if (soyle) sonUyari = { metin, t: simdi };
  let oldu = true;
  if (tam && tek) oldu = konus(soyle ? `${s.sayi}. ${metin}` : String(s.sayi)); else if (soyle) oldu = konus(metin);
  if (!oldu && isaretli('konusma') && !isaretli('ses') && (tek || !tam)) ton(tam ? 880 : 330);
}
/** Kalabalıkta herkesin her tekrarı söylenmez: süren söz kesilmeden, en çok üç saniyede bir uyarı; ton çalınmaz. */
function kalabalikBildirim(s, i) {
  const tam = s.olay === 'sayildi', metin = tam ? (s.sayi === seritBaraj(i) ? 'baraj tamam' : '') : SOYLE[hareket()][s.olay], simdi = performance.now(); if (!metin || simdi - sonUyari.t < 3000) return;
  try { if (speechSynthesis.speaking) return; } catch { return; } if (konus(`${seritNo(i)} numara, ${metin}`)) sonUyari = { metin, t: simdi };
}
const seritNo = (i) => (plan ? plan.seritler[i].no : i + 1);
const DUYUR = new Set(['sayildi', 'yarim', 'acilmadi', 'durus', 'uzun', 'iptal']);

function kilitAl() {
  const n = nesil;
  // Ekran açık kalsın; kilit, deneme bittikten sonra gelirse hemen bırakılır.
  if (!kilit && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then((k) => { if (n === nesil && asama !== 'kapali' && !kilit) kilit = k; else k.release().catch(() => {}); }, () => {});
}

async function basla() {
  if (asama !== 'onizleme' || baslaD.disabled) return; if (yerKipi) { ayaraDon(); return; }
  sesHazirla();
  if (!yerlesik) { // hakem beklemek istemedi: yerini alanlarla sürülür
    const n = nesil, k = grup.zorla(); if (!k?.secili) { ipucuYaz(C.IPUCU.kisiYok); return; }
    baslaD.disabled = true; const oldu = await bolgeleriAyir(k.secili).finally(() => { baslaD.disabled = false; }); if (!oldu || n !== nesil || asama !== 'onizleme') return;
  }
  geriSayimZaman = performance.now();
  Z.led(geriSayimR, GERI_SAYIM, 1); geriSayimEl.hidden = false;
  baslaD.hidden = true; cevirD.hidden = true; azaltD.hidden = true; bitirD.hidden = false;
  ipucuYaz('');
  asamaYap('geri-sayim');
  bitirD.focus();
  kilitAl();
}
function sayaclariKur() {
  const en = video.videoWidth / video.videoHeight;
  sayaclar = Array.from({ length: kisiSayisi }, () => new C.Sayac(hareket(), { en }));
  kayit = Array.from({ length: kisiSayisi }, () => []); sonOzet = []; isikSay = [0, 0];
}
function sayimBaslat(simdi) {
  geriSayimEl.hidden = true;
  sayaclariKur(); for (const T of takipler) T.sayimda = true;
  baslangic = simdi; kareSayisi = 0; sonMetin = ''; sonDuyuru = Infinity; sonUyari = { metin: '', t: -Infinity };
  // Başlamadan önceki 0,9 sn sayaçlara verilir: başlangıç konumu kurulmuş olur, "Başla" ile birlikte inilen ilk tekrar kaçmaz.
  for (const [t, serit] of tampon) sayaclar.forEach((c, i) => c.kare(serit[i], (t - simdi) / 1000));
  tampon = [];
  baslaD.hidden = true; cevirD.hidden = true; azaltD.hidden = true; bitirD.hidden = false; kadrajEl.hidden = true;
  asamaYap('sayim'); kilitAl();
  ipucuYaz('');
  if (!konus('Başla')) ton(1200, 0.4);
}
let sonDuyuru = Infinity;
function sureDuyur(kalan) {
  for (const e of [30, 10]) if (kalan <= e && sonDuyuru > e && sureSn > e) { sonDuyuru = e; konus(`Son ${e} saniye`); }
}

/** Bir karedeki pozları sayaçlara verir; ekrandaki sayıları günceller. */
function kareyiSay(seritler, t) {
  const cikti = sayaclar.map((c, i) => {
    const lm = seritler[i];
    kayit[i].push([Math.round(t * 1000), ...(lm ? KAYIT_NOKTA.flatMap((n) => [Math.round(lm[n].x * 1e4), Math.round(lm[n].y * 1e4), Math.round((lm[n].visibility ?? 1) * 100)]) : [])]);
    return c.kare(lm, t);
  });
  sonOzet = cikti;
  cikti.forEach((s, i) => {
    if (s.olay && DUYUR.has(s.olay)) { cizimDurum[i] = { ad: s.olay === 'sayildi' ? (s.kusur ? 'kusur' : 'iyi') : 'yok', kusur: s.kusur || '', son: performance.now() + 700 }; tahtaYay(); }
    seritYaz(i, { sayi: s.sayi, olaylar: sayaclar[i].olaylar, tahmin: asama === 'sayim' ? C.tahmin(sayaclar[i].olaylar, t, sureSn) : null, flas: s.olay === 'sayildi' ? 'iyi' : DUYUR.has(s.olay) ? 'yok' : '',
      durum: !seritler[i] ? 'uyari' : 'iyi', metin: !seritler[i] && s.uyari ? 'Görünmüyor' : s.ipucu ? s.ipucu.split(',')[0].replace(/^(Şınav duruşuna|Sırtüstü uzanın|Bara asılın).*/, 'Konum bekleniyor') : '' });
  });
  return cikti;
}
function seritKur() {
  const n = kisiSayisi; sahne.dataset.tek = n === 1 && !plan ? '1' : '0'; seritEl.dataset.n = String(n); seritEl.dataset.boy = n > 10 ? 'cok' : n > 4 ? 'orta' : 'az'; seritEl.dataset.sik = n > 14 ? '1' : '0';
  seritEl.replaceChildren(...Array.from({ length: n }, (_, i) => {
    const li = el('li'), s = plan?.seritler[i], ad = el('div', null, 'ks-l-ad'), sayi = Z.led(el('output', '0', 'ks-l-sayi'), 0), cet = el('div', null, 'ks-l-isik'); if (i === 0) sayi.dataset.ksSayi = '';
    ad.append(el('b', s ? s.ad : n > 1 ? `${i + 1}. sıra` : C.BIRIM[hareket()]), el('small', '')); li.append(el('span', String(seritNo(i)), 'ks-l-no'), ad, sayi, cet); li._o = { sayi: 0, metin: '' };
    Z.isiklar(cet, [], { baraj: s?.baraj ?? null }); seritMetni(li, i); return li;
  }));
}
/** Şeridin kısa satırı: durum varsa o, yoksa baraja kalan. */
function seritMetni(li, i) {
  const b = seritBaraj(i), s = li._o.sayi, h = li._o.tahmin, cok = kisiSayisi > 10, m = li._o.metin || [b ? (s >= b ? (cok ? 'Baraj geçildi' : `Baraj ${b} geçildi`) : s ? (cok ? `${b - s} kaldı` : `Baraj ${b}, ${b - s} kaldı`) : `Baraj ${b}`) : '', h && !(cok && b) ? `Bu hızla ${h}` : ''].filter(Boolean).join('. '), e = li.querySelector('.ks-l-ad small'); if (e.textContent !== m) e.textContent = m;
}
function seritYaz(i, { sayi = null, olaylar = null, durum = null, metin = '', flas = '', tahmin = null }) {
  const li = seritEl.children[i]; if (!li) return; const o = li._o, b = seritBaraj(i);
  if (durum && li.dataset.durum !== durum) li.dataset.durum = durum;
  if (sayi != null && sayi !== o.sayi) { o.sayi = sayi; const s = li.querySelector('.ks-l-sayi'); s.value = String(sayi); Z.led(s, sayi); if (b && sayi >= b) li.dataset.gecti = '1'; }
  if (olaylar) Z.isiklar(li.querySelector('.ks-l-isik'), olaylar, { baraj: b });
  if (flas) { delete li.dataset.flas; void li.offsetWidth; li.dataset.flas = flas; }
  if (sayi != null) o.tahmin = tahmin; o.metin = metin; seritMetni(li, i);
}

function bitirSayim(not) {
  if (asama !== 'sayim' && asama !== 'geri-sayim' && asama !== 'video') return;
  if (!yerlesik || (plan && asama === 'geri-sayim')) { ayaraDon(); return; } // testte daha başlamamış sayımdan sonuç çıkmaz
  const canli = asama === 'sayim', gecen = canli ? Math.min(sureSn, (performance.now() - baslangic) / 1000) : asama === 'video' ? videoAn : 0;
  if (asama === 'geri-sayim' || !sayaclar.length) sayaclariKur(); else for (const c of sayaclar) c.bitir(); // yarıda kalan son tekrar hakeme bırakılır
  const oz = sayaclar.map((c) => c.ozet()), hiz = gecen > 0 ? kareSayisi / gecen : 0, p = plan;
  const soyle = canli && gecen > 0 && !not ? (kisiSayisi === 1 ? `Süre doldu. ${oz[0].sayi} ${oz[0].birim}.` : 'Süre doldu.') : '';
  durduruldu = not;
  sonSonuc = { tur: hareket(), kaynak, en: sayaclar[0].en, oz, kayit, gecen, eklendi: oz.map(() => false), elle: oz.map(() => null) };
  if (soyle) { if (!konus(soyle)) ton(660, 0.8); } else sus();
  kapat(!!soyle);
  const notlar = sonucNotlari(oz, gecen, hiz), sonuclar = oz.map((o, i) => ({ sayi: o.sayi, ozet: o, kayit: kayit[i], en: sonSonuc.en, gecen }));
  if (p) { plan = null; p.bitti(sonuclar, { kaynak, not: notlar.join(' ') }); return; }
  sonucGoster(sonuclar, notlar);
}
function sonucNotlari(oz, gecen, hiz) {
  const l = []; if (durduruldu) l.push(durduruldu);
  if (kaynak === 'canli' && hiz && hiz < EN_AZ_HIZ) l.push(`Bu cihaz görüntüyü yavaş işledi (saniyede ${hiz.toFixed(0)} ölçüm); hızlı tekrarlar kaçmış olabilir.` + (kisiSayisi > 1 ? ' Daha az kişiyle ölçün.' : ''));
  if (gecen && isikSay[0] && isikSay[1] > isikSay[0] / 2) l.push('Görüntü karanlıktı, bazı tekrarlar sayılmamış olabilir. Işığı artırıp yeniden ölçün.');
  // "Hata yok" ile "bakılamadı" karışmasın: kameranın yerinden taranamayan hatalar yazılır.
  const g = new Map(); oz.forEach((o, i) => { if (!o.sayi || !o.gorulmeyen?.length) return; const k = o.gorulmeyen.join(); g.set(k, [...(g.get(k) || []), String(seritNo(i))]); });
  for (const [k, kim] of g) l.push(C.gorusNotu(k.split(','), kim.length < oz.length ? kim : [])); if (g.size) l.push('Sayı bundan etkilenmez.');
  if (oz.some((o) => (o.kayipSure || 0) > 5)) l.push('Kişi uzun süre görünmedi; kamerayı bütün vücut görünecek biçimde uzaklaştırın.');
  return l;
}

function sonucGoster(sonuclar, notlar) {
  const kap = $('[data-ks-sonuc-kisiler]'), tur = sonSonuc.tur, n = sonuclar.length;
  kap.replaceChildren(...sonuclar.map((s, i) => { const k = K.kart({ sonuc: s, tur, sira: i + 1, ad: n > 1 ? `${i + 1}. sıra` : '', no: null }); k.append(elleForm(i, s.sayi)); return k; }));
  $('#ksSonucBaslik').textContent = `${{ sinav: 'Şınav', mekik: 'Mekik', barfiks: 'Barfiks' }[tur]} sonucu`;
  const np = $('[data-ks-sonuc-not]'); np.textContent = notlar.join(' '); np.hidden = !notlar.length;
  $('[data-ks-paylas]').hidden = !kayit.some((k) => k.length);
  $('[data-ks-paylas-durum]').textContent = '';
  goster('sonuc');
  $('#ksSonucBaslik').focus({ preventScroll: true });
}
/** Elle sayımla karşılaştırma (serbest sayımda). */
function elleForm(i, sayi) {
  const f = el('form', null, 'ks-elle'), l = el('label', 'Elle sayılan'), g = el('input'), d = el('button', 'Karşılaştır'), p = el('p', '', 'ks-kucuk');
  g.type = 'number'; g.min = '0'; g.max = '500'; g.step = '1'; g.inputMode = 'numeric'; g.required = true; g.dataset.ksElle = ''; d.type = 'submit'; d.dataset.ksElleEkle = ''; p.setAttribute('role', 'status');
  l.append(g); f.append(l, d, p);
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = Number(g.value); if (g.value === '' || !Number.isInteger(n) || n < 0 || n > 500 || !sonSonuc || sonSonuc.eklendi[i]) return;
    const kabul = dogrulukEkle({ z: Date.now(), tur: sonSonuc.tur, kaynak: sonSonuc.kaynak, kisi: sonSonuc.oz.length, kamera: sayi, elle: n });
    if (!kabul) { p.textContent = 'Bu cihaza yazılamadı (tarayıcı depolaması kapalı).'; return; }
    sonSonuc.eklendi[i] = true; sonSonuc.elle[i] = n; g.disabled = true; d.disabled = true;
    const fark = sayi - n; p.textContent = fark === 0 ? 'Eklendi: birebir aynı.' : `Eklendi: kamera ${Math.abs(fark)} ${fark > 0 ? 'fazla' : 'eksik'} saydı.`;
    dogrulukYaz();
  });
  return f;
}

// ── Doğruluk ölçümü (yalnız bu cihazda) ──
function dogrulukOku() { const v = O.oku('dogruluk'); return Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []; }
const dogrulukEkle = (k) => O.yaz('dogruluk', [...dogrulukOku(), k].slice(-500));
const TURLER = [['sinav', 'Şınav'], ['mekik', 'Mekik'], ['barfiks', 'Barfiks']];
const sayiTr = (n) => String(n).replace('.', ',');
function dogrulukSatiri(ad, r) {
  return `${ad}: ${r.adet} deneme. Birebir ${r.birebir}, en çok 1 farkla ${r.birIcinde}. Ortalama fark ${sayiTr(r.ortFark)} tekrar, en büyük fark ${r.enFazlaFark}. Fazla sayılan ${r.fazla}, eksik sayılan ${r.eksik}.`;
}
function dogrulukYargi(r) {
  if (r.adet < 10) return `Karar için en az 10 deneme gerekir (${r.adet}/10).`;
  return r.enFazlaFark <= 1 ? 'Hedef tutuyor: hiçbir denemede fark 1\'i geçmedi.' : `Hedef tutmuyor: ${r.adet - r.birIcinde} denemede fark 1'den büyük.`;
}
function dogrulukYaz() {
  const tum = dogrulukOku(), kap = $('[data-ks-dogruluk-liste]');
  $('[data-ks-dogruluk]').hidden = !tum.length || !['serbest', 'sonuc'].includes(ekran); kap.replaceChildren();
  for (const [t, ad] of TURLER) {
    const r = C.dogruluk(tum.filter((x) => x.tur === t)); if (!r.adet) continue;
    const li = el('li', dogrulukSatiri(ad, r)); li.append(el('strong', dogrulukYargi(r))); kap.append(li);
  }
}
async function dogrulukKopyala() {
  const tum = dogrulukOku(), d = $('[data-ks-dogruluk-durum]');
  const satirlar = TURLER.map(([t, ad]) => [ad, C.dogruluk(tum.filter((x) => x.tur === t))]).filter(([, r]) => r.adet).map(([ad, r]) => `${dogrulukSatiri(ad, r)} ${dogrulukYargi(r)}`);
  const metin = ['Kamerayla sayım, elle sayımla karşılaştırma (' + new Date().toLocaleDateString('tr-TR') + ')', ...satirlar, 'Resmî sonuç değerlendirenin sayımıdır.'].join('\n');
  try { await navigator.clipboard.writeText(metin); d.textContent = 'Özet kopyalandı.'; } catch { d.textContent = metin; }
}
/** Eklem kaydı: yalnız koordinatlar ve sayılar; görüntü, ad, konum yok. */
async function paylas() {
  const d = $('[data-ks-paylas-durum]'); if (!sonSonuc) return;
  const metin = JSON.stringify({ bicim: 'sayim-eklem-1', tur: sonSonuc.tur, kaynak: sonSonuc.kaynak, en: Number(sonSonuc.en.toFixed(4)), noktalar: KAYIT_NOKTA, kamera: sonSonuc.oz.map((o) => o.sayi), elle: sonSonuc.elle, olaylar: sonSonuc.oz.map((o) => o.olaylar), seritler: sonSonuc.kayit });
  const s = await O.dosyaVer(new File([metin], `eklem-kaydi-${sonSonuc.tur}-${sonSonuc.oz.map((o) => o.sayi).join('_')}.txt`, { type: 'text/plain' }));
  d.textContent = s === 'verildi' ? 'Dosya hazır.' : s === 'olmadi' ? 'Bu tarayıcıda dosya indirilemiyor.' : '';
}
/** Kurulum kartı (A4): kameranın yeri, gerekenler ve test gününün sırası. Kameranın yanında durur, ekrana bakmadan kurulur. */
function kurulumYazdir() {
  const k = el('article', null, 'ks-kurulum'), ekle = (baslik, liste, sirali) => { const b = el('section'), l = el(sirali ? 'ol' : 'ul'); l.append(...liste.map((m) => el('li', m))); b.append(el('h2', baslik), l); return b; };
  const yer = el('div', null, 'kr-yerler'); for (const [tur, ad, metin] of [['sinav', 'Şınav', 'Kişinin yanından. Hafif çapraza koyarsanız ellerin aralığını da ölçer. Karşıdan da sayar, ama kalça ve diz hatalarını göremez.'], ['mekik', 'Mekik', 'Kişinin yanından. Ayak ucundan ve yüksekten bakarsa sayım şaşabilir.'], ['barfiks', 'Barfiks', 'Barın karşısından ya da arkasından. Yandan ve alttan bakarsa sayım şaşabilir.'], ['kosu', 'Koşu', 'Bitişte, koşanları karşıdan görecek yerden. Yelek numarası önden okunur.'], ['teknik', 'Koşu tekniği', 'Yolun yanından, 5–\u20606 metreden, bel hizasından. Kişi kameranın önünden geçer.']]) { const f = el('figure'), c = el('figcaption'); c.append(el('b', ad), metin); f.append(Z.yerlesim(tur, 1), c); yer.append(f); }
  const alt = el('div', null, 'kr-alt'); alt.append(ekle('Test günü', ['Kamerayı üçayağa takın, bilgisayara bağlayın. Sayfanın sağ üstündeki ayarlardan takılı kamerayı seçin.', '“Kameranın yerini dene”yi açın. Kameranın nereden baktığı, neyi göremediği, ışık ve cihazın kaç kişiye yettiği yazar.', 'Yelek numaralarını yazdırıp dağıtın.', 'İlk beş kişiyi hem kamerayla hem elle sayın. Fark birden büyükse kameranın yerini değiştirin.', 'Grubu çağırın, kamerayla ölçüm yapılacağını söyleyin. Herkes konumunu alınca sayım kendiliğinden başlar.', 'Az farkla sayılmayan ve uyarı alan tekrarları izleyin, gerekirse düzeltip onaylayın.', 'Testi bitirin. Çizelgeyi ve kişi karnelerini yazdırın, Excel dosyasını alın.'], true),
    ekle('Gerekenler', [`USB kamera (1080p) ve üçayak; ya da telefon. Bilgisayarda ${BILGISAYAR_EN_COK}, telefonda ${TELEFON_EN_COK} kişiye kadar aynı anda sayılır.`, 'Kamera yerden 1–\u20602 metre yüksekte, kişilerden en az 2–\u20603 metre uzakta. Bütün vücutlar görüntüye girsin, üst üste binmesin.', 'En uzaktaki kişi yaklaşık 20 metreyi (telefonda 15 metreyi) geçmesin.', 'Aydınlık yer; güneş ya da pencere kameranın arkasında kalsın.', 'IP kamerayı tarayıcı doğrudan açamaz; görüntüsünü OBS Studio ile sanal kameraya aktarıp ayarlardan seçin.', 'Yelek numaraları. İsterseniz skor tahtası için ikinci ekran.']),
    ekle('Kameranın göremedikleri', ['Yandan bakan kamera ellerin aralığını, karşıdan bakan kamera kalçayı, dizi ve başın duruşunu göremez.', 'Birkaç santimetrelik kalça ve ayak hataları kaçabilir.', 'Üst üste binen ya da yarısı görüntü dışında kalan kişi güvenle sayılmaz.', 'Son karar hakemindir; kamera sayar, şüpheliyi gösterir.']));
  k.append(el('h1', `${O.AD}: kurulum ve test günü`), yer, alt); O.yazdir(k);
}
// ── Videodan sayma ──
let videoAn = 0, videoAdres = null;
const olay = (hedef, ad, ms) => new Promise((c, r) => {
  const z = setTimeout(() => { bitti(); r(new Error('zaman aşımı: ' + ad)); }, ms);
  const ok = () => { bitti(); c(); }, hata = () => { bitti(); r(new Error('video hatası')); };
  const bitti = () => { clearTimeout(z); hedef.removeEventListener(ad, ok); hedef.removeEventListener('error', hata); };
  hedef.addEventListener(ad, ok); hedef.addEventListener('error', hata);
});
/**
 * Videoyu o ana götürür. Döner: başarılı mı. Tarayıcı "seeked" dediğinde çizilecek kare bazen daha öncekidir (Chrome'da yüz karede bir iki); aynı video bir seferinde başka sayılabilirdi. Bu yüzden yeni karenin
 * gerçekten geldiği haberi de beklenir. Bu haberi vermeyen tarayıcıda (art arda üç kez gelmezse) ve gizli sekmede beklenmez.
 */
let habersiz = 0;
async function gitAn(t, v = video) {
  if (Math.abs(v.currentTime - t) <= 0.001) { await new Promise((c) => setTimeout(c, 0)); return true; }
  for (let k = 0; k < 2; k++) { // yüklü bilgisayarda kare geç gelebilir: bir kez daha istenir
    const s = olay(v, 'seeked', 5000), bekle = typeof v.requestVideoFrameCallback === 'function' && habersiz < 3 && !document.hidden; let geldi = false, uyan = null;
    const no = bekle ? v.requestVideoFrameCallback(() => { geldi = true; uyan?.(); }) : 0; v.currentTime = t;
    try { await s; } catch { if (bekle) v.cancelVideoFrameCallback(no); if (!v.src || v.error) return false; continue; }
    if (bekle) { if (!geldi) await new Promise((c) => { uyan = c; setTimeout(c, 250); }); if (geldi) habersiz = 0; else { habersiz++; v.cancelVideoFrameCallback(no); } }
    return true;
  }
  return false;
}
async function videoSay(dosya, yeniPlan = null) {
  const n = acilis(yeniPlan, 'video'); let l = null; videoAn = habersiz = 0;
  try {
    await hazirla(); if (!gecerli(n)) throw IPTAL;
    videoAdres = URL.createObjectURL(dosya);
    const yuk = olay(video, 'loadeddata', 20000);
    video.srcObject = null; video.src = videoAdres; video.load();
    // iOS ilk kareyi ancak oynatma isteğiyle çözer.
    video.play().then(() => video.pause(), () => {});
    await yuk; if (!gecerli(n)) throw IPTAL;
    video.pause();
    if (!video.videoWidth || !Number.isFinite(video.duration)) throw Object.assign(new Error('Bu video açılamadı; telefonun kendi kamerasıyla çekilmiş bir video seçin.'), { hazir: true });
    if (video.duration > VIDEO_EN_UZUN) throw Object.assign(new Error('Video 10 dakikadan uzun; kısaltıp yeniden seçin.'), { hazir: true });
    if (!yerlesik) await grupHazirla(); else { l = await modelleriKur(1); if (!gecerli(n)) throw IPTAL; isaretleyiciler = l; l = null; await arayiciKur(n); }
    if (!gecerli(n)) throw IPTAL;
  } catch (e) {
    if (l) modelleriKapat(l);
    if (n !== nesil) return;
    kapat();
    if (e !== IPTAL) hataGoster(e && e.hazir ? e.message : 'Bu video açılamadı. Telefonun kendi kamerasıyla çekilmiş bir video seçin.');
    return;
  }
  goruntu.dataset.ayna = '0'; tuvalBoyu();
  if (yerlesik) onizlemeSifirla(); else hucreler = [];
  sahneAc(); asamaYap('video'); kilitAl();
  baslaD.hidden = true; cevirD.hidden = true; bitirD.hidden = false;
  const sure = video.duration, toplam = Math.max(1, Math.floor(sure * VIDEO_KARE));
  Z.led(sureEl, dakika(sure), 0); sureAd.textContent = 'Video';
  let atlanan = 0; ipucuYaz('Videoya bakılıyor…'); isigaBak(Infinity);
  const tek = yerlesik; let ara = !tek, bakildi = false;
  if (tek) { await onBakis(n, sure); bakildi = true; if (n !== nesil) return; if (uzakMi(takipler[0].asil?.lm)) { ara = await grupHazirla().then(() => true, () => false); if (n !== nesil) return; } }
  if (ara) { // herkesin yeri videonun başından bulunur; sayım yine en baştan yapılır
    const anlar = []; for (let t = 0.001; t < Math.min(sure, tek ? 6 : 20); t += t < 4 ? 0.4 : 0.8) anlar.push(t); let k = null;
    try { k = await grup.videoda(grupAyar(), anlar, gitAn); } catch (e) { console.warn('Sayım: videoda kişi araması yapılamadı', e); if (n === nesil && yol === 'havuz') { havuzKusur++; havuzBirak(true); await grupHazirla().catch(() => {}); if (n === nesil && arayici) k = await grup.videoda(grupAyar(), anlar, gitAn).catch(() => null); } } if (n !== nesil) return;
    if (tek && !k?.kisiler.some((q) => q.hazir && k.secili?.includes(q.z))) { grup.dur(); yol = 'yerel'; } // hareketin duruşunda kimse yok (sonradan girecek olabilir): bütün görüntüyle sürülür
    else if (!k?.secili) { ayaraDon(); hataGoster('Videoda sayılacak kişi bulunamadı. Kişilerin bütün vücuduyla göründüğü bir video seçin.'); return; }
    else if (!(await bolgeleriAyir(k.secili)) || n !== nesil) { if (n === nesil) { ayaraDon(); hataGoster('Bu cihaz bu kadar kişiyi izleyemedi. Daha az kişiyle deneyin.'); } return; }
    else bakildi = false;
    asamaYap('video'); ipucuYaz('Videoya bakılıyor…');
  }
  sayaclariKur(); if (!bakildi) await onBakis(n, sure); if (n !== nesil) return; await isin(n, toplam); if (n !== nesil) return; ipucuYaz('');
  for (let i = 0, ilk = true; i < toplam; i++) {
    const t = i / VIDEO_KARE;
    if (!(await gitAn(t))) { if (n !== nesil) return; if (++atlanan > 20) { bitirSayim('Videonun kalanı okunamadı; sayım yarıda kaldı.'); return; } continue; }
    if (n !== nesil) return;
    let serit = hucreler.map(() => null); const ms = Math.round(t * 1000) + 1;
    try { serit = yol === 'havuz' ? await pozlariBulHavuz(ms) : pozlariBul(ms); } catch (e) { if (n !== nesil) return; if (yol === 'havuz') { bitirSayim('Bu cihazda izleme durduğu için sayım yarıda kaldı.'); return; } console.warn('Sayım: video karesi işlenemedi', e); }
    if (n !== nesil) return;
    kareSayisi++; videoAn = t; isigaBak(performance.now());
    if (ilk) { ilk = false; if (t < 0.3) serit.forEach((lm, k) => { if (lm) sayaclar[k].ilkKare(lm, t); }); }
    const c = kareyiSay(serit, t); bolgeDenetimi(serit, t, sayaclar); if (kisiSayisi === 1) ipucuYaz(c[0].ipucu, /sayılmadı/.test(c[0].ipucu) ? 'yok' : '');
    kisiYaz(serit.filter(Boolean).length, performance.now());
    ciz(serit);
    ilerleB.value = (i + 1) / toplam; Z.led(sureEl, dakika(t), 0);
  }
  videoAn = sure;
  if (n === nesil) bitirSayim('');
}

const dugmeleriAc = () => { acDugme.disabled = videoD.disabled = yerD.disabled = !(vision && modelVerisi); };
function kapat(sesiBirak = false) {
  nesil++; dongu++; grup.dur(); delete goruntu.dataset.yerlesim; delete goruntu.dataset.yakin; yakinKat = 1; ipucuKilit = 0; baslaD.disabled = false; havuzBirak();
  kameraKapat();
  modelleriKapat(arayici ? [...isaretleyiciler, arayici] : isaretleyiciler); isaretleyiciler = []; arayici = null;
  if (kilit) { kilit.release().catch(() => {}); kilit = null; }
  // Bitiş duyurusu kesilmesin: süre dolduğunda ses 1,5 sn sonra kapanır.
  if (!sesiBirak) sus();
  if (sesBaglami) { const b = sesBaglami; sesBaglami = null; if (sesiBirak) setTimeout(() => b.close().catch(() => {}), 1500); else b.close().catch(() => {}); }
  geriSayimEl.hidden = true;
  cx.clearRect(0, 0, tuval.width, tuval.height);
  asamaYap('kapali');
  aciliyor = false; acilisYaz(''); dugmeleriAc(); // sayım nasıl biterse bitsin (sonuç, onay, geri, vazgeçme) yeni sayım başlatılabilir
}
/** Kamerayı kapatıp hazırlık ekranına (testte sıradaki gruba) döner. */
function ayaraDon() {
  const p = plan, y = yerKipi; kapat(); plan = yerKipi = null;
  if (p) { p.vazgec(); return; } if (y?.don) { y.don(); return; }
  goster(ekran === 'sahne' || ekran === 'sonuc' ? 'serbest' : ekran);
  if (ekran === 'serbest') acDugme.focus({ preventScroll: true });
}

async function cevir() {
  if (asama !== 'onizleme' || cevirD.disabled) return;
  const once = akis?.getVideoTracks()[0]?.getSettings?.().deviceId;
  const yon = goruntu.dataset.ayna === '1' ? 'environment' : 'user';
  const n = nesil;
  cevirD.disabled = true;
  try {
    const ayar = await kameraAc(yon, n);
    const radyo = icerik.querySelector(`input[name="kamera"][value="${yon}"]`); if (radyo) radyo.checked = true;
    ayarKaydet();
    if (once && ayar.deviceId === once) ipucuYaz('Bu cihazda ikinci kamera bulunamadı.');
    else ipucuYaz(yon === 'user' ? 'Ön kamera açık.' : 'Arka kamera açık.');
    if (otoYer) yerlestir(); else { onizlemeSifirla(); donguBaslat(); }
  } catch (e) {
    if (e !== IPTAL) ipucuYaz(kameraHatasi(e));
  } finally {
    cevirD.disabled = false;
  }
}
/** Cihaz bu kadar kişiye yetişmiyorsa önerilen sayıyla sürer. */
function azalt() {
  const k = Number(azaltD.dataset.kisi) || 1, p = plan; if (!p) return;
  kapat(); plan = null; p.azalt(k);
}

/** Kameranın yeri metni; bilgisayarda "telefon" denmez. */
const yerYazi = (t, n) => C.yerMetni(t, n).replace(/^Telefonu/, telefon() ? 'Telefonu' : 'Kamerayı');
function bransGorunum() {
  const t = secili('tur'), k = t === 'kosu', f = $('[data-ks-ayar]');
  for (const e of f.querySelectorAll('[data-ks-yalniz]')) e.hidden = (e.dataset.ksYalniz === 'kosu') !== k;
  for (const e of f.querySelectorAll('[data-ks-brans]')) e.hidden = !e.dataset.ksBrans.split(' ').includes(t);
  const n = secili('kisi') === '1' ? 1 : telefon() ? 2 : 4; // çizimde
  const not = $('[data-ks-kisi-not]'); not.hidden = k || n === 1; not.textContent = `Görüntüdeki herkes ayrı sayılır. Bu cihazda en çok ${enCokKisi()} kişi${telefon() ? ', bilgisayarda 20' : ''}.`; if (!k) $('[data-ks-yer]').replaceChildren(Z.yerlesim(t, n), el('p', yerYazi(t, n), 'ks-kucuk'));
  const kural = K.kural(t), kap = $('[data-ks-kural-yer]'); kural.open = !!kap.firstChild?.open; kap.replaceChildren(kural);
}

// ── Skor tahtası: ikinci pencere (projeksiyon, televizyon). Aynı cihazda, tarayıcının kendi kanalıyla; ağa çıkmaz. ──
const kanal = 'BroadcastChannel' in window ? new BroadcastChannel('sayim-tahta') : null;
function tahtaDurum() {
  if (ekran === 'kosu' || kosu?.surer()) return kosu?.tahta() || null;
  if (asama === 'kapali') return test?.tahta() || null;
  const simdi = performance.now();
  return { baslik: birimEl.textContent, alt: grupEl.textContent, asama, bitis: asama === 'sayim' ? Date.now() + (sureSn - (simdi - baslangic) / 1000) * 1000 : null, sure: sureSn,
    seritler: Array.from({ length: kisiSayisi }, (_, i) => ({ no: seritNo(i), ad: plan ? (plan.seritler[i].ad || '') : kisiSayisi > 1 ? `${i + 1}. sıra` : '', baraj: seritBaraj(i), sayi: sayaclar[i]?.sayi || 0, tahmin: asama === 'sayim' ? C.tahmin(sayaclar[i]?.olaylar, (simdi - baslangic) / 1000, sureSn) : null,
      olaylar: (sayaclar[i]?.olaylar || []).map((o) => ({ tur: o.tur, inis: o.inis, kalkis: o.kalkis, ust: o.ust, kusur: o.kusur, sinirda: o.sinirda })) })) };
}
function tahtaYay() { if (kanal && ekran !== 'tahta') { try { kanal.postMessage({ d: tahtaDurum() }); } catch { /* yok */ } } }
function tahtaKur() {
  const kap = $('[data-ks-tahta]'); let d = null, saatEl = null; goster('tahta');
  const yaz = () => {
    kap.replaceChildren(); saatEl = null;
    if (!d) { kap.append(el('p', 'Skor tahtası hazır. Test penceresinde sayım başlayınca burada görünür.', 't-bos')); return; }
    const h = el('header'), b = el('h2', d.baslik); if (d.alt) b.append(el('small', d.alt)); h.append(b); if (d.sure != null || d.bas) { saatEl = el('output', '', 't-saat'); h.append(saatEl); } kap.append(h);
    const l = el('ol'), n = Math.max(1, d.seritler.length); const cok = n > 8, satir = cok ? Math.ceil(n / 2) : n; l.dataset.cok = cok ? '1' : '0'; l.dataset.sik = !cok && n > 3 ? '1' : '0'; l.style.setProperty('--t-boy', Math.min(56, 74 / satir) + 'vh'); l.style.setProperty('--t-satir', String(satir));
    for (const s of d.seritler) {
      const li = el('li'), ad = el('div', null, 't-ad'), b2 = s.baraj; if (s.ad) ad.append(el('b', s.ad));
      const m = (s.metin != null ? [s.metin.trim()] : [b2 ? (s.sayi >= b2 ? `Baraj ${b2} geçildi` : `Baraj ${b2}, ${b2 - s.sayi} kaldı`) : '', s.tahmin ? `Bu hızla ${s.tahmin}` : '']).filter(Boolean); if (m.length) { const k = el('small'); k.append(...m.map((x) => el('span', x))); ad.append(k); }
      if (s.olaylar) { const c = el('div'); Z.isiklar(c, s.olaylar, { baraj: b2 }); ad.append(c); }
      const dg = String(s.deger ?? s.sayi ?? ''), uzun = String(s.deger ?? '').length > 3, r = el('output', null, 't-sayi'); if (dg) Z.led(r, dg, uzun ? 0 : 2); li.append(el('span', String(s.no ?? ''), 't-no'), ad, r); r.dataset.uzun = uzun ? '1' : '0'; if (b2 && s.sayi >= b2) li.dataset.gecti = '1'; l.append(li);
    }
    kap.append(l); saat();
  };
  const saat = () => { if (saatEl) Z.led(saatEl, d.bas ? dakika((d.durdu ?? Date.now()) / 1000 - d.bas / 1000) : dakika(d.bitis ? Math.max(0, Math.ceil((d.bitis - Date.now()) / 1000)) : d.sure), 0); };
  if (kanal) { kanal.addEventListener('message', (e) => { if (e.data && 'd' in e.data) { d = e.data.d; yaz(); } }); kanal.postMessage({ merhaba: 1 }); }
  setInterval(saat, 250); yaz();
}

// ── Başlangıç ──
(async () => {
  durumP.hidden = true; icerik.hidden = false;
  if (location.hash === '#tahta') { tahtaKur(); kok.dataset.ksHazir = '1'; return; }
  ayarYukle();
  if (typeof navigator.vibrate !== 'function') {
    const t = icerik.querySelector('input[name="titresim"]'); t.checked = false; t.disabled = true;
    $('[data-ks-titresim-yok]').hidden = false;
  }
  if (typeof speechSynthesis === 'undefined') { const t = icerik.querySelector('input[name="konusma"]'); t.checked = false; t.disabled = true; } else { try { speechSynthesis.getVoices(); } catch { /* yok */ } }
  icerik.addEventListener('change', (e) => { if (e.target.closest('[data-ks-ayar], [data-ks-ayar-pencere]') && !e.target.closest('.ks-rehber')) { ayarKaydet(); bransGorunum(); aygitGorunum(); } });
  if (W.varMi) { aygitS.add(new Option(W.AD, W.KIMLIK)); if (O.oku('ayar')?.aygit === W.KIMLIK) aygitS.value = W.KIMLIK; } // cihazın kamera listesi geç gelebilir; Wi-Fi kamera onu beklemez
  aygitlariYaz(); navigator.mediaDevices?.addEventListener?.('devicechange', aygitlariYaz);
  grup = window.SayimGrupKur({ video, tuval, goruntu, Z, resim: () => (los ? losResmi(1920, false) : video) });
  ornek = Z.ornek({ tuval: $('[data-ks-ornek]'), sayi: $('[data-ks-ornek-sayi]'), ciz: window.SayimRehber.ciz });
  const ortak = { $, el, ortam: O, icerik, goster, git, ekran: () => ekran, hazirla, konus, ton, sesHazirla, hataGoster, tahtaYay, teknikAc: (id) => { teknik.sec(id); git('teknik'); } }, kameraIsi = { yeniIsaretleyici, kameraKisit, kameraAl, kameraHatasi, aygitlariYaz, yon: () => secili('kamera'), videoOlay: olay, gitAn };
  kosu = window.SayimKosuKur({ ...ortak, ...kameraIsi, form: icerik });
  teknik = window.SayimTeknikKur({ ...ortak, ...kameraIsi, kisiler: () => test?.teknikKisileri() || [], karneye: (id, s, an) => !!test?.teknikYaz(id, s, an) });
  test = window.SayimTestKur({ ...ortak, sayimAc: ac, yerDene: (o) => ac(null, o), videoSay, kosu, enCokKisi, get gecmis() { return gecmis; } });
  gecmis = window.SayimGecmisKur({ ...ortak, test });
  bransGorunum(); aygitGorunum();
  $('[data-ks-geri]').addEventListener('click', (e) => { const h = e.currentTarget.dataset.hedef; if (!h) return; e.preventDefault(); git(h); });
  for (const b of icerik.querySelectorAll('[data-ks-git]')) b.addEventListener('click', () => { if (b.dataset.ksGit === 'kur') test.kurAc(); else { if (b.dataset.ksGit === 'teknik') teknik.sec(null); git(b.dataset.ksGit); } });
  const ayarD = $('[data-ks-ayar-pencere]'); $('[data-ks-ayar-ac]').hidden = false; $('[data-ks-ayar-ac]').addEventListener('click', () => { aygitlariYaz(); ayarD.showModal(); });
  for (const d of icerik.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // dışına dokununca kapanır
  $('[data-ks-kurulum]').addEventListener('click', kurulumYazdir); $('[data-ks-kurulum]').hidden = !O.yazdirilir;
  const temaS = $('[data-ks-tema]'); temaS.value = O.tema(); temaS.addEventListener('change', () => O.tema(temaS.value)); $('[data-ks-barajlar]').addEventListener('click', () => { ayarD.close(); git('baraj'); });
  $('[data-ks-hepsini-sil]').addEventListener('click', async () => { if (!await O.sor('Bu cihazdaki bütün testler, barajlar ve ayarlar silinsin mi? Geri alınamaz.', { evet: 'Hepsini sil', sil: true })) return; O.hepsiniSil(); location.replace(location.pathname + location.search); });
  acDugme.addEventListener('click', () => ac()); yerD.addEventListener('click', () => ac(null, { tur: secili('tur') }));
  videoD.addEventListener('click', () => { videoG.plan = null; videoG.click(); });
  videoG.addEventListener('change', () => { const f = videoG.files && videoG.files[0], p = videoG.plan || null; videoG.value = ''; if (f) videoSay(f, p); });
  $('[data-ks-paylas]').addEventListener('click', paylas);
  $('[data-ks-dogruluk-kopyala]').addEventListener('click', dogrulukKopyala);
  $('[data-ks-dogruluk-sil]').addEventListener('click', async () => { if (!await O.sor('Bu cihazdaki bütün karşılaştırma kayıtları silinsin mi?', { evet: 'Sil', sil: true })) return; O.yaz('dogruluk', null); dogrulukYaz(); });
  baslaD.addEventListener('click', basla);
  bitirD.addEventListener('click', () => bitirSayim(asama === 'video' ? 'Video sonuna kadar sayılmadı.' : 'Sayım süre dolmadan bitirildi.'));
  cevirD.addEventListener('click', cevir); azaltD.addEventListener('click', azalt);
  const DOKUNUS = { cikti: 'Bu kişi sayılmayacak. Geri almak için yeniden dokunun.', girdi: 'Bu kişi sayılacak.', eklendi: 'Buradaki kişi de sayılacak.', silindi: 'Eklediğiniz yer kaldırıldı.' };
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => yakinlas()).observe(goruntu);
  goruntu.addEventListener('click', (e) => { if (yerlesik || asama !== 'onizleme') return; const m = DOKUNUS[grup.dokun(e)]; if (m) { ipucuKilit = 0; ipucuYaz(m); ipucuKilit = performance.now() + 2600; } });
  // Sayım ya da geri sayım sürerken "Kapat" sayımı bitirir ve sonucu gösterir (sayılanlar kaybolmaz).
  kapatD.addEventListener('click', () => { if (asama === 'sayim' || asama === 'geri-sayim') bitirSayim('Kamera kapatıldığı için sayım bitirildi.'); else ayaraDon(); });
  $('[data-ks-yeniden]').addEventListener('click', ayaraDon);
  kanal?.addEventListener('message', (e) => { if (e.data?.merhaba) tahtaYay(); });
  // Sayfadan ayrılınca kamera hemen kapanır; sürmekte olan sayım durdurulur.
  // Aşamadan bağımsız: açılmakta olan kamera da (nesil artar) bırakılır.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') { if (ekran === 'ana') ornek.basla(); return; }
    ornek.dur();
    if (kosu && kosu.surer()) return; // koşu kendi saatini korur (kosu-sayfa.js)
    if (asama === 'sayim' || asama === 'geri-sayim' || asama === 'video') bitirSayim('Uygulamadan ayrıldığınız için sayım durduruldu ve kamera kapatıldı.');
    else if (ekran === 'sahne') ayaraDon();
    else kapat();
  });
  // Başka sayfaya geçilirse de sayılanlar silinmez: testte onay bekleyen sonuç olarak cihazda durur.
  addEventListener('pagehide', () => { bitirSayim('Sayfadan ayrıldığınız için sayım durduruldu.'); kapat(); havuzBirak(true); ornek.dur(); });
  // Geri/ileri önbellekten dönüşte kamera kapalıdır; hazırlık ekranı gösterilir.
  addEventListener('pageshow', (e) => { if (e.persisted && ekran === 'sahne') ayaraDon(); });
  // Telefonda kenardan geri kaydırma kamera ekranını kapatır, açıldığı ekrana döner. Sayım sürüyorsa sayılanlar silinmez: sonuca/onaya
  // geçer. Süren ya da onaylanmamış koşu ekranda kalır.
  addEventListener('popstate', () => {
    if (asama === 'kapali' && !kosu?.surer()) { yonlendir(true); return; }
    history.pushState(null, '', adres);
    if (kosu?.surer()) kosu.geri(); else if (asama === 'onizleme') ayaraDon(); else bitirSayim('Geri dönüldüğü için sayım durduruldu.');
  });
  O.kur(() => ekran === 'ana' && asama === 'kapali' && !aciliyor && !kosu.surer()); // boştayken yeni sürüme kendiliğinden geçer
  kok.dataset.ksHazir = '1';
  hazirla().catch(() => {});
  yonlendir();
})();
