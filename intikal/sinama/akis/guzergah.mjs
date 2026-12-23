#!/usr/bin/env node
// HİSAR İntikal – güzergah alanı sınaması (sahte sunucuyla; dış ağ gerekmez)
//
//   node sinama/akis/guzergah.mjs             hepsi
//   node sinama/akis/guzergah.mjs duzen       düzenleyici: durak arama (bekletme, geç yanıt, çevrimdışı, hata, boş, kaçış), ekleme, ad,
//                                             silme, parmakla ve ok tuşuyla sıralama, kaydetme, taslağın geri gelmesi, haritadan seçme,
//                                             haritada basılı tutarak ekleme, intikal sürerken onay
//   node sinama/akis/guzergah.mjs esitleme    iki telefon: eşitleme, açık düzenleyiciye gelen değişiklik, bozuk kayıtlar (R3b-09),
//                                             çevrimdışı düzenleme ve bağlantı gelince gönderme, özel karakterli ad
//   node sinama/akis/guzergah.mjs notkat      çekim dışında değişen güzergah, bu arada öbür telefonda doldurulan notu silmez (v260)
//   node sinama/akis/guzergah.mjs gecis       sürüm geçişi: v220'nin yazdığı güzergah ve planı yeni sürüm okur, yeninin yazdığını v220 okur
//   node sinama/akis/guzergah.mjs plan        planlar: bugünkü güzergahtan plan, araç ve personel, arama, önizleme, kaydetme, dönüş planı,
//                                             kaydedilmemiş plan, uygulama (yenilenme) ve silme
//   node sinama/akis/guzergah.mjs hava        hava kutusu: hata, veri, eski veri, DOM'a gereksiz yazım yok, ayrıntı, elle yağış, v220 metni,
//                                             gün ışığı, güzergahta hava (varış saatine göre; risk, hata, yeniden deneme)
//   node sinama/akis/guzergah.mjs dur         durdurma uyarısı: kritik pencere (üstte, geri/Esc ile kapanmaz), mesajlar, şeritten ayrıntı,
//                                             dikkat düzeyi, hava düzelince
//   node sinama/akis/guzergah.mjs nokta       elle nokta ("Geçildi"); güzergahtan uzakta duran araç noktaları yerinden oynatmaz
//   node sinama/akis/guzergah.mjs takip       saati geride telefonun değişikliği (R3-07); takipteyken düzenleme: ilerleme taşınır, uğranmamış
//                                             durak geçilmiş sayılmaz (R2-03); takipteyken gelen başka intikal ertelenir (R2-04)
//   node sinama/akis/guzergah.mjs iki         bugünkü intikal yoldayken yarınki plan yapılır (v259): iki intikal birbirinin yerine geçmez
//   node sinama/akis/guzergah.mjs gunisik     gün ışığı: gündüz batım saati ve kalan süre; intikalde varış karanlığa kalınca uyarı
//   node sinama/akis/guzergah.mjs sure        yolun kendi hızı (v260): dağ yolunda varış geç, ana ekran ve plan aynı süreyi yazar; önceden saklanan
//                                             yolun hızı bir kez sorulur; otoyolda da konvoy hızı, yola çıkınca varış öne gelmez
//   node sinama/akis/guzergah.mjs otuz        30 duraklı güzergah: açılış süresi, uzun listede kendiliğinden kayan sürükleme, paylaşımsız kayıt
//   seçenekler: --v220=<içinde intikal/index.html olan v220 kökü> (ya da HISAR_V220)   --kok=<sınanan kök>
//               --ekran=<ekran görüntüsü klasörü> (varsayılan sinama/akis/cikti/guzergah/ekran)   --gor (tarayıcıyı görünür aç)
//
// Ekran görüntüleri her durumda iki boyutta alınır (390×844 ve 360×640, CSS pikseliyle): <ekran>-<durum>-<genişlik>.png.
// Her görüntüde açık pencerenin (yoksa alt panelin) yatay taşması da denetlenir.
// Sınama verisi uydurmadır: kişi, birlik, plaka ve yer adları gerçek değildir (ORNEK_NOKTALAR ve sahte yer sözlüğü).

import fs from 'node:fs';
import path from 'node:path';
import { createCipheriv, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  uygulamaSun,
  kurulumUret,
  kurulumTanit,
  tarayiciAc,
  telefonAc,
  sarjdanCik,
  panelAc,
  haritaAc,
  hazirHesap,
  bekle,
  dogrula,
  KISILER,
  ORNEK_NOKTALAR,
  menuSec,
  MENU,
  anaEkran,
  satirCoz,
  mesafe
} from '../dunya.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const CIKTI = path.resolve(BURASI, 'cikti', 'guzergah');
const EKRAN = path.resolve(arg('ekran') || path.join(CIKTI, 'ekran'));
const yaz = (...a) => console.log(...a);
const adim = m => yaz('   · ' + m);
const kopya = o => JSON.parse(JSON.stringify(o));
// 40 harflik adlar (uzun ad görünümü için)
const KIRK_DURAK = 'Yeşiltepe Kuzey Kavşağı Dinlenme Alanı 2'.slice(0, 40);
const KIRK_PLAN = 'Çınarlı – Güneşli Kış Tatbikatı İntikali'.slice(0, 40);

// ─────────────────────────────────────────── yardımcılar ───────────────────────────────────────────

/** Her belgede çalışır: bildirim şeridine (#toast) yazılan her metni sırayla toplar (kısa süreli bildirimler kaçmasın). */
function toastGozcu() {
  window.__toastlar = [];
  const bagla = () => {
    const e = document.getElementById('toast');
    if (!e) return void setTimeout(bagla, 50);
    // uygulama her bildirimde metni yeniden yazar (aynı metin olsa da): her yazım bir kayıttır
    new MutationObserver(() => {
      const m = e.textContent.trim();
      if (m) window.__toastlar.push(m);
    }).observe(e, { childList: true, characterData: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bagla);
  else bagla();
}
const toastSay = t => t.page.evaluate(() => (window.__toastlar || []).length);
/** `sonra` sırasından sonra gelen, kalıba uyan bildirimi bekler; metni döndürür. */
async function toastBekle(t, kalip, sonra = 0, zamanAsimi = 20000) {
  return bekle(
    async () => {
      const L = await t.page.evaluate(() => window.__toastlar || []);
      return L.slice(sonra).find(m => kalip.test(m)) || null;
    },
    { zamanAsimi, aciklama: t.ad + ': bildirim bekleniyor ' + kalip }
  );
}
/** İki kare bekler (çizimin oturması için). */
const kare = t => t.page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
/** Pencerenin açılıp açılış kaymasının bitmesini bekler. */
async function pencereBekle(t, id) {
  await t.page.waitForSelector('#' + id + '.open', { timeout: 20000 });
  await t.page.waitForFunction(i => {
    const s = document.querySelector('#' + i + ' .sheet');
    return !!s && !s.getAnimations().length;
  }, id);
}
const kapaliBekle = (t, id) => t.page.waitForFunction(i => !document.getElementById(i).classList.contains('open'), id, { timeout: 20000 });
/** Onay kutusunu yanıtlar; başlık verilirse denetler. */
async function onayYanit(t, evet, baslik) {
  await pencereBekle(t, 'ovOnay');
  const b = (await t.page.textContent('#onT')).trim();
  if (baslik) dogrula(baslik.test(b), t.ad + ': onay başlığı beklenen gibi değil: ' + b);
  await t.page.click(evet ? '#onE' : '#onH');
  return b;
}
/** "Kullanıcı uygulamaya döndü" (görünür oldu): uygulama güzergahı sunucudan yeniden okur. */
const donus = t => t.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const depoP = async t => ((await t.depoOku('it_cfg')) || {}).p || [];
const adlar = P => P.map(p => p[2]);
/** Sunucudaki güzergah satırını çözer (yoksa null). */
function gSatir(sunucu, K) {
  const s = sunucu.satir(K.kimlik.kanal, 'g');
  return s ? satirCoz(K, s.veri) : null;
}
/** Sınama için bozuk kayıt üretir: kurulum anahtarıyla şifrelenmiş (uygulamanın biçimi: iv[12] + şifreli + etiket[16]). */
function satirSifrele(K, nesne) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', Buffer.from(K.cfg.c.k, 'base64'), iv);
  const s = Buffer.concat([c.update(typeof nesne === 'string' ? nesne : JSON.stringify(nesne), 'utf8'), c.final()]);
  return Buffer.concat([iv, s, c.getAuthTag()]).toString('base64');
}
/** Sunucudaki güzergah satırının yerine verilen şifreli metni yazar (başka bir istemcinin yazdığı bozuk kayıt). */
function gYaz(sunucu, K, veri) {
  const kanal = K.kimlik.kanal + 'g',
    s = sunucu.tablo.konum.get(kanal);
  sunucu.tablo.konum.set(kanal, { kanal, veri, t: s ? s.t : new Date().toISOString(), sil_h: null });
}
/**
 * Çevrimdışı benzetimi: tarayıcının çevrimdışı kipi (navigator.onLine, online/offline olayları) ve sunucuya giden isteklerin
 * kesilmesi (sahte sunucu istekleri yönlendirmeyle yanıtladığı için çevrimdışı kip tek başına onları durdurmaz).
 */
const SB_ADRES = /^https:\/\/[a-z0-9-]+\.supabase\.co\//i;
const SB_KES = r => r.abort('internetdisconnected');
async function cevrimdisi(t, acik) {
  if (acik) {
    await t.context.route(SB_ADRES, SB_KES);
    await t.context.setOffline(true);
  } else {
    await t.context.unroute(SB_ADRES, SB_KES);
    await t.context.setOffline(false);
  }
}
/** İntikali başlatır: ana ekranda "Yola çık" (çıkan onay sorularını kabul eder). */
async function takipBaslat(t) {
  await anaEkran(t);
  await t.page.click('#anaYol');
  await takipBekle(t);
}
async function takipBekle(t) {
  await bekle(
    async () => {
      // yol ortasında başlayan sınamalar: "Buradan mı çıkıyorsunuz?" → plandaki çıkış kalır (v247); öbür sorular kabul edilir
      if (await t.page.locator('#ovOnay.open').count())
        await t.page.click(/Buradan mı çıkıyorsunuz/.test(await t.page.textContent('#onT')) ? '#onH' : '#onE');
      return t.page.evaluate(
        () => localStorage.getItem('it_takip') === '1' && document.getElementById('bStart').classList.contains('stop')
      );
    },
    { zamanAsimi: 20000, aciklama: t.ad + ': intikal başlamadı' }
  );
  await panelAc(t);
}
/** İntikali durdurur: ana ekranda "Durdur", onay sorusunda "Durdur". */
async function takipDurdur(t) {
  await anaEkran(t);
  await t.page.click('#anaYol');
  await bekle(
    async () => {
      if (await t.page.locator('#ovOnay.open').count()) await t.page.click('#onE');
      return t.page.evaluate(() => localStorage.getItem('it_takip') === '0');
    },
    { zamanAsimi: 20000, aciklama: t.ad + ': intikal durmadı' }
  );
  await anaEkran(t);
}
/** Düzenleyiciyi menüden açar. */
async function duzenleyiciAc(t) {
  await anaEkran(t);
  await menuSec(t, MENU.guzergah);
  await pencereBekle(t, 'ovDz');
}
const listeAdlari = (t, kap = '#dzListe') => t.page.$$eval(kap + ' .gzr-satir .gzr-ad', L => L.map(x => x.value));
/** Satırın tutamağının ortası. */
async function tutamakYeri(t, i, kap = '#dzListe') {
  const b = await t.page.locator(kap + ' .gzr-satir[data-i="' + i + '"] .gzr-tutamak').boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
}
/**
 * Parmakla adım adım sürükler; `ara` parmak kalkmadan önce çağrılır (sürükleme sırasındaki durumu denetlemek için).
 * `ara` parmağı başka yere götürecek bir işlev alır: git(x, y).
 */
async function parmakSurukle(t, [x1, y1], [x2, y2], { adimSay = 12, sure = 360, ara = null } = {}) {
  const cdp = await t.context.newCDPSession(t.page);
  const nokta = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: nokta(x1, y1) });
    for (let i = 1; i <= adimSay; i++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: nokta(x1 + ((x2 - x1) * i) / adimSay, y1 + ((y2 - y1) * i) / adimSay)
      });
      await t.page.waitForTimeout(sure / adimSay); // parmağın hızı (durum beklemesi değil)
    }
    if (ara) await ara((x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: nokta(x, y) }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await cdp.detach().catch(() => {});
  }
}
/** Haritada (panel, düğme ve işaretlerin dışında) dokunulabilecek bir yer. */
async function haritaNoktasi(t) {
  await haritaAc(t); // ana ekrandaki harita penceresi düğmedir
  const p = await t.page.evaluate(() => {
    const m = document.getElementById('map'),
      r = m.getBoundingClientRect();
    for (let y = r.top + 140; y < r.bottom - 80; y += 16)
      for (const o of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const x = r.left + r.width * o,
          e = document.elementFromPoint(x, y);
        if (e && m.contains(e) && !e.closest('.leaflet-control, .leaflet-marker-icon, .leaflet-interactive, .isaret')) return [x, y];
      }
    return null;
  });
  dogrula(p, t.ad + ': haritada dokunulacak boş yer bulunamadı');
  return p;
}
/** Açık pencerenin (yoksa alt panelin) içinde ekrandan yatay taşan öğeler. */
function tasanlar(t) {
  return t.page.evaluate(() => {
    const W = document.documentElement.clientWidth,
      L = [];
    const kapsam = [...document.querySelectorAll('.ov.open .sheet')];
    if (!kapsam.length) kapsam.push(document.getElementById('panel'));
    for (const k of kapsam.filter(Boolean))
      for (const e of k.querySelectorAll('*')) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') continue;
        let p = e.parentElement,
          kirpik = false;
        while (p && p !== k) {
          if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) {
            kirpik = true;
            break;
          }
          p = p.parentElement;
        }
        if (kirpik) continue;
        if (r.right > W + 0.5 || r.left < -0.5)
          L.push(
            (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.')) +
              ' [' +
              Math.round(r.left) +
              '…' +
              Math.round(r.right) +
              ']'
          );
      }
    return L.slice(0, 8);
  });
}

// ─────────────────────────────────────────── ekran görüntüsü ───────────────────────────────────────────

const BOYUTLAR = [
  [390, 844],
  [360, 640]
];
/** Durumun görüntüsünü iki boyutta alır ve yatay taşmayı denetler. hazirla(t, genişlik): boyut değişince durumu yeniden kurmak için. */
/** Ekran klavyesini taklit eder: ortak altyapının yazdığı --klavye payı (px) verilir, alan odaklanır (ekran() için hazırlık). */
const klavyeAc =
  (secici, boy = 280) =>
  async t => {
    await t.page.evaluate(b => document.documentElement.style.setProperty('--klavye', b + 'px'), boy);
    await t.page.focus(secici);
    await t.page.locator(secici).scrollIntoViewIfNeeded();
  };
async function klavyeKapat(t) {
  await t.page.evaluate(() => {
    document.documentElement.style.removeProperty('--klavye');
    if (document.activeElement) document.activeElement.blur();
  });
}
async function ekran(o, t, ad, hazirla = null) {
  for (const [w, h] of BOYUTLAR) {
    await t.page.setViewportSize({ width: w, height: h });
    await kare(t);
    if (hazirla) await hazirla(t, w);
    await t.page.waitForFunction(
      () =>
        !document.querySelector('.ov.open .sheet') || ![...document.querySelectorAll('.ov.open .sheet')].some(s => s.getAnimations().length)
    );
    await kare(t);
    const dosya = path.join(EKRAN, ad + '-' + w + '.png');
    await t.ekranGoruntusu(dosya, { scale: 'css' });
    const ts = await tasanlar(t);
    if (ts.length) o.tasma.push(ad + '-' + w + ': ' + ts.join(', '));
    o.ekranlar.push(path.basename(dosya));
  }
  await t.page.setViewportSize({ width: 390, height: 844 });
  await kare(t);
}

// ─────────────────────────────────────────── 1) düzenleyici ───────────────────────────────────────────

