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
//   node sinama/akis/guzergah.mjs sil         "Güzergahı sil" (v266): ana ekrandan, haritadan; öbür telefonlardan da kalkar, yeniden açılınca
//                                             gelmez; çekim yokken; yoldaki intikalinki silinmez; kendiliğinden taşınan YÇN geri getirmez
//   node sinama/akis/guzergah.mjs silsoru     silinirken başka telefondan yeni intikal gelirse o silinmez, yeniden sorulur
//   node sinama/akis/guzergah.mjs eski        yarım kalan, başlatılmayan, konaklayan ve biten intikalin güzergahı ana ekranda ne zaman durur
//   node sinama/akis/guzergah.mjs eskidiger   izlenen ya da başka telefonun bitirdiği intikalin güzergahı, dönüşü açılan güzergah ne zaman eskidir
//   node sinama/akis/guzergah.mjs izlekal     izlemesi açık kalmış telefon: yolda konvoy yokken izleme biter, eski güzergah kalkar; sonraki
//                                             konvoy kendiliğinden izlenir; konvoya katılıp ayrılan araç
//   node sinama/akis/guzergah.mjs silyol      silme, telefonun başında biri iş yaparken gelir: "Yola çık", dönüş, haritadan durak seçme
//   node sinama/akis/guzergah.mjs silplan     konvoy yoldayken sonraki intikalin planı silinir; yoldaki, izleyen, biten intikal bozulmaz
//   node sinama/akis/guzergah.mjs silbos      güzergahı silinen telefonda "Tümü"ndeki her satır, düğmeler, sesli sorular, canlı konum ve
//                                             konvoya katılmak hatasızdır
//   node sinama/akis/guzergah.mjs plansil     planları silme: karttan, "Hepsini sil", çekim yokken, başkasınınki; silinen geri gelmez
//   node sinama/akis/guzergah.mjs plankopya   kendiliğinden kaydedilen kopya güzergahla birlikte silinir, elle kaydedilen durur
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
  mesafe,
  dokun,
  hizliKonvoyAc
} from '../dunya.mjs';
import { aracOlarakKatil } from './konvoy-yardimci.mjs';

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
  let L = [];
  try {
    return await bekle(
      async () => {
        L = (await t.page.evaluate(() => window.__toastlar || [])).slice(sonra);
        return L.find(m => kalip.test(m)) || null;
      },
      { zamanAsimi }
    );
  } catch (_) {
    throw new Error(t.ad + ': ' + kalip + ' bildirimi beklenirken gelenler: ' + JSON.stringify(L));
  }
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
  // uygulama kapanıp açılınca da durur (v269: iPhone arkada duran uygulamayı kapatınca yitiyordu)
  await A.yenile();
  await duzenleyiciAc(A);
  await p.waitForSelector('#dzTaslak:not([hidden])');
  dogrula(/geri getirildi/.test(await p.textContent('#dzTaslak')), 'yeniden açılan uygulamada taslak geri gelmeli');
  dogrula(JSON.stringify(await listeAdlari(A)) === JSON.stringify(L), 'yeniden açılan uygulamada taslak aynı olmalı');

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
  await p.waitForTimeout(350); // yeni açılan ekranın ilk 0,3 saniyesindeki dokunuş sayılmaz (005 DOKUN)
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
  dogrula(!(await A.depoOku('it_dzTaslak')), 'bırakılan taslak telefonda kalmamalı');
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
  await p.waitForFunction(() => /Kayıtlı plan yok/.test(document.getElementById('plIc').textContent), null, { timeout: 20000 });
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
  await p.waitForFunction(() => /Kayıtlı plan yok/.test(document.getElementById('plIc').textContent), null, { timeout: 30000 });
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
  await p.waitForTimeout(350); // yeni açılan ekranın ilk 0,3 saniyesindeki dokunuş sayılmaz (005 DOKUN)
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
  o.sunucu.meydanKoy(39.72, 34.47); // ölçüm tablodan (havatr) gelir
  // hava servisi yokken açılış: kutu hatayı ve yeniden denemeyi gösterir
  dis.ayar.hava = 'kes';
  const H = await o.telefon('hava', K, { profil: KISILER.kurucu, kurucu: true, saat: true });
  const p = H.page;
  await panelAc(H); // hava kutusu ana ekranda değil, harita ekranının ayrıntılarındadır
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
  await panelAc(H); // yola çıkınca kapanır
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
  // yalnız iki noktanın arasındaki geçitte kar (tahmin 30 dakikada bir yenilenir): noktalarda hava uygunken de yazar
  const N = (await H.depoOku('it_cfg')).p.map(x => [+x[4], +x[5]]),
    gecit = await p.evaluate(N => {
      const { C } = syRota();
      let en = null;
      for (let m = 20000; m < C[C.length - 1]; m += 20000) {
        const ll = pointAt(m),
          u = Math.min(...N.map(q => Math.hypot((q[0] - ll[0]) * 111, (q[1] - ll[1]) * 86)));
        if (!en || u > en.u) en = { u, ll };
      }
      return en;
    }, N);
  dis.havaNokta = [...N.map(q => [...q, {}]), [...gecit.ll, { kod: 73, sicaklik: -3, kar: 1 }]];
  await p.clock.fastForward('31:00');
  await sarjdanCik(H); // 5 dakika dokunulmayınca siyah şarj ekranı açılır (v248)
  await p.waitForFunction(() => /Kar riski/.test(document.getElementById('hvYol').textContent), null, { timeout: 20000 });
  dogrula(
    / civarı · (yarın )?\d\d\.\d\dKar riski$/.test((await p.textContent('#hvYol')).trim()),
    'iki nokta arasındaki kar: ' + (await p.textContent('#hvYol'))
  );
  await ekran(o, H, 'hava-yolda-arada');
  await p.click('#hvYol');
  await pencereBekle(H, 'ovHvz');
  await ekran(o, H, 'hava-guzergah-arada');
  const ara = await p.$$eval('#hzT .liste .satir', L =>
    L.map(e => e.querySelector('.satir-ad').textContent + (e.querySelector('.etiket') ? ' !' : ''))
  );
  dogrula(
    ara.length === satirSay + 1 && ara.filter(x => / civarı !$/.test(x)).length === 1 && ara.filter(x => x.endsWith(' !')).length === 1,
    'aradaki kar listede kendi satırında olmalı: ' + ara.join(' | ')
  );
  const sira = ara.findIndex(x => x.endsWith(' !'));
  dogrula(sira > 0 && sira < ara.length - 1, 'aradaki satır iki noktanın arasında olmalı: ' + ara.join(' | '));
  await p.click('#ovHvz [data-kapat]');
  await kapaliBekle(H, 'ovHvz');
  dis.havaNokta = [];
  // kar riski: 31 dakika sonra bütün güzergahta kar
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
  const eskiGozlem = o.sunucu.havaGozlem,
    eskiMeydan = o.sunucu.meydanlar;
  o.sunucu.havaGozlem = { hata: 'sınama: yakında meydan ölçümü yok' }; // yalnız hava modeli: değerlendirme modelin görüşüyle yapılır
  o.sunucu.meydanlar = [];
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
    adim('ileride elverişsiz hava: şerit ve elle açılan pencere (kendiliğinden açılmadı)');
    await takipDurdur(D);

    // güzergah silinince onun havasını anlatan şerit de kalkar (155, v266)
    dogrula(await p.evaluate(() => !document.getElementById('durSerit').hidden), 'silmeden önce şerit durmalıydı');
    await anadanSil(D);
    await bekle(() => p.evaluate(() => document.getElementById('durSerit').hidden), {
      zamanAsimi: 6000,
      aciklama: 'güzergah silindi, hava şeridi kaldı'
    });
    dis.ayar.hava = 'sahte';
    adim('güzergah silinince hava şeridi kalktı');
  } finally {
    o.sunucu.havaGozlem = eskiGozlem;
    o.sunucu.meydanlar = eskiMeydan;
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
  dogrula((await p.textContent('#bNokta')) === 'YKN-1 Geçildi', 'elle nokta düğmesi sıradaki noktayı göstermeli');
  await p.click('#bNokta');
  await onayYanit(N, true, /^YKN-1 Akpınar$/);
  await p.waitForFunction(() => document.getElementById('bNokta').textContent === 'YKN-2 Geçildi', null, { timeout: 20000 });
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
    await panelAc(G); // hava kutusu ana ekranda değil, harita ekranının ayrıntılarındadır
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
  await panelAc(G);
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

// ─────────────────────────────────────────── 12) silme ve eski güzergah (v266) ───────────────────────────────────────────

const SAAT = 3600e3,
  GUN = 24 * SAAT;
const CIKIS_YERI = [ORNEK_NOKTALAR[0][4], ORNEK_NOKTALAR[0][5]];
/** Güzergah satırı: `yas` ms önce kurulmuş intikal. */
const gKur = (o, K, yas, ek = {}) => {
  const pv = Date.now() - yas;
  gYaz(o.sunucu, K, satirSifrele(K, { pv, pts: ORNEK_NOKTALAR, n: { iid: pv, nv: pv, oto: 2, y: 'Merkez Kışla' }, ...ek }));
  return pv;
};
/** Ana ekranın güzergah satırı, çöp kutusu, haritadaki güzergah ve ana düğmenin işi. */
const anaHal = t =>
  t.page.evaluate(() => {
    const y = i => document.getElementById(i).textContent.replace(/\s+/g, ' ').trim();
    return {
      ust: y('agAd'),
      alt: y('agAlt'),
      cop: document.getElementById('gzAnaSil').offsetParent !== null,
      ekran: ['ev', 'evh', 'arsiv', 'komutan'].filter(k => document.body.classList.contains(k)).join(),
      harita: /YBN/.test(document.getElementById('map').textContent),
      dugme: document.getElementById('anaYol').dataset.durum
    };
  });
/** Satırda beklenen yazı çıkana dek bekler, ekranın hâlini döndürür. */
async function anaBekle(t, ust, alt, zamanAsimi = 20000) {
  let h = null;
  try {
    return await bekle(
      async () => {
        h = await anaHal(t);
        return ust.test(h.ust) && (!alt || alt.test(h.alt)) ? h : null;
      },
      { zamanAsimi }
    );
  } catch (_) {
    throw new Error(t.ad + ': ana ekranda ' + ust + (alt ? ' / ' + alt : '') + ' beklenirken: ' + JSON.stringify(h));
  }
}
const YOK = /^Hazır güzergah yok$/,
  AD = /^Çınarlı → Güneşli$/;
/** Sonraki açılışlarda ana ekranın güzergah satırına yazılan adları sırayla toplar (window.__adlar). */
const adlariIzle = t =>
  t.context.addInitScript(() => {
    window.__adlar = [];
    new MutationObserver(() => {
      const e = document.getElementById('agAd'),
        m = e ? e.textContent.replace(/\s+/g, ' ').trim() : '';
      if (m && m !== window.__adlar[window.__adlar.length - 1]) window.__adlar.push(m);
    }).observe(document, { childList: true, characterData: true, subtree: true });
  });
/** Vakti gelmemiş dönemsel okumaları ve gönderimleri şimdi yaptırır (000 agIsi). */
const okumalar = t =>
  t.page.evaluate(() => {
    const asil = Date.now;
    Date.now = () => asil() + 150000;
    try {
      agTik(true);
    } finally {
      Date.now = asil;
    }
  });
/** Ana ekrandaki çöp kutusuyla siler; onay penceresinin yazısını döndürür. */
async function anadanSil(t, evet = true) {
  await dokun(t, '#gzAnaSil');
  await pencereBekle(t, 'ovOnay');
  const y = (await t.page.textContent('#ovOnay')).replace(/\s+/g, ' ');
  await onayYanit(t, evet, /^Güzergah silinsin mi\?$/);
  return y;
}
/** Boş plandan yeni plan kurar (yerler aranarak eklenir), kaydeder ve uygular; sayfa yenilenir. */
async function yeniPlanUygula(t, ad, yerler) {
  const p = t.page;
  await menuSec(t, MENU.guzergah);
  await pencereBekle(t, 'ovPlan'); // güzergah yokken "Güzergah ve planlar" Planlar'ı açar
  await p.click('[data-is="plYeniB"]');
  await p.waitForSelector('#plAd');
  await p.fill('#plAd', ad);
  for (const [i, y] of yerler.entries()) {
    await p.fill('#plAra', y);
    await p.press('#plAra', 'Enter');
    await p.locator('#plSonuc .yrS', { hasText: y }).first().click();
    await p.waitForFunction(n => document.querySelectorAll('#plNok .gzr-satir').length === n, i + 1);
  }
  const ts = await toastSay(t);
  await p.click('[data-is="plKaydet"]');
  await toastBekle(t, /^Plan kaydedildi/, ts);
  await p.click('[data-is="plListe"]');
  await t.yenilenmeBekle(async () => {
    await p.locator('#plIc article.kart', { hasText: ad }).locator('[data-is="plUygulaB"]').click();
    await onayYanit(t, true);
  });
}

async function silme(o) {
  const K = o.kurulumYeni(),
    satir = () => gSatir(o.sunucu, K),
    iid = gKur(o, K, 2 * GUN);
  const [A, B, S] = [
    await o.telefon('sil-A', K, { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI }),
    await o.telefon('sil-B', K, { profil: KISILER.bolukKomutani, yetkili: true, konum: CIKIS_YERI }),
    await o.telefon('sil-S', K, { profil: KISILER.nisanci, konum: CIKIS_YERI })
  ];
  for (const t of [A, B, S]) {
    await bekle(async () => (((await t.depoOku('it_cfg')) || {}).n || {}).iid === iid, {
      zamanAsimi: 20000,
      aciklama: t.ad + ': satır okunmadı'
    });
    await anaBekle(t, AD, /km/);
  }
  dogrula((await anaHal(A)).cop && (await anaHal(B)).cop, 'güzergahın yanında çöp kutusu durmalı');
  const yetki = await S.page.evaluate(() => {
    const s = document.getElementById('bDuzenle');
    return !s.hidden && !s.disabled && !s.classList.contains('menu-gizli');
  });
  dogrula((await anaHal(S)).cop === yetki, 'çöp kutusu düzenleme yetkisine uymalı: ' + yetki);
  await ekran(o, A, 'sil-ana');

  // Vazgeç hiçbir şeyi değiştirmez; onaylanınca bütün telefonlardan kalkar
  const soru = await anadanSil(A, false);
  dogrula(/Çınarlı → Güneşli Bütün telefonlardan kalkar\. Geri alınamaz\./.test(soru), 'onay penceresinin yazısı: ' + soru);
  dogrula(AD.test((await anaHal(A)).ust) && !satir().sil, 'Vazgeç: güzergah durmalı');
  let ts = await toastSay(A),
    tb = await toastSay(B);
  await anadanSil(A);
  await toastBekle(A, /^Güzergah silindi · öbür telefonlardan da kalkıyor$/, ts);
  const once = await anaBekle(A, YOK);
  dogrula(
    !once.cop && !once.harita && once.dugme === 'sec' && once.ekran === 'ev',
    'silinen güzergahtan iz kalmamalı: ' + JSON.stringify(once)
  );
  const g = satir();
  dogrula(
    g.sil === 1 && g.pts.length === 4 && g.n.iid === iid && g.n.y === 'Merkez Kışla' && !g.n.arac.some(a => a.plaka || a.kom),
    'satırda silindi yazmalı, noktalar biçim için durmalı: ' + JSON.stringify([g.sil, g.pts.length, g.n])
  );
  await ekran(o, A, 'sil-bos');
  for (const t of [B, S]) {
    await donus(t);
    await anaBekle(t, YOK);
  }
  await toastBekle(B, /^Güzergah başka telefonda silindi$/, tb);
  adim('ana ekrandaki çöp kutusu: Vazgeç, onay; üç telefondan da kalktı, satırda "sil" yazıyor');

  // daha güncellenmemiş telefon silmeyi bilmez: açılınca YÇN'yi kendiliğinden taşıyıp güzergahı satıra yeniden yazar. Silme geçerli kalır
  const bilmeyen = kopya(satir());
  delete bilmeyen.sil;
  bilmeyen.pts[0][4] += 0.004;
  bilmeyen.pv = Date.now() + 1000;
  gYaz(o.sunucu, K, satirSifrele(K, bilmeyen));
  await donus(A);
  await bekle(() => satir().sil === 1, { zamanAsimi: 20000, aciklama: 'eski sürümün taşıdığı YÇN silineni geri getirmemeli' });
  dogrula(satir().pts[0][4] === bilmeyen.pts[0][4], 'satırda yeni YÇN durmalı: yoksa eski sürüm yeniden taşır');
  for (const t of [B, S]) await donus(t);
  await A.page.waitForTimeout(1500);
  for (const t of [A, B, S]) dogrula(YOK.test((await anaHal(t)).ust), t.ad + ': silinen güzergah geri gelmemeli');
  adim('güncellenmemiş telefonun kendiliğinden taşıdığı YÇN silineni geri getirmedi');

  // uygulama yeniden açılınca aynı ekran, başka yazı görünüp kaybolmadan; güzergahsız telefonda ana işler hatasız açılır
  const notu = JSON.stringify((await A.depoOku('it_cfg')).n);
  await adlariIzle(A);
  await A.git();
  await anaBekle(A, YOK);
  await A.page.waitForTimeout(6000); // 4. saniyede satır yeniden okunur
  dogrula(
    JSON.stringify(await anaHal(A)) === JSON.stringify(once),
    'yeniden açılınca ekran değişmemeli: ' + JSON.stringify(await anaHal(A))
  );
  dogrula(JSON.stringify((await A.depoOku('it_cfg')).n) === notu, 'yeniden açılınca kayıt değişmemeli');
  const yazilan = await A.page.evaluate(() => window.__adlar);
  dogrula(yazilan.join('|') === once.ust, 'açılışta başka yazı görünmemeli: ' + yazilan.join(' | '));
  for (const [is, pen] of [
    ['#bNot', 'ovNot'],
    ['#anaYol', 'ovYolaCik']
  ]) {
    await dokun(A, is);
    await pencereBekle(A, pen);
    await A.page.evaluate(i => pencereKapat(i), pen);
    await kapaliBekle(A, pen);
  }
  adim('yeniden açılınca güzergah geri gelmedi; bilgi notu ve "Yola çık" güzergahsız açılıyor');

  // öbür telefonda kurulan yeni plan yüklenir
  await yeniPlanUygula(B, 'Köprü intikali', ['Taşköprü', 'Güneşli']);
  dogrula(
    await B.page.evaluate(() => getComputedStyle(document.getElementById('hat')).visibility === 'visible'),
    'yeni güzergahın yol çizgisi görünmeli'
  );
  ts = await toastSay(A);
  await donus(A);
  await toastBekle(A, /^Yeni intikal güzergahı yüklendi$/, ts);
  dogrula((await anaBekle(A, /^Taşköprü → Güneşli$/, /km/)).cop, 'yeni güzergahta çöp kutusu yine durmalı');
  dogrula(!satir().sil && !(await A.depoOku('it_gzSil')), 'yeni planla silme işareti kalkmalı');
  adim('silindikten sonra öbür telefonda kurulan plan yüklendi');

  // çekim yokken, haritadaki yapraktan silinir; o sırada öbür telefonda yalnız YÇN'si kendiliğinden taşınmış: silme geçerlidir
  await cevrimdisi(A, true);
  await dokun(A, '#anaGuz');
  await dokun(A, '#gzSilB');
  ts = await toastSay(A);
  await onayYanit(A, true, /^Güzergah silinsin mi\?$/);
  await toastBekle(A, /^Güzergah silindi · bağlantı gelince öbür telefonlardan da kalkacak$/, ts);
  dogrula((await anaBekle(A, YOK)).ekran === 'ev' && !satir().sil, 'çekim yokken silinince ana ekrana dönülmeli');
  const ycn = kopya(satir());
  ycn.pts[0][2] = 'Taşköprü Girişi';
  ycn.pts[0][4] += 0.004;
  gYaz(o.sunucu, K, satirSifrele(K, { ...ycn, pv: Date.now() + 2000 }));
  await cevrimdisi(A, false);
  await bekle(() => satir().sil === 1, { zamanAsimi: 20000, aciklama: 'çekim gelince silme gönderilmeli' });
  dogrula(YOK.test((await anaHal(A)).ust), 'kendiliğinden taşınan YÇN silineni geri getirmemeli: ' + (await anaHal(A)).ust);
  await donus(B);
  await anaBekle(B, YOK);
  adim('çekim yokken silindi, bağlantı gelince öbürlerinden de kalktı; kendiliğinden taşınan YÇN güzergahı geri getirmedi');

  // silindikten sonra öbür telefonda elle değiştirilip kaydedilen güzergah geri gelir
  const elle = kopya(satir());
  delete elle.sil;
  elle.pts.splice(1, 0, ['YKN-1', 'YKN-1', 'Akpınar', '', ORNEK_NOKTALAR[1][4], ORNEK_NOKTALAR[1][5], 0]);
  gYaz(o.sunucu, K, satirSifrele(K, { ...elle, pv: Date.now() + 3000 }));
  ts = await toastSay(A);
  await donus(A);
  await toastBekle(A, /^Silinen güzergah yeniden açıldı$/, ts);
  await anaBekle(A, /→ Güneşli$/, /km/);
  await donus(B);
  await anaBekle(B, /→ Güneşli$/, /km/);
  adim('silindikten sonra elle değiştirilen güzergah geri geldi');

  // yoldaki intikalin güzergahı silinmez: yürüten telefon satıra güzergahını yeniden yazar
  await takipBaslat(B);
  const yolda = kopya(satir());
  gYaz(o.sunucu, K, satirSifrele(K, { ...yolda, sil: 1, pv: Date.now() + 4000 }));
  await donus(B);
  await bekle(() => !satir().sil, { zamanAsimi: 20000, aciklama: 'yoldaki telefon güzergahını satıra yeniden yazmalı' });
  dogrula(
    satir().pts.length === yolda.pts.length && adlar(await depoP(B)).length === yolda.pts.length,
    'yoldaki intikalin noktaları durmalı'
  );
  // izleyen telefonda silme yoktur
  await donus(A);
  await izliyorMu(A);
  dogrula(
    !(await A.page.evaluate(() => ['gzAnaSil', 'gzIs', 'dzSil', 'akSil'].some(i => !document.getElementById(i).hidden))),
    'izlerken silme düğmesi olmamalı'
  );
  await takipDurdur(B);
  adim('yoldaki intikalin güzergahı silinmedi; izleyen telefonda silme düğmesi yok');

  // sesli komut (yazılarak): yarıda bırakılan intikal silinir; izleyen telefonda da kalkar
  await anaEkran(B);
  await dokun(B, '#fAsist');
  await B.page.waitForSelector('#asPanel.open');
  await B.page.fill('#asGirdi', 'eski güzergahı sil');
  await B.page.press('#asGirdi', 'Enter');
  // soruyu asistan kendi penceresinde sorar (v269)
  await B.page.waitForSelector('#asOnay:not([hidden])');
  const silSoru = await B.page.textContent('#asOnay');
  dogrula(/^\s*Güzergah silinsin mi\?.* → .*Geri alınamaz\..*Vazgeç\s*Güzergahı sil\s*$/s.test(silSoru), 'silme sorusu: ' + silSoru);
  await dokun(B, '#asOnay [data-is=onayEvet]');
  await bekle(() => satir().sil === 1, { zamanAsimi: 20000, aciklama: 'sesli komutla silinmeli' });
  await B.page.evaluate(() => pencereKapat('asPanel'));
  await anaBekle(B, YOK);
  await donus(A);
  const izleyen = await anaBekle(A, YOK, null, 40000);
  dogrula(!/komutan/.test(izleyen.ekran), 'silinen intikalin izlemesi kapanmalı: ' + JSON.stringify(izleyen));
  // sunucuda duran son yayını (çıkmış, durdurulmuş) silineni geri getirmez, izlemeyi yeniden açmaz
  const ana = o.sunucu.satir(K.kimlik.kanal, ''),
    son = { ...satirCoz(K, ana.veri), son: 1, t: Date.now(), kt: Date.now(), e: [{ k: 0, t: 'gec', ts: Date.now() - 300000 }] };
  o.sunucu.tablo.konum.set(K.kimlik.kanal, { ...ana, veri: satirSifrele(K, son), t: new Date().toISOString() });
  for (const t of [A, B, S]) {
    await donus(t);
    await okumalar(t);
  }
  await A.page.waitForTimeout(3500);
  for (const t of [A, B, S]) {
    const h = await anaHal(t);
    dogrula(YOK.test(h.ust) && h.ekran === 'ev' && !h.harita, t.ad + ': silinen intikal geri gelmemeli: ' + JSON.stringify(h));
  }
  adim('sesli komut: yarıda bırakılan intikal silindi, izleyen telefonda da kalktı');
  for (const t of [A, B, S]) await o.kapat(t);
}

/** Silme onaylanınca satırda başka intikal çıkar. */
async function silmeSorusu(o) {
  // kurulumdan gelen (kimliksiz) güzergah silinirken satırda başka intikal çıkarsa o silinmez: yüklenir, yeniden sorulur
  const K = o.kurulumYeni(),
    C = await o.telefon('silsoru-C', K, { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI });
  await anaBekle(C, AD, /km/);
  dogrula(!(((await C.depoOku('it_cfg')) || {}).n || {}).iid, 'bu denemede güzergahın kimliği bilinmemeli');
  await dokun(C, '#gzAnaSil');
  await pencereBekle(C, 'ovOnay');
  const uzak = ['Dereköy', 'Ilıca', 'Taşköprü'].map((ad, i) => ['', '', ad, '', 40.2 + i / 5, 35.2, 0]);
  gKur(o, K, 0, { pts: [...ORNEK_NOKTALAR.slice(0, 3), ...uzak] });
  const ts = await toastSay(C);
  await onayYanit(C, true, /^Güzergah silinsin mi\?$/);
  await toastBekle(C, /^Bu arada başka telefonda kurulan güzergah yüklendi\. Silmek için yeniden dokunun$/, ts);
  await anaBekle(C, /^Çınarlı → Taşköprü$/, /km/);
  dogrula(!gSatir(o.sunucu, K).sil, 'sorulmayan güzergah silinmemeli');
  await anadanSil(C);
  await anaBekle(C, YOK);
  adim('silinirken gelen yeni intikal silinmedi, yeniden soruldu');

  // başka telefonda elle yalnız çıkışı değiştirilen güzergah (satırda el) geri gelir
  const elle = kopya(gSatir(o.sunucu, K)),
    ts2 = await toastSay(C);
  delete elle.sil;
  elle.pts[0][4] += 0.004;
  elle.el = elle.pv = Date.now() + 1000;
  gYaz(o.sunucu, K, satirSifrele(K, elle));
  await donus(C);
  await toastBekle(C, /^Silinen güzergah yeniden açıldı$/, ts2);
  await anaBekle(C, /^Çınarlı → Taşköprü$/, /km/);
  adim('elle çıkışı değiştirilen güzergah geri geldi');

  // çekim yokken silinen güzergahla o sırada başka telefonda yola çıkılmış: yoldaki intikal silinmez, silen telefonda geri gelir
  const D = await o.telefon('silsoru-D', K, { profil: KISILER.bolukKomutani, yetkili: true, konum: CIKIS_YERI });
  await anaBekle(D, /^Çınarlı → Taşköprü$/, /km/);
  await cevrimdisi(C, true);
  await anadanSil(C);
  await anaBekle(C, YOK);
  await takipBaslat(D);
  await cevrimdisi(C, false);
  await C.page.waitForTimeout(1500);
  await donus(D);
  await donus(C);
  await bekle(async () => /Taşköprü/.test((await anaHal(C)).ust), {
    zamanAsimi: 30000,
    aciklama: 'yoldaki intikal silen telefonda da görünmeli'
  });
  await bekle(() => !gSatir(o.sunucu, K).sil, { zamanAsimi: 20000, aciklama: 'yoldaki intikalin satırı silinmiş kalmamalı' });
  dogrula((await D.depoOku('it_takip')) === 1 && adlar(await depoP(D)).length === 6, 'yoldaki intikal bozulmamalı');
  adim('yolda olan intikal, çekimsiz telefonda silinse de durdu');
  for (const t of [C, D]) await o.kapat(t);
}

/** Yarım kalan (varış yok) ya da biten intikalin telefondaki kaydı; son iz `son` saat önce. */
const yarimKayit = (son, ek = []) => {
  const an = Date.now(),
    bas = an - (son + 2) * SAAT;
  return {
    it_basT: bas,
    it_sonFix: { ll: [39.68, 34.32], t: an - son * SAAT, sp: 0 },
    it_s_G: { p: 12000, g: [0], e: [{ k: 0, t: 'gec', ts: bas }, ...ek], it: [], sil: [] }
  };
};
const bitenKayit = son => {
  const an = Date.now(),
    e = [0, 1, 2, 3].map(k => ({ k, t: k === 3 ? 'var' : 'gec', ts: an - (son + 3 - k) * SAAT }));
  return {
    it_basT: e[0].ts,
    it_sonFix: { ll: ORNEK_NOKTALAR[3].slice(4, 6), t: e[3].ts, sp: 0 },
    it_s_G: { p: 1e9, g: [0, 1, 2, 3], e, it: [], sil: [] }
  };
};

/** Bugün konvoya katılmış bir araç koyar (güzergahın üstünde duruyor), Harekât Merkezi'nde ve Konvoy durumunda yazanları okur. */
async function merkezHal(o, t, K) {
  const kanal = K.kimlik.kanal,
    an = Date.now(),
    [, , , , e0, b0] = ORNEK_NOKTALAR[1],
    v = {
      c: 'arac01',
      ad: 'Uzm.Çvş.Murat Er',
      plaka: '06 TNK 017',
      tur: 'konvoy',
      ll: [e0, b0],
      sp: 0,
      acc: 8,
      t: an,
      dur0: an - 6e5,
      yt: an
    };
  o.sunucu.tablo.konum.set(kanal + 'v' + v.c, {
    kanal: kanal + 'v' + v.c,
    veri: satirSifrele(K, v),
    t: new Date(an).toISOString(),
    sil_h: null
  });
  await menuSec(t, MENU.harekatMerkezi);
  await pencereBekle(t, 'hxOv');
  await t.page.waitForFunction(() => document.querySelector('#hxListe .satir'), null, { timeout: 15000 });
  const m = await t.page.evaluate(() => ({
    cizgi: document.querySelectorAll('#hxMap .hm-rota').length,
    nokta: document.querySelectorAll('#hxMap .isaret').length,
    yok: !document.getElementById('hxRotaYok').hidden,
    kalan: document.getElementById('hxK').textContent,
    hiz: document.getElementById('hxH').textContent,
    satir: document.getElementById('hxListe').innerText
  }));
  await t.page.evaluate(() => (pencereKapat('hxOv'), kdAc()));
  await pencereBekle(t, 'ovKd');
  await t.page.waitForSelector('#kdListe .kon-arac');
  m.satir = (m.satir + ' · ' + (await t.page.innerText('#kdListe'))).replace(/\s+/g, ' ');
  await t.page.evaluate(() => pencereKapat('ovKd'));
  await kapaliBekle(t, 'ovKd');
  return m;
}

async function eski(o) {
  const ac = async (ad, yas, depo, sec = {}) => {
    const K = o.kurulumYeni();
    if (yas) gKur(o, K, yas);
    const t = await o.telefon('eski-' + ad, K, { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI, depo, ...sec });
    t.K = K;
    return t;
  };
  const HAZIR = /^Yeni intikale hazır$/;
  // yarım kalan intikal altı saat sonra ana ekrandan ve haritadan kalkar; satırına dokununca durur
  const Y = await ac('yarim', 0, yarimKayit(7));
  const h = await anaBekle(Y, HAZIR, /^Yarım kalan: Çınarlı → Güneşli$/);
  dogrula(!h.harita && h.cop && h.dugme === 'sec', 'yarım kalan eski intikal haritada durmamalı: ' + JSON.stringify(h));
  await ekran(o, Y, 'eski-ana');
  // açılışta önce eski güzergahın adı yazıp sonra değişmez
  await adlariIzle(Y);
  await Y.git();
  await anaBekle(Y, HAZIR);
  await Y.page.waitForTimeout(2500);
  const yazilan = await Y.page.evaluate(() => window.__adlar);
  dogrula(yazilan.length && !yazilan.some(x => /Çınarlı/.test(x)), 'açılışta eski güzergah görünüp kaybolmamalı: ' + yazilan.join(' | '));
  // arama ekranında da eski güzergahın noktaları listelenmez; adı yazılınca bulunur
  await dokun(Y, '#araAc');
  await pencereBekle(Y, 'ovAra');
  dogrula(!/kontrol noktaları|Geçilen/.test(await Y.page.textContent('#ovAra')), 'aramada eski güzergahın noktaları durmamalı');
  dogrula(!(await Y.page.evaluate(() => yolumVar())), 'akaryakıt ve mola yeri eski güzergahın üstünde aranmamalı');
  dogrula((await Y.page.evaluate(() => havaYerleri().length)) === 1, 'hava eski güzergahın noktaları için alınmamalı');
  await Y.page.evaluate(() => pencereKapat('ovAra'));
  await kapaliBekle(Y, 'ovAra');
  await dokun(Y, '#anaGuz');
  await bekle(async () => (await anaHal(Y)).harita, { zamanAsimi: 8000, aciklama: 'satırına dokununca güzergah çizilmeli' });
  dogrula(AD.test((await anaHal(Y)).ust) && (await Y.page.isVisible('#gzSilB')), 'açılan yaprakta güzergah ve silme düğmesi olmalı');
  dogrula(await Y.page.evaluate(() => yolumVar()), 'haritada açılan güzergahın üstündekiler aranabilmeli');
  await dokun(Y, '#evDon');
  const g = await anaBekle(Y, HAZIR);
  dogrula(!g.harita, 'ana ekrana dönünce çizgi yine kalkmalı');
  // Harekât Merkezi de onu çizmez; bugün katılan aracın yeri eski intikale göre yazılmaz
  const m = await merkezHal(o, Y, Y.K);
  dogrula(m.cizgi === 0 && m.yok && m.kalan === '–' && m.hiz === '–', "Harekât Merkezi'nde eski güzergah durmamalı: " + JSON.stringify(m));
  dogrula(
    /06 TNK 017/.test(m.satir) && !/Sıradaki|YKN|YBN|ileride|geride|rota dışında/.test(m.satir),
    'bugünkü aracın satırı eski intikale bakmamalı: ' + m.satir
  );
  await dokun(Y, '#anaYol');
  await pencereBekle(Y, 'ovYolaCik');
  const ilk = (await Y.page.locator('#ovYolaCik [data-satir]').first().textContent()).replace(/\s+/g, ' ');
  dogrula(/Yarım kalan intikal/.test(ilk) && /Çınarlı → Güneşli/.test(ilk), '"Yola çık"ın ilk seçeneği yarım kalan intikal olmalı: ' + ilk);
  await Y.page.click('#ovYolaCik [data-satir="eski"]');
  await pencereBekle(Y, 'ovOnay');
  dogrula(/yarım kalmış/.test(await Y.page.textContent('#ovOnay')), 'sürdürme sorusu: ' + (await Y.page.textContent('#ovOnay')));
  await Y.page.click('#onH'); // öncekini sürdür
  await takipBekle(Y);
  dogrula(((await Y.depoOku('it_s_G')) || {}).p >= 12000, 'sürdürülen intikalin ilerlemesi durmalı');
  await takipDurdur(Y);
  await o.kapat(Y);
  adim('yarım kalan intikal 6 saat sonra ana ekrandan kalktı; satırından görülüyor, "Yola çık"tan sürdürülüyor');

  // daha eskimemiş, konaklayan ve bir haftadır başlatılmamış intikaller
  const an = Date.now(),
    kon = kalk => [{ k: 1, t: 'mx', ts: an - 14 * SAAT, kon: 1, kalk: an - kalk * SAAT, ll: [39.68, 34.32] }],
    sonuc = [];
  for (const [ad, yas, depo, ust, alt] of [
    ['yeni', 0, yarimKayit(5), AD, null],
    ['konak', 0, yarimKayit(14, kon(2)), AD, null],
    ['konakEski', 0, yarimKayit(14, kon(7)), HAZIR, /^Yarım kalan: /],
    ['hafta', 8 * GUN, undefined, HAZIR, /^Başlanmayan: Çınarlı → Güneşli$/],
    ['dort', 4 * GUN, undefined, AD, /km/]
  ]) {
    const t = await ac(ad, yas, depo);
    const x = await anaBekle(t, ust, alt);
    dogrula(x.harita === (ust === AD), ad + ': haritadaki güzergah ana ekrana uymalı: ' + JSON.stringify(x));
    sonuc.push(ad);
    await o.kapat(t);
  }
  adim('eskimeyenler durdu, eskiyenler kalktı: ' + sonuc.join(', '));

  // eski güzergah elle düzenlenip kaydedilince yeniden ana ekrana gelir, uygulama açılınca da durur
  const E = await ac('elle', 8 * GUN);
  await anaBekle(E, HAZIR, /^Başlanmayan: /);
  await dokun(E, '#anaGuz');
  await dokun(E, '#gzDuzB');
  await pencereBekle(E, 'ovDz');
  await E.page.fill('#dzListe .gzr-ad[data-i="1"]', 'Dereköy');
  await E.page.click('#dzKaydet');
  await kapaliBekle(E, 'ovDz');
  await dokun(E, '#evDon');
  await anaBekle(E, AD, /km/, 5000);
  await E.git();
  dogrula((await anaBekle(E, AD, /km/)).harita, 'elle düzenlenen güzergah haritada da durmalı');
  await o.kapat(E);
  adim('elle düzenlenen eski güzergah ana ekrana geri geldi');

  // biten intikal: kartındaki düğme; bekleyen yeni intikal varsa silinince o yüklenir
  const W = await ac('biten', 20 * 60000, bitenKayit(1));
  await anaBekle(W, /^Çınarlı → Güneşli$/, /^Yeni intikal hazır$/, 30000);
  dogrula(!(await anaHal(W)).cop, 'satırda yeni intikal yazarken çöp kutusu olmamalı');
  await dokun(W, '#anaGuz');
  await W.page.waitForSelector('#akSil', { state: 'visible' });
  await dokun(W, '#akSil');
  await pencereBekle(W, 'ovOnay');
  const s = (await W.page.textContent('#ovOnay')).replace(/\s+/g, ' ');
  dogrula(
    /kalkar\. Raporu ve bilgi notu Geçmiş intikaller’de kalır\. Planlar'daki kopyası da silinir\./.test(s),
    'biten intikalde soru: ' + s
  );
  let ts = await toastSay(W);
  await W.page.click('#onE');
  await toastBekle(W, /^Yeni intikal güzergahı yüklendi$/, ts);
  const w = await anaBekle(W, AD, /km/);
  dogrula(w.cop && !(await W.depoOku('it_gzYeni')) && !((await W.depoOku('it_s_G')) || {}).p, 'bekleyen intikal baştan başlamalı');
  dogrula(!gSatir(o.sunucu, W.K).sil, 'bekleyen intikalin satırı silinmemeli');
  // sorudaki söz tutulur (v268): silinen intikal Geçmiş intikaller'de
  await menuSec(W, 'bSonInt');
  await W.page.waitForSelector('#ovGecmis.open [data-ac]', { state: 'visible' });
  dogrula(
    /Çınarlı → Güneşli/.test((await W.page.textContent('#ovGecmis')).replace(/\s+/g, ' ')),
    "silinen intikal Geçmiş intikaller'de kalmalı"
  );
  await o.kapat(W);
  adim('biten intikal kartından silindi, raporu Geçmiş intikaller’de kaldı, bekleyen yeni intikal yüklendi');
}

async function plansil(o) {
  const K = o.kurulumYeni(),
    noktalar = (n, d = 0) => ORNEK_NOKTALAR.slice(0, n).map(p => ({ ad: p[2], ll: [p[4] + d, p[5]], m: 0 })),
    kurucuC = { ad: 'Tnk.Yzb. Kemal AYDIN', c: 'c1' };
  let no = 0;
  /** Planı sunucuya yazar (`oto` verilmezse v265 ve öncesinin kaydı). */
  const planYaz = (ad, yas, ek = {}) => {
    const id = 'sinama' + String(++no).padStart(4, '0'),
      t = Date.now() - yas,
      kanal = K.kimlik.kanal + 'p' + id;
    o.sunucu.tablo.konum.set(kanal, {
      kanal,
      veri: satirSifrele(K, { id, ad, n: noktalar(2 + (no % 3), no / 50), a: [], t, s: 2, kim: kurucuC, ...ek }),
      t: new Date(t).toISOString(),
      sil_h: null
    });
    return id;
  };
  const adlari = () =>
    o.sunucu
      .satirlar(K.kimlik.kanal, 'p')
      .map(s => satirCoz(K, s.veri).ad)
      .sort()
      .join(' | ');
  const kartlar = t =>
    t.page.evaluate(() =>
      [...document.querySelectorAll('#plIc article.kart[data-id]')].map(k => k.querySelector('.kart-ad').firstChild.textContent.trim())
    );
  const kartBekle = (t, n) =>
    t.page.waitForFunction(k => document.querySelectorAll('#plIc article.kart[data-id]').length === k, n, { timeout: 20000 });
  const planlarAc = async t => {
    await menuSec(t, MENU.guzergah);
    if (!(await t.page.locator('#ovPlan.open').count())) await t.page.click('#dzPlanB');
    await pencereBekle(t, 'ovPlan');
  };
  planYaz('Önceki güzergah (15.12.2026)', 9 * GUN);
  planYaz('Çınarlı → Güneşli (21.12.2026)', 3 * GUN);
  planYaz('Akpınar → Çınarlı (22.12.2026)', 2 * GUN, { oto: 1 });
  planYaz('Çınarlı → Akpınar (20.11.2026)', 34 * GUN, { oto: 1 });
  planYaz('Yarınki intikal', GUN);
  planYaz('Çınarlı → Yeşiltepe (01.12.2026)', 23 * GUN, { oto: 0 }); // elle kaydedilmiş
  planYaz('Bölük intikali', 40 * GUN);
  const A = await o.telefon('plansil-A', K, { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI });
  await planlarAc(A);
  await kartBekle(A, 6);
  const basliklar = await A.page.evaluate(() => [...document.querySelectorAll('#plIc .bolum-bas h3')].map(x => x.textContent));
  dogrula(basliklar.join() === 'Kayıtlı planlar,Eski güzergahlar', 'liste ikiye ayrılmalı: ' + basliklar);
  dogrula(
    (await kartlar(A)).join(' | ') ===
      'Yarınki intikal | Çınarlı → Yeşiltepe (01.12.2026) | Bölük intikali | Akpınar → Çınarlı (22.12.2026) | Çınarlı → Güneşli (21.12.2026) | Önceki güzergah (15.12.2026)',
    'planların yeri: ' + (await kartlar(A)).join(' | ')
  );
  dogrula(!/(^|\D)0 (araç|personel)/.test(await A.page.textContent('#plIc')), 'olmayan araç ve personel yazılmamalı');
  await bekle(() => !/20\.11\.2026/.test(adlari()), {
    zamanAsimi: 10000,
    aciklama: 'bir ayı geçen kendiliğinden kayıt sunucudan da kalkmalı'
  });
  await ekran(o, A, 'plansil-liste');
  adim('liste: kayıtlı planlar ve eski güzergahlar ayrı; bir ayı geçen kendiliğinden kayıt kalktı');

  let ts = await toastSay(A);
  await A.page.click('[data-is="plEskiSil"]');
  await onayYanit(A, true, /^3 eski güzergah silinsin mi\?$/);
  await kartBekle(A, 3);
  await toastBekle(A, /^3 güzergah silindi$/, ts);
  dogrula(
    adlari() === 'Bölük intikali | Yarınki intikal | Çınarlı → Yeşiltepe (01.12.2026)',
    'yalnız eski güzergahlar silinmeli: ' + adlari()
  );
  adim('"Hepsini sil": üç eski güzergah sunucudan da silindi, elle kaydedilenler durdu');

  // kartın çöp kutusu; çekim yokken de listeden hemen kalkar, bağlantı gelince sunucudan silinir
  await cevrimdisi(A, true);
  ts = await toastSay(A);
  await A.page.locator('#plIc article.kart', { hasText: 'Bölük intikali' }).locator('[data-is="plSilK"]').click();
  await onayYanit(A, true, /^Plan silinsin mi\?$/);
  await kartBekle(A, 2);
  await toastBekle(A, /^Plan silindi · bağlantı gelince öbür telefonlardan da kalkacak$/, ts);
  dogrula(/Bölük intikali/.test(adlari()), 'çekim yokken sunucudaki kayıt durur');
  await cevrimdisi(A, false);
  await okumalar(A);
  await bekle(() => !/Bölük intikali/.test(adlari()), { zamanAsimi: 15000, aciklama: 'bağlantı gelince sunucudan silinmeli' });
  adim('çekim yokken silinen plan listeden hemen, bağlantı gelince sunucudan kalktı');

  // başkasının planı: yalnız bu telefonun listesinden kalkar, öyle söylenir, yeniden okununca geri gelmez
  const C = await o.telefon('plansil-C', K, { profil: KISILER.bolukKomutani, yetkili: true, konum: CIKIS_YERI });
  await planlarAc(C);
  await kartBekle(C, 2);
  await C.page.locator('#plIc article.kart', { hasText: 'Yarınki intikal' }).locator('[data-is="plSilK"]').click();
  await pencereBekle(C, 'ovOnay');
  const soru = (await C.page.textContent('#ovOnay')).replace(/\s+/g, ' ');
  dogrula(
    /bu telefonun listesinden kalkar\. Bütün telefonlardan yalnız kaydeden \(Tnk\.Yzb\. Kemal AYDIN\) ya da kurucu silebilir\./.test(soru),
    'başkasının planında soru: ' + soru
  );
  ts = await toastSay(C);
  await C.page.click('#onE');
  await toastBekle(C, /^Plan bu telefondan kaldırıldı; öbür telefonlardan yalnız kaydeden ya da kurucu silebilir$/, ts);
  await C.page.evaluate(() => pencereKapat('ovPlan'));
  await planlarAc(C);
  await C.page.waitForTimeout(1500);
  dogrula((await kartlar(C)).join() === 'Çınarlı → Yeşiltepe (01.12.2026)', 'kaldırılan plan geri gelmemeli: ' + (await kartlar(C)));
  dogrula(/Yarınki intikal/.test(adlari()), 'başkasının planı sunucuda durmalı');
  await o.kapat(C);
  await o.kapat(A);
  adim('başkasının planı yalnız bu telefonun listesinden kalktı');

  // biten intikalin kendiliğinden konan kopyası: silinince geri konmaz; güzergah silinince kopyası da silinir
  const Kb = o.kurulumYeni(),
    planSay = () => o.sunucu.satirlar(Kb.kimlik.kanal, 'p').length,
    D = await o.telefon('plansil-D', Kb, { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI, depo: bitenKayit(4), saat: true });
  await D.page.clock.fastForward(25000); // açılıştan 20 sn sonra, sonra beş dakikada bir bakılır (370)
  await bekle(() => planSay() === 1, { zamanAsimi: 30000, aciklama: "biten intikal Planlar'a kaydedilmeli" });
  const kop = satirCoz(Kb, o.sunucu.satirlar(Kb.kimlik.kanal, 'p')[0].veri);
  dogrula(
    kop.oto === 1 && /^Çınarlı → Güneşli \(/.test(kop.ad),
    'kendiliğinden konan kopya işaretli olmalı: ' + JSON.stringify([kop.ad, kop.oto])
  );
  await planlarAc(D);
  await kartBekle(D, 1);
  await D.page.click('[data-is="plSilK"]');
  await onayYanit(D, true);
  await bekle(() => planSay() === 0, { zamanAsimi: 10000, aciklama: 'kopya silinmeli' });
  await D.page.evaluate(() => pencereKapat('ovPlan'));
  for (let i = 0; i < 2; i++) {
    await D.page.clock.fastForward(5 * 60000 + 1000);
    await D.page.waitForTimeout(1500);
  }
  dogrula(planSay() === 0, 'silinen biten intikal yeniden kaydedilmemeli');
  adim('silinen biten intikal beş dakikada bir yeniden kaydedilmedi');
  await o.kapat(D);
}

/** Canlı satır: intikali bu denemede açılmayan bir telefon yürütmüş, son yayını `yas` ms önce (ek verilmezse bitişe varmış). */
const anaYayin = (o, K, iid, yas, ek = {}) => {
  const t = Date.now() - yas,
    kanal = K.kimlik.kanal,
    e = [0, 1, 2, 3].map(k => ({ k, t: k === 3 ? 'var' : 'gec', ts: t - (3 - k) * SAAT })),
    o_ = { y: 'G', p: 1e6, g: [0, 1, 2, 3], e, ll: ORNEK_NOKTALAR[3].slice(4, 6), sp: 0, t, kt: t, sb: e[0].ts, cid: 'baska-telefon', iid };
  o.sunucu.tablo.konum.set(kanal, { kanal, veri: satirSifrele(K, { ...o_, ...ek }), t: new Date(t).toISOString(), sil_h: null });
};
const iidBekle = (t, iid) =>
  bekle(async () => (((await t.depoOku('it_cfg')) || {}).n || {}).iid === iid, {
    zamanAsimi: 20000,
    aciklama: t.ad + ': satır okunmadı'
  });
/** Kaydı telefonun deposuna koyup uygulamayı yeniden açar (satırdaki intikal önce okunur: kayıt onunkidir). */
async function kayitla(t, iid, depo) {
  await iidBekle(t, iid);
  await t.context.addInitScript(d => {
    if (!/^http/.test(location.protocol) || sessionStorage.getItem('sinamaKayit')) return;
    sessionStorage.setItem('sinamaKayit', '1');
    for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v));
  }, depo);
  await t.git();
}
/** Telefonda yüklü güzergahın nokta sayısı (silinince 0). */
const noktaSay = t => t.page.evaluate(() => +arsivAnah().split(':')[2]);
/** Satırı "silindi" diye yeniden yazar (başka telefonda silinmiş gibi). */
const satirSil = (o, K, ek = {}) => gYaz(o.sunucu, K, satirSifrele(K, { ...kopya(gSatir(o.sunucu, K)), sil: 1, pv: Date.now(), ...ek }));

