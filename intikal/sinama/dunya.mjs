// HİSAR İntikal – sınama dünyası: sahte sunucu + uygulamayı sunan küçük durağan sunucu + "telefon" (mobil tarayıcı bağlamı)
// ve gerçek kullanıcı akışlarını ARAYÜZ ÜZERİNDEN yürüten adımlar.
//
// İlke: şifreleme, kanal/jeton türetimi, hesap doğrulaması gibi protokol verilerini uygulamanın KENDİ kodu üretir;
// burada yalnız sayfa sürülür (tıklama, yazma, konum benzetimi). Tek istisna kurulumun kendisidir (`kurulumUret`):
// gerçekte de kurulum uygulamanın dışında, geliştirici aracıyla hazırlanır.
//
// Bağımlılık: yalnız Node yerleşikleri + playwright.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { SahteSunucu, sha256hex, istekOzeti } from './sahte-sunucu.mjs';
import { yerDosyalari } from './yer-dosyasi.mjs';
import { DIS_ADRES } from './dis-adresler.mjs';

export { SahteSunucu, sha256hex, istekOzeti };

const BURASI = path.dirname(fileURLToPath(import.meta.url));

// ─────────────────────────────────────────── playwright ───────────────────────────────────────────

let _pw = null;
/** playwright'i yükler: önce olağan ESM çözümlemesi; bulunamazsa NODE_PATH'e de bakan require (ESM, NODE_PATH'i kullanmaz). */
export async function playwrightYukle() {
  if (_pw) return _pw;
  try {
    _pw = await import('playwright');
  } catch (_) {
    _pw = createRequire(import.meta.url)('playwright');
  }
  if (_pw.default && !_pw.chromium) _pw = _pw.default;
  return _pw;
}
/**
 * Kapalı yerel vekil: Playwright yakalamasının kapsamadığı bağlantılar (şablondaki önceden bağlantı ipucu, sayfa
 * kapanırken giden keepalive istekleri) makineden çıkmasın diye dış trafik hiç dinlenmeyen bir kapıya gider.
 * Yerel uygulama sunucusu muaftır; sahte sunucunun yakaladığı istekler vekile hiç ulaşmaz.
 */
export const KAPALI_VEKIL = { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost,[::1]' };
/** Başsız Chromium açar. `playwright install` gerektirmez: kurulu tarayıcıyı kullanır. Dış trafik `KAPALI_VEKIL`'e gider. */
export async function tarayiciAc(secenekler = {}) {
  const { chromium } = await playwrightYukle();
  return chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'], proxy: KAPALI_VEKIL, ...secenekler });
}

// ─────────────────────────────────────────── uygulamayı sunma ───────────────────────────────────────────

const TUR = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.pbf': 'application/x-protobuf'
};
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
/**
 * Uygulamanın kök klasörünü bulur (içinde `intikal/index.html` olan klasör). Sıra: `--kok=` · HISAR_KOK · bu dosyadan yukarı doğru arama ·
 * komşu `v220/hisar` (dondurulmuş kopya). Elle verilen klasörde uygulama yoksa başkası denenmez: sınama yanlış kopyada geçerdi.
 */
export function uygulamaKoku(verilen) {
  const elle = verilen || arg('kok') || process.env.HISAR_KOK,
    adaylar = [elle];
  if (!elle)
    for (let d = BURASI, i = 0; i < 6; i++, d = path.dirname(d)) adaylar.push(d, path.join(d, 'hisar'), path.join(d, 'v220', 'hisar'));
  for (const a of adaylar) if (a && fs.existsSync(path.join(a, 'intikal', 'index.html'))) return path.resolve(a);
  throw new Error('Uygulama kökü bulunamadı: --kok=<içinde intikal/index.html olan klasör> ya da HISAR_KOK verin');
}
/**
 * Uygulamayı süreç içinde sunar (GitHub Pages düzeni: <kök>/intikal/ → /hisar/intikal/). Port işletim sisteminden alınır; çakışma olmaz.
 * `--url=` ya da HISAR_URL verilmişse sunucu açılmaz, o adres kullanılır.
 * @returns {Promise<{ url: string, kok: string|null, kapat: () => Promise<void> }>}
 */
export async function uygulamaSun({ kok, port = 0, url } = {}) {
  const hazirUrl = url || arg('url') || process.env.HISAR_URL;
  if (hazirUrl) return { url: hazirUrl.replace(/\/?$/, '/'), kok: null, kapat: async () => {} };
  const K = uygulamaKoku(kok);
  const kayit = []; // siteye gelen her istek (adres): "bağlantı kurulmadı" denemesi bunu sayar
  const U = { kok: K, kayit, belge: null }; // belge: sunulan index.html'i değiştiren işlev (hizmet işçisinin aldığı kopya da değişsin diye)
  const sunucu = http.createServer((req, res) => {
    kayit.push(req.url);
    let p;
    try {
      p = decodeURIComponent(req.url.split('?')[0]);
    } catch (_) {
      p = '/';
    }
    if (!p.startsWith('/hisar/')) {
      res.writeHead(404);
      return res.end('yok');
    }
    let f = path.join(K, p.slice('/hisar'.length));
    if (!f.startsWith(K)) {
      res.writeHead(403);
      return res.end();
    }
    try {
      if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    } catch (_) {}
    fs.readFile(f, (e, buf) => {
      if (e) {
        res.writeHead(404);
        return res.end('yok');
      }
      if (U.belge && /[\\/]index\.html$/.test(f)) buf = Buffer.from(U.belge(buf.toString('utf8')));
      const tur = TUR[path.extname(f)] || 'application/octet-stream';
      const h = { 'Content-Type': tur, 'Cache-Control': 'no-cache' };
      if (/text|javascript|json/.test(tur) && /gzip/.test(req.headers['accept-encoding'] || '')) {
        h['Content-Encoding'] = 'gzip';
        buf = zlib.gzipSync(buf, { level: 1 });
      }
      h['Content-Length'] = buf.length;
      res.writeHead(200, h);
      res.end(buf);
    });
  });
  await new Promise((coz, red) => sunucu.once('error', red).listen(port, '127.0.0.1', coz));
  return Object.assign(U, {
    url: 'http://127.0.0.1:' + sunucu.address().port + '/hisar/intikal/',
    kapat: () => new Promise(coz => { sunucu.closeAllConnections && sunucu.closeAllConnections(); sunucu.close(() => coz()); })
  });
}

// ─────────────────────────────────────────── kurulum (geliştirici aracının karşılığı) ───────────────────────────────────────────

/** Kısa deneme güzergahı. Yer adları ve konumlar UYDURMADIR: gerçek bir birliği ya da güzergahı göstermez. Nokta: [gidiş kodu, dönüş kodu, ad, açıklama, enlem, boylam, mola] */
export const ORNEK_NOKTALAR = [
  ['YÇN', 'YBN', 'Çınarlı', '', 39.7079, 34.4588, 0],
  ['YKN-1', 'YKN-2', 'Akpınar', '', 39.6452, 34.1576, 0],
  ['YKN-2', 'YKN-1', 'Yeşiltepe', '', 39.574, 33.8497, 1],
  ['YBN', 'YÇN', 'Güneşli', '', 39.9004, 32.8322, 0]
];
const b64url = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/**
 * Bir sınama kurulumu üretir: uygulamanın `it_cfg` nesnesi, ondan türeyen kanal/jeton ve kısa kurulum linki.
 * @param {object} [sec]
 * @param {string}  [sec.birlik]    birlik adı
 * @param {Array}   [sec.noktalar]  güzergah noktaları (en az 2; her biri en az 6 öğeli)
 * @param {boolean} [sec.kanalli]   false: paylaşım anahtarı olmayan (sunucuya hiçbir şey yazmayan) yerel kurulum
 * @param {object}  [sec.iletisim]  { kk, ak, tel }
 * @returns {{ cfg: object, kimlik: {jeton: string, kanal: string}|null, kisa: {id: string, anahtar: string, kod: string, dosya: string}, tamKod: string }}
 */
export function kurulumUret({ birlik = 'Sınama Taburu', noktalar = ORNEK_NOKTALAR, kanalli = true, iletisim } = {}) {
  const cfg = { u: birlik, p: noktalar.map(p => [...p]), n: iletisim || { kk: 'Konvoy Komutanı', ak: 'Artçı Komutanı', tel: '0500 000 00 00' } };
  let kimlik = null;
  if (kanalli) {
    // grup anahtarı (ham 32 bayt, base64) ve aktarma konusu: gerçekte kurulum hazırlanırken rastgele üretilir
    cfg.c = { k: randomBytes(32).toString('base64'), t: 'sinama' + randomBytes(9).toString('hex') };
    const jeton = sha256hex(cfg.c.k + '|gonder');
    kimlik = { jeton, kanal: sha256hex(jeton).slice(0, 24) };
  }
  // kısa link: <8 onaltılık kimlik>.<AES anahtarı>; şifreli kurulum uygulamanın yanındaki k/<kimlik>.txt dosyasında durur
  const id = randomBytes(4).toString('hex'), ham = randomBytes(16), iv = randomBytes(12);
  const sifreleyici = createCipheriv('aes-128-gcm', ham, iv);
  const sifreli = Buffer.concat([iv, sifreleyici.update(JSON.stringify(cfg), 'utf8'), sifreleyici.final(), sifreleyici.getAuthTag()]);
  const kisa = { id, anahtar: b64url(ham), kod: id + '.' + b64url(ham), dosya: sifreli.toString('base64') };
  return { cfg, kimlik, kisa, tamKod: Buffer.from(JSON.stringify(cfg), 'utf8').toString('base64') };
}

/**
 * Şifreli satırı çözer (yalnız sınamada DOĞRULAMA için: "sunucuya yazılan konum şu noktaya yakın mı" gibi).
 * Veri üretmek için kullanmayın; veriyi uygulama üretsin.
 */
export function satirCoz(kurulum, veri) {
  const a = Buffer.from(veri, 'base64'), anahtar = Buffer.from(kurulum.cfg.c.k, 'base64');
  const c = createDecipheriv('aes-256-gcm', anahtar, a.subarray(0, 12));
  c.setAuthTag(a.subarray(a.length - 16));
  return JSON.parse(Buffer.concat([c.update(a.subarray(12, a.length - 16)), c.final()]).toString('utf8'));
}

/**
 * Hazır dünya: sahte sunucu + uygulama sunucusu + bir kurulum (ana kanal, kısa link ve "kur" işlevinin vereceği kod ayarlanmış).
 * @returns {Promise<{ sunucu: SahteSunucu, kurulum: object, kanal: string, url: string, kayit: string[], kapat: () => Promise<void> }>} kayit: siteye gelen istekler
 */