async function duzen(o) {
  const K = o.kurulumYeni();
  const A = await o.telefon('duzen', K, { profil: KISILER.kurucu, kurucu: true });
  const p = A.page;

  // açılış: dört durak, uçlarda tutamak yok
  await duzenleyiciAc(A);
  dogrula((await p.$$('#dzListe .gzr-satir')).length === 4, 'dört durak listelenmeli');
  dogrula((await p.$$('#dzListe .gzr-tutamak')).length === 2, 'uç duraklar sürüklenmemeli (iki tutamak)');
  dogrula((await p.textContent('#dzSay')).trim() === '4 durak', 'durak sayısı yazılmalı');
  await ekran(o, A, 'duzen-acik');
  // ekran klavyesi açıkken (ortak altyapı klavyenin yüksekliğini --klavye olarak yazar): arama kutusu görünür kalmalı
  await ekran(o, A, 'duzen-klavye', klavyeAc('#dzAra'));
  await klavyeKapat(A);

  // arama: yazınca kısa bekletmeyle aranır; "Aranıyor…" durumu; sonuç seçilince durak en uygun sıraya eklenir
  const yerIstek = () => o.sunucu.istekSay(k => k.tur === 'dis' && k.islem === 'yer' && k.telefon === A.ad);
  const i0 = yerIstek();
  await p.fill('#dzAra', 'Kara');
  await p.waitForSelector('#dzSonuc .yrS', { timeout: 15000 });
  dogrula(yerIstek() === i0 + 1, 'yazarken tek istek gitmeli (bekletme): ' + (yerIstek() - i0));
  dogrula(/Karasu/.test(await p.textContent('#dzSonuc')), 'sonuçta Karasu olmalı');
  await ekran(o, A, 'duzen-arama-sonuc');
  let ts = await toastSay(A);
  await p.locator('#dzSonuc .yrS', { hasText: 'Karasu' }).first().click();
  await toastBekle(A, /^Karasu eklendi \(YKN-\d\)$/, ts);
  dogrula((await p.$$('#dzListe .gzr-satir')).length === 5, 'Karasu eklenmeli');
  const sonAra = await A.depoOku('it_sonAra');
  dogrula(
    Array.isArray(sonAra) && sonAra[0].ad === 'Karasu' && sonAra[0].ik === '\u{1F558}' && Array.isArray(sonAra[0].ll),
    'son aramalar v220 biçiminde ({ll, ad, alt, ik}) yazılmalı: ' + JSON.stringify(sonAra)
  );
  dogrula((await p.inputValue('#dzAra')) === '', 'seçimden sonra arama kutusu boşalmalı');
  // boş kutuya odaklanınca son aramalar önerilir
  await p.focus('#dzAra');
  await p.waitForSelector('#dzSonuc .yrS');
  dogrula(/Son aramalar/.test(await p.textContent('#dzSonuc')), 'boş kutuda son aramalar önerilmeli');
  await ekran(o, A, 'duzen-arama-son');
  adim('arama: bekletme, sonuç, ekleme (en uygun sıra), son aramalar (v220 biçimi)');

  // geç gelen eski yanıt yok sayılır: "Bozyaka" yanıtı geç gelir, bu arada "Ovacık" aranmıştır
  const dis = o.sunucu.dis;
  dis.ayar.yer = async url => {
    if (/Bozyaka/i.test(url.search)) await new Promise(r => setTimeout(r, 1500));
    return { durum: 200, tur: 'application/json; charset=utf-8', govde: JSON.stringify(dis._yer(url)) };
  };
  try {
    await p.fill('#dzAra', 'Bozyaka');
    await p.press('#dzAra', 'Enter');
    await p.waitForSelector('#dzSonuc .gzr-ara-durum .donen');
    await ekran(o, A, 'duzen-arama-araniyor');
    await p.fill('#dzAra', 'Ovacık');
    await p.press('#dzAra', 'Enter');
    await p.waitForSelector('#dzSonuc .yrS');
    await o.sunucu.bekle(() => o.sunucu.istekBul(k => k.tur === 'dis' && /Bozyaka/.test(k.yol) && k.telefon === A.ad).length, {
      zamanAsimi: 15000,
      aciklama: 'geç yanıt gelmedi'
    });
    await p.evaluate(() => new Promise(r => setTimeout(r, 300))); // geç yanıtın işlenmesi için pay (yanıt geldi; yok sayılmalı)
    const sonuc = await p.textContent('#dzSonuc');
    dogrula(/Ovacık/.test(sonuc) && !/Bozyaka/.test(sonuc), 'geç gelen eski yanıt yok sayılmalı: ' + sonuc);
  } finally {
    dis.ayar.yer = 'sahte';
  }
  adim('geç gelen eski yanıt yok sayıldı');

  // çevrimdışı · servis hatası · sonuç yok · kaçış (esc)
  await A.context.setOffline(true);
  await p.fill('#dzAra', 'Aktaş');
  await p.press('#dzAra', 'Enter');
  // önce "Aranıyor…" (telefondaki dizin), sonra sonucu
  await p.waitForFunction(() => /Bağlantı yok/.test(document.getElementById('dzSonuc').textContent), null, { timeout: 15000 });
  await ekran(o, A, 'duzen-arama-cevrimdisi');
  await A.context.setOffline(false);
  dis.ayar.yer = 'kes';
  try {
    await p.fill('#dzAra', 'Dereköy');
    await p.press('#dzAra', 'Enter');
    await p.waitForFunction(() => /Arama yapılamadı/.test(document.getElementById('dzSonuc').textContent), null, { timeout: 25000 });
    await ekran(o, A, 'duzen-arama-hata');
  } finally {
    dis.ayar.yer = 'sahte';
  }
  await p.fill('#dzAra', 'Zxqwv');
  await p.press('#dzAra', 'Enter');
  await p.waitForFunction(() => /Sonuç yok/.test(document.getElementById('dzSonuc').textContent), null, { timeout: 25000 });
  await ekran(o, A, 'duzen-arama-bos');
  dis.yerler.push({ ad: 'Kale<img src=x onerror="window.__xss=1">', il: 'Karasu', ilce: 'Merkez', tur: 'town', ll: [39.95, 34.9] });
  await p.fill('#dzAra', 'Kale');
  await p.press('#dzAra', 'Enter');
  await p.waitForSelector('#dzSonuc .yrS');
  dogrula(
    (await p.$$('#dzSonuc img')).length === 0 && /Kale<img/.test(await p.textContent('#dzSonuc .yrS .satir-ad')),
    'sonuç adı kaçışlı (esc) yazılmalı'
  );
  dis.yerler.pop();
  await p.click('#dzAra ~ .dugme-ik'); // aramayı temizle
  dogrula((await p.inputValue('#dzAra')) === '', 'temizle düğmesi kutuyu boşaltmalı');
  adim('çevrimdışı, servis hatası, sonuç yok ve kaçışlı sonuç durumları');

  // ad: 40 harflik ad · silme
  await p.fill('#dzListe .gzr-ad[data-i="2"]', KIRK_DURAK);
  await p.click('#dzListe [data-is="dzSil"][data-i="1"]');
  let L = await listeAdlari(A);
  dogrula(L.length === 4 && L.includes(KIRK_DURAK), 'silme ve ad değişikliği listede görünmeli: ' + L);
  await ekran(o, A, 'duzen-uzun-ad', t => t.page.locator('#dzListe .gzr-satir[data-i="1"]').scrollIntoViewIfNeeded());

  // parmakla sıralama: yalnız transform değişir, sayfa kaymaz, bırakınca liste bir kez yeniden çizilir
  const surukle = async ekranAdi => {
    const once = await listeAdlari(A);
    const [x, y] = await tutamakYeri(A, 1);
    const yer = await p.evaluate(() => {
      const r = [...document.querySelectorAll('#dzListe .gzr-satir')];
      return r.map(e => e.offsetTop);
    });
    const satirBoy = (await p.locator('#dzListe .gzr-satir[data-i="1"]').boundingBox()).height;
    let ara = null;
    await parmakSurukle(A, [x, y], [x, y + satirBoy * 1.2], {
      ara: async () => {
        ara = await p.evaluate(yer0 => {
          const liste = document.querySelector('#dzListe .liste'),
            r = [...document.querySelectorAll('#dzListe .gzr-satir')],
            kay = document.querySelector('#ovDz .p-govde');
          window.__ciz = 0;
          if (window.__cizG) window.__cizG.disconnect();
          window.__cizG = new MutationObserver(m => (window.__ciz += m.length));
          window.__cizG.observe(document.getElementById('dzListe'), { childList: true });
          return {
            suruk: liste.classList.contains('gzr-suruk'),
            tasinan: !!document.querySelector('#dzListe .gzr-tasinan'),
            y: r[1].style.getPropertyValue('--gzr-y'),
            yer: r.map(e => e.offsetTop).join() === yer0.join(),
            sayfa: window.scrollY + document.scrollingElement.scrollTop,
            kay: kay.scrollTop
          };
        }, yer);
        if (ekranAdi) (await A.ekranGoruntusu(path.join(EKRAN, ekranAdi), { scale: 'css' }), o.ekranlar.push(ekranAdi));
      }
    });
    dogrula(ara.suruk && ara.tasinan && parseFloat(ara.y) > 10, 'sürüklerken satır transform ile kaymalı: ' + JSON.stringify(ara));
    dogrula(ara.yer, 'sürüklerken düzen (offsetTop) değişmemeli');
    dogrula(ara.sayfa === 0, 'sürüklerken sayfa kaymamalı');
    await p.waitForFunction(() => window.__ciz >= 1);
    await kare(A);
    dogrula((await p.evaluate(() => window.__ciz)) === 1, 'bırakınca liste tek seferde yeniden çizilmeli');
    const sonra = await listeAdlari(A);
    dogrula(sonra[1] === once[2] && sonra[2] === once[1], 'sürükleme sırayı değiştirmeli: ' + once + ' → ' + sonra);
    dogrula(!(await p.$('#dzListe .gzr-suruk, #dzListe .gzr-tasinan')), 'bırakınca sürükleme işaretleri kalkmalı');
  };
  await surukle('duzen-surukle-390.png');
  await p.setViewportSize({ width: 360, height: 640 });
  await kare(A);
  await surukle('duzen-surukle-360.png');
  await p.setViewportSize({ width: 390, height: 844 });
  // ok tuşuyla sıralama
  const once = await listeAdlari(A);
  await p.focus('#dzListe .gzr-satir[data-i="2"] .gzr-tutamak');
  await p.keyboard.press('ArrowUp');
  L = await listeAdlari(A);
  dogrula(L[1] === once[2] && L[2] === once[1], 'ok tuşu sırayı değiştirmeli');
  dogrula(await p.evaluate(() => document.activeElement.matches('.gzr-satir[data-i="1"] .gzr-tutamak')), 'odak taşınan satırda kalmalı');
  adim('sıralama: parmakla (transform, sayfa kaymadı, tek yeniden çizim; 390 ve 360) ve ok tuşuyla');

  // taslak: kapatıp açınca geri gelir; Bırak ile atılır
  await p.click('#mKapatDz');
  await kapaliBekle(A, 'ovDz');
  await duzenleyiciAc(A);
  await p.waitForSelector('#dzTaslak:not([hidden])');
  dogrula(/geri getirildi/.test(await p.textContent('#dzTaslak')), 'kaydedilmemiş taslak geri gelmeli');
  dogrula(JSON.stringify(await listeAdlari(A)) === JSON.stringify(L), 'geri gelen taslak aynı olmalı');
  await ekran(o, A, 'duzen-taslak');

  // kaydet: sunucuya şifreli {pv, pts, n} gider, yerel kayıt güncellenir
  ts = await toastSay(A);
  await p.click('#dzKaydet');
  await toastBekle(A, /^Güzergah güncellendi: 4 nokta · bütün telefonlara gönderildi$/, ts);
  await kapaliBekle(A, 'ovDz');
  const g1 = await o.sunucu.bekle(() => gSatir(o.sunucu, K), { aciklama: 'güzergah sunucuya yazılmadı' });
  const P1 = await depoP(A);
  dogrula(JSON.stringify(adlar(g1.pts)) === JSON.stringify(L), 'sunucudaki güzergah listedeki sırayla aynı olmalı: ' + adlar(g1.pts));
  dogrula(JSON.stringify(g1.pts) === JSON.stringify(P1), 'sunucudaki ve yereldeki noktalar aynı olmalı');
  dogrula(
    g1.pv === (await A.depoOku('it_cfg')).pv && g1.pv > 0 && g1.n && typeof g1.n === 'object',
    'kayıt biçimi {pv, pts, n}: ' + Object.keys(g1)
  );
  // kodlar v220 kuralıyla: gidiş YKN-i, dönüş YKN-(2N-1-i)
  dogrula(
    g1.pts[0][0] === 'YÇN' &&
      g1.pts[0][1] === 'YBN' &&
      g1.pts[3][0] === 'YBN' &&
      g1.pts[1][0] === 'YKN-1' &&
      g1.pts[1][1] === 'YKN-6' &&
      g1.pts[2][1] === 'YKN-5',
    'kodlar sıraya göre yazılmalı: ' + g1.pts.map(x => x[0] + '/' + x[1])
  );
  dogrula(!(await A.depoOku('it_gzBekle')), 'gönderilen değişiklik bekleyen olarak kalmamalı');
  adim('kaydetme: sunucu satırı ve yerel kayıt aynı, kodlar yeniden yazıldı');

  // haritadan seç: düzenleyici kapanır, üst bant görünür, dokunulan yer eklenir, Bitir ile listeye dönülür
  await duzenleyiciAc(A);
  await p.click('#dzHaritaB');
  await kapaliBekle(A, 'ovDz');
  await p.waitForSelector('#plBant.acik');
  dogrula(/Haritaya dokunun/.test(await p.textContent('#plBantT')), 'bant yönergesi yazılmalı');
  await ekran(o, A, 'duzen-haritadan-sec');
  const [hx, hy] = await haritaNoktasi(A);
  ts = await toastSay(A);
  await p.touchscreen.tap(hx, hy);
  await toastBekle(A, / eklendi \(YKN-\d\)$/, ts);
  await p.waitForFunction(() => /1 eklendi/.test(document.getElementById('plBantT').textContent));
  await p.click('#plBitir');
  await pencereBekle(A, 'ovDz');
  dogrula(/Haritadan 1 durak eklendi/.test(await p.textContent('#dzTaslak')), 'listeye dönünce eklenen sayısı bildirilmeli');
  dogrula(!(await p.$('#plBant.acik')), 'bant kapanmalı');
  dogrula((await p.$$('#dzListe .gzr-satir')).length === 5, 'haritadan seçilen durak listede olmalı');
  await p.click('#dzTaslakAt');
  dogrula((await p.$$('#dzListe .gzr-satir')).length === 4 && (await p.isHidden('#dzTaslak')), 'Bırak taslağı atmalı');
  await p.click('#mKapatDz');
  await kapaliBekle(A, 'ovDz');
  adim('haritadan seçme: bant, dokunuşla ekleme, Bitir, Bırak');

  // haritada basılı tutmak (uzun dokunuş tarayıcıda "contextmenu" olur): nokta bilgisi → Durak ekle → onay → ad sorusu → kaydedilir
  const [cx, cy] = await haritaNoktasi(A);
  await p.evaluate(
    ([x, y]) => {
      document
        .elementFromPoint(x, y)
        .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
    },
    [cx, cy]
  );
  /* v235: basılı tutunca önce Nokta bilgisi (MGRS, UTM, mesafe/yön); durak oradan eklenir */
  await pencereBekle(A, 'ovNokta');
  dogrula(/^\d{1,2}[C-X] [A-Z]{2} \d{5} \d{5}$/.test((await p.textContent('#ovNokta .nk-mgrs b')).trim()), 'nokta bilgisinde MGRS yazmalı');
  await ekran(o, A, 'duzen-nokta-bilgisi');
  await p.click('#nkDurak');
  await onayYanit(A, true, /^Buraya durak ekle$/);
  await pencereBekle(A, 'ovGzrAd');
  dogrula((await p.inputValue('#gzrAdGir')).length > 0, 'yakındaki yerin adı önerilmeli');
  await ekran(o, A, 'duzen-ad-sor');
  await ekran(o, A, 'duzen-ad-klavye', klavyeAc('#gzrAdGir'));
  await klavyeKapat(A);
  await p.fill('#gzrAdGir', 'Sınama Durağı');
  ts = await toastSay(A);
  await p.click('#gzrAdTamam');
  await toastBekle(A, /^Güzergah güncellendi: 5 nokta/, ts);
  const g2 = gSatir(o.sunucu, K);
  dogrula(adlar(g2.pts).includes('Sınama Durağı') && g2.pv > g1.pv, 'basılı tutarak eklenen durak kaydedilmeli');
  adim('haritada basılı tutarak ekleme: onay → ad sorusu → kayıt');

  // intikal sürerken: kaydetmeden önce onay; Vazgeç → gönderilmez
  await takipBaslat(A);
  await duzenleyiciAc(A);
  await p.fill('#dzListe .gzr-ad[data-i="1"]', 'Akpınar Köprüsü');
  const yazim = () => o.sunucu.istekSay({ telefon: A.ad, ad: 'konum', islem: 'yaz', ek: 'g' });
  const y0 = yazim();
  await p.click('#dzKaydet');
  await onayYanit(A, false, /^İntikal sürüyor: güzergah değişsin mi\?$/);
  await kare(A);
  dogrula((await p.locator('#ovDz.open').count()) === 1 && yazim() === y0, 'Vazgeç: düzenleyici açık kalmalı, gönderilmemeli');
  await p.click('#dzKaydet');
  await pencereBekle(A, 'ovOnay');
  await ekran(o, A, 'duzen-intikal-onay');
  ts = await toastSay(A);
  await onayYanit(A, true);
  await toastBekle(A, /^Güzergah güncellendi: 5 nokta/, ts);
  dogrula(adlar(gSatir(o.sunucu, K).pts).includes('Akpınar Köprüsü'), 'onaydan sonra kaydedilmeli');
  await takipDurdur(A);
  adim('intikal sürerken onay: Vazgeç gönderilmedi, Evet kaydedildi');
  await o.kapat(A);
}

// ─────────────────────────────────────────── 2) eşitleme ───────────────────────────────────────────