/** Bu telefonun yürütmediği ya da dönüşü açılan güzergah ne zaman eskidir. */
async function eskiDiger(o) {
  const HAZIR = /^Yeni intikale hazır$/,
    SON = /^Son: Çınarlı → Güneşli$/,
    er = { profil: KISILER.nisanci },
    kurucu = { profil: KISILER.kurucu, kurucu: true };
  // [ad, telefonun sahibi, güzergahın yaşı, telefondaki kayıt, son yayının yaşı ve içeriği, beklenen]
  const L = [
    ['izlenen', kurucu, 0, { ...yarimKayit(7), it_izleIz: 1 }, null, HAZIR, SON],
    ['vardi', kurucu, 20 * SAAT, undefined, [13 * SAAT], HAZIR, SON],
    ['vardiEr', er, 20 * SAAT, undefined, [13 * SAAT], HAZIR, SON],
    [
      'sustu',
      er,
      40 * SAAT,
      undefined,
      [25 * SAAT, { p: 90000, g: [0, 1], e: [{ k: 0, t: 'gec', ts: Date.now() - 27 * SAAT }] }],
      HAZIR,
      SON
    ],
    ['yeniVardi', er, 20 * SAAT, undefined, [3 * SAAT], AD, /km/],
    [
      'deneme',
      kurucu,
      20 * SAAT,
      undefined,
      [13 * SAAT, { son: 1, p: 800, g: [0], e: [{ k: 0, t: 'gec', ts: Date.now() - 13.1 * SAAT }] }],
      AD,
      /km/
    ]
  ];
  const kos = async ([ad, kim, yas, depo, yayin, ust, alt]) => {
    const K = o.kurulumYeni(),
      iid = yas ? gKur(o, K, yas) : 0;
    if (yayin) anaYayin(o, K, iid, ...yayin);
    const t = await o.telefon('eskidiger-' + ad, K, { ...kim, konum: CIKIS_YERI, depo });
    if (ust === AD) await t.page.waitForTimeout(8000); // canlı satır açılıştan 4-5 sn sonra okunur
    const h = await anaBekle(t, ust, alt);
    dogrula(h.harita === (ust === AD), ad + ': haritadaki güzergah ana ekrana uymalı: ' + JSON.stringify(h));
    await o.kapat(t);
  };
  for (let i = 0; i < L.length; i += 3) await Promise.all(L.slice(i, i + 3).map(kos));
  adim('izlenen ve başka telefonun bitirdiği intikal yarım gün sonra burada da eskidi; yeni biten ve kalkmadan durdurulan durdu');

  // günler önce biten intikalin dönüşü açılınca güzergah eski sayılmaz, uygulama yeniden açılınca da durur
  const K = o.kurulumYeni(),
    DON = /^Güneşli → Çınarlı$/;
  const iid = gKur(o, K, 9 * GUN),
    D = await o.telefon('eskidiger-donus', K, { ...kurucu, konum: CIKIS_YERI });
  await kayitla(D, iid, bitenKayit(8 * 24));
  await anaBekle(D, HAZIR, SON);
  await D.page.waitForSelector('body.arsiv', { state: 'attached', timeout: 25000 }); // 15 saniyede bir bakılır (370)
  const m = await merkezHal(o, D, K);
  dogrula(m.cizgi === 0 && m.yok && m.kalan === '–', "Harekât Merkezi'nde günler önce biten güzergah durmamalı: " + JSON.stringify(m));
  dogrula(!/Sıradaki|YKN|YBN|ileride|geride/.test(m.satir), 'bugünkü aracın satırı biten intikale bakmamalı: ' + m.satir);
  await dokun(D, '#anaGuz');
  await dokun(D, '#akDonus');
  await anaEkran(D);
  await anaBekle(D, DON, /km/, 5000);
  await D.git();
  dogrula((await anaBekle(D, DON, /km/)).harita, 'açılan dönüş haritada da durmalı');
  await o.kapat(D);
  adim('sekiz gün önce biten intikalin dönüşü açıldı, ana ekranda durdu');
}