export async function dunyaKur({ sunucu, kurulum, uygulama, ...sunucuSecenekleri } = {}) {
  const S = sunucu || new SahteSunucu(sunucuSecenekleri);
  const K = kurulum || kurulumUret();
  const U = await uygulamaSun(uygulama || {});
  kurulumTanit(S, K);
  return { sunucu: S, kurulum: K, kanal: K.kimlik ? K.kimlik.kanal : null, url: U.url, site: U, kayit: U.kayit, kapat: U.kapat };
}
/* Veri yalnız kendi sunucumuza gider (v280): kapanan eskisine hiçbir telefon istek göndermez. Süreç biterken tanıtılan her sahte sunucunun
   kaydına bakılır */
const SUNUCULAR = new Set();
process.on('exit', () => {
  // karşılaştırma için açılan eski sürümlerin telefonları (v220-…) sayılmaz
  const L = [...SUNUCULAR].flatMap(S => S.istekBul({ tur: 'eski' })).filter(k => !/^v220/.test(k.telefon));
  if (!L.length) return;
  console.error('BAŞARISIZ: eski sunucuya ' + L.length + ' istek gitti:\n  ' + L.slice(0, 5).map(istekOzeti).join('\n  '));
  process.exitCode = 1;
});
/** Kurulumu sahte sunucuya tanıtır: kısa link dosyası, ana kanal ve onaylı hesaba verilecek kurulum kodu. */
export function kurulumTanit(sunucu, kurulum) {
  SUNUCULAR.add(sunucu);
  sunucu.kisaLinkEkle(kurulum.kisa.id, kurulum.kisa.dosya);
  if (kurulum.kimlik) {
    if (!sunucu.anaKanal) sunucu.anaKanalAyarla(kurulum.kimlik.kanal);
    sunucu.kurulumKoduAyarla(kurulum.kimlik.kanal, kurulum.kisa.kod);
    sunucu.bildirimAnahtari.set(kurulum.kimlik.kanal, kurulum.cfg.c.k);
  }
  return sunucu;
}

// ─────────────────────────────────────────── telefon ───────────────────────────────────────────

const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
let _telefonNo = 0;

/**
 * Bir "telefon" açar: mobil tarayıcı bağlamı + sahte sunucuya bağlı tek sayfa.
 * @param {import('playwright').Browser} browser
 * @param {SahteSunucu} sunucu
 * @param {object} [sec]
 * @param {string}  [sec.url]            uygulamanın adresi (dunyaKur().url)
 * @param {string}  [sec.ad]             kayıtlarda ve ekran görüntülerinde görünecek ad
 * @param {object}  [sec.kurulum]        kurulumUret() sonucu
 * @param {'link'|'yerel'|'yok'} [sec.kurulumYolu]  'link': #a= kısa linkiyle (varsayılan) · 'yerel': it_cfg yerel depoya yazılır · 'yok': kurulumsuz açılır
 * @param {string}  [sec.linkEki]        kısa linke eklenecek son ek ('.arac' → araç daveti, '.izle-<c>' → izleme linki)
 * @param {object}  [sec.hesap]          hazirHesap() sonucu: arayüzden kayıt yapmadan oturumu açık başlatır
 * @param {object}  [sec.depo]           ilk açılıştan önce yerel depoya yazılacak ek anahtarlar ({ it_izle: 1 } gibi)
 * @param {[number, number]|null} [sec.konum]  [enlem, boylam]; null: konum henüz bilinmiyor (konumAyarla ile sonradan verilir)
 * @param {boolean|'sor'} [sec.konumIzni] konum izni verilsin mi (varsayılan: true; false → konum istekleri "izin yok" hatası alır;
 *                                       'sor' → izin hiç sorulmamış ilk açılış: izin kaydı "prompt" der, ilk konum isteği telefonun
 *                                       sorusuna "İzin Ver" denmiş gibi karşılanır, kayıt "granted" olur; istek sayısı __sinamaKonum.istek)
 * @param {'sahte'|'tarayici'} [sec.konumKipi]  'sahte' (varsayılan): sayfadaki navigator.geolocation denetlenebilir bir sahteyle değiştirilir
 *                                       (hız/yön verilebilir, her yeni dinleyici konumu hemen alır) · 'tarayici': Playwright'ın kendi benzetimi
 *                                       (Chromium her konum değişiminde dinleyicilere önce "konum alınamadı" hatası yollar; bkz. README)
 * @param {'block'|'allow'} [sec.serviceWorkers]
 * @param {boolean} [sec.vektorHarita]   true: vektör harita (MapLibre) denensin; varsayılan false → karo haritası (hafif ve belirlenimci)
 * @param {boolean} [sec.guvenliMod]    true: güvenli mod açık (yayındaki varsayılan; harita-tr/, dış istek yok); varsayılan false → normal mod (window.__GUV_KAPALI)
 * @param {'kabul'|'ret'|Function} [sec.diyalog]  yerel confirm()/alert() pencerelerine yanıt (varsayılan: kabul)
 * @param {boolean} [sec.ac]             sayfayı hemen aç ve uygulamanın hazır olmasını bekle (varsayılan: true)
 * @param {object}  [sec.baglam]         browser.newContext'e eklenecek seçenekler
 * @param {boolean} [sec.bagimsiz]       true: ana ekrana eklenmiş uygulama gibi açılır (navigator.standalone = true; iPhone'un ana ekran kipi)
 * @param {object}  [sec.dis]            bu telefona özel üçüncü taraf sahte ayarları (bkz. sahte-sunucu.mjs → bagla)
 * @param {object|'gercek'} [sec.isaret] haritadaki ışık, kamera ve karakollar (isaretDosyasi biçiminde); varsayılan: hiçbiri (gerçek bir radar
 *                                       sınamanın ortasında uyarı vermesin) · 'gercek': uygulamanın kendi dosyası
 * @param {object[]|Function|'gercek'} [sec.yer]  yer listesi (yer-dosyasi.mjs: [{ ll, tur, marka, ad, yon, oto, … }]); varsayılan: hiç yer yok ·
 *                                       işlev: dosya adı → içeriği (boş: 404) · 'gercek': uygulamanın kendi listesi (harita-tr/yer-…)
 */
export async function telefonAc(browser, sunucu, sec = {}) {
  const s = { ad: 'telefon' + ++_telefonNo, kurulumYolu: sec.kurulum ? 'link' : 'yok', konum: [39.7079, 34.4588], konumIzni: true, konumKipi: 'sahte', serviceWorkers: 'block', vektorHarita: false, guvenliMod: false, diyalog: 'kabul', ac: true, linkEki: '', ...sec };
  if (!s.url) throw new Error('telefonAc: url gerekli (dunyaKur().url)');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', userAgent: ANDROID_UA,
    serviceWorkers: s.serviceWorkers, permissions: s.konumIzni && s.konumIzni !== 'sor' ? ['geolocation'] : [],
    ...(s.konum && s.konumKipi === 'tarayici' ? { geolocation: { latitude: s.konum[0], longitude: s.konum[1], accuracy: 8 } } : {}),
    ...(s.baglam || {})
  });
  context.setDefaultTimeout(15000);
  const bag = await sunucu.bagla(context, { ad: s.ad, uygulama: s.url, dis: s.dis || {} });
  if (s.isaret !== 'gercek') {
    const isaret = isaretDosyasi(s.isaret);
    await context.route('**/harita-tr/isaret-*.json.gz', r => r.fulfill({ contentType: 'application/gzip', body: isaret }));
  }
  if (s.yer !== 'gercek') {
    // yerleşim adları: normal modda hiç yok, güvenli modda uygulamanın eski dizini (harita-tr/ara/dizin.json.gz)
    const D = typeof s.yer === 'function' ? null : yerDosyalari(s.yer, s.guvenliMod ? null : []);
    await context.route('**/harita-tr/yer-*/**', r => {
      const ad = r.request().url().replace(/^.*\/harita-tr\/yer-[^/]+\/|\?.*$/g, ''),
        d = D ? D[ad] : s.yer(ad);
      return r.fulfill(d ? { contentType: 'application/gzip', body: d } : { status: 404, body: 'yok' });
    });
  }
  /* setOffline yalnız tarayıcının ağını keser: sahte sunucunun tarayıcı içinde yakaladığı istekler (Supabase, üçüncü taraf, kısa link)
     yine yanıtlanırdı. Çevrimdışıyken bağlamdaki bütün istekler "bağlantı yok" hatasıyla kesilir (sonra kurulan yakalama önce çalışır;
     hizmet işçisinin önbellekten verdiği yanıtlar etkilenmez). */
  const agAc = context.setOffline.bind(context),
    agYok = r => r.abort('internetdisconnected').catch(() => {});
  let cevrimdisi = false;
  context.setOffline = async kapali => {
    kapali = !!kapali;
    if (kapali !== cevrimdisi) {
      cevrimdisi = kapali;
      if (kapali) await context.route('**/*', agYok);
      else await context.unroute('**/*', agYok);
    }
    return agAc(kapali);
  };

  // yerel depo tohumu: yalnız İLK belge yüklemesinde yazılır (uygulamanın kendi yenilemelerinde yeniden yazılmaz)
  const depo = { ...(s.depo || {}) };
  if (!s.vektorHarita) depo.it_vkSorun = Date.now() + 30 * 864e5; // çizim harita kapalı sayılır (030 vkSorunlu) → karo haritası
  // güvenli mod v272'den beri hep açıktır (uygulamada kapatılamaz). Eski akışlar yabancı hizmetlerin taklidiyle çalıştığından sayfanın
  // başındaki bekçi (sablon.html) sınamada bu işaretle kurulmaz. Yayındaki hâli sınamak için: guvenliMod: true
  if (!s.guvenliMod)
    await context.addInitScript(d => {
      window.__GUV_KAPALI = true;
      window.__DIS = d;
    }, DIS_ADRES);
  // konum bildirimi (v242, 486): paylaşım başlayınca "Konumunuz kime bildirilsin?" bir kez sorulur; sınamalarda "kimseye" seçili
  // başlar (araya pencere girmesin). Soruyu ve bildirimi sınamak için: depo: { it_kbKime: null }
  if (!('it_kbKime' in depo)) depo.it_kbKime = { c: '' };
  // "Hangi araçtasınız?" (v252, 531): notta birden çok araç varsa yola çıkınca bir kez sorulur; sınamalarda sorulmaz. Soruyu sınamak için:
  // depo: { it_aracimSor: null }
  if (!('it_aracimSor' in depo)) depo.it_aracimSor = '*';
  // veri sunucusu (v280, 015): telefon kendi sunucumuzda başlar. Eski sunucudan gelen telefonu sınamak için: depo: { it_sunucu: null }
  if (!('it_sunucu' in depo)) depo.it_sunucu = 1;
  // ayrıntılar (v248, 120) uygulamada kapalı başlar; sınamalarda açıktır (içindeki düğme ve bilgiler sınanır). Uygulamadaki başlangıcı
  // sınamak için: depo: { it_kucuk: null }
  if (!('it_kucuk' in depo)) depo.it_kucuk = 0;
  if (s.kurulum && s.kurulumYolu === 'yerel') depo.it_cfg = s.kurulum.cfg;
  if (s.hesap) Object.assign(depo, s.hesap.depo);
  await context.addInitScript(tohum => {
    try {
      if (!localStorage.getItem('__sinama_tohum')) {
        localStorage.setItem('__sinama_tohum', '1');
        for (const [k, v] of Object.entries(tohum)) localStorage.setItem(k, JSON.stringify(v));
      }
    } catch (_) {}
    // telefonların "Paylaş" penceresi: başsız tarayıcıda yoktur; paylaşılan metin yakalanır (telefon.paylasilanlar())
    const paylas = async veri => {
      let L = [];
      try { L = JSON.parse(localStorage.getItem('__sinama_paylasim')) || []; } catch (_) {}
      L.push({ baslik: (veri && veri.title) || '', metin: (veri && veri.text) || '', url: (veri && veri.url) || '', dosyalar: Array.from((veri && veri.files) || []).map(f => f.name + ' · ' + f.type), zaman: Date.now() });
      localStorage.setItem('__sinama_paylasim', JSON.stringify(L));
    };
    try { Object.defineProperty(Navigator.prototype, 'share', { configurable: true, writable: true, value: paylas }); } catch (_) {}
    try { Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, writable: true, value: () => true }); } catch (_) {}
  }, depo);

  // ana ekrandaki uygulama (iPhone'da navigator.standalone): uygulama BAGIMSIZ'a göre başka yol izler (kurulum taşıma, konum adımları)
  if (s.bagimsiz)
    await context.addInitScript(() => {
      try { Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true }); } catch (_) {}
    });
  if (s.konumKipi === 'sahte') await context.addInitScript(sahteKonumBetigi, { konum: s.konum ? { enlem: s.konum[0], boylam: s.konum[1], dogruluk: 8 } : null, izin: s.konumIzni === 'sor' ? 'sor' : !!s.konumIzni });

  const page = await context.newPage();
  const t = new Telefon({ ad: s.ad, sunucu, context, page, url: s.url, kurulum: s.kurulum || null, bag, konumKipi: s.konumKipi });
  page.on('console', m => {
    if (m.type() === 'error') t.konsolHatalari.push(m.text());
  });
  page.on('pageerror', e => t.sayfaHatalari.push(String((e && e.stack) || e)));
  page.on('dialog', async d => {
    t.diyaloglar.push({ tur: d.type(), metin: d.message() });
    try {
      if (typeof s.diyalog === 'function') await s.diyalog(d);
      else if (s.diyalog === 'ret') await d.dismiss();
      else await d.accept();
    } catch (_) {}
  });
  if (s.ac) {
    const hash = s.kurulum && s.kurulumYolu === 'link' ? '#a=' + s.kurulum.kisa.kod + s.linkEki : '';
    await t.git(hash);
  }
  return t;
}