async function esitleme(o) {
  const K = o.kurulumYeni();
  const A = await o.telefon('esit-A', K, { profil: KISILER.kurucu, kurucu: true });
  // A bir durağın adını değiştirip kaydeder
  await duzenleyiciAc(A);
  await A.page.fill('#dzListe .gzr-ad[data-i="1"]', 'Akpınar Kavşağı');
  let ts = await toastSay(A);
  await A.page.click('#dzKaydet');
  await toastBekle(A, /bütün telefonlara gönderildi/, ts);
  const PA = await depoP(A);

  // B açılınca sunucudaki güzergahı alır
  const B = await o.telefon('esit-B', K, { profil: KISILER.bolukKomutani, yetkili: true });
  await bekle(async () => JSON.stringify(await depoP(B)) === JSON.stringify(PA), { zamanAsimi: 20000, aciklama: 'B güzergahı almadı' });
  adim('ikinci telefon açılışta güncel güzergahı aldı');

  // B düzenleyicide kaydedilmemiş değişiklik yaparken A yeni durak ekler: B'nin listesi yenilenir, yazdığı yeni listeye taşınır (v259)
  await duzenleyiciAc(B);
  await B.page.fill('#dzListe .gzr-ad[data-i="2"]', 'Yeşiltepe Girişi');
  await duzenleyiciAc(A);
  await A.page.fill('#dzAra', 'Bozyaka');
  await A.page.press('#dzAra', 'Enter');
  await A.page.locator('#dzSonuc .yrS', { hasText: 'Bozyaka' }).first().click();
  ts = await toastSay(A);
  await A.page.click('#dzKaydet');
  await toastBekle(A, /^Güzergah güncellendi: 5 nokta/, ts);
  const PA2 = await depoP(A);
  ts = await toastSay(B);
  await donus(B);
  await toastBekle(B, /^Güzergah başka telefonda değiştirildi; yeni hâli yüklendi$/, ts);
  await B.page.waitForSelector('#dzTaslak:not([hidden])');
  const bildiri = await B.page.textContent('#dzTaslak'),
    tasinan = adlar(PA2).map(a => (a === 'Yeşiltepe' ? 'Yeşiltepe Girişi' : a));
  dogrula(
    /başka telefonda değiştirildi/.test(bildiri) && /yeni listeye taşındı/.test(bildiri),
    'açık düzenleyicide uzak değişiklik bildirilmeli: ' + bildiri
  );
  dogrula(
    adlar(PA2).includes('Yeşiltepe') && JSON.stringify(await listeAdlari(B)) === JSON.stringify(tasinan),
    'B listesi yeni güzergahı ve kendi yazdığını göstermeli: ' + (await listeAdlari(B))
  );
  dogrula(JSON.stringify(await depoP(B)) === JSON.stringify(PA2), 'B yerel kaydı, kaydedilene dek A ile aynı olmalı');
  await ekran(o, B, 'duzen-uzak-degisti');
  await anaEkran(A);
  ts = await toastSay(B);
  await B.page.click('#dzKaydet');
  await toastBekle(B, /^Güzergah güncellendi: 5 nokta · bütün telefonlara gönderildi$/, ts);
  const PB = await depoP(B);
  dogrula(JSON.stringify(adlar(PB)) === JSON.stringify(tasinan), 'iki telefonun değişikliği de kalmalı: ' + adlar(PB));
  await donus(A);
  await bekle(async () => JSON.stringify(await depoP(A)) === JSON.stringify(PB), { aciklama: 'A, B’nin değişikliğini almadı' });
  adim('açık düzenleyiciye gelen uzak değişiklik: liste yenilendi, yazılan ad yeni listeye taşındı, iki değişiklik de kaydedildi');

  // bozuk kayıtlar (R3b-09): hiçbiri B'deki güzergahı silmez ya da değiştirmez; B sunucuya yazmaz
  const gecerli = o.sunucu.satir(K.kimlik.kanal, 'g').veri;
  const simdi = Date.now();
  const BOZUK = [
    ['çözülemeyen', Buffer.from(randomBytes(64)).toString('base64')],
    ['nesne değil', satirSifrele(K, '"metin"')],
    ['tek nokta', satirSifrele(K, { pv: simdi + 1000, pts: [['YÇN', 'YBN', 'Tek', '', 39.7, 34.4, 0]], n: null })],
    [
      'koordinatı bozuk',
      satirSifrele(K, {
        pv: simdi + 1000,
        pts: [
          ['YÇN', 'YBN', 'A', '', 'x', 34.4, 0],
          ['YBN', 'YÇN', 'B', '', 39.9, 32.8, 0]
        ],
        n: null
      })
    ],
    [
      'sınır dışı koordinat',
      satirSifrele(K, {
        pv: simdi + 1000,
        pts: [
          ['YÇN', 'YBN', 'A', '', 95, 34.4, 0],
          ['YBN', 'YÇN', 'B', '', 39.9, 32.8, 0]
        ],
        n: null
      })
    ],
    ['sürüm yazı', satirSifrele(K, { pv: 'yeni', pts: PB, n: null })],
    ['ileri tarihli sürüm', satirSifrele(K, { pv: simdi + 10 * 864e5, pts: PB.slice(0, 2), n: null })],
    ['nokta dizisi yok', satirSifrele(K, { pv: simdi + 1000, pts: 'YÇN;YBN', n: null })],
    ['not bozuk', satirSifrele(K, { pv: simdi + 1000, pts: PB, n: { __proto__: null, ['constructor']: { x: 1 } } })]
  ];
  const yazimB = () => o.sunucu.istekSay({ telefon: B.ad, ad: 'konum', islem: 'yaz', ek: 'g' });
  const yb0 = yazimB();
  for (const [ad, veri] of BOZUK) {
    gYaz(o.sunucu, K, veri);
    // az önce kapanan pencerenin geçmiş eşitlemesi (history.go) yenilemeyi iptal etmesin
    await B.page.evaluate(() => geriBitti());
    await B.yenile();
    await toastBekle(B, /^Sunucudaki güzergah kaydı okunamadı; bu telefondaki güzergah korunuyor\.$/, 0, 25000);
    dogrula(JSON.stringify(await depoP(B)) === JSON.stringify(PB), 'bozuk kayıt (' + ad + ') güzergahı değiştirmemeli');
    dogrula((await B.page.$$('.leaflet-marker-icon')).length > 0, 'bozuk kayıttan sonra harita işaretleri durmalı (' + ad + ')');
  }
  dogrula(yazimB() === yb0, 'bozuk kayıt gören telefon sunucuya güzergah yazmamalı');
  await ekran(o, B, 'esitleme-bozuk-kayit');
  gYaz(o.sunucu, K, gecerli);
  adim('bozuk kayıtlar (' + BOZUK.length + ' çeşit): güzergah korundu, uyarı verildi, sunucuya yazılmadı');

  // çevrimdışı düzenleme: bekleyen olarak işaretlenir; bağlantı gelince gönderilir; B alır
  await cevrimdisi(A, true);
  await duzenleyiciAc(A);
  await A.page.click('#dzListe [data-is="dzSil"][data-i="1"]');
  ts = await toastSay(A);
  await A.page.click('#dzKaydet');
  await toastBekle(A, /^Güzergah güncellendi: 4 nokta · bağlantı gelince öbür telefonlara gönderilecek$/, ts);
  const cfgA = await A.depoOku('it_cfg');
  dogrula((await A.depoOku('it_gzBekle')) === cfgA.pv, 'gönderilemeyen değişiklik bekleyen olarak işaretlenmeli');
  dogrula(gSatir(o.sunucu, K).pv < cfgA.pv, 'çevrimdışıyken sunucu değişmemeli');
  await cevrimdisi(A, false);
  await o.sunucu.bekle(() => gSatir(o.sunucu, K).pv === cfgA.pv, {
    zamanAsimi: 20000,
    aciklama: 'bağlantı gelince bekleyen değişiklik gönderilmedi'
  });
  await bekle(async () => !(await A.depoOku('it_gzBekle')), { aciklama: 'bekleyen işareti kalkmadı' });
  dogrula(JSON.stringify(gSatir(o.sunucu, K).pts) === JSON.stringify(cfgA.p), 'gönderilen güzergah yereldekiyle aynı olmalı');
  await donus(B);
  await bekle(async () => JSON.stringify(await depoP(B)) === JSON.stringify(cfgA.p), {
    aciklama: 'B çevrimdışı yapılan değişikliği almadı'
  });
  adim('çevrimdışı düzenleme: bekleyen işaretlendi, bağlantı gelince gönderildi, ikinci telefon aldı');

  // iki telefonda aynı anda (v259): A internetsizken bir durağın adını, B öbürününkini değiştirir; bağlantı gelince ikisi de kalır
  await cevrimdisi(A, true);
  await duzenleyiciAc(A);
  await A.page.fill('#dzListe .gzr-ad[data-i="1"]', 'A’nın yazdığı ad');
  ts = await toastSay(A);
  await A.page.click('#dzKaydet');
  await toastBekle(A, /bağlantı gelince öbür telefonlara gönderilecek$/, ts);
  await duzenleyiciAc(B);
  await B.page.fill('#dzListe .gzr-ad[data-i="2"]', 'B’nin yazdığı ad');
  ts = await toastSay(B);
  await B.page.click('#dzKaydet');
  await toastBekle(B, /bütün telefonlara gönderildi$/, ts);
  ts = await toastSay(A);
  await cevrimdisi(A, false);
  await toastBekle(A, /^Güzergah başka telefonda da değişmişti; iki değişiklik birleştirildi$/, ts, 25000);
  await bekle(async () => !(await A.depoOku('it_gzBekle')), { zamanAsimi: 20000, aciklama: 'birleşen güzergah gönderilmedi' });
  await donus(B);
  await bekle(async () => JSON.stringify(await depoP(B)) === JSON.stringify(await depoP(A)), { aciklama: 'B birleşen güzergahı almadı' });
  const birlesen = adlar(gSatir(o.sunucu, K).pts);
  dogrula(
    birlesen.length === 4 && birlesen[1] === 'A’nın yazdığı ad' && birlesen[2] === 'B’nin yazdığı ad',
    'iki telefonun aynı anda yaptığı değişiklikler birleşmeli: ' + birlesen
  );
  adim('iki telefonda aynı anda yapılan değişiklikler birleşti (biri internetsizken)');

  // özel karakterli ad: her yerde yazı olarak görünür
  const KOTU = 'Kale<img src=x onerror="window.__xss=1">';
  await duzenleyiciAc(A);
  await A.page.fill('#dzListe .gzr-ad[data-i="1"]', KOTU);
  ts = await toastSay(A);
  await A.page.click('#dzKaydet');
  await toastBekle(A, /bütün telefonlara gönderildi/, ts);
  await donus(B);
  await bekle(async () => adlar(await depoP(B)).includes(KOTU), { aciklama: 'B özel karakterli adı almadı' });
  await duzenleyiciAc(B);
  dogrula((await listeAdlari(B)).includes(KOTU), 'ad kutuda yazı olarak görünmeli');
  for (const t of [A, B])
    dogrula(!(await t.page.evaluate(() => window.__xss || document.querySelector('img[src="x"]'))), t.ad + ': ad HTML olarak işlenmemeli');
  adim('özel karakterli durak adı iki telefonda da yazı olarak göründü');
  await o.kapat(A);
  await o.kapat(B);
}

// ─────────────────────────────────────────── 3) sürüm geçişi (v220 ↔ yeni) ───────────────────────────────────────────

function v220Koku() {
  const adaylar = [arg('v220'), process.env.HISAR_V220];
  for (let d = BURASI, i = 0; i < 8; i++, d = path.dirname(d)) adaylar.push(path.join(d, 'v220', 'hisar'));
  for (const a of adaylar) if (a && fs.existsSync(path.join(a, 'intikal', 'index.html'))) return path.resolve(a);
  return null;
}

/* Çekim dışındaki telefon güzergahı değiştirirken bilgi notu öbür telefonda dolduruluyor (v260): bağlanan telefon eski notunu yazmaz. Önce yalnız
   not, sonra güzergah da not da iki telefonda değişmiştir */
async function notkat(o) {
  const K = o.kurulumYeni(undefined, {
      oto: 2,
      konu: '',
      per: { sb: '', asb: '', uzm: '', er: '', top: '' },
      arac: [{ plaka: '06 SNM 101', tip: 'arazi aracı', kom: 'Ütğm. Deneme ÜÇ', tel: '' }],
      nv: 1
    }),
    A = await o.telefon('notkat-A', K, { profil: KISILER.kurucu, kurucu: true });
  const durakAdi = async (t, i, ad) => {
      await duzenleyiciAc(t);
      await t.page.fill('#dzListe .gzr-ad[data-i="' + i + '"]', ad);
      const ts = await toastSay(t);
      await t.page.click('#dzKaydet');
      await toastBekle(t, /öbür telefonlara gönderilecek$|bütün telefonlara gönderildi$/, ts);
      await anaEkran(t);
    },
    notYaz = async (t, sec, v) => {
      await t.page.evaluate(() => notAc());
      await pencereBekle(t, 'ovNot');
      if (!(await t.page.isVisible('#nbIc'))) await t.page.click('#nbBas');
      await t.page.fill(sec, v);
      await t.page.evaluate(() => document.activeElement.blur());
      await anaEkran(t);
    },
    ozet = n => [((n || {}).per || {}).sb || '-', (((n || {}).arac || [])[0] || {}).tel || '-'].join(' '),
    sunucuda = () => {
      const g = gSatir(o.sunucu, K);
      return g ? adlar(g.pts).slice(1, 3).join('|') + ' ' + ozet(g.n) : '';
    };
  await durakAdi(A, 2, 'Durak iki');
  const B = await o.telefon('notkat-B', K, { profil: KISILER.bolukKomutani, yetkili: true });
  await bekle(async () => adlar(await depoP(B))[2] === 'Durak iki', { zamanAsimi: 20000, aciklama: 'B güzergahı almadı' });
  for (const [i, sb, tel] of [
    [1, '5', '-'],
    [2, '6', '0500 000 00 07']
  ]) {
    await cevrimdisi(A, true);
    await durakAdi(A, 1, 'Durak A' + i);
    if (i === 2) {
      await notYaz(A, '#nbTel0', tel);
      await durakAdi(B, 2, 'Durak B2');
    }
    await notYaz(B, '#nbP_sb', sb);
    await bekle(() => sunucuda().endsWith(' ' + sb + ' -'), { zamanAsimi: 20000, aciklama: 'B notu göndermedi: ' + sunucuda() });
    await cevrimdisi(A, false);
    const son = 'Durak A' + i + '|Durak ' + (i === 1 ? 'iki' : 'B2') + ' ' + sb + ' ' + tel;
    try {
      await bekle(() => sunucuda() === son, { zamanAsimi: 25000 });
    } catch (_) {
      throw new Error('sunucuda "' + son + '" olmalı, "' + sunucuda() + '" var');
    }
    for (const t of [A, B]) {
      await donus(t);
      const ben = async () =>
        adlar(await depoP(t))
          .slice(1, 3)
          .join('|') +
        ' ' +
        ozet((await t.depoOku('it_cfg')).n);
      try {
        await bekle(async () => (await ben()) === son, { zamanAsimi: 20000 });
      } catch (_) {
        throw new Error(t.ad + ' telefonunda "' + son + '" olmalı, "' + (await ben()) + '" var');
      }
    }
  }
  adim('internetsiz telefon güzergahı değiştirirken öbür telefonda doldurulan not bağlanınca silinmedi; ikisi de değişince birleşti');
  await o.kapat(A);
  await o.kapat(B);
}