/** İzlemesi açık kalmış telefon: yolda konvoy yokken izleme biter, ana ekran gelir, eski güzergah kalkar; sonraki konvoy kendiliğinden izlenir. */
async function izleKal(o) {
  const HAZIR = /^Yeni intikale hazır$/,
    YARIM = /^Yarım kalan: Çınarlı → Güneşli$/,
    kurucu = { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI },
    er = { profil: { ...KISILER.nisanci, adi: 'Orhan', soyadi: 'Tunç' }, konum: CIKIS_YERI },
    izliyor = t => t.page.evaluate(() => document.body.classList.contains('komutan') && localStorage.getItem('it_izle') === '1'),
    // ana ekranda eski güzergahın yalnız adı durur; izleme kapalıdır
    evde = async (t, ust, alt) => {
      const h = await bekle(
        async () => {
          const h = await anaHal(t);
          return h.ekran.split(',')[0] === 'ev' && ust.test(h.ust) && alt.test(h.alt) ? h : null;
        },
        { zamanAsimi: 20000, aciklama: t.ad + ': ana ekran gelmedi' }
      ).catch(async e => {
        throw new Error(e.message + ' ' + JSON.stringify(await anaHal(t)));
      });
      dogrula(!h.harita && !(await izliyor(t)), t.ad + ': eski güzergah haritada, izleme açık durmamalı: ' + JSON.stringify(h));
      return h;
    },
    // yoldaki konvoyun yayını (yarım saat önce çıktı)
    yolda = (K, iid) => {
      const an = Date.now();
      anaYayin(o, K, iid, 2000, {
        p: 21000,
        g: [0],
        e: [{ k: 0, t: 'gec', ts: an - SAAT / 2 }],
        ll: [39.68, 34.32],
        sp: 14,
        sb: an - SAAT / 2
      });
    },
    izleBekle = (t, neden) => bekle(() => izliyor(t), { zamanAsimi: 15000, aciklama: t.ad + ': ' + neden });

  // araç olarak konvoya katılıp ayrılan telefon: katılınca da ayrılınca da eski güzergah geri gelmez
  const katilan = async () => {
      const K = o.kurulumYeni(),
        t = await o.telefon('izlekal-arac', K, { ...kurucu, depo: yarimKayit(7) });
      await anaBekle(t, HAZIR, YARIM);
      await aracOlarakKatil(t, { plaka: '06 TNK 042' });
      await anaBekle(t, /^Konvoydasınız$/);
      for (let i = 0; i < 8; i++) {
        dogrula(!(await anaHal(t)).harita, 'katılan aracın haritasında eski güzergah olmamalı');
        await t.page.waitForTimeout(500);
      }
      dogrula((await t.page.textContent('#ybKm')) === 'Güzergah yok', 'bantta eski güzergahın noktası yazmamalı');
      await anaEkran(t);
      await dokun(t, '#anaYol');
      await onayYanit(t, true, /^Konvoydan ayrılınsın mı\?$/);
      dogrula((await evde(t, HAZIR, YARIM)).cop, 'ayrılınca güzergah silinebilmeli');
      await adlariIzle(t);
      await t.git();
      await evde(t, HAZIR, YARIM);
      await t.page.waitForTimeout(6000); // komutan telefonu canlı satıra açılıştan 4 sn sonra bakar
      const A = await t.page.evaluate(() => window.__adlar);
      dogrula(!A.some(x => /Çınarlı/.test(x)), 'yeniden açılışta eski güzergah görünmemeli: ' + A.join(' | '));
      await evde(t, HAZIR, YARIM);
      await o.kapat(t);
    },
    // izlemesi günlerdir açık kalmış telefon (v265'in kaydı): başlanmamış ve biten intikalle
    kalan = async (ad, yas, kayit, alt) => {
      const K = o.kurulumYeni(),
        iid = gKur(o, K, yas),
        t = await o.telefon('izlekal-' + ad, K, kurucu);
      await adlariIzle(t);
      await kayitla(t, iid, { ...kayit, it_izle: 1 });
      dogrula((await evde(t, HAZIR, alt)).cop, ad + ': güzergah ana ekrandan silinebilmeli');
      await t.page.waitForTimeout(6000);
      const A = await t.page.evaluate(() => [window.__adlar, window.__toastlar]);
      dogrula(!A.flat().some(x => /Çınarlı|tamamlandı/.test(x)), ad + ': açılışta eski güzergah görünmemeli: ' + JSON.stringify(A));
      await evde(t, HAZIR, alt);
      await anadanSil(t);
      await anaBekle(t, YOK);
      await bekle(() => gSatir(o.sunucu, K).sil === 1, { zamanAsimi: 10000, aciklama: ad + ': silindiği satıra yazılmalı' });
      await o.kapat(t);
    },
    // izlemeyi er açmıştı: konvoy varınca biter, güzergahı başka telefonda silinir; sonraki konvoy yine izlenir, bırakılırsa izlenmez
    izleyen = async () => {
      const K = o.kurulumYeni(),
        iid = gKur(o, K, 2 * SAAT);
      yolda(K, iid);
      const t = await o.telefon('izlekal-er', K, { ...er, saat: true });
      await iidBekle(t, iid);
      dogrula(!(await izliyor(t)), 'er telefonunda izleme kendiliğinden açılmaz');
      await dokun(t, '#altNav [data-k="izle"]');
      await izleBekle(t, '"Konvoy" izlemeyi açmalı');
      await t.page.evaluate(() => pencereKapat('ovKd'));
      await bekle(async () => (await ilerleme(t)) > 0, { zamanAsimi: 15000, aciklama: 'yayın işlenmeli' });
      dogrula((await anaHal(t)).harita, 'izlenen konvoyun güzergahı haritada olmalı');
      // konvoy vardı: az önce açılan izleme parmağın altından kaybolmaz, yarım saat sonra biter
      anaYayin(o, K, iid, 0.7 * SAAT);
      await donus(t);
      await t.page.waitForTimeout(4000);
      dogrula(await izliyor(t), 'yeni açılan izleme hemen kapanmamalı');
      await t.page.clock.fastForward(SAAT / 2);
      await bekle(async () => !(await izliyor(t)), { zamanAsimi: 15000, aciklama: 'izleme varıştan sonra bitmeli' });
      satirSil(o, K);
      await donus(t);
      await okumalar(t);
      await anaBekle(t, YOK);
      // yeni intikal yola çıktı
      let ts = await toastSay(t);
      yolda(K, gKur(o, K, SAAT));
      await donus(t);
      await toastBekle(t, /^Yoldaki konvoy izleniyor$/, ts);
      await izleBekle(t, 'sonraki konvoy kendiliğinden izlenmeli');
      await bekle(async () => (await anaHal(t)).harita, { zamanAsimi: 15000, aciklama: 'yeni intikalin güzergahı gelmeli' });
      await dokun(t, '#anaYol');
      await bekle(async () => !(await izliyor(t)), { zamanAsimi: 8000, aciklama: '"İzlemeyi bırak" izlemeyi bitirmeli' });
      yolda(K, gKur(o, K, SAAT / 4));
      await donus(t);
      await t.page.waitForTimeout(5000);
      dogrula(!(await izliyor(t)), 'izlemeyi bırakan erin telefonu sonraki konvoyu kendiliğinden izlememeli');
      await o.kapat(t);
    },
    // süren konvoydan ayrılan araç onu izlemeyi sürdürür; izleme linkiyle açılan telefonun izlemesi eski güzergahla da bitmez
    suren = async () => {
      const K = o.kurulumYeni(),
        iid = gKur(o, K, 2 * SAAT);
      yolda(K, iid);
      const t = await o.telefon('izlekal-suren', K, er);
      await iidBekle(t, iid);
      await aracOlarakKatil(t, { plaka: '06 TNK 043' });
      await bekle(async () => (await ilerleme(t)) > 0, { zamanAsimi: 15000, aciklama: 'yayın işlenmeli' });
      yolda(K, iid);
      await anaEkran(t);
      await dokun(t, '#anaYol');
      await onayYanit(t, true, /^Konvoydan ayrılınsın mı\?$/);
      await t.page.waitForTimeout(3000);
      dogrula((await izliyor(t)) && (await anaHal(t)).harita, 'yoldaki konvoydan ayrılan araç onu izlemeyi sürdürmeli');
      await o.kapat(t);
      const K2 = o.kurulumYeni(),
        iid2 = gKur(o, K2, 8 * GUN),
        L = await o.telefon('izlekal-link', K2, er);
      await kayitla(L, iid2, { it_izle: 1, it_hedef: { c: 'arac01', t: Date.now() } });
      await L.page.waitForTimeout(8000);
      dogrula((await izliyor(L)) && !(await anaHal(L)).harita, 'izleme linkinin izlemesi durmalı, eski güzergah çizilmemeli');
      satirSil(o, K2);
      await donus(L);
      await okumalar(L);
      await bekle(async () => (await noktaSay(L)) === 0, {
        zamanAsimi: 15000,
        aciklama: 'silinen güzergah izleme linkli telefondan da kalkmalı'
      });
      await L.page.waitForTimeout(1500);
      dogrula(
        (await izliyor(L)) && (await L.page.textContent('#ybKm')) === 'Güzergah yok',
        'güzergah silinince izleme linkinin izlemesi durmalı: ' + JSON.stringify(await anaHal(L))
      );
      await o.kapat(L);
    };
  await Promise.all([katilan(), izleyen(), suren()]);
  adim('konvoya katılıp ayrılan telefonda eski güzergah geri gelmedi; izlenen konvoy varınca izleme bitti, sonrakinde yine açıldı');
  await Promise.all([
    kalan('baslanmayan', 8 * GUN, {}, /^Başlanmayan: Çınarlı → Güneşli$/),
    kalan('biten', 30 * SAAT, bitenKayit(20), /^Son: Çınarlı → Güneşli$/),
    kalan('yarim', 30 * SAAT, yarimKayit(9), /^(Son|Yarım kalan): Çınarlı → Güneşli$/)
  ]);
  adim('izlemesi açık kalmış telefon ana ekranla açıldı; eski güzergah görünmedi, ana ekrandan silindi');
}