/**
 * Sayfada çalışır (her belge yüklenirken, uygulamadan önce): navigator.geolocation yerine denetlenebilir bir sahte koyar.
 * Son konum yerel depoda tutulur; uygulama sayfayı yenilese de konum kaybolmaz.
 */
function sahteKonumBetigi(ilk) {
  const ANAHTAR = '__sinama_konum';
  let kayitli = null;
  try { kayitli = JSON.parse(localStorage.getItem(ANAHTAR)); } catch (_) {}
  const D = (window.__sinamaKonum = { konum: kayitli || ilk.konum, hata: ilk.izin ? null : 1, izleyenler: new Map(), bekleyenler: new Set(), no: 0, istek: 0 });
  // 'sor': izin hiç sorulmamış (izin kaydı "prompt"); ilk konum isteği "İzin Ver" sayılır, kayıt "granted" olur (yenilemede de)
  const IZIN = '__sinama_izinVerildi';
  const istendi = () => {
    D.istek++;
    if (ilk.izin === 'sor') try { localStorage.setItem(IZIN, '1'); } catch (_) {}
  };
  if (ilk.izin === 'sor' && typeof Permissions !== 'undefined') {
    const asil = Permissions.prototype.query;
    const durum = () => { try { return D.istek || localStorage.getItem(IZIN) ? 'granted' : 'prompt'; } catch (_) { return 'prompt'; } };
    try {
      Object.defineProperty(Permissions.prototype, 'query', {
        configurable: true, writable: true,
        value(d) {
          if (d && d.name === 'geolocation') return Promise.resolve({ name: 'geolocation', get state() { return durum(); }, onchange: null, addEventListener() {}, removeEventListener() {} });
          return asil.call(this, d);
        }
      });
    } catch (_) {}
  }
  // yas (ms): telefonun önbellekten verdiği eski konum; saati, konumun verildiği ana göre sabittir (her istekte aynı eski konum döner)
  const saatle = k => (k && k.yas && !k.ts ? Object.assign(k, { ts: Date.now() - k.yas }) : k);
  saatle(D.konum);
  const konumNesnesi = k => ({
    coords: { latitude: k.enlem, longitude: k.boylam, accuracy: k.dogruluk == null ? 8 : k.dogruluk, altitude: null, altitudeAccuracy: null, heading: k.yon == null ? null : k.yon, speed: k.hiz == null ? null : k.hiz },
    timestamp: k.ts || Date.now()
  });
  const hataNesnesi = kod => ({ code: kod, message: '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
  const cagir = (f, v) => { try { f && f(v); } catch (e) { setTimeout(() => { throw e; }, 0); } };
  const G = {
    getCurrentPosition(ok, no, sec) {
      istendi();
      setTimeout(() => {
        if (D.hata) return cagir(no, hataNesnesi(D.hata));
        if (D.konum) return cagir(ok, konumNesnesi(D.konum));
        // konum henüz yok: gelene dek beklet; süre dolarsa zaman aşımı
        const b = { ok, no, z: null };
        const sure = sec && isFinite(sec.timeout) ? sec.timeout : 0;
        if (sure > 0) b.z = setTimeout(() => { if (D.bekleyenler.delete(b)) cagir(no, hataNesnesi(3)); }, sure);
        D.bekleyenler.add(b);
      }, 0);
    },
    watchPosition(ok, no) {
      istendi();
      const id = ++D.no;
      D.izleyenler.set(id, { ok, no });
      setTimeout(() => {
        if (!D.izleyenler.has(id)) return;
        if (D.hata) cagir(no, hataNesnesi(D.hata));
        else if (D.konum) cagir(ok, konumNesnesi(D.konum));
      }, 0);
      return id;
    },
    clearWatch(id) { D.izleyenler.delete(id); }
  };
  try { Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => G }); } catch (_) {}
  try { Object.defineProperty(navigator, 'geolocation', { configurable: true, get: () => G }); } catch (_) {}
  D.ayarla = k => {
    D.konum = saatle(k);
    D.hata = null;
    try { localStorage.setItem(ANAHTAR, JSON.stringify(k)); } catch (_) {}
    const p = konumNesnesi(k);
    for (const w of [...D.izleyenler.values()]) cagir(w.ok, p);
    for (const b of [...D.bekleyenler]) { clearTimeout(b.z); D.bekleyenler.delete(b); cagir(b.ok, p); }
    return D.izleyenler.size;
  };
  D.hataVer = kod => {
    D.hata = kod || null;
    if (!kod) return;
    for (const w of [...D.izleyenler.values()]) cagir(w.no, hataNesnesi(kod));
    for (const b of [...D.bekleyenler]) { clearTimeout(b.z); D.bekleyenler.delete(b); cagir(b.no, hataNesnesi(kod)); }
  };
}