async function gecis(o) {
  const kok = v220Koku();
  if (!kok) {
    o.atlanan.push('gecis: v220 kopyası bulunamadı (--v220=<kök> ya da HISAR_V220 verin)');
    yaz('   ATLANDI: v220 kopyası bulunamadı');
    return;
  }
  const U = await uygulamaSun({ kok });
  o.kapanacak.push(U.kapat);
  const K = o.kurulumYeni();
  const Y = await o.telefon('gecis-yeni', K, { profil: KISILER.kurucu, kurucu: true });
  // yeni sürüm güzergahı değiştirir
  await duzenleyiciAc(Y);
  await Y.page.fill('#dzAra', 'Bozyaka');
  await Y.page.press('#dzAra', 'Enter');
  await Y.page.locator('#dzSonuc .yrS', { hasText: 'Bozyaka' }).first().click();
  let ts = await toastSay(Y);
  await Y.page.click('#dzKaydet');
  await toastBekle(Y, /bütün telefonlara gönderildi/, ts);
  const PY = await depoP(Y);

  // v220 telefonu yeninin yazdığını okur
  const V = await o.telefon('v220-gecis', K, { profil: KISILER.muhabere, yetkili: true, url: U.url });
  await bekle(async () => JSON.stringify(await depoP(V)) === JSON.stringify(PY), {
    zamanAsimi: 25000,
    aciklama: 'v220 yeni sürümün güzergahını okumadı'
  });
  const isaretSay = () => V.page.evaluate(() => document.querySelectorAll('.leaflet-marker-icon').length);
  await bekle(async () => (await isaretSay()) >= 2, { zamanAsimi: 20000, aciklama: 'v220 haritası çizilmedi (' + PY.length + ' nokta)' });
  // v220 düzenleyicisi de aynı listeyi gösterir (v220 arayüzü: .dzS satırları, .dzAd ad kutusu)
  await V.page.evaluate(() => document.getElementById('bDuzenle').click());
  await V.page.waitForSelector('#ovDz.open #dzListe .dzS');
  dogrula(
    JSON.stringify(await V.page.$$eval('#dzListe .dzS .dzAd', L => L.map(x => x.value))) === JSON.stringify(adlar(PY)),
    'v220 düzenleyicisi yeni sürümün güzergahını göstermeli'
  );
  adim('yeni sürümün yazdığı güzergahı v220 okudu (' + PY.length + ' nokta; v220 düzenleyicisinde aynı liste)');

  // v220 güzergahı kendi düzenleyicisiyle değiştirir (ad + silme + kaydet), yeni sürüm okur
  await V.page.fill('#dzListe .dzS[data-i="1"] .dzAd', 'Akpınar (v220)');
  await V.page.click('#dzListe .dzS[data-i="' + (PY.length - 2) + '"] .dzSil');
  await V.page.click('#dzKaydet');
  await V.page.waitForFunction(() => !document.getElementById('ovDz').classList.contains('open'), null, { timeout: 20000 });
  const PV = await depoP(V);
  dogrula(PV.length === PY.length - 1 && PV[1][2] === 'Akpınar (v220)', 'v220 güzergahı kaydetmeli: ' + adlar(PV));
  await o.sunucu.bekle(() => JSON.stringify(gSatir(o.sunucu, K).pts) === JSON.stringify(PV), { aciklama: 'v220 güzergahı göndermedi' });
  ts = await toastSay(Y);
  await donus(Y);
  await toastBekle(Y, /yeni hâli yüklendi/, ts);
  dogrula(JSON.stringify(await depoP(Y)) === JSON.stringify(PV), 'yeni sürüm v220nin güzergahını aynen almalı');
  await duzenleyiciAc(Y);
  dogrula(JSON.stringify(await listeAdlari(Y)) === JSON.stringify(adlar(PV)), 'düzenleyici v220nin güzergahını göstermeli');
  await anaEkran(Y);
  adim('v220nin kendi düzenleyicisiyle yazdığı güzergahı yeni sürüm okudu');

  // planlar: v220 kendi plan penceresiyle plan yazar → yeni sürüm listeler, açar, düzenleyip kaydeder → v220 açıp okur
  await V.page.evaluate(() => plAc());
  await V.page.waitForSelector('#ovPlan.open #plYeniB');
  await V.page.click('#plYeniB');
  await V.page.waitForSelector('#plAd');
  await V.page.fill('#plAd', 'Eski sürüm planı');
  await V.page.fill('#plOlay', 'Sınama intikali');
  await V.page.evaluate(() => {
    plNoktaEkle([39.7079, 34.4588], 'Çınarlı');
    plNoktaEkle([39.6452, 34.1576], 'Akpınar');
    plNoktaEkle([39.9004, 32.8322], 'Güneşli');
  });
  await V.page.waitForFunction(() => document.querySelectorAll('#plNok .dzS').length === 3);
  await V.page.click('#plAracEkle');
  await V.page.waitForSelector('#plAr .plA[data-i="0"]');
  const va = '#plAr .plA[data-i="0"] ';
  await V.page.fill(va + '[data-f="plaka"]', '06 SNM 202');
  await V.page.selectOption(va + 'select[data-f="tip"]', 'Kamyon');
  await V.page.fill(va + '[data-f="kom"]', 'Çvş. Emre YILDIZ');
  await V.page.fill(va + '[data-f="tel"]', '0500 000 00 03');
  await V.page.fill(va + '[data-f="asb"]', '1');
  await V.page.fill(va + '[data-f="er"]', '8');
  const pSay0 = o.sunucu.satirlar(K.kimlik.kanal, 'p').length;
  await V.page.click('#plKaydetB');
  await o.sunucu.bekle(() => o.sunucu.satirlar(K.kimlik.kanal, 'p').length > pSay0, {
    zamanAsimi: 20000,
    aciklama: 'v220 planı kaydetmedi'
  });
  const vSatir = o.sunucu
    .satirlar(K.kimlik.kanal, 'p')
    .map(x => ({ ek: x.ek, p: satirCoz(K, x.veri) }))
    .find(x => x.p.ad === 'Eski sürüm planı');
  dogrula(vSatir, 'v220 planı sunucuda olmalı');
  const planId = vSatir.p.id;
  await duzenleyiciAc(Y);
  await Y.page.click('#dzPlanB');
  await pencereBekle(Y, 'ovPlan');
  const kart = Y.page.locator('#plIc article.kart[data-id="' + planId + '"]');
  await kart.waitFor({ timeout: 20000 });
  dogrula(
    /Eski sürüm planı/.test(await kart.textContent()) && /3 nokta · 1 araç · 9 personel/.test(await kart.textContent()),
    'v220 planı listede özetiyle görünmeli: ' + (await kart.textContent())
  );
  await kart.locator('[data-is="plAcB"]').click();
  await Y.page.waitForSelector('#plAd');
  dogrula(JSON.stringify(await listeAdlari(Y, '#plNok')) === '["Çınarlı","Akpınar","Güneşli"]', 'plan noktaları okunmalı');
  dogrula(
    (await Y.page.inputValue('[data-f="plaka"][data-i="0"]')) === '06 SNM 202' &&
      (await Y.page.inputValue('select[data-f="tip"][data-i="0"]')) === 'Kamyon',
    'araç bilgisi okunmalı'
  );
  dogrula(
    (await Y.page.inputValue('[data-f="asb"][data-i="0"]')) === '1' && (await Y.page.inputValue('[data-f="er"][data-i="0"]')) === '8',
    'personel sayıları okunmalı'
  );
  dogrula((await Y.page.inputValue('#plOlay')) === 'Sınama intikali', 'intikalin konusu okunmalı');
  await Y.page.fill('#plAd', 'Yeni sürümde düzenlendi');
  await Y.page.fill('[data-f="er"][data-i="0"]', '10');
  ts = await toastSay(Y);
  await Y.page.click('[data-is="plKaydet"]');
  await toastBekle(Y, /^Plan kaydedildi/, ts);
  const yp = satirCoz(K, o.sunucu.satir(K.kimlik.kanal, 'p' + planId).veri);
  dogrula(
    yp.ad === 'Yeni sürümde düzenlendi' &&
      yp.a[0].er === '10' &&
      yp.a[0].asb === '1' &&
      yp.a[0].tip === 'Kamyon' &&
      yp.n.length === 3 &&
      yp.s === 2 &&
      yp.olay === 'Sınama intikali' &&
      yp.id === planId,
    'yeni sürüm planı v220 biçiminde yazmalı (sayılar yazı olarak korunur): ' + JSON.stringify(yp)
  );
  // v220 kendi penceresinde okur
  await V.page.evaluate(() => plAc());
  const vKart = V.page.locator('#plIc .plK[data-id="' + planId + '"]');
  await vKart.waitFor({ timeout: 20000 });
  await V.page.waitForFunction(
    id => /Yeni sürümde düzenlendi/.test(document.querySelector('#plIc .plK[data-id="' + id + '"]').textContent),
    planId,
    { timeout: 20000 }
  );
  dogrula(/3 nokta · 1 araç · 11 personel/.test(await vKart.textContent()), 'v220 listesinde özet: ' + (await vKart.textContent()));
  await vKart.locator('[data-x="ac"]').click();
  await V.page.waitForSelector('#plAd');
  dogrula(
    (await V.page.inputValue('#plAd')) === 'Yeni sürümde düzenlendi' &&
      (await V.page.inputValue(va + '[data-f="er"]')) === '10' &&
      (await V.page.inputValue(va + 'select[data-f="tip"]')) === 'Kamyon' &&
      (await V.page.inputValue('#plOlay')) === 'Sınama intikali',
    'v220 yeni sürümün kaydettiği planı açabilmeli'
  );
  adim('plan: v220 yazdı → yeni listeledi, açtı, kaydetti → v220 açıp okudu (ad, araç, personel, konu korundu)');
  // v220 telefonunun hataları yalnız bildirilir
  await o.kapat(V);
  await o.kapat(Y);
}

// ─────────────────────────────────────────── 4) planlar ───────────────────────────────────────────

async function plan(o) {
  const K = o.kurulumYeni();
  const A = await o.telefon('plan', K, { profil: KISILER.kurucu, kurucu: true });
  const p = A.page;
  await duzenleyiciAc(A);
  await p.click('#dzPlanB');
  await pencereBekle(A, 'ovPlan');
  await p.waitForFunction(() => /Henüz kayıtlı plan yok/.test(document.getElementById('plIc').textContent), null, { timeout: 20000 });
  dogrula(/Aktif güzergah · 4 nokta · Gidiş/.test(await p.textContent('#plIc')), 'aktif güzergah kartı görünmeli');
  await ekran(o, A, 'plan-liste-bos');

  // planlar okunamazsa: uyarı ve yeniden deneme
  const ar = o.sunucu.ariza({ tur: 'rest', ad: 'konum', kez: 50, kes: true }); // araya giren öbür okumalar arızayı tüketmesin
  await p.click('#plGeriDz');
  await pencereBekle(A, 'ovDz');
  await p.click('#dzPlanB');
  await pencereBekle(A, 'ovPlan');
  await p.waitForFunction(() => /Planlar alınamadı/.test(document.getElementById('plIc').textContent), null, { timeout: 20000 });
  await ekran(o, A, 'plan-liste-hata');
  ar.kaldir();
  // yeniden denerken sunucu yavaş: "Planlar yükleniyor…" görünür
  const yavas = o.sunucu.ariza({ tur: 'rest', ad: 'konum', kez: 5, gecikme: 6000 });
  await p.click('[data-is="plYukle"]');
  await p.waitForFunction(() => /Planlar yükleniyor/.test(document.getElementById('plIc').textContent), null, { timeout: 5000 });
  await ekran(o, A, 'plan-liste-yukleniyor');
  await p.waitForFunction(() => /Henüz kayıtlı plan yok/.test(document.getElementById('plIc').textContent), null, { timeout: 30000 });
  yavas.kaldir();
  adim('plan listesi: boş durum, okuma hatası ve yeniden deneme');

  // bugünkü güzergahtan plan: ad, araç, personel, arama, önizleme
  await p.click('[data-is="plAkKay"]');
  await p.waitForSelector('#plAd');
  dogrula((await p.textContent('#plBaslik')).trim() === 'Yeni plan', 'başlık "Yeni plan" olmalı');
  dogrula((await listeAdlari(A, '#plNok')).length === 4, 'bugünkü güzergahın noktaları plana gelmeli');
  await p.fill('#plAd', KIRK_PLAN);
  await p.click('#plAracEkle');
  await p.waitForSelector('.plan-arac[data-i="0"]');
  await p.fill('[data-f="plaka"][data-i="0"]', '06 SNM 101');
  await p.fill('[data-f="kom"][data-i="0"]', 'Ütğm. Selim KAYA');
  await p.fill('[data-f="sb"][data-i="0"]', '2');
  await p.fill('[data-f="er"][data-i="0"]', '12a');
  dogrula((await p.inputValue('[data-f="er"][data-i="0"]')) === '12', 'personel sayısına yalnız rakam yazılmalı');
  dogrula(
    /Toplam 14 personel/.test(await p.textContent('#plTop')) && /Bu araçta 14 personel/.test(await p.textContent('.plan-arac[data-i="0"]')),
    'toplam yazılmalı'
  );
  await p.fill('#plAra', 'Taşköprü');
  await p.press('#plAra', 'Enter');
  await p.locator('#plSonuc .yrS', { hasText: 'Taşköprü' }).first().click();
  await p.waitForFunction(() => document.querySelectorAll('#plNok .gzr-satir').length === 5);
  await p.waitForFunction(() => /^~\d+ km · ~/.test(document.getElementById('plKm').textContent), null, { timeout: 20000 });
  dogrula((await p.$$('.plan-isaret')).length === 5, 'önizlemede beş işaret olmalı');
  dogrula((await p.$$('#plEylem:not([hidden]) button')).length === 0, 'yeni planda dönüş/sil düğmeleri görünmemeli');
  await ekran(o, A, 'plan-duzen');
  await ekran(o, A, 'plan-klavye', klavyeAc('#plAd'));
  await klavyeKapat(A);
  await ekran(o, A, 'plan-duzen-arac', async t => t.page.locator('#plTop').scrollIntoViewIfNeeded());
  adim('plan düzenleyici: ad, araç, personel (yalnız rakam), arama, önizleme (yol süresi)');

  // kaydet: sunucuya p<id> satırı; dönüş ve sil düğmeleri görünür
  let ts = await toastSay(A);
  await p.click('[data-is="plKaydet"]');
  await toastBekle(A, /^Plan kaydedildi · bütün hesaplar görebilir$/, ts);
  const satirlar = () => o.sunucu.satirlar(K.kimlik.kanal, 'p').map(s => satirCoz(K, s.veri));
  const kayit = satirlar().find(x => x.ad === KIRK_PLAN);
  dogrula(
    kayit &&
      kayit.n.length === 5 &&
      kayit.a[0].plaka === '06 SNM 101' &&
      kayit.a[0].sb === '2' &&
      kayit.a[0].er === '12' &&
      kayit.s === 2 &&
      kayit.kim &&
      kayit.kim.c,
    'plan sunucuya v220 biçiminde yazılmalı: ' + JSON.stringify(kayit)
  );
  await p.waitForSelector('#plEylem:not([hidden]) [data-is="plTersB"]');
  dogrula((await p.textContent('#plBaslik')).trim() === 'Planı düzenle', 'kaydedilince başlık değişmeli');
  adim('plan kaydedildi (sunucu satırı v220 biçiminde); dönüş/sil düğmeleri göründü');

  // kirli planda dönüş planı onay ister; Vazgeç → aynı plan
  await p.fill('#plAd', KIRK_PLAN + '!');
  await p.click('[data-is="plTersB"]');
  await onayYanit(A, false, /^Kaydedilmemiş değişiklikler bırakılsın mı\?$/);
  dogrula((await p.inputValue('#plAd')) === KIRK_PLAN + '!', 'Vazgeç: plan değişmemeli');
  await p.fill('#plAd', KIRK_PLAN);
  await p.click('[data-is="plKaydet"]');
  await p.waitForFunction(() => !document.querySelector('[data-is="plKaydet"]').disabled);
  await p.click('[data-is="plTersB"]');
  await p.waitForFunction(() => document.getElementById('plBaslik').textContent.trim() === 'Yeni plan');
  const ters = await listeAdlari(A, '#plNok');
  dogrula(ters[0] === 'Taşköprü' && ters[4] === 'Çınarlı', 'dönüş planında noktalar ters sırada olmalı: ' + ters);
  dogrula((await p.inputValue('#plAd')) === KIRK_PLAN + ' (Dönüş)', 'dönüş planının adı: ' + (await p.inputValue('#plAd')));
  // kaydedilmemiş plan: listeye dönünce saklanır, "Devam et" ile geri gelir, "Bırak" ile atılır
  await p.click('[data-is="plListe"]');
  await p.waitForSelector('[data-is="plTaslakAc"]');
  await ekran(o, A, 'plan-liste-taslak');
  await p.click('[data-is="plTaslakAc"]');
  await p.waitForSelector('#plAd');
  dogrula((await p.inputValue('#plAd')) === KIRK_PLAN + ' (Dönüş)', 'taslak geri gelmeli');
  await p.click('[data-is="plListe"]');
  await p.click('[data-is="plTaslakAt"]');
  await p.waitForFunction(() => !document.querySelector('[data-is="plTaslakAc"]'));
  dogrula(!(await A.depoOku('it_plTaslak')), 'bırakılan taslak silinmeli');
  await ekran(o, A, 'plan-liste');
  adim('dönüş planı (onay, ters sıra, ad), kaydedilmemiş plan: sakla, devam et, bırak');

  // haritaya dokunarak nokta ekleme kipi (bant ve Bitir)
  await p.locator('#plIc article.kart', { hasText: KIRK_PLAN }).locator('[data-is="plAcB"]').click();
  await p.waitForSelector('#plAd');
  await p.click('#plHarita');
  await kapaliBekle(A, 'ovPlan');
  await p.waitForSelector('#plBant.acik');
  await p.waitForFunction(() => /km/.test(document.getElementById('plBantT').textContent), null, { timeout: 20000 });
  await ekran(o, A, 'plan-haritadan-sec');
  const [hx, hy] = await haritaNoktasi(A);
  await p.touchscreen.tap(hx, hy);
  await p.waitForFunction(() => /^Eklendi: /.test(document.getElementById('plBantT').textContent), null, { timeout: 20000 });
  await p.click('#plBitir');
  await pencereBekle(A, 'ovPlan');
  dogrula((await p.$$('#plNok .gzr-satir')).length === 6, 'haritadan eklenen nokta planda olmalı');
  await p.click('[data-is="plListe"]');
  await p.click('[data-is="plTaslakAt"]');
  adim('plan: haritaya dokunarak nokta ekleme (bant, Bitir)');

  // uygula: onay → güzergah ve not baştan kurulur, bütün telefonlara gider, uygulama yenilenir
  await p.locator('#plIc article.kart', { hasText: KIRK_PLAN }).locator('[data-is="plUygulaB"]').click();
  const b = await onayYanit(A, false);
  dogrula(b === '"' + KIRK_PLAN + '" uygulansın mı?', 'uygula onay başlığı: ' + b);
  await A.yenilenmeBekle(async () => {
    await p.locator('#plIc article.kart', { hasText: KIRK_PLAN }).locator('[data-is="plUygulaB"]').click();
    await onayYanit(A, true);
  });
  const cfg = await A.depoOku('it_cfg');
  dogrula(JSON.stringify(adlar(cfg.p)) === JSON.stringify(kayit.n.map(x => x.ad)), 'uygulanan plan güzergah olmalı: ' + adlar(cfg.p));
  const g = gSatir(o.sunucu, K);
  dogrula(
    g && g.pv === cfg.pv && JSON.stringify(g.pts) === JSON.stringify(cfg.p) && g.n && g.n.iid === cfg.pv,
    'uygulanan plan sunucuya gitmeli (iid = pv)'
  );
  dogrula(!(await A.depoOku('it_gzBekle')), 'gönderilen plan bekleyen kalmamalı');
  adim('plan uygulandı: onay, yenilenme, güzergah ve not sunucuda (iid = pv)');

  // sil: onay → sunucudan silinir
  await duzenleyiciAc(A);
  await p.click('#dzPlanB');
  await pencereBekle(A, 'ovPlan');
  const kartK = p.locator('#plIc article.kart', { hasText: KIRK_PLAN });
  await kartK.waitFor({ timeout: 20000 });
  await kartK.locator('[data-is="plAcB"]').click();
  await p.click('[data-is="plSilB"]');
  await pencereBekle(A, 'ovOnay');
  await ekran(o, A, 'plan-sil-onay');
  ts = await toastSay(A);
  await onayYanit(A, true, /^Plan silinsin mi\?$/);
  await toastBekle(A, /^Plan silindi$/, ts);
  dogrula(!satirlar().some(x => x.ad === KIRK_PLAN), 'plan sunucudan silinmeli');
  await p.waitForFunction(n => ![...document.querySelectorAll('#plIc article.kart')].some(k => k.textContent.includes(n)), KIRK_PLAN);
  adim('plan silindi (onay, sunucu satırı kalktı)');
  await o.kapat(A);
}