/** Silme, telefonun başında biri iş yaparken gelir. */
async function silYol(o) {
  // güzergah başka telefonda silinmiş, bu telefonun haberi yok: "Yola çık" silineni başlatmaz, seçenekleri açar
  {
    const K = o.kurulumYeni(),
      iid = gKur(o, K, 2 * SAAT),
      B = await o.telefon('silyol-B', K, { profil: KISILER.bolukKomutani, yetkili: true, konum: CIKIS_YERI });
    await iidBekle(B, iid);
    await anaBekle(B, AD, /km/);
    satirSil(o, K);
    // satır bir dakikadan önce okunduysa "Yola çık" yeniden okur (150 gzTaze)
    await B.page.evaluate(() => {
      const asil = Date.now;
      Date.now = () => asil() + 90000;
    });
    const ts = await toastSay(B);
    await dokun(B, '#anaYol');
    await toastBekle(B, /^Güzergah başka telefonda silindi$/, ts);
    await pencereBekle(B, 'ovYolaCik');
    await B.page.waitForTimeout(1500);
    dogrula((await B.depoOku('it_takip')) !== 1 && !o.sunucu.satir(K.kimlik.kanal, ''), 'silinen güzergahla yola çıkılmamalı');
    dogrula(gSatir(o.sunucu, K).sil === 1, 'satır silinmiş kalmalı');
    await B.page.evaluate(() => pencereKapat('ovYolaCik'));
    await anaBekle(B, YOK);
    await o.kapat(B);
    adim('"Yola çık"a basınca silindiği öğrenilen güzergah başlamadı, seçenekler açıldı');
  }

  // biten intikalin güzergahı başka telefonda silindi; yürüten telefon onunla yeniden yola çıkarsa ya da dönüşü başlatırsa güzergah durur
  {
    const K = o.kurulumYeni(),
      iid = gKur(o, K, 5 * SAAT),
      [C, A] = [
        await o.telefon('silyol-C', K, { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI }),
        await o.telefon('silyol-A', K, { profil: KISILER.bolukKomutani, yetkili: true, konum: CIKIS_YERI })
      ];
    await kayitla(C, iid, bitenKayit(1));
    await iidBekle(A, iid);
    await C.page.waitForSelector('body.arsiv', { state: 'attached', timeout: 25000 });
    await anaBekle(A, AD, /km/);
    await anadanSil(A);
    await bekle(() => gSatir(o.sunucu, K).sil === 1, { zamanAsimi: 10000 });
    await donus(C);
    await okumalar(C);
    await C.page.waitForTimeout(1500);
    dogrula(
      (await C.depoOku('it_s_G')).e.length === 4 && (await C.page.evaluate(() => arsivMi())),
      'az önce biten intikalin kaydı durmalı'
    );
    await C.page.evaluate(() => document.getElementById('bStart').click()); // aynı yön yeniden
    await takipBekle(C); // "Önceki intikal tamamlanmış" sorusu kabul edilir
    await C.page.waitForTimeout(1500);
    dogrula((await noktaSay(C)) === 4 && (await depoP(C)).length === 4, 'yola çıkılan güzergah kalkmamalı');
    await okumalar(C);
    await bekle(() => !gSatir(o.sunucu, K).sil, { zamanAsimi: 20000, aciklama: 'yola çıkan telefon güzergahı satıra yeniden yazmalı' });
    await donus(A);
    await bekle(async () => /Güneşli/.test((await anaHal(A)).ust), { zamanAsimi: 30000, aciklama: 'silen telefonda da görünmeli' });
    for (const t of [C, A]) await o.kapat(t);
    adim('az önce biten intikalin kaydı durdu; aynı güzergahla yeniden yola çıkılınca silinen geri geldi');
  }

  // biten intikalin "Dönüş"ü seçilmişken gelen silme de gidişin raporunu götürmez; üç saat dolunca kalkar
  {
    const K = o.kurulumYeni(),
      iid = gKur(o, K, 5 * SAAT),
      D = await o.telefon('silyol-D', K, {
        profil: KISILER.kurucu,
        kurucu: true,
        konum: ORNEK_NOKTALAR[3].slice(4, 6),
        saat: true
      });
    await kayitla(D, iid, bitenKayit(1));
    await D.page.clock.fastForward(16000);
    await D.page.waitForSelector('body.arsiv', { state: 'attached', timeout: 25000 });
    await dokun(D, '#anaGuz');
    await dokun(D, '#akDonus');
    await anaEkran(D);
    const DON = /^Güneşli → Çınarlı$/;
    await anaBekle(D, DON, /km/);
    satirSil(o, K);
    await donus(D);
    await okumalar(D);
    await D.page.waitForTimeout(1500);
    dogrula(
      DON.test((await anaHal(D)).ust) && ((await D.depoOku('it_s_G')) || {}).e.length === 4,
      'dönüş seçiliyken gidişin kaydı durmalı: ' + JSON.stringify(await anaHal(D))
    );
    await D.page.clock.fastForward(2.2 * SAAT);
    await donus(D);
    await okumalar(D);
    await anaBekle(D, YOK);
    dogrula(!(((await D.depoOku('it_s_G')) || {}).e || []).length, 'kayıt güzergahla birlikte kalkmalı');
    await o.kapat(D);
    adim('dönüşü açılmış intikalin gidiş kaydı üç saat durdu, sonra güzergahla birlikte kalktı');
  }

  // haritadan durak seçilirken gelen silme, seçim ve düzenleyici kapanınca uygulanır
  {
    const K = o.kurulumYeni(),
      iid = gKur(o, K, 2 * SAAT),
      E = await o.telefon('silyol-E', K, { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI });
    await iidBekle(E, iid);
    await duzenleyiciAc(E);
    await E.page.click('#dzHaritaB');
    await E.page.waitForSelector('#plBant.acik');
    satirSil(o, K);
    await donus(E);
    await okumalar(E);
    await E.page.waitForTimeout(1500);
    dogrula((await noktaSay(E)) === 4 && (await E.page.isVisible('#plBitir')), 'seçim sürerken güzergah kalkmamalı');
    const [x, y] = await haritaNoktasi(E);
    await E.page.touchscreen.tap(x, y);
    await E.page.waitForFunction(() => /1 eklendi/.test(document.getElementById('plBantT').textContent));
    const ts = await toastSay(E);
    await E.page.click('#plBitir');
    await pencereBekle(E, 'ovDz');
    dogrula((await E.page.$$('#dzListe .gzr-satir')).length === 5, 'eklenen durak listede olmalı');
    await E.page.click('#mKapatDz');
    await toastBekle(E, /^Güzergah başka telefonda silindi$/, ts);
    dogrula(YOK.test((await anaHal(E)).ust), 'pencere kapanınca silme uygulanmalı: ' + (await anaHal(E)).ust);
    await o.kapat(E);
    adim('haritadan durak seçilirken gelen silme, düzenleyici kapanınca uygulandı');
  }
}