/** Açık bir telefon: sayfa + bağlam + toplanan hatalar. Adımlar (aşağıdaki işlevler) ilk bağımsız değişken olarak bunu alır. */
export class Telefon {
  constructor(o) {
    Object.assign(this, o);
    this.konsolHatalari = [];
    this.sayfaHatalari = [];
    this.diyaloglar = [];
  }
  /** Uygulamayı açar (isteğe bağlı #… ekiyle) ve hazır olmasını bekler. */
  async git(hash = '') {
    return this.adresAc(this.url + hash);
  }
  /** Tam bir adresi (ör. paylaşılan davet/izleme linki) açar ve uygulamanın hazır olmasını bekler. */
  async adresAc(adres) {
    // aynı sayfada yalnız # kısmı değişirse tarayıcı yeniden yüklemez; link "yeni açılmış" gibi olsun
    if (this.page.url().split('#')[0] === adres.split('#')[0]) await this.page.goto('about:blank');
    await this.page.goto(adres, { waitUntil: 'domcontentloaded' });
    await uygulamaHazir(this);
    return this;
  }
  /** Uygulamanın sayfayı kendisinin yenilediği eylemler için: eylemi yapar, YENİ belgenin hazır olmasını bekler. */
  async yenilenmeBekle(eylem, { zamanAsimi = 30000 } = {}) {
    const once = await this.page.evaluate(() => performance.timeOrigin);
    await eylem();
    await this.page.waitForFunction(o => performance.timeOrigin !== o && window.__hazir === 1 && !document.getElementById('acilis'), once, { timeout: zamanAsimi });
    return this;
  }
  /** Sayfayı yeniler (aynı yerel depoyla) ve hazır olmasını bekler. */
  async yenile() {
    // kapanan pencerenin geri aldığı geçmiş adımı yenilemeyi kesebilir (yavaş makinede): yeniden denenir
    for (let i = 0; ; i++)
      try {
        await this.page.reload({ waitUntil: 'domcontentloaded' });
        break;
      } catch (e) {
        if (i > 2 || !/ERR_ABORTED/.test(e.message)) throw e;
        await this.page.waitForTimeout(300);
      }
    await uygulamaHazir(this);
    return this;
  }
  /**
   * Konum benzetimi: yeni konumu bildirir (uygulamanın bütün konum dinleyicileri tetiklenir).
   * @param {{ dogruluk?: number, hiz?: number|null, yon?: number|null }} [ek]  doğruluk (m), hız (m/sn), yön (derece); hız/yön yalnız 'sahte' kipte iletilir
   */
  async konumAyarla(enlem, boylam, ek = {}) {
    const k = { enlem, boylam, dogruluk: 8, hiz: null, yon: null, ...(typeof ek === 'number' ? { dogruluk: ek } : ek) };
    if (this.konumKipi === 'tarayici') await this.context.setGeolocation({ latitude: enlem, longitude: boylam, accuracy: k.dogruluk });
    else await this.page.evaluate(x => window.__sinamaKonum.ayarla(x), k);
  }
  /** Konum hatası benzetimi ('sahte' kip): 1 izin yok · 2 konum alınamıyor · 3 zaman aşımı · null: hatayı kaldır. */
  async konumHatasi(kod) {
    await this.page.evaluate(x => window.__sinamaKonum.hataVer(x), kod);
  }
  /** Yerel depodan bir anahtarı okur (uygulamanın `store.get` karşılığı). */
  async depoOku(anahtar) {
    return this.page.evaluate(k => {
      try {
        return JSON.parse(localStorage.getItem(k));
      } catch (_) {
        return null;
      }
    }, anahtar);
  }
  /** Uygulamanın "Paylaş" ile verdiği metinler (davet/izleme linkleri …): [{ baslik, metin, url, zaman }] */
  async paylasilanlar() {
    return (await this.depoOku('__sinama_paylasim')) || [];
  }
  /** Son paylaşılan metindeki uygulama linki (yoksa null). */
  async paylasilanLink() {
    const L = await this.paylasilanlar();
    for (let i = L.length - 1; i >= 0; i--) {
      const m = /https?:\/\/\S+#(?:a=\S+|arac|izle\S*)/.exec(L[i].metin + ' ' + L[i].url);
      if (m) return m[0];
    }
    return null;
  }
  /** Bu telefonun kullandığı hesap (yerel depodaki `it_hesap`). */
  hesap() {
    return this.depoOku('it_hesap');
  }
  /** O an açık pencerelerin (`.ov.open`) kimlikleri. */
  acikPencereler() {
    return this.page.evaluate(() => [...document.querySelectorAll('.ov.open')].map(x => x.id || x.className));
  }
  /** Görünen bildirim şeridi (toast) metni; yoksa ''. */
  toast() {
    return this.page.evaluate(() => {
      const e = document.getElementById('toast');
      return e && e.style.display !== 'none' ? e.textContent : '';
    });
  }
  /** Ekran görüntüsü kaydeder; dosya yolunu döndürür. */
  async ekranGoruntusu(dosya, sec = {}) {
    fs.mkdirSync(path.dirname(dosya), { recursive: true });
    await this.page.screenshot({ path: dosya, animations: 'disabled', ...sec });
    return dosya;
  }
  /** Sunucunun bu telefondan gördüğü istekler. */
  istekler(suzgec = {}) {
    return this.sunucu.istekBul({ ...suzgec, telefon: this.ad });
  }
  /** Beklenmeyen hata var mı: sayfa hataları + (ağ kaynaklı olmayan) konsol hataları. */
  hatalar() {
    const agGurultusu = /Failed to load resource|net::ERR_|ERR_FAILED|ERR_BLOCKED_BY_CLIENT|ERR_CONNECTION/;
    return [...this.sayfaHatalari, ...this.konsolHatalari.filter(x => !agGurultusu.test(x))];
  }
  async kapat() {
    try {
      await this.context.close();
    } catch (_) {}
  }
}

// ─────────────────────────────────────────── bekleme yardımcıları ───────────────────────────────────────────

/** Koşul doğru olana dek yoklar (sabit bekleme yerine). Koşul eşzamansız olabilir; doğrumsu ilk değer döner. */
export async function bekle(kosul, { zamanAsimi = 15000, aralik = 100, aciklama = '' } = {}) {
  const son = Date.now() + zamanAsimi;
  let sonHata = null;
  for (;;) {
    try {
      const v = await kosul();
      if (v) return v;
    } catch (e) {
      sonHata = e;
    }
    if (Date.now() > son) throw new Error('bekle zaman aşımı (' + zamanAsimi + ' ms)' + (aciklama ? ': ' + aciklama : '') + (sonHata ? ' — son hata: ' + sonHata.message : ''));
    await new Promise(r => setTimeout(r, aralik));
  }
}
/** Sınama doğrulaması: koşul yanlışsa iletiyle hata fırlatır. */
export function dogrula(kosul, ileti) {
  if (!kosul) throw new Error('DOĞRULAMA: ' + ileti);
  return kosul;
}

/** Uygulamanın açılıp hazır olmasını bekler (`window.__hazir`) ve açılış ekranının kalkmasını. */
export async function uygulamaHazir(telefon, { zamanAsimi = 20000 } = {}) {
  await telefon.page.waitForFunction(() => window.__hazir === 1 && !document.getElementById('acilis'), null, { timeout: zamanAsimi });
  return telefon;
}

// ─────────────────────────────────────────── arayüz seçicileri ───────────────────────────────────────────
// Arayüz yeniden yazılınca yalnız burası ve aşağıdaki adımlar uyarlanır; sahte sunucu ve örnekler aynı kalır.

export const SECICI = {
  // alttaki panelin düğmeleri (v248): yol (Yola çık / Durdur / İzlemeyi bırak) | izle | not | msj | menu ("Tümü")
  altSekme: k => (k === 'menu' ? '#anaMenu' : '#altNav .anB[data-k=' + k + ']'),
  cekmece: '#cekmece.acik',
  cekmeceOge: id => '#cekmece #' + id, // yeni çekmecede menü düğmelerinin kendisi çekmecenin içindedir
  hesap: {
    pencere: '#ovHesap', sekme: k => '#hsSek button[data-k=' + k + ']', ad: '#hsAd', sifre: '#hsSifre', sifre2: '#hsSifre2', giris: '#hsGiris', kayit: '#hsKayit',
    durum: '#hsDur', bekle: '#hsBekle', bekleMetin: '#hsBekleMetin', durumKontrol: '#hsDurumB', kodVar: '#hsKodVar',
    rutbe: '#hsRutbe', sinif: '#hsSinif', adi: '#hsAdi', soyadi: '#hsSoyadi', bolum: '#hsBl', takim: '#hsTk', gorev: '#hsGorev'
  },
  kur: { pencere: '#kur', kod: '#kurKod', dugme: '#kurBtn' },
  izleyenler: { pencere: '#ovIzl', kapat: '#izlKapat', liste: '#hsListe', satir: '#hsListe .hsS', hesapDugmesi: '#kimDegis' },
  /* baslat: ana ekranın ilk büyük düğmesi (güzergah hazırsa intikali başlatır, sürerken "Durdur", izlerken "İzlemeyi bırak");
     izle: gizli "Uzaktan izle" düğmesi, yalnız durum için (.on = izleniyor); eski #bStart da durumu taşır (.stop = takip sürüyor) */
  ana: { baslat: '#anaYol', izle: '#bIzle', durum: '#durum', birlik: '#hBirlik', menu: '#anaMenu' }
};

/** Özelliklerin kimlikleri. Hepsi "Tümü" yaprağındadır (v248): alttan açılan tek yaprak, gruplu simge ızgarası (.menu-grup).
 *  `konvoyDurumu` (bKd) görünmez: yerini "Konvoyu izle" aldı, kimliği doğrudan tetiklemek için durur. */
export const MENU = {
  konvoyuIzle: 'bKonvoyIzle', yonDegis: 'bYonDegis', yoldaBildir: 'bYolBildir', asistan: 'bAsistan', yerAra: 'bYerAra', haritaTuru: 'bKatman',
  izinliIntikal: 'bGorev', hizliKonvoy: 'bHizli', guzergah: 'bDuzenle', konvoyDurumu: 'bKd', harekatMerkezi: 'bHm', hizIhlalleri: 'bHz', canliKonum: 'bCanli',
  rapor: 'bRapor', bilgiNotu: 'bAyar', profil: 'bProfil', hesaplar: 'bIzl', bildirimler: 'bBildM', yonetim: 'bYon', aracDavet: 'bAracDavet', aracKatil: 'bAracKatil',
  konumBildirimi: 'bKonumBildir'
};

/** Örnek personel (uydurma adlar). Ad denetimi "test", "deneme" gibi sözcükleri reddeder; gerçekçi ad kullanın. */
export const KISILER = {
  kurucu: { rutbe: 'Yzb.', sinif: 'Tnk.', adi: 'Kemal', soyadi: 'Aydın', bl: 'Tabur Karargâhı', tk: 'Karargâh', gorev: 'Tabur Komutanı' },
  bolukKomutani: { rutbe: 'Ütğm.', sinif: 'Tnk.', adi: 'Selim', soyadi: 'Kaya', bl: "1'inci Bölük", tk: 'Bölük Karargâhı', gorev: 'Bölük Komutanı' },
  surucu: { rutbe: 'Uzm.Çvş.', sinif: '', adi: 'Murat', soyadi: 'Demir', bl: "1'inci Bölük", tk: "2'nci Takım", gorev: 'Sürücü' },
  nisanci: { rutbe: 'Çvş.', sinif: '', adi: 'Emre', soyadi: 'Yıldız', bl: "1'inci Bölük", tk: "2'nci Takım", gorev: 'Nişancı' },
  muhabere: { rutbe: 'Astsb.Çvş.', sinif: 'Mu.', adi: 'Hakan', soyadi: 'Polat', bl: "2'nci Bölük", tk: "1'inci Takım", gorev: 'Muhabere' }
};
const trBas = s => String(s || '').trim().split(/\s+/).map(w => (w ? w[0].toLocaleUpperCase('tr-TR') + w.slice(1).toLocaleLowerCase('tr-TR') : '')).join(' ');
/** Uygulamanın gösterdiği ad: "Tnk.Yzb. Kemal AYDIN" */
export const gorunenAd = p => ((p.sinif || '') + (p.rutbe || '')).trim() + ' ' + trBas(p.adi) + ' ' + String(p.soyadi || '').trim().toLocaleUpperCase('tr-TR');
/** Giriş adı: "Kemal Aydın" */
export const girisAdi = p => trBas(p.adi) + ' ' + trBas(p.soyadi);

// ─────────────────────────────────────────── gezinme ───────────────────────────────────────────

/** Sayfada çalışır: açık çekmeceyi görünümden bağımsız kapatır (kapatma düğmesi → uygulamanın işlevi → perde). */
const CEKMECE_KAPAT = () => {
  const c = document.getElementById('cekmece');
  if (!c || !c.classList.contains('acik')) return;
  const x = document.getElementById('ckKapat') || c.querySelector('[data-kapat], [aria-label="Menüyü kapat"]');
  if (x) x.click();
  else if (typeof window.cekmeceKapat === 'function') window.cekmeceKapat();
  else { const pr = document.getElementById('cekPerde'); if (pr) pr.click(); }
};
/**
 * Açık bir pencereyi kendi kapatma düğmesiyle kapatır. `id` verilmezse en üstteki açık pencere kapatılır.
 * Kapatma düğmesi: yeni pencere sözleşmesindeki `[data-kapat]` / `.p-kapat`; yoksa v220'nin `.psX` / `.mx` düğmeleri.
 * Görünür bir kapatma düğmesi yoksa (ör. yanıt bekleyen kutu) uygulamanın `pencereKapat(id)` işleviyle kapatılır.
 */