// ─────────────────────────────────────────── 5) hava ───────────────────────────────────────────

async function hava(o) {
  const K = o.kurulumYeni();
  const dis = o.sunucu.dis;
  // hava servisi yokken açılış: kutu hatayı ve yeniden denemeyi gösterir
  dis.ayar.hava = 'kes';
  const H = await o.telefon('hava', K, { profil: KISILER.kurucu, kurucu: true, saat: true });
  const p = H.page;
  await panelAc(H); // hava kutusu ana ekranda değil, harita ekranının yaprağındadır
  await p.evaluate(() => {
    document.body.classList.remove('panel-kucuk');
    document.body.classList.add('panel-buyuk'); // görüntü için paneli büyüt (gün ışığı satırı büyük panelde görünür)
  });
  try {
    await p.waitForFunction(() => /Hava durumu alınamadı/.test(document.querySelector('#hava .hava-ozet').textContent), null, {
      timeout: 30000
    });
    dogrula((await p.getAttribute('#hava .hava-ozet', 'data-is')) === 'havaYenile', 'hata durumunda dokunuş yeniden denemeli');
    dogrula((await p.getAttribute('#hava', 'data-metin')) === 'Hava durumu alınamadı', 'metin hâli (görsel ve sohbet için) hata yazmalı');
    await ekran(o, H, 'hava-hata');
  } finally {
    dis.ayar.hava = 'sahte';
  }
  await p.click('#hava .hava-ozet');
  await p.waitForFunction(() => /°C/.test(document.querySelector('#hava .hava-ozet .satir-ad').textContent), null, { timeout: 20000 });
  await p.waitForFunction(() => /Ölçüm: /.test(document.getElementById('hava').dataset.metin || ''), null, { timeout: 20000 });
  const metin = await p.getAttribute('#hava', 'data-metin');
  dogrula(
    /^\S+ .+ -?\d+°C · Görüş .+ · Yol: .+\n.+ · Kontrol \d\d\.\d\d$/.test(metin),
    'metin hâli v220 biçiminde olmalı: ' + JSON.stringify(metin)
  );
  dogrula((await p.getAttribute('#hava .hava-ozet', 'data-is')) === 'havaAyrinti', 'veri gelince dokunuş ayrıntıyı açmalı');
  await p.waitForSelector('#gunIsik:not([hidden]) .hava-gun');
  dogrula(
    /Gün (doğumu|batımı) \d\d\.\d\d/.test(await p.textContent('#gunIsik')),
    'gün ışığı satırı yazılmalı: ' + (await p.textContent('#gunIsik'))
  );
  await ekran(o, H, 'hava-kutu');
  adim('hava kutusu: servis yokken hata + dokunarak yeniden deneme; veri; gün ışığı; metin hâli v220 biçiminde');

  // veri değişmedikçe DOM'a dokunulmaz (dakikalık zamanlayıcının yaptığı yeniden yazım)
  const yenidenYaz = () =>
    p.evaluate(() => {
      let n = 0;
      const g = new MutationObserver(m => (n += m.length));
      for (const id of ['hava', 'gunIsik', 'durSerit'])
        g.observe(document.getElementById(id), { childList: true, subtree: true, characterData: true, attributes: true });
      havaYaz();
      hzcCiz();
      gunIsikGuncel();
      havaYaz();
      return new Promise(r => setTimeout(() => (g.disconnect(), r(n)), 50));
    });
  // gün ışığı satırında kalan süre yazar ("13 sa 12 dk"): ölçüm tam dakika dönümüne denk geldiyse bir kez yinelenir
  const dokunus = (await yenidenYaz()) && (await yenidenYaz());
  dogrula(dokunus === 0, 'aynı veriyle yeniden yazımda DOM değişmemeli (' + dokunus + ' değişiklik)');
  adim("aynı veriyle yeniden yazım DOM'a dokunmadı");

  // v220 ile aynı metin (görsel/sohbet bunu kullanır): aynı yer, aynı sahte hava
  const kok = v220Koku();
  if (kok) {
    const U = await uygulamaSun({ kok });
    o.kapanacak.push(U.kapat);
    const V = await o.telefon('v220-hava', K, { profil: KISILER.muhabere, yetkili: true, url: U.url });
    await V.page.waitForFunction(() => /Ölçüm: /.test(document.getElementById('hava').dataset.metin || ''), null, { timeout: 30000 });
    const sade = s => s.replace(/Kontrol \d\d\.\d\d/, 'Kontrol ss.dd').replace(/, \d+ dk önce/, ', N dk önce');
    const mv = await V.page.getAttribute('#hava', 'data-metin'),
      my = await p.getAttribute('#hava', 'data-metin');
    dogrula(sade(mv) === sade(my), 'hava metni v220 ile aynı olmalı:\n v220: ' + JSON.stringify(mv) + '\n yeni: ' + JSON.stringify(my));
    await o.kapat(V);
    adim('hava metni v220 ile aynı: ' + JSON.stringify(my.split('\n')[0]));
  } else o.atlanan.push('hava: v220 karşılaştırması atlandı (kopya yok)');

  // ayrıntı ve elle yağış (3 saat geçerli; bilgi notuna yazılır)
  await p.click('#hava .hava-ozet');
  await pencereBekle(H, 'ovHava');
  dogrula(
    (await p.$$('#hvAy .bolumlu button')).length === 4 &&
      (await p.getAttribute('#hvAy .bolumlu button:first-child', 'aria-pressed')) === 'true',
    'yağış seçimi: dört seçenek, Otomatik seçili'
  );
  await ekran(o, H, 'hava-ayrinti');
  let ts = await toastSay(H);
  await p.click('#hvAy [data-yagis="2"]');
  await toastBekle(H, /^Yağış elle: Karlı \(3 saat geçerli\)$/, ts);
  const yg = await H.depoOku('it_yagis');
  dogrula(
    yg && yg.v === 'Karlı' && Math.abs(yg.t - Date.now()) < 60000,
    'elle yağış v220 biçiminde ({v, t}) yazılmalı: ' + JSON.stringify(yg)
  );
  await p.waitForFunction(() => document.querySelector('#hvAy [data-yagis="2"]').getAttribute('aria-pressed') === 'true');
  dogrula(
    /Yağış \(elle\): /.test(await p.textContent('#hava .hava-ozet')) && /^\u2744\uFE0F /.test(await p.getAttribute('#hava', 'data-metin')),
    'kutu elle yağışı göstermeli'
  );
  dogrula(/bitiş saati \d\d\.\d\d/.test(await p.textContent('#hvAy')), 'elle seçimin bitiş saati yazılmalı');
  await ekran(o, H, 'hava-ayrinti-elle');
  await p.click('#hvAy [data-yagis="0"]');
  await bekle(async () => (await H.depoOku('it_yagis')) === null, { aciklama: 'otomatiğe dönülmedi' });
  await p.click('#ovHava [data-kapat]');
  await kapaliBekle(H, 'ovHava');
  adim('ayrıntı penceresi ve elle yağış (v220 kaydı {v, t}); otomatiğe dönüş');

  // eski veri: 16 dakika sonra servis yoksa kutu "Güncel değil" der
  dis.ayar.hava = 'kes';
  try {
    await p.clock.fastForward('16:00');
    await p.waitForFunction(() => /Güncel değil/.test(document.querySelector('#hava .hava-ozet').textContent), null, { timeout: 20000 });
    await ekran(o, H, 'hava-eski');
  } finally {
    dis.ayar.hava = 'sahte';
  }
  adim('eski veri "Güncel değil" olarak işaretlendi');

  // güzergahta hava: intikal sürerken, varış saatine göre
  await takipBaslat(H);
  await p.evaluate(() => document.body.classList.add('panel-buyuk'));
  await p.click('#hava .hava-ozet');
  await pencereBekle(H, 'ovHava');
  await p.click('#hvAy [data-is="hzc"]');
  await pencereBekle(H, 'ovHvz');
  await p.waitForSelector('#hzT .liste .satir', { timeout: 30000 });
  const satirSay = (await p.$$('#hzT .liste .satir')).length;
  dogrula(satirSay >= 3, 'güzergahta hava: geçilmemiş noktalar listelenmeli (' + satirSay + ')');
  dogrula(/Her noktaya tahmini varış saatindeki hava · Güncelleme \d\d\.\d\d/.test(await p.textContent('#hzAlt')), 'alt yazı');
  await ekran(o, H, 'hava-guzergah');
  await p.click('#ovHvz [data-kapat]');
  await kapaliBekle(H, 'ovHvz');
  await p.waitForSelector('#hvYol:not([hidden])');
  dogrula(
    /^Yolda hava uygun · varışta -?\d+°C$/.test((await p.textContent('#hvYol')).trim()),
    'yol havası satırı: ' + (await p.textContent('#hvYol'))
  );
  // kar riski: 31 dakika sonra (tahmin 30 dakikada bir yenilenir) güzergahta kar
  dis.hava = { sicaklik: -2, kod: 73, yagis: 0.8, kar: 1.2, gorus: 800, ruzgar: 12 };
  await p.clock.fastForward('31:00');
  await sarjdanCik(H); // 5 dakika dokunulmayınca siyah şarj ekranı açılır (v248)
  await p.waitForFunction(() => /Kar riski/.test(document.getElementById('hvYol').textContent), null, { timeout: 20000 });
  await ekran(o, H, 'hava-yolda-risk');
  await p.click('#hvYol');
  await pencereBekle(H, 'ovHvz');
  dogrula((await p.$$('#hzT .etiket')).length >= 3, 'riskli noktalar etiketlenmeli');
  await ekran(o, H, 'hava-guzergah-risk');
  await p.click('#ovHvz [data-kapat]');
  await kapaliBekle(H, 'ovHvz');
  // servis yokken: tahmin bırakılır (güzergah değişmiş gibi), pencere açılınca hata ve yeniden deneme görünür
  dis.ayar.hava = 'kes';
  try {
    await p.evaluate(() => hzcSifirla());
    await p.waitForSelector('#hvYol[hidden]', { state: 'attached' });
    await p.click('#hava .hava-ozet');
    await pencereBekle(H, 'ovHava');
    await p.click('#hvAy [data-is="hzc"]');
    await pencereBekle(H, 'ovHvz');
    await p.waitForSelector('#hzT [data-is="hzcYenile"]', { timeout: 30000 });
    dogrula(/Tahmin henüz alınamadı/.test(await p.textContent('#hzT')), 'hata durumu yazılmalı');
    await ekran(o, H, 'hava-guzergah-hata');
  } finally {
    dis.ayar.hava = 'sahte';
  }
  dis.hava = { sicaklik: 12, kod: 2, yagis: 0, kar: 0, gorus: 24140, ruzgar: 9 };
  // yeniden denerken yanıt gecikir: "Tahmin alınıyor…" görünür
  dis.ayar.hava = async url => {
    await new Promise(r => setTimeout(r, 5000));
    return { durum: 200, tur: 'application/json; charset=utf-8', govde: JSON.stringify(dis._openMeteo(url)) };
  };
  try {
    await p.click('#hzT [data-is="hzcYenile"]');
    await p.waitForFunction(() => /Tahmin alınıyor/.test(document.getElementById('hzT').textContent), null, { timeout: 5000 });
    await ekran(o, H, 'hava-guzergah-yukleniyor');
  } finally {
    dis.ayar.hava = 'sahte';
  }
  await p.waitForSelector('#hzT .liste .satir', { timeout: 20000 });
  dogrula(!(await p.$('#hzT .etiket')), 'hava düzelince risk etiketi kalmamalı');
  adim('güzergahta hava: liste, "Yolda" satırı, kar riski, hata ve yeniden deneme');
  await p.click('#ovHvz [data-kapat]');
  await takipDurdur(H);
  dogrula(await p.locator('#hvYol').isHidden(), 'intikal durunca "Yolda" havası da kalkmalı');
  await o.kapat(H);
}

// ─────────────────────────────────────────── 6) durdurma uyarısı ───────────────────────────────────────────

/** Kanalın mesaj satırlarının metinleri (şifre çözülerek). */
function mesajlar(sunucu, K) {
  return sunucu.satirlar(K.kimlik.kanal, 'c').map(s => {
    try {
      return JSON.stringify(satirCoz(K, s.veri));
    } catch (_) {
      return '';
    }
  });
}