/** Konvoy yoldayken sonraki intikalin planı silinir: yoldakine, izleyene ve biten intikale dokunulmaz. */
async function silPlan(o) {
  const K = o.kurulumYeni(),
    satir = () => gSatir(o.sunucu, K),
    [a, b] = [ORNEK_NOKTALAR[0], ORNEK_NOKTALAR[1]].map(p => [p[4], p[5]]),
    f = 20000 / mesafe(a, b),
    yer = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f],
    bugun = gKur(o, K, 3 * SAAT);
  const B = await o.telefon('silplan-B', K, { profil: KISILER.bolukKomutani, yetkili: true, konum: yer }),
    D = await o.telefon('silplan-D', K, { profil: KISILER.nisanci, konum: CIKIS_YERI });
  for (const t of [B, D]) await iidBekle(t, bugun);
  await cevrimdisi(D, true); // plan yapılıp silinirken bu telefonun çekimi yok
  await takipBaslat(B);
  await B.konumAyarla(yer[0], yer[1], { hiz: 15 });
  await bekle(async () => (await ilerleme(B)) > 15000, { zamanAsimi: 30000, aciklama: 'B ilerlemesi' });

  // yarınki plan yapılır: satır onu ve yoldakinin kaydını taşır
  const yoldaki = satir(),
    yarin = Date.now(),
    plan = {
      pv: yarin,
      pts: [...ORNEK_NOKTALAR.slice(0, 3), ['YBN', 'YÇN', 'Taşköprü', '', 40.6, 35.2, 0]],
      n: { iid: yarin, nv: yarin, oto: 2 },
      onc: { pv: yoldaki.pv, pts: yoldaki.pts, n: yoldaki.n }
    };
  gYaz(o.sunucu, K, satirSifrele(K, plan));
  let ts = await toastSay(B);
  await donus(B);
  await toastBekle(B, /^Yeni intikal hazır: yoldaki intikal bitince yüklenecek\.$/, ts);
  const C = await o.telefon('silplan-C', K, { profil: { ...KISILER.nisanci, adi: 'Orhan', soyadi: 'Tunç' }, konum: CIKIS_YERI });
  await iidBekle(C, yarin);
  await anaBekle(C, /^Çınarlı → Taşköprü$/, /km/);

  // plan silinir: yürüten telefonda bekleyen plan kalkar, yoldaki intikal bozulmaz, satır "o plan silindi" diye kalır
  satirSil(o, K);
  await donus(B);
  await bekle(async () => !(await B.depoOku('it_gzYeni')), { zamanAsimi: 20000, aciklama: 'silinen plan yürütende beklememeli' });
  const durum = async baslik => {
    const s = satir();
    dogrula(
      s.sil === 1 && s.n.iid === yarin && s.onc && s.onc.n.iid === bugun,
      baslik + ': ' + JSON.stringify([s.sil, s.n.iid - yarin, s.onc && s.onc.n.iid - bugun])
    );
    dogrula(
      (await B.depoOku('it_takip')) === 1 && adlar(await depoP(B))[3] === 'Güneşli' && (await ilerleme(B)) > 15000,
      'yoldaki bozulmamalı'
    );
  };
  await durum('satır planın silindiğini ve yoldakini birlikte taşımalı');
  await donus(C);
  await anaBekle(C, YOK);
  adim('konvoy yoldayken silinen plan bekleyenden ve öbür telefondan kalktı, yoldaki intikal sürdü');

  // yolda yapılan durak değişikliği satırda yoldakinin kaydına yazılır, silinen planı geri getirmez; çekimi yeni gelen telefon onu alır
  await duzenleyiciAc(B);
  await B.page.fill('#dzListe .gzr-ad[data-i="2"]', 'Yeşiltepe Doğu');
  await B.page.click('#dzKaydet');
  await onayYanit(B, true, /^İntikal sürüyor: güzergah değişsin mi\?$/);
  await bekle(() => satir().onc.pts[2][2] === 'Yeşiltepe Doğu', { zamanAsimi: 20000, aciklama: 'yolda değişen durak satıra yazılmalı' });
  await durum('durak değişince de satır silinmiş planınki kalmalı');
  await cevrimdisi(D, false);
  await donus(D);
  await okumalar(D);
  await bekle(async () => adlar(await depoP(D))[2] === 'Yeşiltepe Doğu', { zamanAsimi: 20000, aciklama: 'D yoldakinin son hâlini almalı' });
  dogrula(/→ Güneşli$/.test((await anaHal(D)).ust), 'yoldaki intikali bilen telefonda güzergah durmalı: ' + (await anaHal(D)).ust);
  for (const t of [C, B]) await donus(t);
  await C.page.waitForTimeout(1500);
  dogrula(
    YOK.test((await anaHal(C)).ust),
    'silinen plan geri gelmemeli: ' + JSON.stringify([await anaHal(C), satir().sil, satir().n.iid - yarin])
  );
  await durum('öbür telefonlar açılınca da');
  adim('yolda değişen durak yoldakinin kaydına yazıldı; çekimi sonradan gelen telefon son hâlini aldı');

  // komutan uygulamayı açar: silinen plan değil, yoldaki konvoy görünür
  const A = await o.telefon('silplan-A', K, { profil: KISILER.kurucu, kurucu: true, konum: null });
  await izliyorMu(A);
  await bekle(async () => (await ilerleme(A)) > 15000 && adlar(await depoP(A))[2] === 'Yeşiltepe Doğu', {
    zamanAsimi: 40000,
    aciklama: 'komutan yoldaki intikali kendi güzergahıyla görmeli'
  });
  adim('komutan telefonu açılınca yoldaki konvoyu güzergahıyla gösterdi');

  // yoldaki de durdurulup silinir: bütün telefonlardan kalkar, satırda ikisi de silinmiş yazar
  await takipDurdur(B);
  await anadanSil(B);
  await anaBekle(B, YOK);
  await bekle(() => satir().n.sid === bugun, { zamanAsimi: 20000, aciklama: 'satırda yoldaki intikalin de silindiği yazmalı' });
  dogrula(satir().sil === 1 && satir().n.iid === yarin, 'satırın kimliği sonraki planınki kalmalı');
  for (const t of [A, C, D]) {
    await donus(t);
    await okumalar(t);
  }
  for (const t of [A, C, D]) await anaBekle(t, YOK, null, 40000);
  for (const t of [B, A, C, D]) {
    await donus(t);
    await okumalar(t);
  }
  await B.page.waitForTimeout(2500);
  for (const t of [B, A, C, D]) dogrula(YOK.test((await anaHal(t)).ust), t.ad + ': silinen geri gelmemeli: ' + (await anaHal(t)).ust);
  for (const t of [B, A, C, D]) await o.kapat(t);
  adim('yoldaki intikal de silinince dört telefondan da kalktı');

  // yarınki plan silinince dört saat önce biten intikalin kaydı ve Planlar'daki kopyası durur
  const K2 = o.kurulumYeni(),
    biten = gKur(o, K2, 9 * SAAT),
    planSay = () => o.sunucu.satirlar(K2.kimlik.kanal, 'p').length,
    E = await o.telefon('silplan-E', K2, { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI, saat: true });
  await kayitla(E, biten, bitenKayit(4));
  await E.page.clock.fastForward(25000);
  await bekle(() => planSay() === 1, { zamanAsimi: 30000, aciklama: 'biten intikal kaydedilmeli' });
  satirSil(o, K2, { pts: plan.pts, n: plan.n });
  await donus(E);
  await okumalar(E);
  await E.page.waitForTimeout(1500);
  const h = await anaHal(E);
  dogrula(
    h.ust === 'İntikal tamamlandı' && AD.test(h.alt) && ((await E.depoOku('it_s_G')) || {}).e.length === 4 && planSay() === 1,
    'biten intikal durmalı: ' + JSON.stringify([h, planSay()])
  );
  dogrula(gSatir(o.sunucu, K2).sil === 1 && gSatir(o.sunucu, K2).n.iid === yarin, 'silinen plan geri yazılmamalı');
  await o.kapat(E);
  adim("biten intikalin kaydı ve Planlar'daki kopyası, sonraki plan silinince durdu");
}