export async function pencereKapat(telefon, id) {
  const p = telefon.page;
  const hedef = id || (await p.evaluate(() => {
    const L = [...document.querySelectorAll('.ov.open')];
    if (!L.length) return null;
    // en üstteki: yeni altyapıda en büyük --kat, yoksa belgede sonuncu
    const kat = o => +getComputedStyle(o).getPropertyValue('--kat') || 0;
    return L.reduce((a, o) => (kat(o) >= kat(a) ? o : a)).id;
  }));
  if (!hedef) return false;
  const dugme = p.locator('#' + hedef + '.open').locator('.p-kapat:visible, [data-kapat]:visible, .psX:visible, .mx:visible, [aria-label=Kapat]:visible').first();
  let tiklandi = false;
  if (await dugme.count()) {
    try { await dugme.click({ timeout: 2500 }); tiklandi = true; } catch (e) { if (!e || e.name !== 'TimeoutError') throw e; }
  }
  if (!tiklandi) await p.evaluate(i => { if (typeof window.pencereKapat === 'function') window.pencereKapat(i); else document.getElementById(i).classList.remove('open'); }, hedef);
  await p.waitForFunction(i => !document.getElementById(i).classList.contains('open'), hedef);
  return true;
}
/** Paylaşım sürerken 5 dakika dokunulmayan telefonda (sahte saatle ileri sarılınca da) siyah şarj ekranı açılır (v248): kullanıcı önce
 *  ekrana dokunur. Ekran açık değilse bir şey yapmaz. */
export async function sarjdanCik(telefon) {
  const p = telefon.page;
  if (!(await p.locator('#sarjE:visible').count())) return false;
  await p.click('#sarjAc');
  await p.waitForSelector('#sarjE', { state: 'hidden' });
  return true;
}
/** Ana ekrana (haritaya) döner: açık çekmeceyi ve pencereleri kullanıcının yapacağı gibi kapatır. */
export async function anaEkran(telefon) {
  const p = telefon.page;
  await sarjdanCik(telefon);
  await p.evaluate(CEKMECE_KAPAT);
  for (let i = 0; i < 6 && (await pencereKapat(telefon)); i++);
  await p.waitForFunction(() => !document.querySelector('.ov.open') && !document.querySelector('#cekmece.acik'));
  // hızlı konvoyun ekranından (v267; "Yol tarifi"ninki açık kalır)
  if (await p.evaluate(() => document.body.classList.contains('ytKon'))) {
    await p.evaluate(() => document.getElementById('ytKapat').click());
    await p.waitForFunction(() => !document.body.classList.contains('ytAcik'));
  }
  // tam ekran açılmış haritadan (boştayken) ana ekrana (v261); yatayda ve biten intikalin görünümünde dönülecek ekran yoktur
  if (await p.evaluate(() => document.body.classList.contains('evh') && !document.body.classList.contains('akGoster') && !!document.getElementById('evDon').offsetParent)) {
    await p.evaluate(() => document.getElementById('evDon').click());
    await p.waitForFunction(() => document.body.classList.contains('ev'));
  }
}
/**
 * Boştaki telefonda ana ekrandaki haritayı tam ekran açar (v261): ana ekranda harita düğmeleri, yaprak ve yer çipleri görünmez. Harita zaten
 * tam ekransa (yolda, izlerken, yatayda) bir şey yapmaz.
 */
export async function haritaAc(telefon) {
  const p = telefon.page;
  if (!(await p.evaluate(() => document.body.classList.contains('ev')))) return;
  await p.evaluate(() => document.getElementById('evAc').click());
  // komutanın telefonu tam o sırada yoldaki konvoyu izlemeye başlayabilir (560): o zaman harita zaten tam ekrandır, 'evh' yazılmaz
  await p.waitForFunction(() => !document.body.classList.contains('ev'));
}
/**
 * Menüden bir öğe seçer. `id`: menü düğmesinin kimliği (MENU içindekilerden biri: 'bKd', 'bHizli' …).
 *
 * Varsayılan yol ('kimlik') menünün GÖRÜNÜMÜNE BAĞLI DEĞİLDİR; çekmece/menü yeniden kurulurken de çalışır:
 *   · `#<id>` düğmesi görünüyorsa kullanıcı gibi tıklanır;
 *   · görünmüyorsa doğrudan `click()` ile tetiklenir (v220'de de çekmece öğeleri aynı şeyi yapar: asıl düğmeler kapalı menüde durur).
 *     Tetiklemeden önce, çekmecenin açılırken yaptığı gibi açık çekmece ve pencereler kapatılır.
 * Düğme `hidden`/`disabled` ise (öğe o kullanıcıya ya da o duruma kapalı) hata verir; yine de tetiklemek için `{ zorla: true }`.
 * `{ yol: 'cekmece' }`: "Tümü" yaprağından, kullanıcının yaptığı gibi (Tümü → özellik; Gelişmiş'teyse o bölüm de açılır;
 *   yalnız aramada çıkan özellikse (.menu-ek) adı arama kutusuna yazılır).
 *   Görünüme bağlıdır.
 */
export async function menuSec(telefon, id, { yol = 'kimlik', zorla = false } = {}) {
  await sarjdanCik(telefon);
  if (yol === 'cekmece') return cekmecedenSec(telefon, id, { zorla });
  const p = telefon.page, dugme = p.locator('#' + id);
  if (!(await dugme.count())) throw new Error('menuSec: sayfada böyle bir menü düğmesi yok: #' + id);
  const d = await dugme.evaluate(e => ({ gizli: !!e.hidden, kapali: !!e.disabled }));
  if ((d.gizli || d.kapali) && !zorla) throw new Error('menuSec: #' + id + ' bu durumda ' + (d.gizli ? 'gizli' : 'kapalı') + ' (yetki ya da durum gereği); yine de tetiklemek için { zorla: true }');
  if (await dugme.isVisible()) {
    try {
      await dugme.click({ timeout: 2500 });
      return;
    } catch (e) {
      if (!e || e.name !== 'TimeoutError') throw e; // görünür ama tıklanamıyor (üstü örtülü): aşağıdaki doğrudan yola düş
    }
  }
  await p.evaluate(CEKMECE_KAPAT);
  await dugme.evaluate(e => {
    document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
    e.click();
  });
}
/** "Tümü" yaprağını alttaki panelden açar; açılmasını ve kayarak girişin bitmesini bekler. */
export async function cekmeceAc(telefon) {
  const p = telefon.page;
  await sarjdanCik(telefon);
  if (!(await p.locator(SECICI.cekmece).count())) await p.locator(SECICI.altSekme('menu')).click();
  await p.waitForSelector(SECICI.cekmece);
  // kayarak girişin bitmesi de beklenir: ölçüm ve ekran görüntüsü yaprağın son yerinde alınsın
  await p.waitForFunction(() => !document.getElementById('cekmece').getAnimations().length);
}
/** "Tümü" yaprağını açar ve bir grubu görünür yere kaydırır ('yol' | 'konvoy' | 'belge' | 'ayar'). */
export async function menuSayfaAc(telefon, grup) {
  await cekmeceAc(telefon);
  await telefon.page.locator('#cekmece .menu-grup[data-grup="' + grup + '"]').evaluate(e => e.scrollIntoView({ block: 'start' }));
}
/** "Tümü" yaprağında özellik arar (arama kutusu hep görünür). */
export async function menudeAra(telefon, soz) {
  await cekmeceAc(telefon);
  await telefon.page.fill('#ckAra', soz);
}
/** Yaprak kayarak kapanır: kapanış bitene dek altındaki öğeler dokunma almaz. */
const cekmeceKapandi = p =>
  p.waitForFunction(() => {
    const c = document.getElementById('cekmece');
    return !c.classList.contains('acik') && getComputedStyle(c).visibility === 'hidden';
  });
/** Çekmeceyi kapatma düğmesiyle kapatır; kayarak çıkışının bitmesini de bekler. */
export async function cekmeceKapat(telefon) {
  const p = telefon.page;
  if (await p.locator(SECICI.cekmece).count()) await p.locator('#mKapat').click();
  await cekmeceKapandi(p);
}
/** "Tümü" yaprağından özellik seçer, kullanıcının yaptığı gibi. Gizli öğe: bkz. menuSec. */
async function cekmecedenSec(telefon, id, { zorla = false } = {}) {
  const p = telefon.page;
  await cekmeceAc(telefon);
  const oge = p.locator(SECICI.cekmeceOge(id));
  if (!(await oge.count())) throw new Error('menuSec: menüde böyle bir öğe yok: ' + id);
  const d = await oge.evaluate(o => ({
    gizli: o.hidden || o.classList.contains('menu-gizli') || !!o.closest('.menu-gizli'),
    kapali: !!o.closest('#menuGelismis:not([open])'),
    ek: o.classList.contains('menu-ek') ? o.querySelector('.satir-ad').textContent : ''
  }));
  if (d.gizli && !zorla) throw new Error('menuSec: öğe bu durumda menüde gizli: ' + id);
  if (d.ek) await menudeAra(telefon, d.ek); // yaprakta yalnız arayınca çıkan özellik (v256)
  if (d.kapali) {
    const ozet = p.locator('#menuGelismis > summary');
    await ozet.scrollIntoViewIfNeeded();
    await ozet.click();
  }
  await oge.scrollIntoViewIfNeeded();
  await oge.click();
  await cekmeceKapandi(p);
}

/** Parmakla dokunur. Yeni açılan ekranın ilk 0,3 saniyesindeki dokunuş sayılmaz (005 DOKUN): insan gibi ekranın çizilmesi beklenir (yüklü makinede
    gecikebilir; hiç çizilmezse uygulama 0,6 saniyeden sonra çizilmiş sayar), sonra 0,35 sn daha. */
export async function dokun(telefon, secici) {
  const p = telefon.page;
  await Promise.race([p.evaluate(() => new Promise(r => requestAnimationFrame(() => setTimeout(r)))).catch(() => 0), p.waitForTimeout(700)]);
  await p.waitForTimeout(350);
  await (typeof secici === 'string' ? telefon.page.locator(secici) : secici).tap();
}