async function dur(o) {
  const K = o.kurulumYeni();
  const dis = o.sunucu.dis;
  const eskiGozlem = o.sunucu.havaGozlem;
  o.sunucu.havaGozlem = { hata: 'sınama: yakında meydan ölçümü yok' }; // yalnız hava modeli: değerlendirme modelin görüşüyle yapılır
  dis.hava = { sicaklik: 4, kod: 45, yagis: 0, kar: 0, gorus: 150, ruzgar: 10 };
  const D = await o.telefon('dur', K, { profil: KISILER.kurucu, kurucu: true, saat: true });
  // hava zamanlayıcısının bir sonraki turu: 5 dakika ileri (hava en çok 4,5 dakikada bir alınır)
  const havaTuru = async () => {
    await D.page.clock.fastForward('05:00');
    await sarjdanCik(D); // 5 dakika dokunulmayan telefonda şarj ekranı açılır
  };
  const p = D.page;
  try {
    // intikal yokken yalnız şerit: ana ekranda, "Yola çık"ın üstünde; durdurulacak intikal olmadığı için "durdurun" demez
    await p.waitForSelector('#durSerit:not([hidden]) .dur-serit', { timeout: 30000 });
    dogrula(
      (await p.textContent('#durSerit')).trim() === 'Hava elverişsiz · Yoğun sis – görüş 150 m' &&
        (await p.evaluate(() => {
          const s = document.querySelector('.dur-serit').getBoundingClientRect(),
            y = document.getElementById('anaYol').getBoundingClientRect();
          return document.body.classList.contains('ev') && s.bottom < y.top && s.height > 40 && s.height < 70;
        })),
      'şerit metni: ' + (await p.textContent('#durSerit'))
    );
    await p.click('#durSerit .dur-serit');
    await pencereBekle(D, 'ovDur');
    dogrula(
      (await p.textContent('#durBaslik')) === 'HAVA ELVERİŞSİZ' && /yola çıkma\.$/.test(await p.textContent('#durEmir')),
      'yola çıkılmadan açılan ayrıntı: ' + (await p.textContent('#durBaslik')) + ' · ' + (await p.textContent('#durEmir'))
    );
    await p.click('#durTamam');
    await kapaliBekle(D, 'ovDur');
    dogrula(!(await p.locator('#ovDur.open').count()), 'intikal yokken uyarı penceresi açılmamalı');
    await ekran(o, D, 'dur-serit');

    // intikal sürerken: başka pencere açıkken bile en üstte, kritik ve kalıcı
    await takipBaslat(D);
    await duzenleyiciAc(D);
    await havaTuru();
    await pencereBekle(D, 'ovDur');
    const d = await p.evaluate(() => {
      const o_ = document.getElementById('ovDur'),
        r = o_.querySelector('.sheet').getBoundingClientRect(),
        ust = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return {
        kritik: o_.classList.contains('kritik'),
        kalici: o_.hasAttribute('data-kalici'),
        ustte: !!ust && o_.contains(ust),
        dz: document.getElementById('ovDz').classList.contains('open'),
        baslik: document.getElementById('durBaslik').textContent,
        neden: document.getElementById('durNeden').textContent,
        emir: document.getElementById('durEmir').textContent,
        mola: !document.getElementById('durMola').hidden && document.getElementById('durMola').textContent,
        kaynak: document.getElementById('durKaynak').textContent
      };
    });
    dogrula(
      d.kritik && d.kalici && d.ustte && d.dz,
      'durdurma uyarısı kritik, kalıcı ve düzenleyicinin üstünde olmalı: ' + JSON.stringify(d)
    );
    dogrula(
      d.baslik === 'İNTİKALİ DURDURUN' && d.neden === 'Yoğun sis – görüş 150 m',
      'başlık ve neden v220 metniyle: ' + JSON.stringify(d)
    );
    dogrula(/^Emniyetli bir yerde .+ dur, dörtlüleri yak, komutana bildir\./.test(d.emir), 'emir metni: ' + d.emir);
    dogrula(d.mola === 'Durduk – mola başlat', 'mola düğmesi: ' + d.mola);
    dogrula(
      /^Kaynak: Open-Meteo hava modeli, saat \d\d\.\d\d\. Yoldaki buz ölçülmez, tahmindir; son karar komutanındır\.$/.test(d.kaynak),
      'kaynak: ' + d.kaynak
    );
    await ekran(o, D, 'dur-kritik');
    // geri tuşu ve Esc kapatmaz
    await p.keyboard.press('Escape');
    await p.evaluate(() => history.back());
    await p.evaluate(() => new Promise(r => setTimeout(r, 400))); // geri tuşunun işlenmesi için pay (pencere açık kalmalı)
    dogrula(await p.locator('#ovDur.open').count(), 'geri tuşu ve Esc durdurma uyarısını kapatmamalı');
    // konvoya giden mesaj: uyarı alındı
    await o.sunucu.bekle(() => mesajlar(o.sunucu, K).some(m => m.includes('⛔ DURDURMA UYARISI ALINDI')), {
      zamanAsimi: 20000,
      aciklama: 'uyarı alındı mesajı gitmedi'
    });
    // "Anlaşıldı": kapanır, okundu mesajı gider
    await p.click('#durTamam');
    await kapaliBekle(D, 'ovDur');
    await o.sunucu.bekle(() => mesajlar(o.sunucu, K).some(m => m.includes('uyarı okundu (Anlaşıldı)')), {
      zamanAsimi: 20000,
      aciklama: 'okundu mesajı gitmedi'
    });
    adim('durdurma uyarısı: kritik, en üstte, geri/Esc kapatmadı; "Anlaşıldı" kapattı; alındı ve okundu mesajları gitti');

    // şeritten elle açılan ayrıntı sıradan pencere gibi kapanır
    await anaEkran(D);
    await panelAc(D); // yolda şerit yaprağın içindedir
    await p.click('#durSerit .dur-serit');
    await pencereBekle(D, 'ovDur');
    dogrula(!(await p.getAttribute('#ovDur', 'data-kalici')) && (await p.$('#ovDur.kritik')), 'elle açılan ayrıntı kalıcı olmamalı');
    await p.keyboard.press('Escape');
    await kapaliBekle(D, 'ovDur');
    adim('şeritten açılan ayrıntı Esc ile kapandı');

    // dikkat düzeyi: görüş 800 m
    dis.hava = { sicaklik: 6, kod: 45, yagis: 0, kar: 0, gorus: 800, ruzgar: 10 };
    let ts = await toastSay(D);
    await havaTuru();
    await toastBekle(D, /^Hava koşulları düzeldi$/, ts);
    await o.sunucu.bekle(() => mesajlar(o.sunucu, K).some(m => m.includes('hava koşulları düzeldi uyarısı alındı')), {
      zamanAsimi: 20000,
      aciklama: 'düzeldi mesajı gitmedi'
    });
    await p.waitForFunction(() => /DİKKAT – hızı düşürün · Görüş 800 m/.test(document.getElementById('durSerit').textContent), null, {
      timeout: 20000
    });
    await p.click('#durSerit .dur-serit');
    await pencereBekle(D, 'ovDur');
    dogrula(
      (await p.textContent('#durBaslik')) === 'DİKKAT – HIZI DÜŞÜRÜN' && !(await p.$('#ovDur.kritik')) && (await p.isHidden('#durMola')),
      'dikkat penceresi: ' + (await p.textContent('#durBaslik'))
    );
    await ekran(o, D, 'dur-dikkat');
    await p.click('#durTamam');
    await kapaliBekle(D, 'ovDur');
    adim('dikkat düzeyi (görüş 800 m): şerit ve pencere; düzeldi bildirimi ve mesajı');

    // ileride elverişsiz hava: bulunulan yer açık, sıradaki noktalarda yoğun sis → şerit "İleride elverişsiz hava"
    dis.hava = { sicaklik: 12, kod: 2, yagis: 0, kar: 0, gorus: 24140, ruzgar: 9 };
    dis.ayar.hava = url => {
      const j = dis._openMeteo(url);
      if (Array.isArray(j)) j.slice(1).forEach(x => x.current && (x.current.visibility = 150));
      return { durum: 200, tur: 'application/json; charset=utf-8', govde: JSON.stringify(j) };
    };
    await havaTuru();
    await p.waitForFunction(
      () => /İleride elverişsiz hava · YKN-1 Akpınar: Yoğun sis – görüş 150 m/.test(document.getElementById('durSerit').textContent),
      null,
      { timeout: 20000 }
    );
    dogrula(!(await p.locator('#ovDur.open').count()), 'ileride elverişsiz hava kendiliğinden pencere açmamalı');
    await p.click('#durSerit .dur-serit');
    await pencereBekle(D, 'ovDur');
    dogrula(
      (await p.textContent('#durBaslik')) === 'İLERİDE ELVERİŞSİZ HAVA' &&
        /^İleride:YKN-1 Akpınar: Yoğun sis – görüş 150 m/.test(await p.textContent('#durIleri')),
      'ileride penceresi: ' + (await p.textContent('#durIleri'))
    );
    await ekran(o, D, 'dur-ileride');
    await p.click('#durTamam');
    await kapaliBekle(D, 'ovDur');
    dis.ayar.hava = 'sahte';
    adim('ileride elverişsiz hava: şerit ve elle açılan pencere (kendiliğinden açılmadı)');
    await takipDurdur(D);
  } finally {
    o.sunucu.havaGozlem = eskiGozlem;
    dis.hava = { sicaklik: 12, kod: 2, yagis: 0, kar: 0, gorus: 24140, ruzgar: 9 };
    dis.ayar.hava = 'sahte';
  }
  await o.kapat(D);
}

// ─────────────────────────────────────────── 7) elle nokta ───────────────────────────────────────────

async function nokta(o) {
  const K = o.kurulumYeni();
  // güzergahın ~50 km kuzeyinde, YÇN ile YKN-1 hizasında duruyor: geçişler konumdan yazılmaz
  const yer = [40.15, 34.3];
  const N = await o.telefon('nokta', K, { profil: KISILER.kurucu, kurucu: true, konum: yer });
  const p = N.page;
  await takipBaslat(N);
  await N.konumAyarla(yer[0], yer[1], { hiz: 0 });
  const once = await depoP(N);

  // elle nokta: sıradaki noktayı "Geçildi" diye işaretle → hedef bir sonraki noktaya geçer (noktaHedef)
  await p.waitForSelector('#bNokta:not([hidden])', { timeout: 20000 });
  dogrula(/YKN-1 Akpınar/.test(await p.textContent('#bNokta strong')), 'elle nokta düğmesi sıradaki noktayı göstermeli');
  await p.click('#bNokta');
  await onayYanit(N, true, /^YKN-1 Akpınar$/);
  await p.waitForFunction(() => /YKN-2 Yeşiltepe/.test(document.querySelector('#bNokta strong').textContent), null, { timeout: 20000 });
  dogrula(JSON.stringify(await depoP(N)) === JSON.stringify(once), 'güzergahtan uzakta duran araç noktaları yerinden oynattı');
  await ekran(o, N, 'nokta-elle');
  adim('elle nokta: YKN-1 geçildi işaretlendi, hedef YKN-2 oldu; noktalar yerinde');
  await takipDurdur(N);
  await o.kapat(N);
}

// ─────────────────────────── 8) saat farkı (R3-07), takipte düzenleme (R2-03), takipte gelen intikal (R2-04) ───────────────────────────

async function takip(o) {
  const K = o.kurulumYeni();
  const dis = o.sunucu.dis;
  // A, Çınarlı–Akpınar doğrusunda başlangıçtan ~20 km ötede (intikal başlayınca ilk konum ilerlemeyi oraya oturtur)
  const a = [ORNEK_NOKTALAR[0][4], ORNEK_NOKTALAR[0][5]],
    b = [ORNEK_NOKTALAR[1][4], ORNEK_NOKTALAR[1][5]],
    f = 20000 / mesafe(a, b);
  const yer = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const A = await o.telefon('takipA', K, { profil: KISILER.kurucu, kurucu: true, konum: yer });
  // B'nin saati 2 saat geride: eski sürümde onun değişikliği "daha eski" sayılıp yok oluyordu (R3-07)
  const B = await o.telefon('takipB', K, { profil: KISILER.bolukKomutani, yetkili: true, saat: Date.now() - 2 * 3600e3 });
  const pA = A.page,
    pB = B.page;
  const adDegistir = async (t, i, ad, sonuc) => {
    await duzenleyiciAc(t);
    await t.page.fill('#dzListe .gzr-ad[data-i="' + i + '"]', ad);
    const ts = await toastSay(t);
    await t.page.click('#dzKaydet');
    if (sonuc) await sonuc();
    await toastBekle(t, /^Güzergah güncellendi: \d+ nokta · bütün telefonlara gönderildi$/, ts);
  };

  // R3-07: A (doğru saat) değiştirir; B (2 saat geride) okur, değiştirir; B'nin değişikliği sunucuda ve A'da kalıcı olur
  await adDegistir(A, 2, 'Yeşiltepe Doğu');
  const gA = gSatir(o.sunucu, K);
  let ts = await toastSay(B);
  await donus(B);
  await toastBekle(B, /yeni hâli yüklendi/, ts);
  // A'nın bildirim sayısı B değiştirmeden önce alınır: A, B'nin değişikliğini uygulamaya dönmeden de (kendi dönemli
  // okumasıyla) alabilir; sayı sonradan alınırsa o bildirim sayının gerisinde kalıp kaçıyordu
  ts = await toastSay(A);
  await adDegistir(B, 2, 'Yeşiltepe Batı');
  const gB = gSatir(o.sunucu, K);
  dogrula(
    gB.pv > gA.pv && gB.pts[2][2] === 'Yeşiltepe Batı',
    'saati geride olan telefonun değişikliği daha yeni sürüm almalı (' + gA.pv + ' → ' + gB.pv + ')'
  );
  await donus(A);
  try {
    await toastBekle(A, /yeni hâli yüklendi/, ts);
  } catch (e) {
    // tanı: kim ne zaman yazdı, iki telefonun ve sunucunun sürümü (toplu koşuda iki kez görülen takılmanın nedenini göstermek için)
    const L = o.sunucu.istekler.filter(k => k.ek === 'g').slice(-12);
    console.log(
      '  TANI g istekleri: ' +
        L.map(k => '#' + k.no + ' ' + k.telefon + ' ' + k.tur + ':' + k.ad + '/' + k.islem + ' ' + k.durum).join(' · ')
    );
    console.log(
      '  TANI sürümler: gA ' +
        gA.pv +
        ' · gB ' +
        gB.pv +
        ' · sunucu ' +
        ((gSatir(o.sunucu, K) || {}).pv || '-') +
        ' · A ' +
        (((await A.depoOku('it_cfg')) || {}).pv || '-') +
        ' · B ' +
        (((await B.depoOku('it_cfg')) || {}).pv || '-')
    );
    console.log('  TANI A bildirimleri: ' + JSON.stringify((await A.page.evaluate(() => window.__toastlar || [])).slice(-6)));
    throw e;
  }
  dogrula((await depoP(A))[2][2] === 'Yeşiltepe Batı', 'A, saati geride olan B nin değişikliğini almalı');
  adim('saat farkı (R3-07): 2 saat geride olan telefonun değişikliği sürümde öne geçti, öbür telefona ulaştı');

  // R2-03: A intikalde, başlangıçtan ~20 km ötede. Aracın gerisine (sapan) bir durak eklenir:
  // ilerleme yeni güzergaha taşınır, eklenen (uğranmamış) durak kendiliğinden "geçildi" olmaz
  await takipBaslat(A);
  await A.konumAyarla(yer[0], yer[1], { hiz: 0 });
  await bekle(async () => (((await A.depoOku('it_s_G')) || {}).p || 0) > 15000, {
    zamanAsimi: 30000,
    aciklama: 'ilerleme konuma oturmadı'
  });
  const once = await A.depoOku('it_s_G');
  // başlangıçtan ~10 km ötede, doğrunun ~8 km kuzeyinde
  const g10 = 10000 / mesafe(a, b);
  dis.yerler.push({
    ad: 'Sapak Köyü',
    il: 'Karasu',
    ilce: 'Merkez',
    tur: 'village',
    ll: [+(a[0] + (b[0] - a[0]) * g10 + 0.072).toFixed(5), +(a[1] + (b[1] - a[1]) * g10).toFixed(5)]
  });
  await duzenleyiciAc(A);
  await pA.fill('#dzAra', 'Sapak');
  await pA.locator('#dzSonuc .yrS', { hasText: 'Sapak Köyü' }).first().click({ timeout: 15000 });
  dogrula((await listeAdlari(A))[1] === 'Sapak Köyü', 'sapan durak araçla başlangıç arasına girmeli: ' + (await listeAdlari(A)));
  ts = await toastSay(A);
  await pA.click('#dzKaydet');
  await onayYanit(A, true, /^İntikal sürüyor/);
  await toastBekle(A, /^Güzergah güncellendi: 5 nokta/, ts);
  await kare(A);
  const sonra = await A.depoOku('it_s_G');
  const gecildi = (sonra.e || []).filter(e => e.t === 'gec' && e.k >= 1).map(e => e.k);
  dogrula(
    !(sonra.g || []).includes(1) && !gecildi.includes(1),
    'aracın uğramadığı yeni durak "geçildi" sayılmamalı: ' + JSON.stringify(sonra.g)
  );
  dogrula(
    sonra.p > 0 && sonra.p !== once.p,
    'ilerleme yeni güzergaha taşınmalı (' + Math.round(once.p) + ' → ' + Math.round(sonra.p) + ')'
  );
  adim(
    'takipte düzenleme (R2-03): ilerleme yeni güzergaha taşındı (' +
      Math.round(once.p / 1000) +
      ' → ' +
      Math.round(sonra.p / 1000) +
      ' km), uğranmamış durak geçildi sayılmadı'
  );

  // R2-04: A takipteyken başka telefonda yeni intikal kurulur (başka uçlar, yeni intikal kimliği): A süren intikali bozmaz; durdurulan
  // (yarım) intikalin güzergahı, saatleri ve notu da durur, yeni intikal "Yola çık"ta sorularak yüklenir (v259; önceden durunca siliyordu)
  const g0 = gSatir(o.sunucu, K);
  const pv = g0.pv + 1000;
  const yeniP = [
    ['YÇN', 'YBN', 'Taşköprü', '', 39.31, 33.95, 0],
    ['YBN', 'YÇN', 'Ovacık', '', 39.52, 33.41, 0]
  ];
  gYaz(o.sunucu, K, satirSifrele(K, { pv, pts: yeniP, n: Object.assign(kopya(g0.n || {}), { iid: pv, nv: pv }) }));
  const yerelOnce = JSON.stringify(await depoP(A));
  ts = await toastSay(A);
  await donus(A);
  await toastBekle(A, /^Yeni intikal hazır: yoldaki intikal bitince yüklenecek\.$/, ts);
  dogrula(JSON.stringify(await depoP(A)) === yerelOnce, 'takip sürerken gelen başka intikal güzergahı değiştirmemeli');
  dogrula((((await A.depoOku('it_s_G')) || {}).p || 0) > 0, 'takip sürerken ilerleme silinmemeli');
  await takipDurdur(A);
  const okuma = () => o.sunucu.istekler.filter(k => k.telefon === A.ad && k.ek === 'g' && k.islem === 'oku').length,
    ok0 = okuma();
  await donus(A);
  await bekle(() => okuma() > ok0, { zamanAsimi: 20000, aciklama: 'durunca güzergah okunmadı' });
  await kare(A);
  const durunca = await A.depoOku('it_s_G');
  dogrula(
    JSON.stringify(await depoP(A)) === yerelOnce && durunca.p > 0 && (durunca.g || []).includes(0),
    'durdurulan intikal sorulmadan yenisiyle değişmemeli: ' + JSON.stringify([adlar(await depoP(A)), durunca])
  );
  ts = await toastSay(A);
  await pA.click('#anaYol');
  await pencereBekle(A, 'ovOnay');
  const soru = (await pA.textContent('#ovOnay')).replace(/\s+/g, ' ');
  dogrula(
    /Yeni intikal hazır/.test(soru) && /yarım kalan bir intikal var: \S+ [–→] /.test(soru) && /Yarım kalanı sürdür/.test(soru),
    'yarım kalan intikal sorulmalı: ' + soru
  );
  await pA.click('#onE');
  await toastBekle(A, /^Yeni intikal güzergahı yüklendi$/, ts);
  await takipBekle(A);
  dogrula(
    JSON.stringify(adlar(await depoP(A))) === '["Taşköprü","Ovacık"]',
    'yeni intikal yüklenmeli: ' + JSON.stringify(adlar(await depoP(A)))
  );
  adim('takipte gelen intikal (R2-04): süren ve durdurulan intikal korundu; yeni intikal "Yola çık"ta sorularak yüklendi');
  await takipDurdur(A);
  await o.kapat(A);
  await o.kapat(B);
}