/** Güzergahı silinen telefonda bütün menü, düğmeler ve sesli sorular hatasız çalışır; ekran, yeniden açılınca gelenle aynıdır. */
async function silBos(o) {
  const K = o.kurulumYeni(),
    iid = gKur(o, K, 5 * SAAT),
    an = Date.now(),
    mola = { k: 1, t: 'mx', ts: an - 1.2 * SAAT, ll: [39.68, 34.32], yer: 'Akpınar', ilce: 'Akpınar' },
    T = await o.telefon('silbos', K, {
      profil: KISILER.kurucu,
      kurucu: true,
      konum: CIKIS_YERI
    }),
    p = T.page,
    hata = nerede => dogrula(!T.hatalar().length, nerede + ': sayfa hatası: ' + T.hatalar().join(' | ').slice(0, 500));
  await kayitla(T, iid, yarimKayit(1, [mola]));
  await anaBekle(T, AD, /^Molada/);
  await anadanSil(T);
  await anaBekle(T, YOK);
  hata('silme');
  const hal = () =>
      p.evaluate(() => [
        document.body.className.split(/\s+/).sort().join(' '),
        document.getElementById('durum').textContent,
        ['ybKm', 'ybAd', 'ybSaat'].map(k => document.getElementById(k).textContent).join('|'),
        getComputedStyle(document.getElementById('hat')).visibility
      ]),
    silince = await hal();
  // konvoya araç katılınca ve izleme açılınca görünen bant: silinen güzergahın noktası kalmaz
  dogrula(silince[2] === 'Güzergah yok|Kurulunca burada görünür|' && silince[3] === 'hidden', 'üst bant: ' + silince.slice(2));
  /** Açılan her şeyi kapatır. */
  const kapat = () =>
    p.evaluate(async () => {
      for (let i = 0; i < 8; i++) {
        const u = [...document.querySelectorAll('.ov.open')].pop(),
          C = document.getElementById('cekmece');
        if (u && u.id === 'ovOnay') document.getElementById('onH').click();
        else if (u) pencereKapat(u.id);
        else if (C.classList.contains('acik')) document.getElementById('mKapat').click();
        else break;
        await new Promise(r => setTimeout(r, 60));
      }
      for (const k of ['ytKapat', 'tkKapat', 'plBitir', 'olcX']) {
        const e = document.getElementById(k);
        if (e && e.offsetParent) e.click();
      }
    });

  // "Tümü"ndeki bütün satırlar (sayfayı yenileyenler dışında)
  await dokun(T, '#anaMenu');
  await p.waitForSelector('#cekmece.acik');
  const satirlar = await p.evaluate(() =>
    [...document.querySelectorAll('#cekmece .satir[id]')]
      .filter(s => !s.hidden && !s.disabled && !s.classList.contains('menu-gizli'))
      .map(s => s.id)
      .filter(k => !['bGuncel', 'bKapali', 'bReset', 'bGG'].includes(k))
  );
  dogrula(satirlar.length > 25 && !satirlar.includes('bYonDegis'), 'menüdeki satırlar: ' + satirlar.join(' '));
  const acilan = {};
  for (const k of satirlar) {
    await p.evaluate(i => document.getElementById(i).click(), k);
    await p.waitForTimeout(180);
    acilan[k] = await p.evaluate(() => [...document.querySelectorAll('.ov.open')].map(x => x.id).join());
    hata('menü ' + k);
    await kapat();
  }
  for (const [k, ov] of [
    ['bDuzenle', 'ovPlan'],
    ['bKonak', 'ovKonak'],
    ['bRapor', 'ovRapor']
  ])
    dogrula(acilan[k].includes(ov), k + ' güzergahsız da ' + ov + ' açmalı: ' + acilan[k]);
  adim('güzergahsız telefonda menüdeki ' + satirlar.length + ' satır hatasız açıldı');

  // deneme kipi açılmaz, not ve ana düğmeler çalışır
  await p.evaluate(() => {
    const s = document.getElementById('simOn');
    s.checked = true;
    s.dispatchEvent(new Event('change'));
  });
  dogrula(!(await p.isChecked('#simOn')) && (await p.isDisabled('#sim')), 'güzergah yokken deneme kipi açılmamalı');
  for (const s of ['#bNot', '#bStart', '#yD', '#yG', '#tutamak', '#navHiz', '#akDonus', '#akEski']) {
    await p.evaluate(q => document.querySelector(q).click(), s);
    await p.waitForTimeout(180);
    hata(s);
    await kapat();
  }
  dogrula((await noktaSay(T)) === 0, 'güzergah boş kalmalı');
  // telefon yan çevrilip düzeltilir: önceki güzergahın şeridi yeniden ölçülmez
  for (const [width, height] of [
    [844, 390],
    [390, 844]
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(400);
    hata('yan çevirme');
  }

  // sesli sorular (yazılarak): yanıtlar güzergah yokmuş gibidir
  await p.evaluate(() => evHarita(0));
  await dokun(T, '#fAsist');
  await p.waitForSelector('#asPanel.open');
  for (const [soz, yanit] of [
    ['ne kadar kaldı', /Aktif bir intikal yok/],
    ['varış ne zaman', /Aktif bir intikal yok/],
    ['sıradaki nokta neresi', /Aktif bir intikal yok/],
    ['neredeyiz', /civarındasınız/],
    ['mola ver', /intikal takibinin açık olması gerekir/],
    ['molayı bitir', /molada değilsiniz/],
    ['hava nasıl', null],
    ['gece nerede kalacağız', /Aktif bir intikal yok|planlanmış/],
    ['konaklamayı kaldır', null],
    ['bilgi notunu oku', null],
    ['en yakın benzinlik', null],
    ['hız sınırı kaç', null],
    ['ileride radar var mı', null],
    ['noktayı geçtik', null],
    ['eski güzergahı sil', /Silinecek güzergah yok/]
  ]) {
    await p.fill('#asGirdi', soz);
    await p.press('#asGirdi', 'Enter');
    if (yanit)
      await bekle(async () => yanit.test((await p.textContent('#asPanel')).replace(/\s+/g, ' ')), {
        zamanAsimi: 6000,
        aciklama: '"' + soz + '" yanıtı'
      });
    else await p.waitForTimeout(500);
    hata('ses: ' + soz);
    await p.evaluate(() =>
      [...document.querySelectorAll('.ov.open')].forEach(x => {
        if (x.id === 'ovOnay') document.getElementById('onH').click();
        else if (x.id !== 'asPanel') pencereKapat(x.id);
      })
    );
  }
  await kapat();
  await T.git();
  await anaBekle(T, YOK);
  await p.waitForTimeout(2500);
  const acilinca = await hal();
  dogrula(
    JSON.stringify(acilinca) === JSON.stringify(silince),
    'silince kalan ekran, yeniden açılınca gelenle aynı olmalı: ' + JSON.stringify([silince, acilinca])
  );
  adim('sesli sorular ve düğmeler güzergahsız yanıtlandı; ekran yeniden açılınca aynı');

  // güzergahsız paylaşım: canlı konum, sonra konvoya katılan araç
  await menuSec(T, MENU.canliKonum);
  await anaBekle(T, /^Canlı konum açık$/);
  hata('canlı konum');
  await anaEkran(T);
  await dokun(T, '#anaYol');
  await onayYanit(T, true, /^Canlı konum durdurulsun mu\?$/);
  await anaBekle(T, YOK);
  await aracOlarakKatil(T, { plaka: '06 TNK 042' });
  await anaBekle(T, /^Konvoydasınız$/);
  const bant = (await p.innerText('#yolBant')).replace(/\s+/g, ' ').trim();
  dogrula(bant === 'Güzergah yok Kurulunca burada görünür', 'konvoya katılan araçta üst bant: ' + bant);
  hata('konvoydaki araç');
  await dokun(T, '#anaYol');
  await onayYanit(T, true, /^Konvoydan ayrılınsın mı\?$/);
  await anaBekle(T, YOK);
  await o.kapat(T);
  adim('güzergahsız canlı konum açılıp kapandı, araç konvoya katılıp ayrıldı');

  // gece: harita güzergah silinince de karanlık kalır (sunucunun saati de geceye alınır)
  const gece = new Date().setUTCHours(20, 0, 0, 0), // 23.00
    fark = gece - Date.now(),
    saati = o.sunucu._an,
    karanlik = t => t.page.waitForFunction(() => document.body.classList.contains('gg'), null, { timeout: 10000 });
  o.sunucu._an = () => saati.call(o.sunucu) + fark;
  try {
    const G = await o.telefon('silbos-gece', o.kurulumYeni(), {
      profil: KISILER.kurucu,
      kurucu: true,
      konum: CIKIS_YERI,
      saat: gece
    });
    await karanlik(G);
    await anadanSil(G);
    await anaBekle(G, YOK);
    await G.page.clock.fastForward(301000); // kural 5 dakikada bir çalışır
    await G.page.waitForTimeout(500);
    dogrula(await G.page.evaluate(() => document.body.classList.contains('gg')), 'gece haritası güzergah silinince parlamamalı');
    await G.git();
    await anaBekle(G, YOK);
    await karanlik(G);
    await o.kapat(G);
  } finally {
    o.sunucu._an = saati;
  }
  adim('gece haritası güzergahsız da karanlık');
}

/** Planlar'daki kendiliğinden kopya güzergahla birlikte silinir; elle kaydedilen durur. Hızlı konvoyun yerini aldığı eski güzergah kaydedilir. */
async function planKopya(o) {
  const kurucu = { profil: KISILER.kurucu, kurucu: true, konum: CIKIS_YERI },
    planlar = K => o.sunucu.satirlar(K.kimlik.kanal, 'p').map(s => satirCoz(K, s.veri)),
    planlarAc = async t => {
      await menuSec(t, MENU.guzergah);
      if (!(await t.page.locator('#ovPlan.open').count())) await t.page.click('#dzPlanB');
      await pencereBekle(t, 'ovPlan');
    };
  // [ad, kopya elle değiştirildi mi, silme başka telefondan mı]
  const kos = async ([ad, elle, uzaktan]) => {
    const K = o.kurulumYeni(),
      iid = gKur(o, K, 9 * SAAT),
      T = await o.telefon('plankopya-' + ad, K, { ...kurucu, saat: true }),
      p = T.page;
    await kayitla(T, iid, bitenKayit(4));
    await p.clock.fastForward(25000); // açılıştan 20 sn sonra kaydedilir (370)
    await bekle(() => planlar(K).length === 1 && planlar(K)[0].oto === 1, { zamanAsimi: 30000, aciklama: ad + ': kopya kaydedilmeli' });
    if (elle) {
      await planlarAc(T);
      await p.click('[data-is="plAcB"]');
      await p.waitForSelector('#plAd');
      await p.fill('#plAd', 'Haftalık ikmal');
      const ts = await toastSay(T);
      await p.click('[data-is="plKaydet"]');
      await toastBekle(T, /^Plan kaydedildi/, ts);
      await p.evaluate(() => pencereKapat('ovPlan'));
      await kapaliBekle(T, 'ovPlan');
    }
    if (uzaktan) {
      satirSil(o, K);
      await donus(T);
      await okumalar(T);
    } else {
      await dokun(T, '#anaGuz');
      await p.waitForSelector('#akSil', { state: 'visible' });
      await dokun(T, '#akSil');
      await pencereBekle(T, 'ovOnay');
      const soru = await p.textContent('#ovOnay');
      dogrula(/Planlar'daki kopyası da silinir/.test(soru) === !elle, ad + ': soru: ' + soru.replace(/\s+/g, ' '));
      await p.click('#onE');
    }
    await anaBekle(T, YOK);
    if (!elle) await bekle(() => !planlar(K).length, { zamanAsimi: 10000, aciklama: ad + ': kopya güzergahla birlikte silinmeli' });
    await p.waitForTimeout(1500);
    dogrula(
      planlar(K)
        .map(x => x.ad)
        .join() === (elle ? 'Haftalık ikmal' : ''),
      ad + ': kalan planlar: ' + planlar(K).map(x => x.ad)
    );
    await o.kapat(T);
  };
  const L = [
    ['burada', false, false],
    ['uzakta', false, true],
    ['buradaElle', true, false],
    ['uzaktaElle', true, true]
  ];
  for (let i = 0; i < L.length; i += 2) await Promise.all(L.slice(i, i + 2).map(kos));
  adim("güzergah silinince Planlar'daki kendiliğinden kopyası da silindi, adı değiştirilip kaydedilen plan durdu");

  // saati iki saat ileri telefonun kaydettiği plan da bir kez kaldırılınca geri gelmez
  {
    const K = o.kurulumYeni(),
      kanal = K.kimlik.kanal + 'psinamaileri',
      t = Date.now() + 2 * SAAT,
      n = ORNEK_NOKTALAR.slice(0, 3).map(x => ({ ad: x[2], ll: [x[4], x[5]], m: 0 })),
      kim = { ad: 'Tnk.Yzb. Kemal AYDIN', c: 'c1' };
    o.sunucu.tablo.konum.set(kanal, {
      kanal,
      veri: satirSifrele(K, { id: 'sinamaileri', ad: 'İkmal', n, a: [], t, s: 2, kim }),
      t: new Date().toISOString(),
      sil_h: 'baskasinin'
    });
    const C = await o.telefon('plankopya-C', K, { profil: KISILER.bolukKomutani, yetkili: true, konum: CIKIS_YERI }),
      kart = say =>
        C.page.waitForFunction(k => document.querySelectorAll('#plIc article.kart[data-id]').length === k, say, { timeout: 20000 });
    await planlarAc(C);
    await kart(1);
    await C.page.click('[data-is="plSilK"]');
    await onayYanit(C, true, /^Plan silinsin mi\?$/);
    await kart(0);
    await C.page.evaluate(() => pencereKapat('ovPlan'));
    await planlarAc(C);
    await C.page.waitForTimeout(1500);
    await kart(0);
    await o.kapat(C);
    adim('saati ileri telefonun planı kaldırılınca geri gelmedi');
  }

  // bir haftadır başlatılmayan güzergahın yerine hızlı konvoy kurulunca eskisi Planlar'a girer
  {
    const K = o.kurulumYeni();
    gKur(o, K, 8 * GUN);
    const H = await o.telefon('plankopya-H', K, kurucu),
      p = H.page;
    await anaBekle(H, /^Yeni intikale hazır$/, /^Başlanmayan: Çınarlı → Güneşli$/);
    await hizliKonvoyAc(H, { varis: 'Yeşiltepe' });
    await H.yenilenmeBekle(() => p.click('#ytGit'));
    await p.waitForSelector('#ovHizliOk.open', { timeout: 25000 });
    dogrula(
      planlar(K)
        .map(x => x.ad + '/' + x.oto)
        .join()
        .startsWith('Çınarlı → Güneşli') && planlar(K)[0].oto === 1,
      'eski güzergah kaydedilmeli: ' + JSON.stringify(planlar(K).map(x => [x.ad, x.oto]))
    );
    await p.evaluate(() => pencereKapat('ovHizliOk'));
    await takipDurdur(H);
    await o.kapat(H);
    adim("hızlı konvoyun yerini aldığı eski güzergah Planlar'a girdi");
  }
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
  otuz: { aciklama: '30 duraklı güzergah: hız ve uzun liste', kos: otuz },
  sil: { aciklama: 'güzergahı silme: bütün telefonlar, yeniden açılış, çekimsiz, yolda (v266)', kos: silme },
  eski: { aciklama: 'eski güzergah ana ekrandan kendiliğinden kalkar; biten intikali silme (v266)', kos: eski },
  silsoru: { aciklama: 'silme onaylanınca satırda başka intikal çıkarsa o silinmez (v266)', kos: silmeSorusu },
  eskidiger: { aciklama: 'eski güzergah: izlenen, başka telefonun bitirdiği, dönüşü açılan (v266)', kos: eskiDiger },
  izlekal: { aciklama: 'izlemesi açık kalmış ya da konvoya katılıp ayrılan telefonda eski güzergah (v266)', kos: izleKal },
  silyol: { aciklama: 'silme, yola çıkarken, dönüş seçiliyken, haritadan durak seçilirken gelir (v266)', kos: silYol },
  silplan: { aciklama: 'konvoy yoldayken sonraki plan silinir: yoldaki ve biten intikal durur (v266)', kos: silPlan },
  silbos: { aciklama: 'güzergahı silinen telefonda bütün menü, düğmeler ve sesli sorular (v266)', kos: silBos },
  plansil: { aciklama: 'planları silme: eski güzergahlar, çekimsiz, başkasınınki, geri gelmeme (v266)', kos: plansil },
  plankopya: { aciklama: "Planlar'daki kopya: güzergahla gider, elle kaydedilen durur; hızlı konvoy (v266)", kos: planKopya }
};

async function main() {
  const secilen = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const adlar_ = secilen.length ? secilen : Object.keys(BOLUMLER);
  for (const a of adlar_) if (!BOLUMLER[a]) throw new Error('bilinmeyen bölüm: ' + a + ' (' + Object.keys(BOLUMLER).join(' | ') + ')');
  fs.mkdirSync(CIKTI, { recursive: true });
  for (const f of fs.readdirSync(CIKTI)) if (f.startsWith('HATA-')) fs.rmSync(path.join(CIKTI, f), { force: true });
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