/**
 * Parmakla sürükleme (dokunma olayları; tarayıcı bunlardan pointerType 'touch' işaretçi olayları üretir).
 * `basili`: harekete başlamadan önce parmağın basılı kalacağı süre (uzun basma hareketinin kendisi; durum beklemesi değil).
 */
export async function dokunSurukle(telefon, [x1, y1], [x2, y2], { adim = 10, sure = 200, basili = 0 } = {}) {
  const cdp = await telefon.context.newCDPSession(telefon.page);
  const nokta = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  const uyu = ms => new Promise(r => setTimeout(r, ms));
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: nokta(x1, y1) });
    if (basili) await uyu(basili);
    for (let i = 1; i <= adim; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: nokta(x1 + ((x2 - x1) * i) / adim, y1 + ((y2 - y1) * i) / adim) });
      await uyu(sure / adim);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await cdp.detach().catch(() => {});
  }
}

// ─────────────────────────────────────────── hesap adımları ───────────────────────────────────────────

/** Hesap alanının seçicileri (kimliğe ve data-* niteliklerine tutunur). SECICI.hesap / SECICI.izleyenler bunlara bağlıdır. */
export const HSEC = {
  hesap: {
    pencere: '#ovHesap',
    baslik: '#hsBaslik',
    kapat: '#hsKapat',
    sekme: k => '#hsSek [data-k=' + k + ']',
    form: '#hsForm',
    ad: '#hsAd',
    sifre: '#hsSifre',
    sifre2: '#hsSifre2',
    giris: '#hsGiris',
    kayit: '#hsKayit',
    durum: '#hsDur',
    bekle: '#hsBekle',
    bekleMetin: '#hsBekleMetin',
    bekleSon: '#hsBekleSon',
    durumKontrol: '#hsDurumB',
    cik: '#hsCikB',
    kodVar: '#hsKodVar',
    cevrimdisi: '#hsCevrimdisi',
    oturum: '#hsOturum',
    rutbe: '#hsRutbe',
    sinif: '#hsSinif',
    adi: '#hsAdi',
    soyadi: '#hsSoyadi',
    bolum: '#hsBl',
    takim: '#hsTk',
    gorev: '#hsGorev'
  },
  profil: {
    pencere: '#ovProfil',
    kaydet: '#pfKaydet',
    sonra: '#pfSonra',
    rutbe: '#pfRutbe',
    sinif: '#pfSinif',
    adi: '#pfAdi',
    soyadi: '#pfSoyadi',
    bolum: '#pfBl',
    takim: '#pfTk',
    gorev: '#pfGorev'
  },
  izleyenler: {
    pencere: '#ovIzl',
    sekme: k => '#izlSek [data-k=' + k + ']',
    liste: '#hsListe',
    satir: '#hsListe [data-c]',
    yenile: '#hsListeKap [data-is=listeYenile]',
    izleyenListe: '#izlListe',
    hesapDugmesi: '#kimDegis'
  },
  karar: { pencere: '#ovHsKarar', dugme: k => '#ovHsKarar #hkAlt [data-k=' + k + ']' },
  onay: { pencere: '#ovOnay', baslik: '#onT', evet: '#onE', hayir: '#onH' },
  yonetim: {
    pencere: '#ovYon',
    sekme: k => '#yonSek [data-k=' + k + ']',
    oge: id => '#yonListe [data-id=' + id + ']',
    kaydet: '#yonKaydet',
    birlikKaydet: '#yonBirlikK'
  },
  rehber: {
    pencere: '#ovYeniS',
    ara: '#ysAra',
    liste: '#ysL',
    kisi: '#ysL [data-c]:not([data-c=""])',
    kip: m => '#rhMod [data-m=' + m + ']'
  }
};
const H = HSEC.hesap;

// eski adlar: SECICI.hesap / SECICI.izleyenler yeni hesap işaretlemesini gösterir
SECICI.hesap = HSEC.hesap;
SECICI.izleyenler = HSEC.izleyenler;

/** Hesap penceresindeki işlemin sonucunu bekler: 'acildi' (giriş tamam) | 'bekliyor' (onay bekleniyor) | 'hata' (+ ileti, varsa alan). */
async function hesapSonucu(telefon, { zamanAsimi = 20000 } = {}) {
  const h = await telefon.page.waitForFunction(
    () => {
      const g = id => document.getElementById(id);
      if (!g('ovHesap').classList.contains('open')) return { durum: 'acildi' };
      if (!g('hsBekle').hidden) return { durum: 'bekliyor', ileti: g('hsBekleMetin').textContent };
      // alan altındaki hata (boş alan, zayıf şifre …): görünür ilk hata
      const a = [...document.querySelectorAll('#hsForm .alan-hata')].find(
        e => !e.hidden && e.textContent.trim() && e.getClientRects().length
      );
      if (a) return { durum: 'hata', ileti: a.textContent.trim(), alan: a.id.replace(/Hata$/, '') };
      const d = g('hsDur').textContent.trim();
      if (d && !/…$/.test(d)) return { durum: 'hata', ileti: d }; // "Giriş yapılıyor…" gibi ara durumlar "…" ile biter
      return null;
    },
    null,
    { timeout: zamanAsimi }
  );
  return h.jsonValue();
}
/** Bir alanı doldurur ve değerin yerinde kaldığını doğrular (birlik listesi sunucudan gelince seçenekler yeniden kurulur). */
async function alanDoldur(p, hedefler) {
  await bekle(
    async () => {
      for (const [sec, deger, tur] of hedefler) {
        const el = p.locator(sec);
        if ((await el.inputValue()) === deger) continue;
        if (tur === 'sec') await el.selectOption(deger);
        else await el.fill(deger);
      }
      for (const [sec, deger] of hedefler) if ((await p.locator(sec).inputValue()) !== deger) return false;
      return true;
    },
    { zamanAsimi: 10000, aciklama: 'form alanları doldurulamadı' }
  );
}

/**
 * Arayüzden hesap oluşturur ("Hesap oluştur" sekmesi). Kurulum varsa `hesap` işlevine, yoksa `kur` işlevine başvurur.
 * @returns {Promise<{ durum: 'acildi'|'bekliyor'|'hata', ileti?: string, alan?: string }>}
 */
export async function hesapOlustur(telefon, { profil = KISILER.surucu, sifre = 'gecit1234' } = {}) {
  const p = telefon.page,
    S = telefon.sunucu;
  await p.waitForSelector(H.pencere + '.open');
  const once = S.istekSay({ telefon: telefon.ad, islem: 'birlik' });
  await p.click(H.sekme('kayit'));
  await S.bekle(() => S.istekSay({ telefon: telefon.ad, islem: 'birlik' }) > once, { aciklama: telefon.ad + ': birlik yapısı istenmedi' });
  await p.waitForFunction(sec => document.querySelectorAll(sec + ' option').length > 1, H.bolum);
  await alanDoldur(p, [
    [H.rutbe, profil.rutbe, 'sec'],
    [H.sinif, profil.sinif || '', 'sec'],
    [H.adi, profil.adi],
    [H.soyadi, profil.soyadi],
    [H.bolum, profil.bl, 'sec']
  ]);
  await alanDoldur(p, [
    ...(profil.tk ? [[H.takim, profil.tk, 'sec']] : []),
    [H.gorev, profil.gorev, 'sec'],
    [H.sifre, sifre],
    [H.sifre2, sifre]
  ]);
  await p.click(H.kayit);
  return hesapSonucu(telefon);
}
/** Onay bekleyen telefonda "Durumu yenile"ye basar (uygulama onayı o sırada kendisi de görüp pencereyi kapatabilir); hesap onaylandıysa uygulamanın açılmasını bekler. */
export async function onayBekle(telefon, { zamanAsimi = 20000 } = {}) {
  const p = telefon.page;
  if (await p.locator(H.pencere + '.open ' + H.durumKontrol).isVisible()) await p.click(H.durumKontrol, { timeout: 3000 }).catch(() => {});
  await p.waitForFunction(
    () => {
      let h = null;
      try {
        h = JSON.parse(localStorage.getItem('it_hesap'));
      } catch (_) {}
      return !!h && h.onay === 'onayli' && !document.getElementById('ovHesap').classList.contains('open');
    },
    null,
    { timeout: zamanAsimi }
  );
  return telefon.hesap();
}
/** İlk kurulum: arayüzden hesap açar, hesabı kurucu yapar (gerçekte geliştirici veritabanında elle işaretler) ve uygulamanın açılmasını bekler. */
export async function kurucuKur(telefon, { profil = KISILER.kurucu, sifre = 'kale1234' } = {}) {
  const s = await hesapOlustur(telefon, { profil, sifre });
  if (s.durum === 'hata') throw new Error(telefon.ad + ': kurucu hesabı oluşturulamadı: ' + s.ileti);
  telefon.sunucu.kurucuAta(telefon.kurulum.kimlik.kanal, girisAdi(profil));
  const h = await onayBekle(telefon);
  dogrula(h.kurucu === true, telefon.ad + ': hesap kurucu görünmüyor');
  return { ...h, sifre, girisAdi: girisAdi(profil) };
}
/** Başvuru: arayüzden hesap açar ve "onay bekleniyor" ekranına gelindiğini doğrular. */
export async function basvur(telefon, { profil = KISILER.surucu, sifre = 'gecit1234' } = {}) {
  const s = await hesapOlustur(telefon, { profil, sifre });
  if (s.durum !== 'bekliyor') throw new Error(telefon.ad + ': başvuru beklenen "onay bekleniyor" ekranına gelmedi: ' + JSON.stringify(s));
  return { girisAdi: girisAdi(profil), ad: gorunenAd(profil), sifre };
}
/** "Hesaplar ve izleyenler" penceresini açar (açıksa "Yenile"ye basar) ve hesap listesinin yüklenmesini bekler (kurucu ya da onay yetkilisi). */
export async function hesaplarAc(telefon) {
  const p = telefon.page,
    S = telefon.sunucu,
    I = HSEC.izleyenler;
  const suz = { telefon: telefon.ad, ad: 'hesap', islem: 'liste' };
  const once = S.istekSay(suz);
  if (!(await p.locator(I.pencere + '.open').count())) await menuSec(telefon, MENU.hesaplar);
  else {
    await p.click(I.sekme('hesap'));
    await p.click(I.yenile);
  }
  await p.waitForSelector(I.pencere + '.open');
  await S.bekle(() => S.istekSay(suz) > once, { aciklama: telefon.ad + ': hesap listesi istenmedi' });
  await p.waitForSelector(I.satir);
}
/**
 * Yönetici telefonunda bir hesap için karar verir: 'onayli' | 'red' | 'yetkiVer' | 'yetkiAl' | 'sil'.
 * Bekleyen başvurunun kartındaki Onayla/Reddet düğmesi; öteki kararlar satıra dokununca açılan karar penceresinden.
 * Onaylama, yetki verme, ret ve silme uygulamanın onay penceresinde "Evet" ile doğrulanır (soru başlığı `telefon.sonOnay`'da).
 */