// ─────────────────── 8b) bugünkü intikal yoldayken yarınki plan (v259): iki intikal birbirinin yerine geçmez ───────────────────

/** Bugünkü güzergahtan plan yapar (Taşköprü ara durağı eklenir), kaydeder ve uygular (ara: ikisinin arasında yapılacak iş); onay
 * penceresinin metnini döndürür. */
async function planUygula(t, ad, ara) {
  const p = t.page;
  await duzenleyiciAc(t);
  await p.click('#dzPlanB');
  await pencereBekle(t, 'ovPlan');
  await p.click('[data-is="plAkKay"]');
  await p.waitForSelector('#plAd');
  const say = (await p.$$('#plNok .gzr-satir')).length;
  await p.fill('#plAd', ad);
  await p.fill('#plAra', 'Taşköprü');
  await p.press('#plAra', 'Enter');
  await p.locator('#plSonuc .yrS', { hasText: 'Taşköprü' }).first().click();
  await p.waitForFunction(n => document.querySelectorAll('#plNok .gzr-satir').length === n + 1, say);
  const ts = await toastSay(t);
  await p.click('[data-is="plKaydet"]');
  await toastBekle(t, /^Plan /, ts);
  await p.click('[data-is="plListe"]');
  await p.locator('#plIc article.kart', { hasText: ad }).waitFor();
  if (ara) await ara();
  await p.locator('#plIc article.kart', { hasText: ad }).locator('[data-is="plUygulaB"]').click();
  await pencereBekle(t, 'ovOnay');
  const soru = (await p.textContent('#ovOnay')).replace(/\s+/g, ' ');
  await p.click('#onE');
  return soru;
}
const izliyorMu = t =>
  bekle(() => t.page.evaluate(() => document.body.classList.contains('komutan')), {
    zamanAsimi: 30000,
    aciklama: t.ad + ': izleme açılmadı'
  });
const ilerleme = async t => ((await t.depoOku('it_s_G')) || {}).p || 0;

async function iki(o) {
  const K = o.kurulumYeni();
  const a = [ORNEK_NOKTALAR[0][4], ORNEK_NOKTALAR[0][5]],
    b = [ORNEK_NOKTALAR[1][4], ORNEK_NOKTALAR[1][5]],
    f = 20000 / mesafe(a, b),
    yer = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f],
    bugun = Date.now() - 3 * 3600e3;
  // bugünkü intikal üç saat önce kurulmuş
  gYaz(o.sunucu, K, satirSifrele(K, { pv: bugun, pts: ORNEK_NOKTALAR, n: { iid: bugun, nv: bugun, oto: 2 } }));
  const A = await o.telefon('iki-A', K, { profil: KISILER.kurucu, kurucu: true, konum: yer });
  await bekle(async () => (((await A.depoOku('it_cfg')) || {}).n || {}).iid === bugun, {
    zamanAsimi: 20000,
    aciklama: 'A bugünkü intikali almadı'
  });
  await takipBaslat(A);
  await A.konumAyarla(yer[0], yer[1], { hiz: 15 });
  await bekle(async () => (await ilerleme(A)) > 15000, { zamanAsimi: 30000, aciklama: 'A ilerlemesi' });

  // komutan konvoyu izlerken yarınki planı uygular: izleme bölünmez, plan bekler; sunucudaki satır yoldaki intikali de taşır
  const B = await o.telefon('iki-B', K, { profil: KISILER.bolukKomutani, yetkili: true });
  await izliyorMu(B);
  await bekle(async () => (await ilerleme(B)) > 15000, { zamanAsimi: 30000, aciklama: 'B konvoyu görmedi' });
  const bugunAd = adlar(await depoP(B));
  let ts = await toastSay(B);
  const soru = await planUygula(B, 'Yarınki intikal');
  dogrula(/şu an yolda\. Onun intikali değişmez/.test(soru), 'yoldaki intikal onay penceresinde yazılmalı: ' + soru);
  await toastBekle(B, /^Plan hazır: yoldaki intikal bitince telefonlara yüklenecek$/, ts);
  const yarin = adlar((gSatir(o.sunucu, K) || {}).pts || []),
    iid2 = gSatir(o.sunucu, K).n.iid;
  dogrula(yarin.length === 5 && yarin.includes('Taşköprü') && iid2 > bugun, 'yarınki plan sunucuya yazılmalı: ' + yarin);
  dogrula(
    JSON.stringify(adlar(gSatir(o.sunucu, K).onc.pts)) === JSON.stringify(bugunAd),
    'planın satırı yoldaki intikali de taşımalı: ' + JSON.stringify(gSatir(o.sunucu, K).onc)
  );
  dogrula(
    JSON.stringify(adlar(await depoP(B))) === JSON.stringify(bugunAd) &&
      (await ilerleme(B)) > 15000 &&
      ((await B.depoOku('it_gzYeni')) || {}).n.iid === iid2,
    'planı uygulayan telefon yoldaki konvoyu izlemeyi sürdürmeli'
  );
  await izliyorMu(B);
  adim('yarınki plan, bugünkü intikali izleyen telefonda uygulandı: izleme sürdü, plan bekliyor, satır ikisini de taşıyor');

  // komutan yoldaki intikalin durağını değiştirir: yürütene ulaşır, yarınki plan yerinde kalır
  ts = await toastSay(A);
  await donus(A);
  await toastBekle(A, /^Yeni intikal hazır: yoldaki intikal bitince yüklenecek\.$/, ts);
  await duzenleyiciAc(B);
  await B.page.fill('#dzListe .gzr-ad[data-i="2"]', 'Yeşiltepe Doğu');
  ts = await toastSay(B);
  await B.page.click('#dzKaydet');
  await toastBekle(B, /^Güzergah güncellendi: 4 nokta · bütün telefonlara gönderildi$/, ts);
  const s1 = gSatir(o.sunucu, K);
  dogrula(
    s1.n.iid === iid2 && JSON.stringify(adlar(s1.pts)) === JSON.stringify(yarin) && s1.onc.pts[2][2] === 'Yeşiltepe Doğu',
    'değişiklik yarınki planın üstüne yazılmadan gitmeli: ' + JSON.stringify([adlar(s1.pts), s1.onc && adlar(s1.onc.pts)])
  );
  await donus(A);
  await bekle(async () => ((await depoP(A))[2] || [])[2] === 'Yeşiltepe Doğu', {
    zamanAsimi: 20000,
    aciklama: 'değişiklik yürütene ulaşmadı'
  });
  dogrula(
    ((await A.depoOku('it_gzYeni')) || {}).n.iid === iid2 && (await ilerleme(A)) > 15000,
    'yürütende yarınki plan beklemeli, ilerleme durmalı'
  );
  adim('izleyenin değiştirdiği durak yürütene ulaştı; yarınki plan yerinde');

  // çekim yokken yapılan plan, bağlantı gelince kendiliğinden gider ve öncekinin yerini alır
  await planUygula(B, 'Öbür günkü intikal', async () => {
    await cevrimdisi(B, true);
    ts = await toastSay(B);
  });
  await toastBekle(B, /^Plan hazır: bağlantı gelince gönderilecek, yoldaki intikal bitince telefonlara yüklenecek$/, ts);
  const iid3 = (await B.depoOku('it_gzYeni')).n.iid;
  dogrula(iid3 > iid2 && gSatir(o.sunucu, K).n.iid === iid2, 'çevrimdışı plan sunucuya gitmiş olamaz');
  await cevrimdisi(B, false);
  await donus(B);
  await bekle(() => gSatir(o.sunucu, K).n.iid === iid3, { zamanAsimi: 20000, aciklama: 'çevrimdışı yapılan plan gönderilmedi' });
  dogrula(gSatir(o.sunucu, K).onc.pts[2][2] === 'Yeşiltepe Doğu', 'yoldaki intikalin kaydı satırda kalmalı');
  await o.kapat(B);
  adim('çekim yokken yapılan plan bağlantı gelince kendiliğinden gönderildi');

  // uygulamayı yeni açan komutan: sunucudaki plan iner, konvoy izlenince yoldaki intikalin güzergahı yüklenir
  const C = await o.telefon('iki-C', K, { profil: KISILER.muhabere, yetkili: true });
  await izliyorMu(C);
  await bekle(async () => (await ilerleme(C)) > 15000 && ((await depoP(C))[2] || [])[2] === 'Yeşiltepe Doğu', {
    zamanAsimi: 40000,
    aciklama: 'C yoldaki intikali görmedi'
  });
  dogrula(((await C.depoOku('it_gzYeni')) || {}).n.iid === iid3, 'plan C de beklemeli');
  await o.kapat(C);
  adim('sonradan açılan telefon yoldaki intikali kendi güzergahıyla gösterdi');

  // yoldakinin güzergahı hiçbir yerden gelmiyorsa (planı eski sürüm yazmış, yürütenin telefonu kilitli) yeri yine görünür
  const satirG = gSatir(o.sunucu, K),
    { onc: _onc, ...oncsuz } = satirG,
    ana = o.sunucu.satir(K.kimlik.kanal, ''),
    { gz: _gz, ...yayin } = satirCoz(K, ana.veri);
  dogrula(_onc && _gz && yayin.iid === bugun, 'yayın, bekleyen plan varken güzergahını taşımalı');
  await donus(A);
  await bekle(async () => ((await A.depoOku('it_gzYeni')) || {}).n.iid === iid3, { zamanAsimi: 20000, aciklama: 'A son planı almadı' });
  gYaz(o.sunucu, K, satirSifrele(K, oncsuz));
  await takipDurdur(A);
  await bekle(() => satirCoz(K, o.sunucu.satir(K.kimlik.kanal, '').veri).son, { zamanAsimi: 20000, aciklama: 'A nın son yayını gitmedi' });
  const anaYaz = x =>
    o.sunucu.tablo.konum.set(K.kimlik.kanal, {
      ...o.sunucu.tablo.konum.get(K.kimlik.kanal),
      veri: satirSifrele(K, { ...yayin, t: Date.now(), kt: Date.now(), ...x }),
      t: new Date().toISOString()
    });
  anaYaz({});
  const D = await o.telefon('iki-D', K, { profil: { ...KISILER.muhabere, adi: 'Orhan', soyadi: 'Tunç' }, yetkili: true });
  await izliyorMu(D);
  await D.page.waitForFunction(() => document.getElementById('ybKm').textContent === 'Yolda', null, { timeout: 30000 });
  dogrula(
    /^Son konum \d\d\.\d\d/.test(await D.page.textContent('#ybAd')) &&
      JSON.stringify(adlar(await depoP(D))) === JSON.stringify(adlar(satirG.pts)) &&
      !(await ilerleme(D)),
    'güzergahı bilinmeyen konvoyun yeri yazılmalı, geçişleri plana yazılmamalı: ' + (await D.page.textContent('#ybAd'))
  );
  await ekran(o, D, 'iki-yolda');
  // biten intikalin son yayını yarınki planın yerine geçmez
  anaYaz({ son: 1, gz: { pv: bugun + 5, pts: ORNEK_NOKTALAR, n: { iid: bugun, nv: bugun } } });
  await D.page.waitForTimeout(12000); // ana satır izlerken 9 sn'de bir okunur
  dogrula(JSON.stringify(adlar(await depoP(D))) === JSON.stringify(adlar(satirG.pts)), 'biten intikal planın yerine yüklenmemeli');
  await o.kapat(D);
  adim('güzergahı alınamayan konvoyun yeri gösterildi; biten intikal yarınki planın yerine geçmedi');

  // çekim yokken "Yola çık": bekleyen plan telefondaki kaydından yüklenir (uygulama arada kapanıp açılsa da)
  await A.context.route(SB_ADRES, SB_KES);
  await A.git();
  await anaEkran(A);
  ts = await toastSay(A);
  await A.page.click('#anaYol');
  await pencereBekle(A, 'ovOnay');
  dogrula(/Yeni intikal hazır/.test(await A.page.textContent('#ovOnay')), 'yeni intikal sorulmalı');
  await A.page.click('#onE');
  await toastBekle(A, /^Yeni intikal güzergahı yüklendi$/, ts);
  await takipBekle(A);
  dogrula(
    JSON.stringify(adlar(await depoP(A)).slice(1)) === JSON.stringify(adlar(satirG.pts).slice(1)),
    'çekim yokken de yeni intikal başlamalı'
  );
  await A.context.unroute(SB_ADRES, SB_KES);
  await takipDurdur(A);
  await o.kapat(A);
  adim('çekim yokken "Yola çık": bekleyen plan telefondaki kaydından yüklendi');
}

// ─────────────────────────────────────────── 9) gün ışığı ───────────────────────────────────────────

async function gunisik(o) {
  const K = o.kurulumYeni();
  // 17 Aralık, Türkiye saatiyle 16.00: güneş ~17.20'de batar; güzergah ~1 sa 50 dk sürer → varış (~17.50) karanlıkta.
  // (15.30'da başlayınca varış batıma 1-2 dk kalıyordu: sonuç sınamanın hızına bağlıydı)
  const t0 = Date.parse('2026-12-17T13:00:00Z');
  // açılışta hava servisi yavaş: kutu "Hava durumu alınıyor…" gösterir
  const dis = o.sunucu.dis;
  dis.ayar.hava = async url => {
    await new Promise(r => setTimeout(r, 6000));
    return { durum: 200, tur: 'application/json; charset=utf-8', govde: JSON.stringify(dis._openMeteo(url)) };
  };
  let G;
  try {
    G = await o.telefon('gunisik', K, { profil: KISILER.kurucu, kurucu: true, saat: t0 });
    await haritaAc(G); // hava kutusu ana ekranda değil, harita ekranının yaprağındadır
    await G.page.evaluate(() => {
      document.body.classList.remove('panel-kucuk');
      document.body.classList.add('panel-buyuk'); // gün ışığı satırı büyük panelde görünür
    });
    await G.page.waitForFunction(() => /Hava durumu alınıyor/.test(document.getElementById('hava').textContent), null, { timeout: 10000 });
    await ekran(o, G, 'hava-yukleniyor');
  } finally {
    dis.ayar.hava = 'sahte';
  }
  const p = G.page;
  await p.waitForSelector('#gunIsik:not([hidden]) .hava-gun', { timeout: 20000 });
  const gunduz = (await p.textContent('#gunIsik')).trim();
  const m = /^Gün batımı (\d\d)\.(\d\d) · (\d+ sa( \d+ dk)?|\d+ dk)$/.exec(gunduz);
  dogrula(m && +m[1] === 17, 'gündüz: gün batımı saati ve kalan süre yazılmalı: ' + JSON.stringify(gunduz));
  dogrula(!(await p.$('#gunIsik .hava-gun.uyari')), 'intikal başlamadan karanlık uyarısı olmamalı');
  await ekran(o, G, 'gunisik-gunduz');
  // intikal başlayınca: varış (tahmini) gün batımından sonra → uyarı; dakikalık zamanlayıcı satırı yeniler
  await takipBaslat(G);
  await p.evaluate(() => document.body.classList.add('panel-buyuk'));
  await p.clock.fastForward('01:05');
  await p.waitForFunction(() => /Varış karanlıkta olacak/.test(document.getElementById('gunIsik').textContent), null, { timeout: 20000 });
  dogrula(!!(await p.$('#gunIsik .hava-gun.uyari')), 'karanlıkta varış uyarı biçiminde gösterilmeli');
  // asistanın önerisi de aynı koşulla çıkar (210 varisKaranlik)
  const oneri = await p.evaluate(() =>
    onerHesap()
      .map(x => x.ad + ': ' + x.alt)
      .join(' | ')
  );
  dogrula(/Varış karanlıkta olacak: Gün batımı 17\.\d\d/.test(oneri), 'asistan önerisi de karanlıkta varışı söylemeli: ' + oneri);
  await ekran(o, G, 'gunisik-karanlik');
  adim('gün ışığı: gündüz batım saati ve kalan süre (' + gunduz + '); intikalde varış karanlığa kalınca uyarı ve aynı asistan önerisi');
  await takipDurdur(G);
  await o.kapat(G);
}

// ─────────────────────────────── 10) yolun kendi hızı (v260) ───────────────────────────────

/* v259'a dek yola çıkmadan (güvenli modda yolda da) her yol 80 km/sa sayılıyordu: yavaş yolda ana ekran 1 sa 4 dk derken plan aynı yola
   2 sa 13 dk yazıyordu */