export async function hesapKarari(telefon, adParcasi, karar = 'onayli') {
  const p = telefon.page,
    S = telefon.sunucu,
    I = HSEC.izleyenler;
  await hesaplarAc(telefon);
  const oge = p.locator(I.satir, { hasText: adParcasi });
  await oge.first().waitFor();
  dogrula(
    (await oge.count()) === 1,
    telefon.ad + ': "' + adParcasi + '" için tek hesap satırı bekleniyordu, bulunan: ' + (await oge.count())
  );
  const once = S.istekSay({ telefon: telefon.ad, islem: 'karar:' + karar }),
    listeOnce = S.istekSay({ telefon: telefon.ad, ad: 'hesap', islem: 'liste' });
  const kartDugmesi = oge.locator('[data-k=' + karar + ']');
  if (await kartDugmesi.count()) await kartDugmesi.click();
  else {
    await oge.click();
    await p.waitForSelector(HSEC.karar.pencere + '.open');
    await p.click(HSEC.karar.dugme(karar));
  }
  // erişim veren ve geri alınamaz kararlar uygulamanın onay penceresinde sorulur (yetki almak sorulmaz)
  if (karar !== 'yetkiAl') {
    await p.waitForSelector(HSEC.onay.pencere + '.open');
    telefon.sonOnay = await p.textContent(HSEC.onay.baslik);
    await p.click(HSEC.onay.evet);
  }
  const k = await S.bekle(() => S.istekBul({ telefon: telefon.ad, islem: 'karar:' + karar })[once], {
    aciklama: telefon.ad + ': karar isteği gitmedi (' + karar + ')'
  });
  dogrula(k.durum === 200, telefon.ad + ': karar reddedildi: ' + JSON.stringify(k.yanit));
  // karardan sonra uygulama listeyi yeniden ister ve çizer
  await S.bekle(() => S.istekSay({ telefon: telefon.ad, ad: 'hesap', islem: 'liste' }) > listeOnce, {
    aciklama: telefon.ad + ': karar sonrası liste yenilenmedi'
  });
  await p.waitForFunction(sec => {
    const e = document.querySelector(sec);
    return !!e && !e.querySelector('.bos-durum .donen, [aria-busy=true]');
  }, I.liste);
  return k;
}
/** Kurucunun (ya da onay yetkilisinin) telefonunda bekleyen başvuruyu onaylar. */
export const basvuruOnayla = (telefon, adParcasi) => hesapKarari(telefon, adParcasi, 'onayli');

/** Arayüzden giriş yapar ("Giriş yap" sekmesi). @returns {Promise<{ durum: 'acildi'|'bekliyor'|'hata', ileti?: string, alan?: string }>} */
export async function girisYap(telefon, { ad, sifre }) {
  const p = telefon.page;
  await p.waitForSelector(H.pencere + '.open');
  if (await p.locator(H.sekme('giris')).isVisible()) await p.click(H.sekme('giris'));
  await alanDoldur(p, [
    [H.ad, ad],
    [H.sifre, sifre]
  ]);
  await p.click(H.giris);
  return hesapSonucu(telefon);
}
/** Kurulum kodunu arayüzden girer ("Kurulum kodum var" → kod → Kur). Kod: kısa kod, #a= linki ya da tam kod. */
export async function kurulumKoduGir(telefon, kod) {
  const p = telefon.page;
  if (!(await p.locator(SECICI.kur.pencere + '.open').count())) await p.click(SECICI.hesap.kodVar);
  await p.waitForSelector(SECICI.kur.pencere + '.open');
  await p.fill(SECICI.kur.kod, kod);
  await p.click(SECICI.kur.dugme);
  await p.waitForFunction(() => !document.getElementById('kur').classList.contains('open') && !!localStorage.getItem('it_cfg'));
}
/** Çıkış yapar ("Hesaplar ve izleyenler" → hesap düğmesi → onay penceresinde "Evet"). */
export async function cikisYap(telefon) {
  const p = telefon.page,
    I = HSEC.izleyenler;
  if (!(await p.locator(I.pencere + '.open').count())) await menuSec(telefon, MENU.hesaplar);
  await p.click(I.hesapDugmesi);
  await p.waitForSelector(HSEC.onay.pencere + '.open');
  await p.click(HSEC.onay.evet);
  await p.waitForFunction(() => !localStorage.getItem('it_hesap') || localStorage.getItem('it_hesap') === 'null');
  await p.waitForSelector(H.pencere + '.open');
}

/**
 * Hazır hesap: hesabı sunucuya doğrudan ekler ve telefonun yerel deposuna konacak oturum bilgisini döndürür
 * (`telefonAc(..., { hesap })`). Arayüzden kayıt/onay akışını sınamayan ekran sınamaları için hızlı yol.
 * Özel mesaj anahtar çiftini uygulama ilk gerektiğinde kendisi üretir.
 */
export function hazirHesap(sunucu, kurulum, { profil = KISILER.kurucu, kurucu = false, yetkili = false, sifreDogrulama = null } = {}) {
  if (!kurulum.kimlik) throw new Error('hazirHesap: kanallı bir kurulum gerekli (kurulumUret({ kanalli: true }))');
  const h = sunucu.hesapEkle({ kanal: kurulum.kimlik.kanal, ad: gorunenAd(profil), giris: girisAdi(profil), profil, kurucu, yetkili, dogrula: sifreDogrulama });
  const it_hesap = { ad: h.ad, c: h.c, kurucu: !!kurucu, yetkili: !!yetkili, onay: 'onayli', kural: true, profil: h.satir.profil };
  return { c: h.c, ad: h.ad, oturum: h.oturum, profil: h.satir.profil, depo: { it_hesap, it_oturum: h.oturum } };
}

// ─────────────────────────────────────────── mesajlaşma adımları ───────────────────────────────────────────

const MSJ = { pencere: '#ovMsj', liste: '#msjSohbetler', sohbet: '#msjKonusV', akis: '#msjAkis', gir: '#msjGir', gonder: '#msjGonder', geri: '#msjGeri', yeni: '#msjYeniB', rehber: '#ovYeniS', rehberAra: '#ysAra', rehberListe: '#ysL' };
SECICI.mesaj = MSJ;

// Adımların kendisi mesaj alanının yardımcısında (yeni işaretlemeye göre: kimlik ve data-* nitelikleriyle; aynı ad ve imza).
// Döngüsel içe aktarma sorun değil: yardımcı buradaki adları yalnız işlevlerin içinde kullanır.
export { mesajlarAc, sohbetAc, mesajGonder, mesajBekle } from './akis/mesaj-yardimci.mjs';

// ─────────────────────────────────────────── intikal ve konum adımları ───────────────────────────────────────────

/** "Uzaktan izle" kipindeyse çıkar: izlerken ana ekranın ilk düğmesi "İzlemeyi bırak"tır (v242). */
export async function izlemedenCik(telefon) {
  const p = telefon.page;
  await sarjdanCik(telefon);
  if (await p.locator(SECICI.ana.izle + '.on').count()) {
    await p.waitForSelector(SECICI.ana.baslat + '.birak');
    await p.click(SECICI.ana.baslat);
    await p.waitForSelector(SECICI.ana.izle + ':not(.on)', { state: 'attached' });
  }
}
/**
 * İntikali başlatır (ana ekranda "Yola çık"; güzergah hazır olmalı). Konum izni ve (kanallı kurulumda) onaylı hesap gerekir.
 * Telefon plandaki çıkıştan 5 km'den uzakta duruyorsa sorulur (v247): "Hayır, plandaki yer" denir (yol ortasında başlayan sınamalar).
 * Konvoyu başka telefon yürütüyorsa sorulur (v248): "Bu telefona al" denir, sorunun metni `telefon.sonDevral`dadır.
 */
export async function intikalBaslat(telefon, { panelKucuk = false, yeni = false } = {}) {
  const p = telefon.page;
  await izlemedenCik(telefon);
  const panelAcikti = await p.evaluate(() => !document.body.classList.contains('panel-kucuk'));
  const birakilan = () => p.evaluate(() => localStorage.getItem('it_izleBirak'));
  let birak0 = await birakilan();
  telefon.sonDevral = null;
  await p.click(SECICI.ana.baslat);
  await bekle(
    async () => {
      // tam basılırken komutan telefonunda izleme kendiliğinden açıldıysa (560) düğme "İzlemeyi bırak"tı: kullanıcı bir daha basar
      const b1 = await birakilan();
      if (b1 !== birak0) {
        birak0 = b1;
        await p.click(SECICI.ana.baslat);
      }
      if (await p.locator('#ovOnay.open').count()) {
        const b = await p.textContent('#onT');
        if (/Buradan mı çıkıyorsunuz/.test(b)) await p.click('#onH');
        else if (yeni && /Önceki intikal yarım kalmış/.test(b)) await p.click('#onE');
        else if (!telefon.sonDevral && /başka telefon yürütüyor/.test(b)) {
          telefon.sonDevral = await p.textContent('#onP');
          await p.click('#onE');
        }
      }
      return p.evaluate(() => localStorage.getItem('it_takip') === '1' && document.getElementById('bStart').classList.contains('stop'));
    },
    { aciklama: telefon.ad + ': intikal başlamadı', zamanAsimi: 20000 }
  );
  if (panelAcikti && !panelKucuk) await panelAc(telefon);
}
/** Harita ekranının ayrıntılarını açar (yola çıkınca harita görünsün diye kapanır: v248). */
export async function panelAc(telefon) {
  const p = telefon.page,
    ac = () =>
      p.evaluate(() => {
        const kapali = () => document.body.classList.contains('panel-kucuk');
        if (kapali()) document.getElementById('tutamak').click();
        return !kapali();
      });
  await haritaAc(telefon); // ana ekranda ayrıntı yoktur
  // çekişten sonraki 0,4 saniyede gelen dokunuş bilerek yutulur (120)
  for (let i = 0; i < 10 && !(await ac()); i++) await p.waitForTimeout(100);
}
/** İntikali durdurur: ana ekranda "Durdur", sonra onay kutusunda "Durdur". */
export async function intikalDurdur(telefon) {
  const p = telefon.page;
  await sarjdanCik(telefon);
  await p.click(SECICI.ana.baslat);
  await p.waitForSelector(HSEC.onay.pencere + '.open');
  await p.click(HSEC.onay.evet);
  await p.waitForFunction(() => localStorage.getItem('it_takip') === '0');
}
const mesafe = (a, b) => {
  const R = 6371000, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
  const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
export { mesafe };
const yonAcisi = (a, b) => {
  const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r);
  const x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return Math.round((Math.atan2(y, x) / r + 360) % 360);
};
/**
 * Konumu `dan` noktasından `a` noktasına doğru gerçek zamanlı yürütür (araç gibi): her `adim` ms'de bir yeni konum bildirir.
 * `kadar` koşulu doğru olunca ya da `sure` dolunca durur. Uygulama 250 km/sa üstü sıçramaları yok saydığı için hız gerçekçi tutulur.
 * @returns {Promise<{ konum: [number, number], yol: number, kosul: any }>} son konum, gidilen yol (m) ve koşulun değeri
 */
export async function konumYurut(telefon, { dan, a, hiz = 22, adim = 1000, sure = 20000, kadar = null } = {}) {
  const toplam = mesafe(dan, a), bas = Date.now();
  let konum = dan, yol = 0, kosul = null;
  for (;;) {
    const gecen = Date.now() - bas;
    yol = Math.min(toplam, (gecen / 1000) * hiz);
    const o = toplam ? yol / toplam : 1;
    konum = [dan[0] + (a[0] - dan[0]) * o, dan[1] + (a[1] - dan[1]) * o];
    await telefon.konumAyarla(konum[0], konum[1], { hiz: yol < toplam ? hiz : 0, yon: toplam ? yonAcisi(dan, a) : null });
    if (kadar && (kosul = await kadar({ konum, yol, gecen }))) break;
    if (gecen >= sure || (!kadar && yol >= toplam)) break;
    await new Promise(r => setTimeout(r, adim));
  }
  return { konum, yol, kosul };
}


// ─────────────────────────────────────────── hızlı konvoy, araç, konvoy durumu ───────────────────────────────────────────

const HZ = { ekran: 'body.ytKon #ytAlt', yol: '#ytOzet .yt-sec', arac: '#ytAracSec', pencere: '#ovHizli', plaka: '#hzPl', personel: '#hzPer', basla: '#ytGit', tamam: '#ovHizliOk', tamamAlt: '#hzOkAlt', paylasIzle: '#hzPaylasIzle', paylasArac: '#hzPaylasArac', kapat: '#hzKapat2' };
const ARC = { kart: '#arcKart', katil: '#arcKatil', pencere: '#ovArac', plaka: '#arcPl', tip: '#arcTipAra', gorev: '#arcGorev', tur: '#arcTur', varis: '#arcVaris', komutan: '#arcKom', tel: '#arcTel', kaydet: '#arcKaydet', ayril: '#arcAyril', link: '#arcLink', gorevPenceresi: '#ovGorev' };
const KD = { pencere: '#ovKd', icerik: '#kdIc', satir: '#kdIc [data-arac]' };
const IZL = { kart: '#kmt', sonKonum: '#kmtSon', hiz: '#nhV', varisKutusu: '#navEta', varisSaati: '#neVar', kalan: '#neKm', sure: '#neSure' };
Object.assign(SECICI, { hizli: HZ, arac: ARC, konvoyDurumu: KD, izleme: IZL });
// Konvoy adımlarının kendisi konvoy alanının yardımcısında (yeni işaretlemeye göre: kimlik ve data-* nitelikleriyle; aynı ad ve imza).
export { KONVOY, planlarAc, yerSec, hizliKonvoyAc, hizliArac, hizliYollar, hizliKonvoyKur, aracPenceresiAc, aracOlarakKatil, konvoyDurumuAc, konvoydaAracBekle } from './akis/konvoy-yardimci.mjs';

/**
 * Harita üstündeki göstergeler (izleyen telefonda konvoyun, yayıncı telefonda kendi aracının değerleri).
 * @returns {Promise<{ izliyor: boolean, sonKonum: string|null, hiz: string|null, varisSaati: string|null, kalan: string|null, sure: string|null }>}
 *          izliyor: "uzaktan izle" kipi · sonKonum: "Son konum: saat 17.38 (az önce)" · hiz: km/sa · varisSaati: "18.38" · kalan: "54 km" · sure: "59 dk"
 */
export async function izlemeDurumu(telefon) {
  return telefon.page.evaluate(I => {
    const m = sec => { const e = document.querySelector(sec); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
    return { izliyor: document.body.classList.contains('komutan'), sonKonum: m(I.sonKonum), hiz: m(I.hiz), varisSaati: m(I.varisSaati), kalan: m(I.kalan), sure: m(I.sure) };
  }, IZL);
}

/**
 * Haritadaki işaretlerin dosyasını üretir (uygulama: 110 isrYukle, `harita-tr/isaret-….json.gz` ile aynı biçim).
 *   telefonAc(…, { isaret: { isik: [[39.9, 32.8]], radar: [[39.91, 32.81, 90]], karakol: [[39.92, 32.82, 'Sahte Karakolu']] } })
 * @param {{isik?: number[][], radar?: number[][], kamera?: object[], koridor?: any[][], karakol?: any[][]}} [L]
 *   radar: [enlem, boylam, sınır (0 = bilinmiyor)] · kamera: {ll, tur (110 ISR_KAM sırası), m: sınır ya da [otomobil, otobüs, kamyon, kamyonet,
 *   minibüs], y: çektiği aracın gidiş yönü, ad, yol} · koridor: [başındaki kamera, sonundaki kamera, boyu (m)] (kameralar ayrıca yazılır)
 */
export function isaretDosyasi({ isik = [], radar = [], kamera = [], koridor = [], karakol = [] } = {}) {
  const k = {},
    a = [''],
    s = [],
    ad = x => (x ? (a.includes(x) ? a.indexOf(x) : a.push(x) - 1) : 0),
    e5 = x => Math.round(x * 1e5),
    koy = (i, [e, b], ...ek) => {
      const ke = Math.floor(e * 10), kb = Math.floor(b * 10),
        H = (k[ke + '_' + kb] = k[ke + '_' + kb] || [[], [], []]);
      H[i].push(e5(e - ke / 10), e5(b - kb / 10), ...ek);
    };
  isik.forEach(x => koy(0, x));
  radar.forEach(([e, b, m = 0]) => koy(1, [e, b], 0, m, -1, 0, 0));
  const K = [...kamera, ...koridor.flatMap(([b, z]) => [{ tur: 1, ...b }, { tur: 2, ...z }])];
  K.forEach(x => koy(1, x.ll, x.tur || 0, Array.isArray(x.m) ? -s.push(x.m) : x.m || 0, x.y == null ? -1 : x.y + 360 * (x.pay || 0), ad(x.ad), ad(x.yol)));
  karakol.forEach(([e, b, x]) => koy(2, [e, b], x || 'Karakol'));
  const h = koridor.map(([b, z, uz]) => [...b.ll, ...z.ll].map(e5).concat(uz));
  return zlib.gzipSync(Buffer.from(JSON.stringify({ v: 2, a, s, h, k })));
}

/**
 * Harita parçası (MVT) üretir: sınamada yolun tipini, adını ve yerleşim alanını belirlemek için (uygulama: 025 yolVerisiAl).
 *   await tel.page.route('**\/harita-tr/13/**', r => { const [, x, y] = /13\/(\d+)\/(\d+)/.exec(r.request().url());
 *     r.fulfill({ body: yolParcasi(+x, +y, [{ sinif: 'trunk', tek: 1, ad: 'Sahte Yol', hat: [[39.9, 32.8], [39.95, 32.9]] }]) }); });
 * @param {{sinif: string, tek?: number, kol?: number, ad?: string, no?: string, hat: number[][]}[]} yollar  hat: [[enlem, boylam], …]; tek: yalnız hattın yönünde gidilir, kol: kavşak kolu, no: yol numarası
 * @param {number[][][]} [alanlar]  yerleşim alanları: [[enlem, boylam], …] (kapalı çokgen)
 */
export function yolParcasi(x, y, yollar, alanlar = []) {
  const sayi = n => {
      const L = [];
      for (; n > 127; n = Math.floor(n / 128)) L.push((n % 128) | 128);
      return Buffer.from([...L, n]);
    },
    alan = (no, b) => Buffer.concat([sayi(no * 8 + 2), sayi(b.length), b]),
    say = (no, n) => Buffer.concat([sayi(no * 8), sayi(n)]),
    zz = n => sayi(n < 0 ? -2 * n - 1 : 2 * n),
    yer = ([e, b]) => {
      const s = Math.sin((e * Math.PI) / 180);
      return [
        Math.round((((b + 180) / 360) * 8192 - x) * 4096),
        Math.round(((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 8192 - y) * 4096)
      ];
    },
    cizim = (hat, kapali) => {
      const P = hat.map(yer),
        L = [sayi(9), zz(P[0][0]), zz(P[0][1]), sayi((P.length - 1) * 8 + 2)];
      for (let i = 1; i < P.length; i++) L.push(zz(P[i][0] - P[i - 1][0]), zz(P[i][1] - P[i - 1][1]));
      if (kapali) L.push(sayi(15));
      return Buffer.concat(L);
    };
  const katman = (ad, L) => {
    const K = [],
      V = [],
      no = (A, v) => (A.includes(v) ? A.indexOf(v) : A.push(v) - 1);
    const F = L.map(({ e, tur, g }) =>
      alan(
        2,
        Buffer.concat([alan(2, Buffer.concat(Object.entries(e).flatMap(([k, v]) => [sayi(no(K, k)), sayi(no(V, v))]))), say(3, tur), alan(4, g)])
      )
    );
    return alan(
      3,
      Buffer.concat([
        say(15, 2),
        alan(1, Buffer.from(ad)),
        ...F,
        ...K.map(k => alan(3, Buffer.from(k))),
        ...V.map(v => alan(4, typeof v === 'number' ? say(5, v) : alan(1, Buffer.from(v)))),
        say(5, 4096)
      ])
    );
  };
  return Buffer.concat([
    katman('water', []),
    katman('landuse', alanlar.map(a => ({ e: { class: 'residential' }, tur: 3, g: cizim(a, true) }))),
    katman('transportation', yollar.map(o => ({ e: { class: o.sinif, ...(o.tek ? { oneway: 1 } : {}), ...(o.kol ? { ramp: 1 } : {}) }, tur: 2, g: cizim(o.hat) }))),
    katman(
      'transportation_name',
      yollar.filter(o => o.ad || o.no).map(o => ({ e: { class: o.sinif, ...(o.ad ? { name: o.ad } : {}), ...(o.no ? { ref: o.no } : {}) }, tur: 2, g: cizim(o.hat) }))
    )
  ]);
}