async function sure(o) {
  const K = o.kurulumYeni(),
    dis = o.sunucu.dis,
    // ilk bacak hızlı yol (24 m/sn), gerisi dağ yolu (11 m/sn)
    hizli = ORNEK_NOKTALAR[0],
    dk = s => {
      const m = /(?:(\d+) sa)? ?(?:(\d+) dk)?$/.exec(s.trim());
      return (+m[1] || 0) * 60 + (+m[2] || 0);
    },
    yakin = (a, b, pay) => Math.abs(a - b) <= pay;
  let hizlar = [24, 11];
  dis.ayar.osrm = async url => {
    const y = dis._osrm(url);
    for (const r of y.routes || []) {
      r.duration = 0;
      r.legs.forEach((l, i) => {
        const p = y.waypoints[i].location,
          h = mesafe([p[1], p[0]], [+hizli[4], +hizli[5]]) < 3000 ? hizlar[0] : hizlar[1];
        l.duration = l.distance / h;
        l.steps.forEach(s => (s.duration = s.distance / h)); // yol artık dönüşleriyle istenir (v261)
        r.duration += l.duration;
      });
    }
    return { durum: 200, tur: 'application/json; charset=utf-8', govde: JSON.stringify(y) };
  };
  try {
    const A = await o.telefon('sure', K, { profil: KISILER.kurucu, kurucu: true, konum: [+hizli[4], +hizli[5]] }),
      p = A.page,
      ana = async () => (await p.textContent('#anaGuz')).replace(/\s+/g, ' ');
    // konvoy payı %10: 24 m/sn 21,8; 11 m/sn 10 olur
    const N = ORNEK_NOKTALAR.map(n => [+n[4], +n[5]]),
      uz = N.slice(1).map((n, i) => mesafe(N[i], n)),
      olmali = [0, 1, 2].map(k => uz.slice(0, k + 1).reduce((t, d, i) => t + d / (i ? 10 : 21.8), 0) / 60);
    await bekle(async () => yakin(dk(await ana()), olmali[2], 3), {
      zamanAsimi: 20000,
      aciklama: 'ana ekranda yolun kendi süresi: ' + olmali[2]
    });
    const v = await p.evaluate(() => [1, 2, 3].map(k => Math.round((eta(k) - Date.now()) / 60000)));
    dogrula(
      v.every((x, i) => yakin(x, olmali[i], 3)),
      'noktalara varış her bacağın kendi hızıyla olmalı: ' + v + ' / ' + olmali.map(Math.round)
    );
    adim('yola çıkmadan: ' + (await ana()) + '; noktalara ' + v.join(', ') + ' dk');

    await duzenleyiciAc(A);
    await p.click('#dzPlanB');
    await pencereBekle(A, 'ovPlan');
    await p.click('[data-is="plAkKay"]');
    await p.waitForFunction(() => /^~\d+ km · ~/.test(document.getElementById('plKm').textContent), null, { timeout: 20000 });
    const pl = dk(await p.textContent('#plKm'));
    dogrula(yakin(pl, olmali[2], 3), 'plan aynı yola aynı süreyi yazmalı: ' + pl + ' / ' + Math.round(olmali[2]));
    adim('plan da aynı süreyi yazıyor: ' + pl + ' dk');

    // v259'dan kalan telefon: yol saklı, hızı ve dönüşleri (v261) yok → arka planda her bacak için bir kez sorulur
    await p.evaluate(() => (localStorage.removeItem('it_rbV'), localStorage.removeItem('it_rbM')));
    const yolIste = () => o.sunucu.istekBul(k => /project-osrm/.test(k.ad + k.yol)),
      once = yolIste().length;
    await A.yenilenmeBekle(() => p.evaluate(() => void setTimeout(() => location.reload(), 50)));
    await bekle(async () => yakin(dk(await ana()), olmali[2], 3), { zamanAsimi: 20000, aciklama: 'eski kayıtlı yolun süresi düzelmeli' });
    const istek = yolIste().slice(once);
    dogrula(
      istek.length === 3 && istek.every(k => /steps=true/.test(k.yol)),
      'her bacağın hızı ve dönüşleri bir kez sorulmalı: ' + istek.map(k => k.yol)
    );
    adim('önceden saklanan yolun süresi de açılışta kendiliğinden düzeldi');
    await o.kapat(A);

    // otoyolda tarif 120 km/sa ister, konvoy 80 sayılır: köy yolunun yavaşlığı otoyolda kapatılmış sayılmaz; yola çıkınca varış öne gelmez
    hizlar = [33, 7];
    const K2 = o.kurulumYeni(),
      B = await o.telefon('sure-oto', K2, { profil: KISILER.kurucu, kurucu: true, konum: [+hizli[4], +hizli[5]] }),
      ana2 = async () => (await B.page.textContent('#anaGuz')).replace(/\s+/g, ' '),
      olmali2 = uz.reduce((t, d, i) => t + d / (i ? 7 / 1.1 : 22.2), 0) / 60;
    await bekle(async () => yakin(dk(await ana2()), olmali2, 3), { zamanAsimi: 20000, aciklama: 'karışık yolun süresi: ' + olmali2 });
    await duzenleyiciAc(B);
    await B.page.click('#dzPlanB');
    await pencereBekle(B, 'ovPlan');
    await B.page.click('[data-is="plAkKay"]');
    await B.page.waitForFunction(() => /^~\d+ km · ~/.test(document.getElementById('plKm').textContent), null, { timeout: 20000 });
    const pl2 = dk(await B.page.textContent('#plKm'));
    dogrula(yakin(pl2, olmali2, 3), 'karışık yolda plan ana ekranla aynı olmalı: ' + pl2 + ' / ' + Math.round(olmali2));
    await anaEkran(B);
    const c = N[0],
      e = N[1],
      f = 3000 / mesafe(c, e),
      yolIste2 = () => o.sunucu.istekBul(k => /project-osrm/.test(k.ad + k.yol)).length,
      once2 = yolIste2();
    await takipBaslat(B);
    for (let i = 1; i <= 6; i++) {
      await B.konumAyarla(c[0] + ((e[0] - c[0]) * f * i) / 6, c[1] + ((e[1] - c[1]) * f * i) / 6, { hiz: 20 });
      await B.page.waitForTimeout(1200);
    }
    await bekle(() => yolIste2() > once2, { zamanAsimi: 30000, aciklama: 'kalan yolun tarifi istenmedi' });
    await B.page.waitForTimeout(1500);
    const kal = await B.page.evaluate(() => (eta(3) - Date.now()) / 60000),
      kalOlmali = olmali2 - 3000 / 22.2 / 60;
    dogrula(kal > kalOlmali - 4, 'yolda kalan süre plandakinden kısa olmamalı: ' + Math.round(kal) + ' / ' + Math.round(kalOlmali));
    adim(
      'otoyol ve köy yolu: ana ekran ' +
        dk(await ana2()) +
        ', plan ' +
        pl2 +
        ', yolda kalan ' +
        Math.round(kal) +
        ' dk (olması gereken ' +
        Math.round(kalOlmali) +
        ')'
    );
    await o.kapat(B);
  } finally {
    dis.ayar.osrm = 'sahte';
  }
}

// ─────────────────────────────────────────── 11) 30 duraklı güzergah ───────────────────────────────────────────

async function otuz(o) {
  // paylaşımsız kurulum (kanal yok): kayıt yalnız bu telefonda
  const [a, b] = [ORNEK_NOKTALAR[0], ORNEK_NOKTALAR[3]];
  const P = Array.from({ length: 30 }, (_, i) => {
    const t = i / 29;
    return [
      '',
      '',
      i === 0 ? 'Çınarlı' : i === 29 ? 'Güneşli' : 'Ara Durak ' + i,
      '',
      +(a[4] + (b[4] - a[4]) * t + Math.sin(i) * 0.01).toFixed(5),
      +(a[5] + (b[5] - a[5]) * t).toFixed(5),
      0
    ];
  });
  const K = kurulumUret({ kanalli: false, noktalar: P });
  const T = await o.telefon('otuz', K, {});
  const p = T.page;
  await anaEkran(T);
  const sure = await p.evaluate(async () => {
    const t0 = performance.now();
    document.getElementById('bDuzenle').click();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return performance.now() - t0;
  });
  await pencereBekle(T, 'ovDz');
  dogrula((await p.$$('#dzListe .gzr-satir')).length === 30, '30 durak listelenmeli');
  dogrula(sure < 300, '30 duraklı düzenleyici 300 ms içinde çizilmeli (' + Math.round(sure) + ' ms)');
  await ekran(o, T, 'duzen-otuz');
  // ikinci durağı listenin dibine sürükle: kenara gelince liste kendiliğinden kayar
  const [x, y] = await tutamakYeri(T, 1);
  const [ust, alt] = await p.evaluate(() => {
    const b = document.querySelector('#ovDz .p-govde').getBoundingClientRect();
    return [b.top, b.bottom];
  });
  let kaydi = 0,
    gorunen = -1;
  await parmakSurukle(T, [x, y], [x, alt - 8], {
    adimSay: 10,
    sure: 300,
    ara: async git => {
      await p.waitForFunction(() => document.querySelector('#ovDz .p-govde').scrollTop > 900, null, { timeout: 15000 });
      // parmak kenardan çekilince kayma durur; yana kayan satırlar yerine oturunca bırakılan satır,
      // o an göründüğü yere yerleşmeli
      await git(x, (ust + alt) / 2);
      await kare(T);
      await p.waitForFunction(() => [...document.querySelectorAll('#dzListe .gzr-satir')].every(r => !r.getAnimations().length));
      [kaydi, gorunen] = await p.evaluate(() => {
        const sira = [...document.querySelectorAll('#dzListe .gzr-satir')]
          .map(r => [r.getBoundingClientRect().top, r])
          .sort((a, b) => a[0] - b[0]);
        return [document.querySelector('#ovDz .p-govde').scrollTop, sira.findIndex(([, r]) => r.classList.contains('gzr-tasinan'))];
      });
    }
  });
  await kare(T);
  const L = await listeAdlari(T);
  const yeni = L.indexOf('Ara Durak 1');
  dogrula(
    kaydi > 900 && yeni > 10,
    'uzun listede sürüklerken liste kaymalı ve durak aşağı taşınmalı (kaydı ' + Math.round(kaydi) + ', yeni yer ' + yeni + ')'
  );
  dogrula(yeni === gorunen, 'bırakılan durak, bırakılmadan önce göründüğü yere yerleşmeli (görünen ' + gorunen + ', yeni ' + yeni + ')');
  const ts = await toastSay(T);
  await p.click('#dzKaydet');
  await toastBekle(T, /^Güzergah güncellendi: 30 nokta$/, ts);
  dogrula(!(await T.depoOku('it_gzBekle')), 'paylaşımsız kurulumda bekleyen işareti olmamalı');
  dogrula(adlar(await depoP(T)).indexOf('Ara Durak 1') === yeni, 'yeni sıra kaydedilmeli');
  adim('30 durak: ' + Math.round(sure) + " ms'de çizildi; kendiliğinden kayan sürükleme; paylaşımsız kayıt doğru bildirildi");
  await o.kapat(T);
}

// ─────────────────────────────────────────── çalıştırıcı ───────────────────────────────────────────

const BOLUMLER = {
  duzen: { aciklama: 'düzenleyici: arama, ekleme, ad, silme, sıralama, kaydetme, taslak, haritadan seçme, onay', kos: duzen },
  esitleme: { aciklama: 'iki telefon: eşitleme, uzak değişiklik, bozuk kayıt, çevrimdışı, özel karakter', kos: esitleme },
  notkat: { aciklama: 'bir telefon çekim dışında güzergahı değiştirir, öbürü bilgi notunu doldurur (v260)', kos: notkat },
  gecis: { aciklama: 'sürüm geçişi: v220 ↔ yeni (güzergah ve plan)', kos: gecis },
  plan: { aciklama: 'planlar: oluştur, kaydet, dönüş, taslak, haritadan, uygula, sil', kos: plan },
  hava: { aciklama: 'hava kutusu, ayrıntı, elle yağış, gün ışığı, güzergahta hava', kos: hava },
  dur: { aciklama: 'durdurma uyarısı: kritik pencere, mesajlar, şerit, dikkat', kos: dur },
  nokta: { aciklama: 'elle nokta; güzergahtan uzakta duran araç noktaları oynatmaz', kos: nokta },
  takip: { aciklama: 'saat farkı (R3-07), takipte düzenleme (R2-03), takipte gelen intikal (R2-04)', kos: takip },
  iki: { aciklama: 'bugünkü intikal yoldayken yarınki plan: izleme, değişiklik, çekim yokken plan ve yola çıkış (v259)', kos: iki },
  gunisik: { aciklama: 'gün ışığı: gündüz batım saati, varış karanlığa kalınca uyarı', kos: gunisik },
  sure: { aciklama: 'yolun kendi hızı: varış, ana ekran ve plan aynı; önceden saklanan yol (v260)', kos: sure },
  otuz: { aciklama: '30 duraklı güzergah: hız ve uzun liste', kos: otuz }
};

async function main() {
  const secilen = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const adlar_ = secilen.length ? secilen : Object.keys(BOLUMLER);
  for (const a of adlar_) if (!BOLUMLER[a]) throw new Error('bilinmeyen bölüm: ' + a + ' (' + Object.keys(BOLUMLER).join(' | ') + ')');
  fs.mkdirSync(CIKTI, { recursive: true });
  for (const f of fs.readdirSync(CIKTI)) if (f.startsWith('HATA-')) fs.rmSync(path.join(CIKTI, f));
  const dunya = await dunyaKur({ uygulama: { kok: arg('kok') || undefined } });
  const tarayici = await tarayiciAc({ headless: !process.argv.includes('--gor') });
  const o = {
    dunya,
    sunucu: dunya.sunucu,
    tarayici,
    telefonlar: [],
    kapanacak: [],
    atlanan: [],
    hatalar: [],
    tasma: [],
    ekranlar: [],
    /** Her bölüm kendi kanalını kullanır (bölümler birbirinin güzergahını değiştirmez). */
    kurulumYeni(noktalar = ORNEK_NOKTALAR, iletisim) {
      const K = kurulumUret({ birlik: 'Sınama Taburu', noktalar, iletisim });
      kurulumTanit(dunya.sunucu, K);
      return K;
    },
    /**
     * Yayıncı telefon (kurulum yerel depoda); hesap verilirse oturum açık başlar.
     * saat: Playwright saati kurulur (ileri sarmak için); sayı verilirse telefonun saati o andan başlar.
     */
    async telefon(ad, K, { profil, kurucu = false, yetkili = false, url, saat = false, ...sec }) {
      const hesap = profil && K.kimlik ? hazirHesap(dunya.sunucu, K, { profil, kurucu, yetkili }) : undefined;
      const t = await telefonAc(tarayici, dunya.sunucu, {
        url: url || dunya.url,
        ad,
        kurulum: K,
        kurulumYolu: 'yerel',
        hesap,
        ac: false,
        ...sec
      });
      await t.context.addInitScript(toastGozcu);
      if (saat) await t.page.clock.install(typeof saat === 'number' ? { time: saat } : undefined);
      o.telefonlar.push(t);
      await t.git();
      return t;
    },
    /** Telefonu kapatır; sınanan sürümün sayfa hataları toplanır (v220 hataları yalnız bildirilir). */
    async kapat(t) {
      const h = t.hatalar();
      if (h.length) (t.ad.startsWith('v220') ? o.atlanan : o.hatalar).push(t.ad + ': ' + h.join(' | ').slice(0, 600));
      o.telefonlar = o.telefonlar.filter(x => x !== t);
      await t.kapat();
    }
  };
  let hata = null;
  try {
    for (const a of adlar_) {
      yaz('▶ ' + a + ' – ' + BOLUMLER[a].aciklama);
      const bas = Date.now();
      await BOLUMLER[a].kos(o);
      yaz('  ' + a + ' tamam (' + Math.round((Date.now() - bas) / 1000) + ' sn)');
    }
    for (const t of [...o.telefonlar]) await o.kapat(t);
    dogrula(o.hatalar.length === 0, 'sayfa hataları:\n   ' + o.hatalar.join('\n   '));
    dogrula(o.tasma.length === 0, 'yatay taşma:\n   ' + o.tasma.join('\n   '));
    dogrula(dunya.sunucu.uyarilar.length === 0, 'sahte sunucu uyarıları: ' + dunya.sunucu.uyarilar.join(' | '));
    const engellenen = dunya.sunucu.istekBul(k => k.engellendi && !String(k.telefon).startsWith('v220'));
    dogrula(engellenen.length === 0, 'taklit edilmeyen dış istek: ' + engellenen.map(k => k.ad + k.yol.slice(0, 60)).join(' | '));
  } catch (e) {
    hata = e;
    for (const t of o.telefonlar) {
      try {
        await t.ekranGoruntusu(path.join(CIKTI, 'HATA-' + t.ad + '.png'), { scale: 'css' });
      } catch (_) {}
    }
  } finally {
    for (const t of o.telefonlar) await t.kapat();
    await tarayici.close();
    for (const k of o.kapanacak) await k();
    await dunya.kapat();
  }
  if (o.ekranlar.length) yaz('  ekran görüntüsü: ' + o.ekranlar.length + ' dosya → ' + EKRAN);
  if (o.atlanan.length) yaz('  not: ' + o.atlanan.join('\n        '));
  if (hata) {
    yaz('✗ BAŞARISIZ: ' + (hata.stack || hata));
    return 1;
  }
  yaz('✓ güzergah sınaması geçti');
  return 0;
}

main().then(
  kod => process.exit(kod),
  e => {
    console.error(e);
    process.exit(3);
  }
);
