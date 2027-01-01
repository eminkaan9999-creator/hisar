// konvoy alanı sınaması (sahte sunucu, birden çok telefon):
//   hiznot   bilgi notu metni v220 ile bayt bayt aynı (sabit örnek kayıtlar + v220 işlevleri)
//   durum    konvoy durumu ve hız ihlalleri pencerelerinin hata / yükleniyor / boş durumları; kayıt yokken tekrar oynatma
//   hizli    hızlı konvoy: varış araması, haritadan seçim bandı (geri tuşu), konum bekleniyor / alınamadı / sonradan gelir, ara durak,
//            araç satırı, başlat, izleme ve araç davet linkleri (yol seçimi: gidilen-yol.mjs yolsec)
//   arac     ikinci telefon davet linkiyle araç olarak katılır (araç tipi seçici, hata), araç bilgisini düzenler; ana araçta
//            konvoy özeti, harita işareti, araç ayrıntısı, durum sorma
//   kd       konvoy durumu: 4 araç (biri geride, biri önde ve aralık açık, biri 11 dk'dır sessiz); uyarı şeridi; yalnız değişen
//            satırın yeniden yazılması
//   ihlal    geçerli sınır kuralı (konvoy sınırı ile yolun yasal sınırının küçüğü); hız sınırını aşan sürücü: uyarı, kayıt,
//            çekimsizken telefonda bekleme, çekim gelince gönderim, komutana bildirim; komutan listesi, ayrıntı, bilgi notu
//            (v220 ile bayt bayt), sınır ayarı ve kaydı tek tek silme
//   rota     rota dışı eşiğini ayarla; intikal hareket etmeden sapma iletisiz kalır; ana araç çıkışı geçince güzergahtan
//            sap → uyarı iletisi, ana araçta "rota dışında"; geri dönüş iletisi
//   duz      yol servisine ulaşamayan (güzergahı düz çizgi) araç telefonu sapınca "ROTA DIŞI" iletisi göndermez
//   yetkisiz yetkisiz hesap ve sürücü hız ihlallerini göremez
//   toplu    hız ihlallerini toplu silme (yalnız komutan): hepsi seçili gelir, işareti kaldırılan kalır, çekim kesilince ne kaldığı
//            yazılır, 100'den fazla kayıt da biter; sınır ayarı ve mesajlar durur; onay yetkilisi ancak sunucu izin verirse siler
//   tekrar   biten intikali tekrar oynat: oynat/duraklat, hız, sarma; kare döngüsü yalnız oynarken; Android geri tuşu kapatır
//   ayril    araç çekimsizken konvoydan ayrılır: "ayrıldı" satırı bağlantı gelince yazılır, ana araç onu listeden çıkarır
//   plan     plandan başlat (süren intikal varken uyarı; onay → yenileme → "Konvoy başladı")
//
//   node sinama/akis/konvoy.mjs                  → bütün bölümler (390x844)
//   node sinama/akis/konvoy.mjs hiznot,ihlal     → yalnız verilenler (gereken önceki bölümler de koşar)
//   --en=360x640                                 → telefon ekranı
//   --ekran=<klasör>                             → her durumun ekran görüntüsü: <ekran>-<durum>-<genişlik>.png
//   --v220=<v220 index.html>                     → bilgi notu işlevlerini v220 derlemesinden yeniden çıkarıp sabit kaynakla karşılaştırır
import fs from 'node:fs';
import path from 'node:path';
import { createCipheriv, randomBytes } from 'node:crypto';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  menuSec,
  MENU,
  KISILER,
  bekle,
  dogrula,
  satirCoz,
  pencereKapat,
  anaEkran,
  intikalDurdur,
  konumYurut,
  mesafe,
  gorunenAd,
  istekOzeti,
  panelAc
} from '../dunya.mjs';
import {
  KONVOY,
  aracPenceresiAc,
  aracOlarakKatil,
  konvoyDurumuAc,
  konvoydaAracBekle,
  sakin,
  evet,
  geri,
  toastBekle,
  metin,
  metinL,
  planlarAc,
  yerSec,
  hizliYollar,
  hizliArac,
  kareSay,
  tasmaYok,
  v220Cikar,
  HZNOT_ADLARI,
  aracDiger
} from './konvoy-yardimci.mjs';
import { V220_KAYNAK, KAYITLAR, BEKLENEN } from './konvoy-hiznot.mjs';

const arg = process.argv.slice(2);
const sec = (ad, varsay) => (arg.find(a => a.startsWith('--' + ad + '=')) || '').split('=').slice(1).join('=') || varsay;
const [EN, BOY] = sec('en', '390x844').split('x').map(Number);
const EKRAN = sec('ekran', ''),
  V220 = sec('v220', '');
const SIRA = ['hiznot', 'durum', 'hizli', 'arac', 'kd', 'ihlal', 'rota', 'duz', 'yetkisiz', 'tekrar', 'ayril', 'plan', 'toplu'];
// bölümün kullandığı önceki bölümler (telefonlar ve kurulan konvoy)
const GEREK = {
  hizli: ['durum'],
  arac: ['hizli'],
  kd: ['arac'],
  ihlal: ['arac'],
  rota: ['arac'],
  duz: ['rota'],
  yetkisiz: ['kd'],
  tekrar: ['kd'],
  ayril: ['kd'],
  plan: ['hizli']
};
const istenen = (arg.find(a => !a.startsWith('--')) || SIRA.join(',')).split(',');
const BOLUM = new Set();
const ekle = b => {
  if (!SIRA.includes(b)) throw new Error('bilinmeyen bölüm: ' + b + ' (' + SIRA.join(' ') + ')');
  (GEREK[b] || []).forEach(ekle);
  BOLUM.add(b);
};
istenen.forEach(ekle);
if (EKRAN) fs.mkdirSync(EKRAN, { recursive: true });
const yaz = m => console.log(m);

// ── güzergah (kurulumun ilk iki noktası; hızlı konvoy Çınarlı → Akpınar (ara durak) → Yeşiltepe kurulur) ──
const CINARLI = [39.7079, 34.4588],
  AKPINAR = [39.6452, 34.1576];
// Çınarlı → Akpınar doğrusunda, Çınarlı'dan `m` metre ötedeki nokta (sahte yol servisi düz çizgi verir)
const yolda = m => {
  const o = m / mesafe(CINARLI, AKPINAR);
  return [+(CINARLI[0] + (AKPINAR[0] - CINARLI[0]) * o).toFixed(6), +(CINARLI[1] + (AKPINAR[1] - CINARLI[1]) * o).toFixed(6)];
};
// noktanın `m` metre kuzeyi (güzergah batı-güneybatıya gider: kuzey yaklaşık diktir)
const kuzeye = (ll, m) => [+(ll[0] + m / 111320).toFixed(6), ll[1]];
const PLAKA_B = '06 TNK 042',
  PLAKA_C = '06 KRP 118',
  PLAKA_D = '06 MHB 117 MUHABERE KOMUTA ARACI YEDEK 2',
  PLAKA_E = '06 BLK 031',
  KOM_B = 'Ütğm. Selim KAYA',
  TEL_B = '0532 111 22 33',
  KOM_C = 'Ütğm. Abdurrahman Kemalettin KARAOSMANOĞLU',
  KONVOY_ADI = 'Çınarlı → Yeşiltepe';

// ── yardımcılar ──
// --ekran verildiyse o anki ekranı kaydeder: <ekran>-<durum>-<genişlik>.png
async function ekran(t, ad) {
  if (!EKRAN) return;
  await kutuKapat(t);
  await sakin(t);
  await t.page.screenshot({ path: path.join(EKRAN, ad + '-' + EN + '.png') });
}
// Komutan mesajı kutusu (#msjKutu, mesaj alanı; güncel mesaj alanında araçtaki telefona gelen komutan mesajı her
// pencerenin üstünde açılır). Sürücü "Sonra"ya basar (o düğmenin olmadığı eski kutuda "Anlaşıldı"): sınama bir yere
// dokunmadan önce kutu görünürse kapatılır (Playwright locator handler); ekran görüntüsünden önce de kapatılır. Kaç kez
// kapatıldığı sonda yazılır.
const KUTU = {};
const kutuDugme = () => {
  const L = [...document.querySelectorAll('#msjKutu button')];
  (L.find(b => b.textContent.trim() === 'Sonra') || document.getElementById('msjTamam')).click();
};
async function kutuIzle(t) {
  await t.page.addLocatorHandler(t.page.locator('#msjKutu.open'), () => kutuKapat(t));
}
// v220'nin notundaki harita firması bağlantısı v276'dan beri koordinatlardır; izi olmayan kayıtta madde yazılmaz
const izKoordinat = not =>
  not
    .replace(/\n\d+\. Konum izi: https:\/\/www\.google\.com\/maps\/dir\/(?=\n)/, '')
    .replace(/https:\/\/www\.google\.com\/maps\/dir\/(\S+)/, (_, y) => y.split('/').join(' → '));
// Açılan pencerenin ilk anındaki dokunuş sayılmaz (js/005 DOKUN), arka arkaya gelen mesajda kutu yeniden açılır: kapanana dek basılır
async function kutuKapat(t) {
  for (let i = 0; i < 20 && (await t.page.locator('#msjKutu.open').count()); i++) {
    if (!i) KUTU[t.ad] = (KUTU[t.ad] || 0) + 1;
    await t.page.evaluate(kutuDugme);
    await new Promise(r => setTimeout(r, 250));
  }
}
// Telefonda çıkan bildirimleri (toast) sırayla kaydeder: saat ileri sarılırken birkaç saniyelik bildirim kaçmasın
const toastKaydet = t =>
  t.page.evaluate(() => {
    if (window.__toastlar) return;
    const L = (window.__toastlar = []),
      e = document.getElementById('toast');
    new MutationObserver(() => {
      const m = e.textContent.trim();
      if (m && L[L.length - 1] !== m) L.push(m);
    }).observe(e, { childList: true, characterData: true, subtree: true });
  });
// Kaydedilen bildirimlerden biri kalıba uyuyor mu
const toastGeldi = (t, re) => t.page.evaluate(k => (window.__toastlar || []).some(m => new RegExp(k).test(m)), re.source);
// Ana ekrandaki öğeyi (araç kartı, konvoy özeti) panelde baştan görünür kılar (ekran görüntüsü için): yalnız içinde
// bulunduğu kayan kap kaydırılır, sayfanın kendisi değil
const panelGoster = (t, sec) =>
  t.page.locator(sec).evaluate(e => {
    let k = e.parentElement;
    while (k && k !== document.body && !/(auto|scroll)/.test(getComputedStyle(k).overflowY)) k = k.parentElement;
    if (k && k !== document.body) k.scrollTop += e.getBoundingClientRect().top - k.getBoundingClientRect().top;
  });
const kartGoster = t => panelGoster(t, '#arcKart');
// Onay kutusunun "evet" düğmesi: çekirdeğin onay()'ı seçenekleri (üçüncü değişken) destekliyorsa düğmenin adı ve rengi
// soruya göre olmalı; desteklemeyen derlemede düğme "Evet" kalır ve sınanmaz. Sınandıysa true
async function onayDugmesi(t, ad, tehlike) {
  const d = await t.page.evaluate(() => {
    const e = document.getElementById('onE');
    return { destek: onay.length >= 3, ad: e.textContent.trim(), tehlike: e.classList.contains('tehlike') };
  });
  if (d.destek) dogrula(d.ad === ad && d.tehlike === tehlike, t.ad + ': onay düğmesi ' + JSON.stringify(d));
  return d.destek;
}
const ONAY_ADI = {};
// Kişi başına tek hesap
const HESAP = new Map();
const hesapAl = (dunya, profil, ek = {}) => {
  if (!HESAP.has(profil))
    HESAP.set(profil, hazirHesap(dunya.sunucu, dunya.kurulum, { profil, kurucu: !!ek.kurucu, yetkili: !!ek.yetkili }));
  return HESAP.get(profil);
};
const OLAY = [];
const TELEFONLAR = [];
// Telefonu bu sınamanın ekran ölçüsüyle kurar (açmadan): saat (ms) verilirse sayfa saati gerçek saatten o kadar kaydırılır
// ve sınamada ileri sarılabilir (Playwright saati); konum null → konum henüz yok
async function telefonKur(dunya, tarayici, ad, profil, ek = {}) {
  const s = { url: dunya.url, ad, hesap: hesapAl(dunya, profil, ek), baglam: { viewport: { width: EN, height: BOY } }, ac: false };
  if (ek.kurulum) s.kurulum = dunya.kurulum;
  if (ek.yerel) Object.assign(s, { kurulum: dunya.kurulum, kurulumYolu: 'yerel' }); // kurulu telefon: davet adresi (anahtarsız) onda açılır
  if (ek.konum !== undefined) s.konum = ek.konum;
  if (ek.depo) s.depo = ek.depo;
  if (ek.dis) s.dis = ek.dis;
  const t = await telefonAc(tarayici, dunya.sunucu, s);
  if (ek.saat != null) await t.context.clock.install({ time: Date.now() + ek.saat });
  await kutuIzle(t);
  t.page.on('crash', () => OLAY.push(ad + ': sayfa çöktü'));
  t.page.on('framenavigated', f => f === t.page.mainFrame() && OLAY.push(ad + ': ' + f.url().slice(0, 90)));
  TELEFONLAR.push(t);
  return t;
}
// Kanaldaki şifreli satır (çözülmüş) ya da null
const coz = (dunya, ek) => {
  const s = dunya.sunucu.satir(dunya.kanal, ek);
  try {
    return s ? satirCoz(dunya.kurulum, s.veri) : null;
  } catch (_) {
    return null;
  }
};
// Kanaldaki grup iletilerinden metni kalıba uyan ilki (özel iletiler grup anahtarıyla çözülmez, atlanır)
const ileti = (dunya, re) => {
  for (const s of dunya.sunucu.satirlar(dunya.kanal, 'c')) {
    try {
      const o = satirCoz(dunya.kurulum, s.veri);
      if (re.test(o.txt || '')) return o;
    } catch (_) {}
  }
  return null;
};
// Hız ihlali kayıtları (h<kimlik>; sınır ayarı satırı hariç)
const ihlaller = dunya =>
  dunya.sunucu
    .satirlar(dunya.kanal, 'h')
    .map(s => {
      try {
        return satirCoz(dunya.kurulum, s.veri);
      } catch (_) {
        return null;
      }
    })
    .filter(o => o && o.id && Array.isArray(o.P));
// İki metnin ilk ayrıldığı yer (hata iletisi için)
const fark = (a, b) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return (
    'ilk fark ' +
    i +
    '. karakterde: …' +
    JSON.stringify(a.slice(Math.max(0, i - 30), i + 40)) +
    ' ≠ …' +
    JSON.stringify(b.slice(Math.max(0, i - 30), i + 40))
  );
};
// Sayfada (aynı saat diliminde) v220 işlevleriyle bilgi notu üretir
const v220Not = (t, kayit) =>
  t.page.evaluate(({ kaynak, k }) => new Function('k', kaynak + '\nreturn hzNot(k);')(k), { kaynak: V220_KAYNAK, k: kayit });
// Menü düğmesi bu telefonda gizli mi
const gizliMi = (t, id) => t.page.locator('#' + id).evaluate(e => e.hidden || !!e.closest('[hidden]'));
// Hızlı konvoyda hareket izni beklenmez: araca katılınca izin formu da açılmaz (v259; form 0,9 sn sonra açılıyordu)
async function gorevAcilmaz(t) {
  await new Promise(r => setTimeout(r, 1500));
  dogrula(!(await t.page.locator('#ovGorev.open').count()), 'hızlı konvoyda hareket izni formu açılmamalı');
}

// Sayfa isteklerinden konvoy (v*) ve hız ihlali (h*) okumalarını bozmak için: '' olağan, 'hata' 503, 'gecikme' 3 sn sonra olağan
const ARIZA = { v: '', h: '' };
async function okumaArizasiKur(t) {
  await t.page.route(
    u => /\/intikal\/api\/konum\?select=veri,t&kanal=like\.[0-9a-f]{24}(?:dn)?[vh]\*/.test(u.href),
    async r => {
      const tur = /[0-9a-f]{24}(?:dn)?v\*/.test(r.request().url()) ? 'v' : 'h';
      if (ARIZA[tur] === 'hata')
        return r.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"sınama: geçici hata"}' });
      if (ARIZA[tur] === 'gecikme') await new Promise(z => setTimeout(z, 3000));
      return r.fallback();
    }
  );
}

// Telefonun çekimini keser ya da geri verir. Playwright'ın çevrimdışı kipi tarayıcıya "çevrimdışı" dedirtir
// (navigator.onLine, offline/online olayları) ama yönlendirilen istekleri durdurmaz; bu yüzden çekim yokken sayfanın dış
// istekleri (sahte sunucu dâhil) ayrıca bağlantı hatasıyla düşürülür.
const CEKIMSIZ = new Set();
async function cekim(t, var_) {
  if (!t._cekimRota) {
    t._cekimRota = true;
    await t.page.route(
      u => CEKIMSIZ.has(t.ad) && !/^(127\.0\.0\.1|localhost)$/.test(u.hostname),
      r => r.abort('internetdisconnected')
    );
  }
  if (var_) {
    CEKIMSIZ.delete(t.ad);
    await t.context.setOffline(false);
  } else {
    CEKIMSIZ.add(t.ad);
    await t.context.setOffline(true);
  }
}

// ─────────────────────────────── bölümler ───────────────────────────────
const T = {};

// ── 1) Bilgi notu: aynı kayıttan v220 ile bayt bayt aynı metin ──
async function hiznotBolumu() {
  const A = T.A;
  if (V220) {
    const k = v220Cikar(fs.readFileSync(V220, 'utf8'), HZNOT_ADLARI);
    dogrula(k === V220_KAYNAK, 'v220 derlemesinden çıkarılan bilgi notu işlevleri sınamadaki sabit kaynakla aynı değil');
  }
  const r = await A.page.evaluate(
    ({ kaynak, kayitlar }) => {
      const kopya = k => JSON.parse(JSON.stringify(k));
      const eski = new Function('kayitlar', 'kopya', kaynak + '\nreturn kayitlar.map(k => hzNot(kopya(k)));')(kayitlar, kopya);
      return { eski, yeni: kayitlar.map(k => hzNot(kopya(k))), tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
    },
    { kaynak: V220_KAYNAK, kayitlar: KAYITLAR }
  );
  dogrula(r.tz === 'Europe/Istanbul', 'telefonun saat dilimi: ' + r.tz);
  dogrula(KAYITLAR.length === 5 && BEKLENEN.length === 5, 'örnek kayıt sayısı');
  KAYITLAR.forEach((_, i) => {
    dogrula(
      Buffer.from(r.eski[i], 'utf8').equals(Buffer.from(BEKLENEN[i], 'utf8')),
      'v220 kaynağı beklenen metni vermedi (kayıt ' + (i + 1) + '): ' + fark(r.eski[i], BEKLENEN[i])
    );
    // tek ayrık (v248): uyarı verilmeden açılan kayıtta (uy: []) "uyarı verildi" yazılmaz, sonraki maddeler bir eksilir
    // ikinci ayrık (v259): günlerdir ölçümü gelmeyen açık kayıt "sürüyor" sayılmaz (telefonun uygulaması kapanmıştır)
    let bek = izKoordinat(BEKLENEN[i].replace(' · DEVAM EDİYOR', ''));
    if (Array.isArray(KAYITLAR[i].uy) && !KAYITLAR[i].uy.length) {
      const no = +/\n(\d+)\. Sürücüye sesli uyarı verildi\./.exec(bek)[1];
      bek = bek
        .replace(/\n\d+\. Sürücüye sesli uyarı verildi\./, '')
        .replace(/(^|\n)(\d+)\. /g, (m, b, n) => (+n > no ? b + (n - 1) + '. ' : m));
    }
    dogrula(
      Buffer.from(r.yeni[i], 'utf8').equals(Buffer.from(bek, 'utf8')),
      'bilgi notu v220 ile bayt bayt aynı değil (kayıt ' + (i + 1) + '): ' + fark(r.yeni[i], bek)
    );
  });
}

// ── 2) Konvoy durumu ve hız ihlalleri: hata → yükleniyor → boş ──
async function durumBolumu(dunya) {
  const A = T.A;
  // konvoy durumu (A henüz intikal yürütmüyor, araç yok)
  await menuSec(A, MENU.konvoyDurumu);
  await A.page.waitForSelector('#ovKd.open');
  await A.page.waitForSelector('#kdIc [data-is="yenile"]', { timeout: 20000 });
  dogrula(/Araç listesi alınamadı/.test(await metin(A, '#kdIc')), 'konvoy durumu hata durumu');
  await ekran(A, 'kd-hata');
  ARIZA.v = 'gecikme';
  await A.page.click('#kdIc [data-is="yenile"]');
  await A.page.waitForSelector('#kdIc .donen');
  dogrula(/Araçlar yükleniyor/.test(await metin(A, '#kdIc')), 'konvoy durumu yükleniyor');
  await ekran(A, 'kd-yukleniyor');
  await A.page.waitForSelector('#kdIc [data-is="davet"]', { timeout: 15000 });
  dogrula(/Şu an konum gönderen araç yok/.test(await metin(A, '#kdIc')), 'konvoy durumu boş durumu');
  await ekran(A, 'kd-bos');
  // boş durumdaki davet düğmesi araç davet linkini paylaşır; linkte birliğin anahtarı yoktur (v272)
  await A.page.click('#kdIc [data-is="davet"]');
  const davet = await bekle(() => A.paylasilanLink(), { aciklama: 'boş konvoy durumundan davet linki paylaşılmadı' });
  dogrula(davet === dunya.url + '#arac', 'davet linki: ' + davet);
  ARIZA.v = '';
  await pencereKapat(A, 'ovKd');
  // hız ihlalleri (kurucu)
  dogrula(!(await gizliMi(A, MENU.hizIhlalleri)), 'kurucu "Hız ihlalleri"ni görmeli');
  await menuSec(A, MENU.hizIhlalleri);
  await A.page.waitForSelector('#ovHz.open');
  await A.page.waitForSelector('#hzListe [data-is="yenile"]', { timeout: 20000 });
  dogrula(/Kayıtlar alınamadı/.test(await metin(A, '#hzListe')), 'hız ihlalleri hata durumu');
  dogrula(/Azami hız 80 km\/sa/.test(await metin(A, '#hzAyar')), 'azami hız 80 görünmeli: ' + (await metin(A, '#hzAyar')));
  await ekran(A, 'hz-hata');
  ARIZA.h = 'gecikme';
  await A.page.click('#hzListe [data-is="yenile"]');
  await A.page.waitForSelector('#hzListe .donen');
  await ekran(A, 'hz-yukleniyor');
  await A.page.waitForFunction(() => /Kayıtlı hız ihlali yok/.test(document.getElementById('hzListe').textContent), null, {
    timeout: 15000
  });
  await ekran(A, 'hz-bos');
  ARIZA.h = '';
  await pencereKapat(A, 'ovHz');
  // tekrar oynat: iz ve geçiş kaydı yokken açılmaz, bildirim çıkar
  await menuSec(A, 'bTk');
  await toastBekle(A, /Oynatılacak kayıt yok/);
  await ekran(A, 'tekrar-kayit-yok');
  await bekle(async () => !(await A.toast()), { zamanAsimi: 10000, aciklama: 'A: bildirim kapanmalı' }); // sonraki görüntüyü örtmesin
  dogrula(!(await A.page.evaluate(() => document.body.classList.contains('tkAcik'))), 'kayıt yokken oynatma açılmamalı');
}

// ── 3) Hızlı konvoy ──
async function hizliBolumu(dunya) {
  const A = T.A,
    p = A.page,
    H = KONVOY.hizli,
    { sunucu, kanal } = dunya;
  sunucu.dis.yerler.push({ ad: 'Akpınar', il: 'Karasu', ilce: 'Akpınar', tur: 'town', ll: AKPINAR });
  // ekran varış aramasıyla açılır: çıkış hep bulunulan yerdir ("Konumunuz" satırı yok), yer haritadan da seçilir
  await menuSec(A, MENU.hizliKonvoy);
  await p.waitForSelector(H.ekran);
  await p.waitForSelector('#ovAra.open');
  dogrula((await metin(A, '#araBaslik')) === 'Varış noktası', 'arama varışı sormalı: ' + (await metin(A, '#araBaslik')));
  await p.waitForFunction(() => /Haritadan seç/.test(document.getElementById('mAraSon').textContent));
  dogrula(!/Konumunuz/.test(await metin(A, '#mAraSon')), 'varışa "Konumunuz" önerilmemeli');
  await ekran(A, 'hizli-varis');
  // vazgeçilince ekran durur; ana düğme varışı seçtirir, kaydedilecek bir şey yoktur
  await geri(A);
  await p.waitForSelector('#ovAra:not(.open)', { state: 'attached' });
  dogrula((await metin(A, H.basla)) === 'Varış yerini seç', 'varış yokken ana düğme: ' + (await metin(A, H.basla)));
  dogrula(await p.locator(H.kaydet).isDisabled(), 'varış yokken "Kaydet" kapalı olmalı');
  await ekran(A, 'hizli-bos');
  // varışı haritadan seç: harita boş durur, üstte yönerge bandı (ortak .bant); Android geri tuşu aramaya döndürür
  const haritadan = async () => {
    await p.locator('#mAraSon .satir', { hasText: 'Haritadan seç' }).click();
    await p.waitForSelector(H.bant + '.bant.acik');
  };
  await p.click(H.basla);
  await p.waitForSelector('#ovAra.open');
  await haritadan();
  const kalan = await p.evaluate(() =>
    ['panel', 'hrtCubuk', 'altNav', 'fAsist', 'yolBant', 'ytUst', 'ytAlt'].filter(i => document.getElementById(i).getClientRects().length)
  );
  dogrula(!kalan.length, 'haritadan seçerken harita boş durmalı: ' + kalan.join(', '));
  dogrula(/varış noktası/.test(await metin(A, H.bant)), 'bant metni');
  await ekran(A, 'hizli-harita-bant');
  await geri(A);
  await p.waitForSelector('#ovAra.open');
  dogrula(await p.locator(H.bant).isHidden(), 'geri tuşundan sonra bant kapanmalı');
  // haritaya dokununca o yer varış olur. Konum henüz yok: bekleniyor, 12 sn sonra alınamadı
  await haritadan();
  const k = await p.locator('#map').boundingBox();
  await p.mouse.click(k.x + k.width / 2, k.y + k.height * 0.6);
  await p.waitForSelector(H.ekran, { timeout: 15000 });
  dogrula(await p.locator(H.bant).isHidden(), 'seçimden sonra bant kapanmalı');
  dogrula((await p.$$eval(H.noktalar, L => L.map(x => x.textContent)))[1], 'haritadan seçilen yerin adı yazmalı');
  await p.waitForFunction(() => /Konumunuz alınıyor/.test(document.getElementById('ytOzet').textContent));
  await ekran(A, 'hizli-konum-bekliyor');
  await p.waitForFunction(() => /Konumunuz alınamadı/.test(document.getElementById('ytOzet').textContent), null, { timeout: 20000 });
  await ekran(A, 'hizli-konum-yok');
  // konum gelince yol kendiliğinden hesaplanır, çıkışın adı yazar (güzergahın ilk noktası)
  await A.konumAyarla(CINARLI[0], CINARLI[1]);
  await p.waitForSelector(H.yol, { timeout: 20000 });
  await p.waitForFunction(s => document.querySelector(s).textContent === 'Konumunuz · Çınarlı', H.cikis, { timeout: 15000 });
  // varış satırına dokununca yeniden aranır
  await p.click('#ytNok [data-is="sec"][data-no="1"]');
  await p.waitForSelector('#ovAra.open');
  await p.fill('#mAra', 'Yeşiltepe');
  await p.locator('#mAraSon [data-is="sec"]', { hasText: 'Yeşiltepe' }).first().waitFor({ timeout: 15000 });
  await ekran(A, 'hizli-arama');
  await yerSec(A, 'Yeşiltepe');
  await p.waitForFunction(s => /Yeşiltepe/.test([...document.querySelectorAll(s)].pop().textContent), H.noktalar);
  // ara durak; "✕" kaldırır
  for (const son of [false, true]) {
    await p.click(H.durakEkle);
    await yerSec(A, 'Akpınar');
    await p.waitForFunction(s => [...document.querySelectorAll(s)].map(x => x.textContent)[1] === 'Akpınar', H.noktalar);
    if (son) break;
    await p.click(H.durakSil);
    await p.waitForFunction(s => document.querySelectorAll(s).length === 2, H.noktalar);
  }
  await hizliYollar(A);
  await hizliArac(A, { tip: 'Transit', plaka: '06 abc 123', personel: '12' });
  dogrula((await metin(A, '#ytAracAlt')) === 'Transit · 06 ABC 123 · 12 personel', 'araç satırı: ' + (await metin(A, '#ytAracAlt')));
  await ekran(A, 'hizli-dolu');
  await tasmaYok(A, '#ytAlt', 'hızlı konvoyun alt parçası');
  await tasmaYok(A, '#ytUst', 'hızlı konvoyun noktaları');
  // başlat: önceki güzergah plana saklanır, yeni güzergah yayılır, sayfa yenilenir, takip başlar. İntikalin kimliği (kuruluş anı, 150 gzSurum)
  // 15 dakika öncesidir: kd bölümündeki 11 dakikadır susan araç önceki intikalden kalmış sayılmasın
  await p.evaluate(() => {
    const simdi = Date.now;
    Date.now = () => simdi.call(Date) - (/gzSurum/.test(new Error().stack) ? 15 * 60000 : 0);
  });
  await A.yenilenmeBekle(() => p.click(H.basla));
  await p.waitForSelector(H.tamam + '.open', { timeout: 25000 });
  dogrula((await metin(A, H.tamamAlt)).includes(KONVOY_ADI), '"Konvoy başladı" penceresinde konvoy adı');
  await ekran(A, 'hizli-tamam');
  await tasmaYok(A, '#ovHizliOk .sheet', '"Konvoy başladı" penceresi');
  const g = coz(dunya, 'g');
  dogrula(
    g && g.pts.length === 3 && g.pts[1][2] === 'Akpınar' && g.pts[2][2] === 'Yeşiltepe' && mesafe([g.pts[0][4], g.pts[0][5]], CINARLI) < 30,
    'yayılan güzergah: ' + JSON.stringify(g && g.pts)
  );
  await sunucu.bekle(() => ileti(dunya, /^⚡ HIZLI KONVOY başladı: Çınarlı → Yeşiltepe · 06 ABC 123$/), {
    aciklama: '"hızlı konvoy başladı" iletisi',
    zamanAsimi: 20000
  });
  dogrula(sunucu.satirlar(kanal, 'p').length === 1, 'önceki güzergah plan olarak saklanmalı');
  // bilgi notunun başlığı nereden nereye olduğudur; seçilen araç tipi nota ve üst hattaki simgeye geçer
  dogrula(g.n.oG === 'Çınarlı – Yeşiltepe İntikali' && !g.n.konu, 'notun başlığı: ' + JSON.stringify([g.n.oG, g.n.konu]));
  dogrula(g.n.arac.length === 1 && g.n.arac[0].tip === 'Transit', 'notun aracı: ' + JSON.stringify(g.n.arac));
  await p.waitForFunction(() => document.querySelector('#hatBus use').getAttribute('href') === '#u-panelvan');
  dogrula((await A.depoOku('it_takip')) === 1, 'takip başlamalı');
  // araçlar için katılma linki ve izleme linki
  const once = (await A.paylasilanlar()).length;
  await p.click(H.paylasArac);
  T.davet = await bekle(
    async () => {
      const L = await A.paylasilanlar();
      return L.length > once && (/https?:\/\/\S+#arac(?=\s|$)/.exec(L[L.length - 1].metin) || [])[0];
    },
    { aciklama: 'araç davet linki' }
  );
  dogrula(T.davet === dunya.url + '#arac', 'araç davet linki: ' + T.davet);
  await p.click(H.paylasIzle);
  const iz = await bekle(
    async () => {
      const L = await A.paylasilanlar();
      return L.length > once + 1 && L[L.length - 1].metin;
    },
    { aciklama: 'izleme linki' }
  );
  // yazı yabancı bir uygulamadan geçer: içinde anahtar, güzergah ve plaka yoktur
  dogrula(iz.endsWith(':\n' + dunya.url + '#izle') && !/Çınarlı|Yeşiltepe|06 ABC/.test(iz), 'izleme linki metni: ' + iz);
  await p.click(H.kapat);
  await p.waitForFunction(() => !document.getElementById('ovHizliOk').classList.contains('open'));
}

// ── 4) Araç: davet linkiyle katılma, araç tipi, düzenleme; ana araçta özet, işaret, ayrıntı ──
async function aracBolumu(dunya, tarayici) {
  const A = T.A,
    { sunucu, kanal } = dunya,
    R = KONVOY.arac;
  T.Bkonum = yolda(8000);
  const B = (T.B = await telefonKur(dunya, tarayici, 'B', KISILER.surucu, { yerel: true, konum: T.Bkonum, saat: 0 }));
  const sofor = hesapAl(dunya, KISILER.surucu);
  await B.adresAc(T.davet);
  dogrula((await B.depoOku('it_rol')) === 'arac', 'davet linki telefonu araç rolüne almalı');
  // uygulama araç penceresini kendisi açar (araç bilgisi yokken); kapatılınca kart "Aracınızı seçin" kalır
  await B.page.waitForSelector(R.pencere + '.open', { timeout: 15000 });
  dogrula((await B.page.textContent(R.kaydet)).trim() === 'Konvoya katıl', 'katılmadan önce düğme "Konvoya katıl"');
  // plandaki araçlar (hızlı konvoyun aracı): dokununca plaka dolar
  const planArac = B.page.locator(R.liste + ' [data-is="arac-sec"]', { hasText: '06 ABC 123' });
  dogrula(await planArac.count(), 'plandaki araçlar listelenmeli: ' + (await metin(B, R.liste)));
  await ekran(B, 'arac-pencere-bos');
  await planArac.click();
  dogrula(
    (await B.page.inputValue(R.plaka)) === '06 ABC 123' && (await planArac.getAttribute('aria-selected')) === 'true',
    'plandaki araç seçilince plaka dolmalı'
  );
  await pencereKapat(B, 'ovArac');
  await B.page.waitForSelector(R.katil);
  dogrula(/Aracınızı seçin/.test(await metin(B, R.kart)), 'araç kartı: ' + (await metin(B, R.kart)));
  await kartGoster(B);
  await ekran(B, 'arac-kart-katil');
  await aracPenceresiAc(B);
  // plakasız kaydet → alan hatası
  await B.page.fill(R.plaka, '');
  await B.page.click(R.kaydet);
  await B.page.waitForSelector(R.plakaHata + ':not([hidden])');
  dogrula((await B.page.getAttribute(R.plaka, 'aria-invalid')) === 'true', 'plaka alanı geçersiz işaretlenmeli');
  await ekran(B, 'arac-hata');
  // araç tipi seçici: odakta bütün liste, yazınca süzülür, satıra dokununca seçilir
  await B.page.click(R.tip);
  await B.page.waitForSelector(R.tipKutu + ':not([hidden]) [data-tip]');
  dogrula((await B.page.getAttribute(R.tip, 'aria-expanded')) === 'true', 'tip listesi açık işaretlenmeli');
  await ekran(B, 'arac-tip-liste');
  await B.page.fill(R.tip, 'kirpi');
  await B.page.waitForFunction(() => {
    const L = [...document.querySelectorAll('#arcTipKutu [data-tip]')].map(b => b.dataset.tip);
    return L.length && L.every(t => /kirpi/i.test(t));
  });
  await ekran(B, 'arac-tip-ara');
  await B.page.click(R.tipKutu + ' [data-tip="Kirpi"]');
  await B.page.waitForSelector(R.tipKutu + '[hidden]', { state: 'attached' });
  dogrula((await B.page.inputValue(R.tip)) === 'Kirpi', 'seçilen tip');
  await B.page.fill(R.plaka, '06 tnk 042');
  dogrula(await B.page.locator(R.plakaHata + '[hidden]').count(), 'yazınca plaka hatası kalkmalı');
  await aracDiger(B);
  await B.page.selectOption(R.gorev, 'Sürücü');
  dogrula((await B.page.inputValue(R.komutan)) === gorunenAd(KISILER.surucu), 'araç komutanı alanı hesabın adıyla dolmalı');
  const suz = { telefon: 'B', ad: 'konum', islem: 'yaz', ek: 'v' + sofor.c };
  const n0 = sunucu.istekSay(suz);
  await B.page.click(R.kaydet);
  await sunucu.bekle(() => sunucu.istekSay(suz) > n0, { aciklama: 'araç satırı yazılmadı' });
  await gorevAcilmaz(B);
  await panelAc(B); // yola çıkınca harita görünsün diye ayrıntılar kapanır; kartın düğmeleri oradadır
  await B.page.waitForSelector(R.ayril);
  const v = coz(dunya, 'v' + sofor.c);
  dogrula(
    v.plaka === PLAKA_B &&
      v.tip === 'Kirpi' &&
      v.gorev === 'Sürücü' &&
      v.tur === 'konvoy' &&
      v.c === sofor.c &&
      mesafe(v.ll, T.Bkonum) < 30 &&
      v.ayril === false,
    'araç satırı: ' + JSON.stringify(v).slice(0, 260)
  );
  // konvoy daha çıkmadı: araç kartı onun nerede olduğunu yazmaz (v271'de yoldayken yazar, surus.mjs geride…)
  await B.page.waitForFunction(() => /Konvoydasınız · konum gidiyor/.test(document.getElementById('arcKart').textContent), null, {
    timeout: 15000
  });
  dogrula((await B.depoOku('it_rol')) === 'arac' && (await B.depoOku('it_arac')).plaka === PLAKA_B, 'araç bilgisi telefonda saklanmalı');
  await kartGoster(B);
  await ekran(B, 'arac-kart');
  await tasmaYok(B, '#arcKart .katilan', 'araç kartı');
  // kart kutu değil, ekranın iki kenarına değen şerittir (v264)
  dogrula(
    await B.page.evaluate(() => {
      const r = document.querySelector('#arcKart .katilan').getBoundingClientRect();
      return Math.abs(r.left) < 1 && Math.abs(r.right - innerWidth) < 1;
    }),
    'araç kartı kenardan kenara olmalı'
  );
  // araç bilgisini düzenle: komutan ve telefon
  await B.page.click(R.duzenle);
  await B.page.waitForSelector(R.pencere + '.open');
  dogrula(
    (await B.page.inputValue(R.plaka)) === PLAKA_B && (await B.page.inputValue(R.tip)) === 'Kirpi',
    'düzenlerken alanlar dolu gelmeli'
  );
  dogrula((await B.page.textContent(R.kaydet)).trim() === 'Kaydet', 'katıldıktan sonra düğme "Kaydet"');
  await aracDiger(B);
  await B.page.fill(R.komutan, KOM_B);
  await B.page.fill(R.tel, TEL_B);
  await ekran(B, 'arac-duzenle');
  await B.page.click(R.kaydet);
  await toastBekle(B, /Araç bilgisi kaydedildi/);
  await sunucu.bekle(() => (coz(dunya, 'v' + sofor.c) || {}).kom === KOM_B, { aciklama: 'düzenlenen araç bilgisi sunucuya yazılmadı' });
  dogrula(coz(dunya, 'v' + sofor.c).tel === TEL_B && coz(dunya, 'v' + sofor.c).plaka === PLAKA_B, 'düzenlenen satır');
  await gorevAcilmaz(B);
  // ana araçta (A): konvoy özeti, haritadaki işaret
  await A.page.waitForFunction(() => /2 araç/.test((document.getElementById('kdAcB') || {}).textContent || ''), null, { timeout: 30000 });
  await A.page.waitForSelector('.leaflet-marker-pane .arac-isaret .arac-plaka:text-is("' + PLAKA_B + '")', { timeout: 15000 });
  await anaEkran(A);
  await panelAc(A); // yola çıkınca panel küçülür (v248)
  await panelGoster(A, KONVOY.arac.ozet);
  await ekran(A, 'ana-ozet');
  // konvoy durumu: B'nin satırı (düzenlenen komutanla)
  await A.page.click(R.ozetSatir);
  await A.page.waitForSelector('#ovKd.open');
  const satir = A.page.locator(KONVOY.kd.satir, { hasText: PLAKA_B });
  await A.page.waitForFunction(k => [...document.querySelectorAll('#kdIc [data-arac]')].some(s => s.textContent.includes(k)), KOM_B, {
    timeout: 30000
  });
  const st = await metinL(satir);
  dogrula(/Son konum: az önce/.test(st) && /ileride/.test(st), 'B satırı: ' + st);
  // satıra dokununca aracın ayrıntısı listenin üstünde açılır; "Haritada göster" ikisini de kapatıp haritayı araca götürür
  await satir.locator('[data-is="goster"]').click();
  await A.page.waitForSelector(R.detay + '.open');
  dogrula(await A.page.locator('#ovKd.open').count(), 'ayrıntı açılınca konvoy durumu altta açık kalmalı');
  dogrula(
    (await metin(A, R.detay)).includes(PLAKA_B),
    'satırdan açılan ayrıntı B aracının olmalı: ' + (await metin(A, R.detay)).slice(0, 120)
  );
  await A.page.click(R.detay + ' [data-is="goster"]');
  await A.page.waitForFunction(
    () => !document.getElementById('ovKd').classList.contains('open') && !document.getElementById('ovAracD').classList.contains('open')
  );
  // işarete dokununca araç ayrıntısı
  const isaret = A.page.locator('.leaflet-marker-pane .arac-isaret', { has: A.page.locator('.arac-plaka', { hasText: PLAKA_B }) });
  await isaret.click({ timeout: 8000 }).catch(() => isaret.evaluate(e => e.click()));
  await A.page.waitForSelector(R.detay + '.open');
  const d = await metin(A, R.detay);
  dogrula(
    d.includes(PLAKA_B) &&
      d.includes('Kirpi') &&
      d.includes(KOM_B) &&
      d.includes(gorunenAd(KISILER.surucu)) &&
      /Size göre\s*8,0 km ileride/.test(d),
    'araç ayrıntısı: ' + d.slice(0, 300)
  );
  dogrula((await A.page.getAttribute(R.detay + ' a[href^="tel:"]', 'href')) === 'tel:05321112233', 'telefon bağlantısı');
  dogrula(await A.page.locator(R.detay + ' .p-alt [data-is="mesaj"]').count(), '"Mesaj yaz" düğmesi');
  dogrula(await A.page.locator(R.detay + ' .arac-isaret, .leaflet-marker-pane .arac-isaret.secili').count(), 'seçilen araç işaretlenmeli');
  await ekran(A, 'arac-detay');
  await tasmaYok(A, '#ovAracD .sheet', 'araç ayrıntısı');
  await A.page.click(R.detay + ' .p-alt [data-is="sor"]');
  await toastBekle(A, /Durum soruldu: 06 TNK 042/);
  await pencereKapat(A, 'ovAracD');
  dogrula(!(await A.page.locator('.leaflet-marker-pane .arac-isaret.secili').count()), 'ayrıntı kapanınca seçim kalkmalı');
}

// ── 5) Konvoy durumu: dört araç (A + B önde, C geride, D 11 dk'dır sessiz) ──
async function kdBolumu(dunya, tarayici) {
  const A = T.A,
    { sunucu } = dunya;
  // A konvoyu yürütür (79 km/sa; sınırın altında) — bu sırada C ve D katılır
  const surus = konumYurut(A, { dan: CINARLI, a: AKPINAR, hiz: 22, adim: 1000, sure: 45000 });
  // sınama bu arada başarısız olursa telefon kapanır; arka plandaki sürüşün hatası ayrıca yakalanmamış hata olmasın
  surus.catch(() => {});
  const C = (T.C = await telefonKur(dunya, tarayici, 'C', KISILER.nisanci, { yerel: true, konum: yolda(300) }));
  await C.adresAc(T.davet);
  await aracOlarakKatil(C, { plaka: PLAKA_C, gorev: 'Araç komutanı', komutan: KOM_C });
  // D'nin saati 11 dakika geride: konumu yine de ana araçta "az önce" görünür (v259); sonra telefon kapanır, satırı 11 dakika eskitilir (sessiz)
  const D = await telefonKur(dunya, tarayici, 'D', KISILER.muhabere, { yerel: true, konum: yolda(600), saat: -11 * 60000 });
  await D.adresAc(T.davet);
  await aracOlarakKatil(D, { plaka: PLAKA_D, gorev: 'Sürücü' });
  await D.page.waitForFunction(
    () => /· (konum gidiyor|konvoy \d+(,\d)? km (ileride|geride))/.test(document.getElementById('arcKart').textContent),
    null,
    { timeout: 15000 }
  );
  await kartGoster(D);
  await ekran(D, 'arac-kart-uzun');
  await tasmaYok(D, '#arcKart .katilan', 'araç kartı (uzun plaka)');
  dogrula(D.hatalar().length === 0, 'D sayfa hatası: ' + D.hatalar().join(' | '));
  const ekD = 'v' + HESAP.get(KISILER.muhabere).c,
    satD = () => coz(dunya, ekD);
  dogrula(Math.abs(Date.now() - 11 * 60000 - satD().yt) < 60000, 'D satırını kendi (geri) saatiyle yazmalı: ' + JSON.stringify(satD()));
  await A.page.waitForFunction(() => /4 araç/.test((document.getElementById('arcListeAna') || {}).textContent || ''), null, {
    timeout: 40000
  });
  dogrula(
    !/sorunlu/.test(await metin(A, KONVOY.arac.ozet)),
    'saati geri olan araç sorunlu sayılmamalı: ' + (await metin(A, KONVOY.arac.ozet))
  );
  await D.kapat();
  TELEFONLAR.splice(TELEFONLAR.indexOf(D), 1);
  const eskiD = satD();
  satirKoy(dunya, ekD, { ...eskiD, t: Date.now() - 11 * 60000, yt: Date.now() - 11 * 60000 }, Date.now() - 11 * 60000);
  T.Akonum = (await surus).konum;
  dogrula(mesafe(T.Akonum, CINARLI) > 900, 'A yürümeli: ' + mesafe(T.Akonum, CINARLI));
  // ana ekran: konvoy özeti (4 araç, 1 sorunlu), sessiz araç ve açılan aralık
  await A.page.waitForFunction(
    () => {
      const t = (document.getElementById('arcListeAna') || {}).textContent || '';
      return /4 araç/.test(t) && /1 sorunlu/.test(t) && /Aradaki mesafe/.test(t);
    },
    null,
    { timeout: 40000 }
  );
  const oz = await metin(A, KONVOY.arac.ozet);
  dogrula(/06 MHB 117 MUHABERE KOMUTA ARACI YEDEK 2\s*1\d dakikadır konum yok/.test(oz), 'sessiz araç satırı: ' + oz);
  dogrula(/06 TNK 042 – Siz\s*Aradaki mesafe [67],\d km açıldı/.test(oz), 'aralık satırı: ' + oz);
  // sessiz araç uyarısı (ana ekran şeridi; bir olay için bir kez)
  await A.page.waitForFunction(
    () => {
      const e = document.getElementById('kdUy');
      return e && !e.hidden && /dakikadır konum gelmiyor/.test(e.textContent);
    },
    null,
    { timeout: 30000 }
  );
  dogrula((await metin(A, '#kdUy')).includes(PLAKA_D), 'uyarı şeridi: ' + (await metin(A, '#kdUy')));
  // şerit sürüş bandının altındadır: sıradaki noktanın adını ve saatini örtmez (v255'e dek örtüyordu)
  const yer = await A.page.evaluate(() =>
    ['ustKap', 'kdUy'].map(k => document.getElementById(k).getBoundingClientRect()).map(r => [r.top, r.bottom])
  );
  dogrula(yer[1][0] >= yer[0][1], 'uyarı şeridi bandın üstüne bindi: ' + JSON.stringify(yer));
  // iki şerit birlikte açıksa sonra açılan öncekinin altında durur; öncekini kapatınca yerine çıkar (v271'e dek üst üste biniyorlardı)
  const iki = await A.page.evaluate(async () => {
    const [u, b] = ['kdUy', 'banner'].map(k => document.getElementById(k)),
      ac = (e, v) => (e === u ? (u.hidden = !v) : b.classList.toggle('acik', v)),
      yaz = b.querySelector('p').textContent,
      kare = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 50))),
      R = [];
    b.querySelector('p').textContent = 'Bilgi notu hazır';
    for (const [ilk, son] of [
      [u, b],
      [b, u]
    ]) {
      ac(u, false);
      ac(b, false);
      await kare();
      ac(ilk, true);
      await kare();
      const t0 = ilk.getBoundingClientRect().top;
      ac(son, true);
      await kare();
      const [x, y] = [ilk, son].map(e => e.getBoundingClientRect());
      ac(ilk, false);
      await kare();
      R.push([t0, x.top, x.bottom, y.top, son.getBoundingClientRect().top].map(Math.round));
    }
    ac(b, false);
    ac(u, true);
    b.querySelector('p').textContent = yaz;
    await kare();
    return R;
  });
  for (const [t0, ust, alt, oteki, sonra] of iki)
    dogrula(t0 === ust && oteki >= alt && sonra === t0, 'iki şerit üst üste bindi: ' + JSON.stringify(iki));
  // alçak ekranda ikisi birden sığmaz: konvoy uyarısı kapanınca bilgi notu önerisi yerine gelir
  const genis = A.page.viewportSize();
  await A.page.setViewportSize({ width: 320, height: 568 });
  await A.page.evaluate(() => document.getElementById('banner').classList.add('acik'));
  const seritler = () =>
    A.page.evaluate(() =>
      ['kdUy', 'banner']
        .map(k => (document.getElementById(k).getBoundingClientRect().height ? k : ''))
        .join(' ')
        .trim()
    );
  dogrula((await seritler()) === 'kdUy', 'alçak ekranda uyarıyla birlikte: ' + (await seritler()));
  await A.page.evaluate(() => (document.getElementById('kdUy').hidden = true));
  dogrula((await seritler()) === 'banner', 'uyarı kapanınca bilgi notu önerisi gelmeli: ' + (await seritler()));
  await A.page.evaluate(() => {
    document.getElementById('kdUy').hidden = false;
    document.getElementById('banner').classList.remove('acik');
  });
  await A.page.setViewportSize(genis);
  await panelGoster(A, KONVOY.arac.ozet);
  await ekran(A, 'ana-ozet-sorunlu');
  await tasmaYok(A, '#arcListeAna', 'konvoy özeti (uzun plaka)');
  // konvoy durumu penceresi (şeritteki "Göster" ile)
  // siyah şarj ekranı (795) açıkken de görünür (v271'de şerit onun altında kalıyordu); dokununca liste açılır, şarj ekranı kapanır
  const sarjda = await A.page.evaluate(async () => {
    sarjAc();
    await new Promise(r => setTimeout(r, 100));
    const k = document.getElementById('kdUy').getBoundingClientRect(),
      ust = document.elementFromPoint(k.left + k.width / 3, k.top + k.height / 2);
    return [document.body.classList.contains('sarjda'), !!ust && !!ust.closest('#kdUy'), k.height > 30 && k.bottom <= innerHeight];
  });
  dogrula(sarjda.every(Boolean), 'şarj ekranında konvoy haberi görünmüyor: ' + sarjda);
  await A.page.click('#kdUy [data-is="goster"]');
  await A.page.waitForFunction(() => !document.body.classList.contains('sarjda'));
  await A.page.waitForSelector('#ovKd.open');
  await A.page.waitForFunction(() => document.querySelectorAll('#kdIc [data-arac]').length === 4, null, { timeout: 20000 });
  const sat = k => metinL(A.page.locator(KONVOY.kd.satir, { hasText: k }).first());
  const ana = await metin(A, '#kdIc [data-arac="ana"]');
  dogrula(
    /06 ABC 123/.test(ana) && /Ana konvoy · siz/.test(ana) && /Sıradaki: \S+ Akpınar/.test(ana) && /Son konum: şimdi/.test(ana),
    'ana konvoy satırı: ' + ana
  );
  const sB = await sat(PLAKA_B),
    sC = await sat(PLAKA_C),
    sD = await sat('06 MHB 117');
  dogrula(/\d,\d km ileride/.test(sB) && sB.includes(KOM_B), 'önde giden B: ' + sB);
  dogrula(/0,\d km geride/.test(sC) && sC.includes(KOM_C), 'geride kalan C: ' + sC);
  dogrula(/Konum yok/.test(sD) && /Son konum: 1\d dk önce/.test(sD), 'sessiz D: ' + sD);
  dogrula(
    await A.page.locator('#kdIc [data-arac] .etiket.tehlike', { hasText: 'Konum yok' }).count(),
    '"Konum yok" etiketi tehlike tonunda'
  );
  const ozet = await metin(A, '#kdOzet');
  dogrula(/^4 ?Araç/.test(ozet) && /1 ?Sorunlu/.test(ozet), 'özet: ' + ozet);
  dogrula(/^4 ?Araç/.test(await metin(A, '#kdIc')), 'konvoy durumu özeti 4 araç göstermeli');
  await ekran(A, 'kd-liste');
  await tasmaYok(A, '#ovKd .sheet', 'konvoy durumu (uzun ad ve plaka)');
  // yenilemede satırlar yeniden kurulmaz; yalnız içeriği değişen satıra yazılır (C yürür → C'nin satırı değişir)
  await A.page.evaluate(() => {
    const L = document.getElementById('kdListe');
    // son: satırın son içeriği; bos: içeriği değişmeden yazılan satırlar (süre yazısı "az önce" → "1 dk önce" gerçek değişikliktir)
    const K = (window.__kd = {
      satirlar: [...L.children],
      son: new Map([...L.children].map(x => [x, x.innerHTML])),
      degisen: new Set(),
      bos: new Set(),
      liste: 0
    });
    new MutationObserver(M => {
      const D = new Set();
      M.forEach(m => {
        if (m.target === L) K.liste++;
        const s = (m.target.nodeType === 1 ? m.target : m.target.parentElement).closest('#kdListe > [data-arac]');
        if (s) D.add(s);
      });
      D.forEach(s => {
        (K.son.get(s) === s.innerHTML ? K.bos : K.degisen).add(s.dataset.arac);
        K.son.set(s, s.innerHTML);
      });
    }).observe(L, { childList: true, subtree: true, characterData: true, attributes: true });
  });
  const okuma0 = sunucu.istekSay({ telefon: 'A', ad: 'konum', islem: 'oku', ek: 'v*' });
  // araç satırı yürürken 12 sn'de bir yazılır: yürüyüş bundan uzun sürer, makine yoğunken de en az bir yazım yürüyüşe denk gelir
  await konumYurut(C, { dan: yolda(300), a: AKPINAR, hiz: 12, adim: 1000, sure: 25000 });
  await sunucu.bekle(() => sunucu.istekSay({ telefon: 'A', ad: 'konum', islem: 'oku', ek: 'v*' }) >= okuma0 + 2, {
    aciklama: 'A araçları yeniden okumadı',
    zamanAsimi: 30000
  });
  await A.page.waitForFunction(
    k =>
      [...document.querySelectorAll('#kdIc [data-arac]')].some(
        s => s.textContent.includes(k) && /Yolda|km\/sa/.test(s.textContent) && !/ 0 km\/sa/.test(s.textContent)
      ),
    PLAKA_C,
    { timeout: 30000 }
  );
  const r = await A.page.evaluate(() => {
    const L = document.getElementById('kdListe'),
      K = window.__kd,
      simdi = [...L.children];
    return {
      ayni: simdi.length === K.satirlar.length && simdi.every((x, i) => x === K.satirlar[i]),
      liste: K.liste,
      degisen: [...K.degisen],
      degismeyenDokunulan: [...K.bos]
    };
  });
  dogrula(r.ayni && r.liste === 0, 'yenilemede satırlar yeniden kurulmamalı: ' + JSON.stringify(r));
  dogrula(r.degisen.length >= 1 && r.degismeyenDokunulan.length === 0, 'yalnız içeriği değişen satıra yazılmalı: ' + JSON.stringify(r));
  T.Ckonum = yolda(600);
  await pencereKapat(A, 'ovKd');
}

// ── 6) Hız ihlali: sürücü uyarısı, kayıt, çekimsiz bekleme, gönderim, komutan listesi/ayrıntısı/bilgi notu ──
async function ihlalBolumu(dunya) {
  const A = T.A,
    B = T.B,
    { sunucu } = dunya,
    sofor = hesapAl(dunya, KISILER.surucu);
  // geçerli sınır = konvoy sınırı (80) ile yolun yol tipine göre yasal sınırının küçüğü (640 hizSiniri); yol tipi
  // bilinmiyorsa konvoy sınırı. Uyarı, kayıt ve paneldeki hız göstergesi aynı sınırı söyler. Yol tipini 640 sürüş sırasında
  // haritanın verisinden bulur (025): bilinmiyorsa geçerli sınır 80 olmalı
  const gs = await B.page.evaluate(() => {
    const h = hizSiniri();
    return { s: [hzSinir({ v: 50 }), hzSinir({ v: 120 }), hzSinir({ v: 0 }), hzSinir(null), hzSinir()], yol: h && h.v > 0 ? h.v : null };
  });
  dogrula(
    JSON.stringify(gs.s) === JSON.stringify([50, 80, 80, 80, gs.yol ? Math.min(gs.yol, 80) : 80]),
    'geçerli sınır kuralı: ' + JSON.stringify(gs)
  );
  // sınırı (80) aşan hız: 28 m/sn ≈ 101 km/sa; 8 sn sonra sesli uyarı, 20 sn sonra kayıt (çekim varken: sunucuya ve komutana)
  let uyari = '';
  const r1 = await konumYurut(B, {
    dan: T.Bkonum,
    a: AKPINAR,
    hiz: 28,
    adim: 1000,
    sure: 60000,
    kadar: async () => {
      if (!uyari) {
        const m = await B.toast();
        const u = /Hız sınırı (\d+) km\/sa · hızınız 10\d km\/sa · kayda geçiyor/.exec(m);
        if (u && +u[1] <= 80) {
          uyari = m;
          await ekran(B, 'ihlal-surucu');
        }
      }
      return ihlaller(dunya).length > 0;
    }
  });
  dogrula(r1.kosul, 'hız ihlali kaydı açılmadı');
  dogrula(uyari, 'sürücüye hız uyarısı gösterilmedi');
  const ilk = ihlaller(dunya)[0];
  dogrula(
    ilk.plaka === PLAKA_B && !ilk.bitti && ilk.lim >= 20 && ilk.lim <= 80 && ilk.c === sofor.c,
    'açılan kayıt: ' + JSON.stringify(ilk).slice(0, 200)
  );
  // kayda geçen sınır (yol tipi sınırı bilinmiyorsa konvoy sınırı 80); aşağıdaki iletiler aynı sınırı söyler
  const LIM = ilk.lim;
  if (!(await B.page.evaluate(() => hizSiniri()))) dogrula(LIM === 80, 'yol tipi bilinmezken kayıttaki sınır 80 olmalı: ' + LIM);
  await sunucu.bekle(
    () =>
      sunucu.bildirimler.find(
        b =>
          b.baslik === 'HİSAR – Hız ihlali' &&
          new RegExp('^🚨 06 TNK 042 hız sınırını aşıyor: 10\\d km/s \\(sınır ' + LIM + '\\)').test(b.metin)
      ),
    { aciklama: 'komutanlara hız ihlali bildirimi gitmedi' }
  );
  // çekim kesilir: kayıt sürer ve biter (20 sn sınırın altında), telefonda bekler
  await cekim(B, false);
  await B.page.waitForFunction(
    () => /Konvoydasınız · bağlantı yok, konum gönderilemiyor/.test(document.getElementById('arcKart').textContent),
    null,
    { timeout: 10000 }
  );
  const r2 = await konumYurut(B, { dan: r1.konum, a: AKPINAR, hiz: 28, adim: 1000, sure: 6000 });
  const r3 = await konumYurut(B, {
    dan: r2.konum,
    a: AKPINAR,
    hiz: 14,
    adim: 1000,
    sure: 50000,
    kadar: async () => ((await B.depoOku('it_hzKuyruk')) || []).some(k => k.bitti)
  });
  dogrula(r3.kosul, 'kayıt telefonda bitmedi');
  T.Bkonum = r3.konum;
  // araç durur (hız 0): 8 m/sn üstü sürüş, izleyen telefonun konvoy takibini kendiliğinden devralma sayacını (380, 90 sn)
  // başlatır; ancak 3 m/sn altındaki bir konum sıfırlar. Bu sınama devralmayı değil hız ihlalini ve rota dışını sınar.
  await B.konumAyarla(T.Bkonum[0], T.Bkonum[1], { hiz: 0, yon: null });
  dogrula((await B.depoOku('it_takip')) !== 1, 'hız ihlali sürüşünde B konvoy takibini devralmamalı');
  const kuyruk = await B.depoOku('it_hzKuyruk');
  dogrula(
    kuyruk.length === 1 && kuyruk[0].id === ilk.id && kuyruk[0].bitti === 1,
    'çekimsizken kayıt telefonda beklemeli: ' + JSON.stringify(kuyruk).slice(0, 200)
  );
  dogrula(!ihlaller(dunya)[0].bitti, 'çekim yokken sunucudaki kayıt güncellenmemeli');
  const sonBil = () =>
    sunucu.bildirimler.filter(b => b.baslik === 'HİSAR – Hız ihlali kaydı' && /^🚨 06 TNK 042 hız ihlali sona erdi · /.test(b.metin));
  dogrula(sonBil().length === 0, 'çekim yokken "sona erdi" bildirimi gidemez');
  dogrula(
    JSON.stringify(await B.depoOku('it_hzBil')) === JSON.stringify({ [ilk.id]: 'son' }),
    '"sona erdi" bildirimi telefonda beklemeli: ' + JSON.stringify(await B.depoOku('it_hzBil'))
  );
  await kartGoster(B);
  await ekran(B, 'ihlal-cekimsiz');
  // çekim gelir: bekleyen kayıt kendiliğinden gider
  await cekim(B, true);
  await B.page.waitForFunction(
    () => /Konvoydasınız · (konum gidiyor|konvoy \d+(,\d)? km (ileride|geride))/.test(document.getElementById('arcKart').textContent),
    null,
    {
      timeout: 20000
    }
  );
  await sunucu.bekle(() => ihlaller(dunya).find(k => k.id === ilk.id && k.bitti), {
    aciklama: 'çekim gelince kayıt gönderilmedi',
    zamanAsimi: 45000
  });
  await bekle(async () => ((await B.depoOku('it_hzKuyruk')) || []).length === 0, { aciklama: 'gönderilen kayıt kuyruktan çıkmalı' });
  const kayit = ihlaller(dunya).find(k => k.id === ilk.id);
  const ALANLAR = [
    'id',
    'plaka',
    'tip',
    'kom',
    'tel',
    'ad',
    'c',
    'cz',
    'lim',
    'bas',
    'son',
    'max',
    'maxT',
    'maxLL',
    'yer',
    'uy',
    'P',
    'surum',
    'bit',
    'bitti',
    'oz'
  ];
  dogrula(
    Object.keys(kayit).sort().join() === [...ALANLAR].sort().join(),
    'kayıt alanları v220 ile aynı olmalı: ' + Object.keys(kayit).join()
  );
  // kimlik (R3-23): 6 karakter saniye zamanı (36'lık) + 4 rastgele karakter; zaman kısmı kaydın başlangıcına denk düşer
  const idSn = parseInt(kayit.id.slice(0, 6), 36);
  dogrula(Math.abs(idSn - kayit.bas / 1000) < 120, 'kayıt kimliğinin zaman kısmı (saniye): ' + kayit.id + ' · ' + kayit.bas);
  dogrula(
    /^[0-9a-z]{10}$/.test(kayit.id) &&
      kayit.tip === 'Kirpi' &&
      kayit.kom === KOM_B &&
      kayit.tel === TEL_B &&
      kayit.ad === gorunenAd(KISILER.surucu),
    'kayıt kişi/araç bilgisi: ' + JSON.stringify(kayit).slice(0, 240)
  );
  dogrula(
    kayit.max >= 99 &&
      kayit.max <= 103 &&
      kayit.uy.length >= 1 &&
      kayit.P.length >= 6 &&
      kayit.P.every(p => p.length === 7) &&
      kayit.bit === kayit.son,
    'kayıt ölçümleri: max ' + kayit.max + ' · ' + kayit.P.length + ' nokta · uyarı ' + kayit.uy.length
  );
  dogrula(
    kayit.oz && kayit.oz.n === kayit.P.filter(p => p[2] <= kayit.son).length && Math.abs(kayit.oz.ortM - 101) <= 4,
    'kayıt özeti: ' + JSON.stringify(kayit.oz)
  );
  // komutan bildirimi kayıtla birlikte gider: çekim gelince "sona erdi" bir kez (süre, en yüksek hız, sınır, yol)
  await sunucu.bekle(() => sonBil().length > 0, { aciklama: 'çekim gelince "sona erdi" bildirimi gitmedi' });
  await new Promise(z => setTimeout(z, 1500));
  dogrula(
    sonBil().length === 1 &&
      new RegExp('sona erdi · \\d+ (?:dk(?: \\d+ sn)?|sn) · en yüksek 10\\d km/s \\(sınır ' + LIM + '\\) · \\d+,\\d km$').test(
        sonBil()[0].metin
      ),
    '"sona erdi" bildirimi: ' +
      sonBil()
        .map(b => b.metin)
        .join(' | ')
  );
  dogrula(sunucu.bildirimler.filter(b => b.baslik === 'HİSAR – Hız ihlali').length === 1, 'açılış bildirimi bir kez gitmeli');
  dogrula(JSON.stringify((await B.depoOku('it_hzBil')) || {}) === '{}', 'gönderilen bildirim telefonda beklememeli');
  // komutan (A): liste → ayrıntı → bilgi notu
  await menuSec(A, MENU.hizIhlalleri);
  await A.page.waitForSelector('#ovHz.open');
  await A.page.waitForSelector(KONVOY.hz.satir + '[data-id="' + kayit.id + '"]', { timeout: 20000 });
  const hs = await metin(A, KONVOY.hz.satir + '[data-id="' + kayit.id + '"]');
  dogrula(
    hs.includes(PLAKA_B) && hs.includes(String(kayit.max)) && hs.includes('sınır ' + LIM) && !/Sürüyor/.test(hs),
    'ihlal satırı: ' + hs
  );
  dogrula(await A.page.locator(KONVOY.hz.satir + ' .ihlal-hiz.tehlike').count(), '+15 üstü hız tehlike tonunda');
  dogrula(/1 kayıt/.test(await metin(A, '#ovHz .p-baslik')), 'başlıkta kayıt sayısı');
  await ekran(A, 'hz-liste');
  await tasmaYok(A, '#ovHz .sheet', 'hız ihlalleri listesi');
  await A.page.click(KONVOY.hz.satir + '[data-id="' + kayit.id + '"]');
  await A.page.waitForSelector('#ovHzD.open');
  await A.page.waitForSelector('#hzHarita .ihlal-iz', { timeout: 15000 });
  dogrula((await A.page.locator('#hzHarita .ihlal-iz').count()) === kayit.P.length - 1, 'izin parçaları');
  dogrula((await A.page.locator('#ovHzD .adimlar li').count()) >= 5, 'kanıt özeti maddeleri');
  // ekranda birim "km/sa" (paylaşılan bilgi notu v220'deki gibi "km/s"; aşağıda bayt bayt karşılaştırılır)
  await A.page.click('#ovHzD .acilir:first-of-type > summary'); // kanıtlar ve ölçümler kapalı başlar (v256)
  const kanit = await metin(A, '#ovHzD .adimlar');
  dogrula(/en yüksek 10\d km\/sa/.test(kanit) && !/ km\/s\b/.test(kanit), 'kanıt özetinde birim: ' + kanit.slice(0, 160));
  dogrula((await A.page.locator('#ovHzD tbody tr').count()) === kayit.P.length, 'ölçüm tablosu satırları');
  dogrula(!(await A.page.locator('#ovHzD .p-ek').evaluate(e => e.hidden)), 'kurucu "Kaydı sil" düğmesini görmeli');
  await ekran(A, 'hz-detay');
  await tasmaYok(A, '#ovHzD .sheet', 'hız ihlali ayrıntısı');
  await A.page.click('#ovHzD .acilir:last-of-type > summary');
  // açılan ölçüm tablosu pencerenin kayan gövdesinde başa alınır (görüntüde tablonun kendisi görünsün)
  await panelGoster(A, '#ovHzD .acilir:last-of-type');
  await ekran(A, 'hz-detay-olcumler');
  await tasmaYok(A, '#ovHzD .sheet', 'hız ihlali ölçümleri');
  const once = (await A.paylasilanlar()).length;
  await A.page.click('#ovHzD .p-alt [data-is="paylas"]');
  const not = await bekle(
    async () => {
      const L = await A.paylasilanlar();
      return L.length > once && L[L.length - 1].metin;
    },
    { aciklama: 'bilgi notu paylaşılmadı' }
  );
  const beklenen = izKoordinat(await v220Not(A, kayit));
  dogrula(
    Buffer.from(not, 'utf8').equals(Buffer.from(beklenen, 'utf8')),
    'paylaşılan bilgi notu v220 ile bayt bayt aynı değil: ' + fark(not, beklenen)
  );
  dogrula(
    /^Komutanım Müsaadenizle;\n\nOLAY: Hız sınırı aşımı – 06 TNK 042 \(Kirpi\)\n/.test(not) && /\n\nArz ederim\.$/.test(not),
    'bilgi notu biçimi'
  );
  await pencereKapat(A, 'ovHzD');
  // sınır ayarı tek satır; "Değiştir" alanı açar: geçersiz değer → alan hatası; geçerli değer → sunucuya, sohbete, "son değiştiren"
  dogrula(new RegExp('Azami hız ' + LIM + ' km/sa').test(await metin(A, '#hzAyar')), 'sınır satırı: ' + (await metin(A, '#hzAyar')));
  await A.page.click(KONVOY.hz.sinirAc);
  dogrula(await A.page.evaluate(() => document.activeElement.id === 'hzLimI'), 'sınır alanı odakta açılmalı');
  await A.page.fill(KONVOY.hz.sinir, '15');
  await A.page.click(KONVOY.hz.sinirKaydet);
  await A.page.waitForSelector(KONVOY.hz.sinirHata + ':not([hidden])');
  dogrula(
    /20 ile 200/.test(await metin(A, KONVOY.hz.sinirHata)) && (await A.page.getAttribute(KONVOY.hz.sinir, 'aria-invalid')) === 'true',
    'sınır alanı hatası'
  );
  await ekran(A, 'hz-ayar-hata');
  await A.page.fill(KONVOY.hz.sinir, '90');
  await A.page.keyboard.press('Enter');
  await toastBekle(A, /Azami hız 90 km\/sa olarak bütün araçlara gönderildi/);
  dogrula(
    (coz(dunya, 'hayar000000') || {}).lim === 90 && coz(dunya, 'hayar000000').ad === gorunenAd(KISILER.kurucu),
    'sınır satırı: ' + JSON.stringify(coz(dunya, 'hayar000000'))
  );
  await sunucu.bekle(() => ileti(dunya, /^Azami hız 90 km\/sa olarak belirlendi\.$/), { aciklama: 'sınır iletisi' });
  dogrula(/Son değiştiren: /.test(await metin(A, '#ovHz')), '"son değiştiren" yazmalı');
  // kurucu kaydı silebilir (sorulur)
  await A.page.click(KONVOY.hz.satir + '[data-id="' + kayit.id + '"]');
  await A.page.waitForSelector('#ovHzD.open');
  await A.page.click('#ovHzD .p-ek [data-is="sil"]');
  await A.page.waitForSelector('#ovOnay.open');
  ONAY_ADI.sil = await onayDugmesi(A, 'Sil', true);
  await evet(A);
  await toastBekle(A, /Kayıt silindi/);
  await sunucu.bekle(() => !ihlaller(dunya).length, { aciklama: 'kayıt sunucudan silinmedi' });
  await A.page.waitForFunction(() => /Kayıtlı hız ihlali yok/.test(document.getElementById('hzListe').textContent));
  await pencereKapat(A, 'ovHz');
}

// ── Hız ihlallerini toplu silme (v256, kullanıcının isteği; yalnız komutan) ──
// Telefonun yazdığı biçimde şifrelenmiş satırı sahte sunucuya koyar
function satirKoy(dunya, ek, icerik, an = Date.now()) {
  const iv = randomBytes(12),
    s = createCipheriv('aes-256-gcm', Buffer.from(dunya.kurulum.cfg.c.k, 'base64'), iv),
    kanal = dunya.kanal + ek;
  dunya.sunucu.tablo.konum.set(kanal, {
    kanal,
    veri: Buffer.concat([iv, s.update(JSON.stringify(icerik), 'utf8'), s.final(), s.getAuthTag()]).toString('base64'),
    t: new Date(an).toISOString().replace('Z', '+00:00'),
    sil_h: null
  });
}
async function topluBolumu(dunya, tarayici) {
  const { sunucu } = dunya,
    H = KONVOY.hz,
    kalan = () =>
      ihlaller(dunya)
        .map(k => k.id)
        .sort()
        .join(),
    koy = n => {
      const L = [];
      for (let i = 0; i < n; i++) {
        const bas = Date.now() - (i + 1) * 3600000,
          id =
            Math.floor(bas / 1000)
              .toString(36)
              .padStart(6, '0') + ('000' + i.toString(36)).slice(-4);
        satirKoy(dunya, 'h' + id, { ...KAYITLAR[i % KAYITLAR.length], id, bas, son: bas + 90000, bit: bas + 90000, bitti: 1 });
        L.push(id);
      }
      return L.sort();
    },
    silmeler = () => sunucu.istekler.filter(k => k.islem === 'kurucuSil' || k.islem === 'kurucuHepsiSil'),
    // onaylar ve sonuç bildirimini bekler. Aynı anda çıkan başka bir bildirim ("1 hesap başvurusu onay bekliyor") onun yerini
    // alabilir: ekranda duran değil, yazılan bildirimlere bakılır
    silVeBekle = async (t, re, zamanAsimi = 10000) => {
      await toastKaydet(t);
      await evet(t);
      await bekle(() => toastGeldi(t, re), { zamanAsimi, aciklama: t.ad + ' bildirimi: ' + re });
    };
  for (const k of ihlaller(dunya)) sunucu.tablo.konum.delete(dunya.kanal + 'h' + k.id);
  satirKoy(dunya, 'hayar000000', { lim: 85, t: Date.now(), ad: gorunenAd(KISILER.kurucu) });
  satirKoy(dunya, 'ctoplusil01', { id: 'toplusil01', txt: 'silinmeyecek mesaj', ts: Date.now() });
  const A = await telefonKur(dunya, tarayici, 'kurucu-toplu', KISILER.kurucu, { kurucu: true, kurulum: true, konum: CINARLI });
  await A.git('#a=' + dunya.kurulum.kisa.kod);
  const ac = async (t, n) => {
    await menuSec(t, MENU.hizIhlalleri);
    await t.page.waitForSelector('#ovHz.open');
    await t.page.waitForFunction(k => document.querySelectorAll('#hzListe .satir').length === k, n, { timeout: 20000 });
  };

  // 1) hepsi seçili gelir; işareti kaldırılan kayıt kalır
  let L = koy(12);
  await ac(A, 12);
  await ekran(A, 'hz-liste-cok');
  await tasmaYok(A, '#ovHz .sheet', 'hız ihlalleri listesi (12 kayıt)');
  dogrula(!(await A.page.locator('#ovHz .p-alt').count()), 'seçim kipi kapalıyken alt düğmeler olmamalı');
  await A.page.click(H.toplu);
  dogrula(
    (await A.page.locator(H.isaret + '[aria-checked="true"]').count()) === 12 && /12 kayıt seçili/.test(await metin(A, '#ovHz .p-baslik')),
    '"Toplu sil" bütün kayıtları seçili açmalı'
  );
  dogrula(await A.page.locator('#hzAyar').evaluate(e => e.hidden), 'seçim kipinde sınır ayarı görünmemeli');
  dogrula((await metin(A, H.topluSil)) === 'Hepsini sil', 'silme düğmesi: ' + (await metin(A, H.topluSil)));
  await ekran(A, 'hz-toplu');
  await tasmaYok(A, '#ovHz .sheet', 'toplu silme');
  // satıra dokununca ayrıntı açılmaz, işareti kalkar
  await A.page.click(H.isaret + '[data-id="' + L[3] + '"]');
  dogrula(!(await A.page.locator('#ovHzD.open').count()), 'seçim kipinde satır ayrıntıyı açmamalı');
  dogrula((await metin(A, H.topluSil)) === '11 kaydı sil', 'silme düğmesi: ' + (await metin(A, H.topluSil)));
  // seçerken yeni kayıt gelirse satırlar yerinde kalır, yeni kayıt seçim bitince görünür (v264: başa giriyor, satırlar parmağın altında kayıyordu)
  const yerleri = () =>
      A.page.$$eval(H.isaret, S => S.map(x => x.dataset.id + ' ' + Math.round(x.getBoundingClientRect().top) + ' ' + x.ariaChecked).join()),
    dakikalik = async () => {
      // öbür okumalarla birlikte yürüyen dakikalık yenileme (000 agIsi): vakti gelmiş gibi başlatılır
      await A.page.evaluate(() => {
        const asil = Date.now;
        Date.now = () => asil() + 150000;
        try {
          agTik(true);
        } finally {
          Date.now = asil;
        }
      });
      await A.page.waitForTimeout(2500);
    },
    ilkYer = await yerleri(),
    yeniId = Math.floor(Date.now() / 1000).toString(36) + '0zzz';
  satirKoy(dunya, 'h' + yeniId, {
    ...KAYITLAR[0],
    id: yeniId,
    bas: Date.now(),
    son: Date.now() + 90000,
    bit: Date.now() + 90000,
    bitti: 1
  });
  await dakikalik();
  dogrula(ilkYer && (await yerleri()) === ilkYer, 'toplu silerken satırlar yerinden oynadı: ' + ilkYer + ' → ' + (await yerleri()));
  sunucu.tablo.konum.delete(dunya.kanal + 'h' + yeniId);
  // sorulur; vazgeçilirse hiçbir şey silinmez
  const n0 = silmeler().length;
  await A.page.click(H.topluSil);
  await A.page.waitForSelector('#ovOnay.open');
  dogrula(/^11 hız ihlali kaydı silinsin mi\?$/.test(await metin(A, '#onT')), 'onay sorusu: ' + (await metin(A, '#onT')));
  await onayDugmesi(A, 'Sil', true);
  await ekran(A, 'hz-toplu-onay');
  await A.page.click('#onH');
  await A.page.waitForFunction(() => !document.querySelector('#ovOnay.open'));
  dogrula(ihlaller(dunya).length === 12 && silmeler().length === n0, 'vazgeçilince kayıt silinmemeli');
  await A.page.click(H.topluSil);
  await A.page.waitForSelector('#ovOnay.open');
  await silVeBekle(A, /^11 kayıt silindi$/);
  dogrula(kalan() === L[3], 'yalnız işareti kaldırılan kayıt kalmalı: ' + kalan());
  dogrula(silmeler().length === n0 + 11, 'her kayıt bir kez silinmeli: ' + (silmeler().length - n0));
  dogrula(
    !(await A.page.locator('#ovHz .p-alt').count()) && !(await A.page.locator('#hzAyar').evaluate(e => e.hidden)),
    'silince seçim kipi kapanmalı'
  );
  dogrula((coz(dunya, 'hayar000000') || {}).lim === 85, 'sınır ayarı silinmemeli');
  dogrula(sunucu.satir(dunya.kanal, 'ctoplusil01'), 'mesajlar silinmemeli');
  // seçim bitince açık liste yine kendiliğinden yenilenir
  satirKoy(dunya, 'h' + yeniId, {
    ...KAYITLAR[0],
    id: yeniId,
    bas: Date.now(),
    son: Date.now() + 90000,
    bit: Date.now() + 90000,
    bitti: 1
  });
  await dakikalik();
  dogrula(
    (await A.page.locator(H.satir).count()) === 2,
    'açık liste dakikada bir yenilenmeli: ' + (await A.page.locator(H.satir).count()) + ' kayıt'
  );
  sunucu.tablo.konum.delete(dunya.kanal + 'h' + yeniId);
  await pencereKapat(A, 'ovHz');

  // 2) çekim kesilirse silinenler düşer, kalanlar seçili kalır; yeniden basınca biter
  L = koy(12);
  await A.page.evaluate(() => hzOku(true));
  await ac(A, 13);
  await A.page.click(H.toplu);
  let gecen = 0;
  await A.context.route(/\/intikal\/api\/konum$/, y => {
    if (/"sil":1/.test(y.request().postData() || '') && ++gecen > 5) return y.abort();
    return y.fallback();
  });
  await A.page.click(H.topluSil);
  await A.page.waitForSelector('#ovOnay.open');
  dogrula((await metin(A, '#onT')) === 'Bütün hız ihlali kayıtları silinsin mi?', 'onay sorusu: ' + (await metin(A, '#onT')));
  await silVeBekle(A, /^5 kayıt silindi, kalanlar silinemedi\. Bağlantıyı kontrol edip yeniden deneyin\.$/);
  dogrula(ihlaller(dunya).length === 8, 'kesilince kalan kayıt: ' + ihlaller(dunya).length);
  dogrula((await A.page.locator(H.isaret + '[aria-checked="true"]').count()) === 8, 'kalanlar seçili kalmalı');
  await A.context.unroute(/\/intikal\/api\/konum$/);
  await A.page.click(H.topluSil);
  await A.page.waitForSelector('#ovOnay.open');
  await silVeBekle(A, /^8 kayıt silindi$/);
  dogrula(!ihlaller(dunya).length, 'kayıt kalmamalı');
  await A.page.waitForFunction(() => /Kayıtlı hız ihlali yok/.test(document.getElementById('hzListe').textContent));

  // 3) liste en çok 100 kayıt okur: "Hepsini sil" kalanları da bitirir
  await pencereKapat(A, 'ovHz');
  koy(130);
  await A.page.evaluate(() => hzOku(true));
  await menuSec(A, MENU.hizIhlalleri);
  await A.page.waitForFunction(() => document.querySelectorAll('#ovHz.open #hzListe .satir').length > 60);
  const gorunen = await A.page.locator(H.satir).count();
  dogrula(gorunen < 130, 'listenin sınırı: ' + gorunen);
  await A.page.click(H.toplu);
  await A.page.click(H.topluSil);
  await A.page.waitForSelector('#ovOnay.open');
  await silVeBekle(A, /^130 kayıt silindi$/, 40000);
  dogrula(!ihlaller(dunya).length && coz(dunya, 'hayar000000'), 'hepsi silinmeli, sınır ayarı kalmalı');
  await pencereKapat(A, 'ovHz');

  // 4) onay yetkilisi: sunucu yalnız kurucuya izin veriyorsa düğme çıkmaz; izin verince çıkar ve siler; sınır ayarını silemez
  const Y = await telefonKur(
    dunya,
    tarayici,
    'yetkili-toplu',
    { ...KISILER.bolukKomutani, adi: 'Orhan', soyadi: 'Yalçın' },
    {
      yetkili: true,
      kurulum: true,
      konum: CINARLI
    }
  );
  koy(3);
  await Y.git('#a=' + dunya.kurulum.kisa.kod);
  await ac(Y, 3);
  await bekle(() => sunucu.istekler.some(k => k.islem === 'kurucuSil' && k.durum === 403), { aciklama: 'yetki sorusu gitmedi' });
  dogrula(!(await Y.page.locator(H.toplu).count()), 'sunucu izin vermiyorsa "Toplu sil" görünmemeli');
  await pencereKapat(Y, 'ovHz');
  sunucu.secenekler.hizSil = true;
  await ac(Y, 3);
  await Y.page.waitForSelector(H.toplu);
  await Y.page.click(H.toplu);
  await Y.page.click(H.topluSil);
  await Y.page.waitForSelector('#ovOnay.open');
  await silVeBekle(Y, /^3 kayıt silindi$/);
  dogrula(!ihlaller(dunya).length && coz(dunya, 'hayar000000'), 'yetkili kayıtları silmeli, sınır ayarı kalmalı');
  // sürücü ne listeyi görür ne silebilir: sunucu da izin vermez
  const D = await telefonKur(dunya, tarayici, 'surucu-toplu', KISILER.surucu, { kurulum: true, konum: CINARLI });
  const [id] = koy(1);
  await D.git('#a=' + dunya.kurulum.kisa.kod);
  dogrula(await gizliMi(D, MENU.hizIhlalleri), 'sürücüde "Hız ihlalleri" menüde görünmemeli');
  const son = silmeler().at(-1),
    hd = hesapAl(dunya, KISILER.surucu),
    durum = await D.page.evaluate(
      async govde =>
        (
          await fetch('https://depo.hisar2024.com/intikal/api/konum', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Hisar': govde.c + '.' + govde.oturum },
            body: JSON.stringify(govde)
          })
        ).status,
      { ...son.govde, ek: 'h' + id, c: hd.c, oturum: hd.oturum }
    );
  dogrula(durum === 403 && ihlaller(dunya).length === 1, 'sunucu sürücünün silmesini geri çevirmeli: ' + durum);
  sunucu.secenekler.hizSil = false;
}

// ── 7) Rota dışı: eşik 500 m; intikal hareket etmeden sapma iletisiz kalır; ana araç çıkışı geçince araç güzergahtan sapar
//       (saat ileri sarılarak) → uyarı iletisi; geri döner → bildirim ──
// Sürüş saat ileri sarılarak benzetilir: 5 sn'de bir konum, hız yer değiştirmeyle tutarlı (uygulamanın hız doğrulaması
// 25 sn'den seyrek ya da yer değiştirmeyle tutmayan konumda aracı "duruyor" sayar; duran araç rota dışı sayılmaz).
// Hız 8 m/sn'nin altında kalır: ana telefon dururken izleyen bir telefon 90 sn boyunca 8 m/sn'yi aşarak güzergahta öne
// geçerse konvoy takibini kendiliğinden devralır (380, çekirdek); bu bölüm devralmayı değil rota dışı uyarısını sınar
const ADIM = 5000;
// telefonu güzergah boyunca `a` metre ilerletip güzergahın `k` metre kuzeyine (güzergaha uzaklık ≈ 0,97·k) götüren adım
function surucu(t, bas) {
  const d0 = mesafe(CINARLI, bas);
  const s = { ileri: 0, onceki: bas };
  s.adim = async (a, k) => {
    s.ileri += a;
    const ll = kuzeye(yolda(d0 + s.ileri), k);
    await t.page.clock.fastForward(ADIM);
    await t.konumAyarla(ll[0], ll[1], { hiz: mesafe(s.onceki, ll) / (ADIM / 1000), yon: 255 });
    s.onceki = ll;
  };
  return s;
}
async function rotaBolumu(dunya) {
  const A = T.A,
    B = T.B,
    { sunucu } = dunya;
  // eşik her iki telefonda "Güzergah düzenle" penceresinden: B sapmayı algılar, A listede "rota dışında" gösterir.
  // Güzergah yol verisiyle kurulu: bildirimde "yol verisi gelince başlar" eki olmaz
  for (const t of [B, A]) {
    await menuSec(t, 'bDuzenle');
    await t.page.waitForSelector('#ovDz.open');
    await t.page.selectOption('#sapSec', '500');
    await toastBekle(t, /Rota dışı uyarısı: 500 m sapınca\s*$/);
    dogrula((await t.depoOku('it_sapEsik')) === 500, t.ad + ': eşik saklanmalı');
    await pencereKapat(t, 'ovDz');
  }
  // A çıkıştan ~1 km'de: intikal "hareket etmiş" sayılmaz (çıkış noktası 1,5 km geçilince sayılır); rota dışı ölçülmez
  for (const t of [A, B])
    dogrula(
      (await t.page.evaluate(() => sapmaYolVar() && !sapmaOlculur())) === true,
      t.ad + ': yol verisi var ama intikal hareket etmeden rota dışı ölçülmemeli'
    );
  // B önceki bölümde hızlı gidiyordu: önce durur (otomatik devralma, 90 sn'dir hızlı giden araca bakar; sayacı sıfırlansın)
  for (let k = 0; k < 4; k++) {
    await B.page.clock.fastForward(8000);
    await B.konumAyarla(T.Bkonum[0], T.Bkonum[1], { hiz: 0 });
  }
  const s = surucu(B, T.Bkonum);
  // ileti sunucuya ulaştıysa saat daha ileri sarılmaz (kısa süren bildirim görünür kalsın)
  const iletiBekle = re => sunucu.bekle(() => ileti(dunya, re), { zamanAsimi: 1500 }).catch(() => null);
  await toastKaydet(B);
  for (let k = 0; k < 5; k++) await s.adim(35, 0); // güzergahta 7 m/sn (hız doğrulaması "gidiyor" der)
  for (let k = 30; k <= 720; k += 30) await s.adim(15, k); // kuzeye 720 m sapar (~6,7 m/sn); ~540 m'de 500 m eşiği aşılır
  for (let k = 0; k < 30; k++) await s.adim(35, 720); // eşiğin ötesinde 2,5 dakikadan uzun
  dogrula(!(await iletiBekle(/ROTA DIŞI/)), 'intikal hareket etmeden "ROTA DIŞI" iletisi gitmemeli (R2-09)');
  // ana araç çıkış noktasını geçer (79 km/sa, sınırın altında): intikal hareket etti; araç telefonu bunu yayından öğrenir
  const cik = await konumYurut(A, {
    dan: T.Akonum,
    a: AKPINAR,
    hiz: 22,
    adim: 1000,
    sure: 60000,
    kadar: () => A.page.evaluate(() => sapmaOlculur())
  });
  T.Akonum = cik.konum;
  dogrula(cik.kosul, 'A çıkış noktasını geçince rota dışı ölçülmeli (gidilen ' + Math.round(cik.yol) + ' m)');
  await B.page.waitForFunction(() => sapmaOlculur(), null, { timeout: 30000 });
  for (let k = 0; k < 28; k++) await s.adim(35, 720); // 2,5 dakika dolmadan
  // tek kaynak: konvoydaki araç telefonunda rota dışını araç konum akışı denetler (telefon konvoy takibini devralsa da
  // takibin ikinci akışı sayılmaz); ana araçta ana takip
  dogrula(
    (await B.page.evaluate(() => aracSapmaIzliyor())) && !(await A.page.evaluate(() => aracSapmaIzliyor())),
    'rota dışı denetiminin kaynağı'
  );
  dogrula(!ileti(dunya, /ROTA DIŞI/), '2,5 dakika dolmadan uyarı gitmemeli');
  for (let k = 0; k < 12 && !(await iletiBekle(/ROTA DIŞI/)); k++) await s.adim(35, 720); // 2,5 dakikayı geçer
  await bekle(() => toastGeldi(B, /Rota dışı uyarısı gönderildi/), { zamanAsimi: 10000, aciklama: 'B: rota dışı uyarısı bildirimi' });
  await ekran(B, 'rota-surucu');
  const u = await sunucu.bekle(() => ileti(dunya, /^⚠️ ROTA DIŞI: 06 TNK 042 saat \d\d\.\d\d itibarıyla güzergahtan [67]\d0 m uzakta/), {
    aciklama: 'rota dışı iletisi gitmedi'
  });
  dogrula(/Konum: \d+\.\d{5},\d+\.\d{5}$/.test(u.txt) && !/http/.test(u.txt), 'rota dışı iletisi: ' + u.txt);
  // ana araç: özet ve konvoy durumunda "rota dışında"
  await A.page.waitForFunction(() => /Rota dışında/.test((document.getElementById('arcListeAna') || {}).textContent || ''), null, {
    timeout: 30000
  });
  dogrula(
    /2 sorunlu/.test(await metin(A, KONVOY.arac.ozet)),
    'özet: rota dışındaki B ve sessiz D sorunlu: ' + (await metin(A, KONVOY.arac.ozet))
  );
  await ekran(A, 'ana-rota-disi');
  await konvoyDurumuAc(A);
  await A.page.waitForFunction(
    k => [...document.querySelectorAll('#kdIc [data-arac]')].some(s => s.textContent.includes(k) && /rota dışında/.test(s.textContent)),
    PLAKA_B,
    { timeout: 20000 }
  );
  // Konvoy durumundaki "Sorunlu" sayısı ana ekrandaki özetle aynı
  dogrula(/2\s*Sorunlu/.test(await metin(A, KONVOY.kd.ozet)), 'konvoy durumu sorunlu sayısı: ' + (await metin(A, KONVOY.kd.ozet)));
  await ekran(A, 'kd-rota-disi');
  await pencereKapat(A, 'ovKd');
  // güzergaha döner: "geri döndü" iletisi ve bildirimi, ana araçta uyarı kalkar
  const DONUS = /^✅ 06 TNK 042 saat \d\d\.\d\d itibarıyla güzergaha geri döndü\.$/;
  let yan = 720;
  while (yan > 0 && !ileti(dunya, DONUS)) {
    yan -= 30;
    await s.adim(15, yan);
    if (yan < 330) await iletiBekle(DONUS); // eşiğin %60'ı (300 m) altına inince ileti gider
  }
  await sunucu.bekle(() => ileti(dunya, DONUS), { aciklama: 'geri dönüş iletisi gitmedi' });
  await bekle(() => toastGeldi(B, /Güzergaha dönüş bildirildi/), { zamanAsimi: 10000, aciklama: 'B: geri dönüş bildirimi' });
  while (yan > 0) await s.adim(15, (yan -= 30));
  await A.page.waitForFunction(() => !/Rota dışında/.test((document.getElementById('arcListeAna') || {}).textContent || ''), null, {
    timeout: 30000
  });
  T.Bkonum = s.onceki;
  const kim = async t =>
      t.ad + ' takip ' + (await t.depoOku('it_takip')) + ' basT ' + (await t.depoOku('it_basT')) + ' cid ' + (await t.depoOku('it_cid')),
    satir = coz(dunya, '') || {};
  dogrula(
    (await A.depoOku('it_takip')) === 1 && (await B.depoOku('it_takip')) !== 1,
    'konvoy takibi ana araçta kalmalı (7 m/sn sürüşte devralma olmamalı): ' +
      [
        await kim(A),
        await kim(B),
        await kim(T.C),
        'satır sb ' + satir.sb + ' cid ' + satir.cid + ' ' + satir.sad + ' son ' + satir.son
      ].join(' | ')
  );
}

// ── 8) Yol verisi yok: yol servisine ulaşamayan araç telefonunda güzergah noktalar arası düz çizgidir; gerçek yol bu
//       çizgiden kilometrelerce açılabildiği için sapma ölçülemez: "ROTA DIŞI" iletisi gitmez (R2-09) ──
async function duzBolumu(dunya, tarayici) {
  const B = T.B,
    bas = yolda(5000);
  const E = await telefonKur(dunya, tarayici, 'E', KISILER.bolukKomutani, { yerel: true, konum: bas, saat: 0, dis: { osrm: 'kes' } });
  await E.adresAc(T.davet);
  await aracOlarakKatil(E, { plaka: PLAKA_E, gorev: 'Araç komutanı' });
  await E.page.waitForFunction(
    () => /· (konum gidiyor|konvoy \d+(,\d)? km (ileride|geride))/.test(document.getElementById('arcKart').textContent),
    null,
    { timeout: 15000 }
  );
  // eşik ayarlanırken telefon yol verisi olmadığını söyler
  await menuSec(E, 'bDuzenle');
  await E.page.waitForSelector('#ovDz.open');
  await E.page.selectOption('#sapSec', '500');
  await toastBekle(E, /Rota dışı uyarısı: 500 m sapınca · yol verisi gelince başlar/);
  await ekran(E, 'rota-yol-verisi-yok');
  await pencereKapat(E, 'ovDz');
  const s = surucu(E, bas);
  await toastKaydet(E);
  for (let k = 0; k < 5; k++) await s.adim(35, 0);
  for (let k = 30; k <= 900; k += 30) await s.adim(15, k);
  for (let k = 0; k < 40; k++) await s.adim(35, 900); // 900 m kuzeyde 3 dakikadan uzun
  // aynı anda yol verisi olan B'de rota dışı ölçülür: E'de ölçülmemesinin tek nedeni yol verisinin yokluğu
  const e = await E.page.evaluate(ll => ({ yol: sapmaYolVar(), olc: sapmaOlculur(), uzak: Math.round(project(ll).off) }), s.onceki);
  dogrula(
    !e.yol && !e.olc && e.uzak > 800 && (await B.page.evaluate(() => sapmaOlculur())),
    'E: yol verisi yok, sapma ölçülmemeli: ' + JSON.stringify(e)
  );
  await new Promise(r => setTimeout(r, 1500));
  dogrula(!ileti(dunya, new RegExp('ROTA DIŞI: ' + PLAKA_E)), 'yol verisi yokken "ROTA DIŞI" iletisi gitmemeli');
  dogrula(!(await toastGeldi(E, /Rota dışı uyarısı gönderildi/)), 'E: rota dışı bildirimi çıkmamalı');
  dogrula(E.hatalar().length === 0, 'E sayfa hatası: ' + E.hatalar().join(' | '));
  await E.kapat();
  TELEFONLAR.splice(TELEFONLAR.indexOf(E), 1);
}

// ── 9) Yetkisiz: hız ihlalleri yalnız kurucu ve yetkiliye ──
async function yetkisizBolumu() {
  const C = T.C;
  dogrula(await gizliMi(C, MENU.hizIhlalleri), 'yetkisiz hesapta "Hız ihlalleri" menüde görünmemeli');
  dogrula(await gizliMi(T.B, MENU.hizIhlalleri), 'sürücüde "Hız ihlalleri" menüde görünmemeli');
  await menuSec(C, MENU.hizIhlalleri, { zorla: true });
  await toastBekle(C, /Hız ihlallerini yalnız kurucu ve yetkili hesaplar görür/);
  dogrula(!(await C.page.locator('#ovHz.open').count()), 'yetkisiz hesapta pencere açılmamalı');
  await ekran(C, 'hz-yetkisiz');
}

// ana ekrandaki konvoy özetinde yazan araç sayısı
const aracSayisi = T_ => metin(T_, KONVOY.arac.ozet).then(m => +((/(\d+) araç/.exec(m) || [])[1] || 0));

// ── 10) Tekrar oynat ──
// tekrar oynatmanın kare döngüsü (760: geri çağırmanın kaynağında "TK.oyn" geçer); sayfadaki öbür canlandırmalar
// (ör. araç işaretinin yeni konuma kayması) bu sayıya girmez
const DONGU = 'TK.oyn';
async function tekrarBolumu(dunya) {
  const A = T.A,
    p = A.page,
    K = KONVOY.tekrar;
  // süren intikalde plandan başlatılamaz (uyarı); sonra intikal biter
  await planlarAc(A);
  await p
    .locator(KONVOY.plan.pencere + ' ' + KONVOY.plan.baslat)
    .first()
    .click();
  await toastBekle(A, /Önce süren intikali durdurun/);
  await pencereKapat(A, 'ovPlan');
  // durunca bu telefon paneldeki araç sayısından hemen düşer (v255'e dek bir sonraki okumaya kadar, en çok 22 sn, eski sayı kalıyordu).
  // Önce kanaldaki bütün araçlar okunmuş olsun: az önce katılan araç (E) listeye tam durunca girerse sayı aynı kalır
  const arac = () => dunya.sunucu.satirlar(dunya.kanal, 'v').filter(x => (coz(dunya, x.ek) || { ayril: true }).ayril !== true).length;
  await bekle(async () => (await aracSayisi(A)) === arac() + 1, {
    zamanAsimi: 40000,
    aciklama: 'kanaldaki bütün araçlar panelde sayılmalı'
  });
  const n0 = await aracSayisi(A);
  await intikalDurdur(A);
  await panelAc(A); // intikal bitince ana ekran gelir, ayrıntılar harita ekranındadır
  const n1 = await aracSayisi(A);
  dogrula(n0 > 1 && n1 === n0 - 1, 'intikal durunca paneldeki araç sayısı: ' + n0 + ' → ' + n1);
  const kapali = await kareSay(A, 1500, DONGU);
  const ortala = () => p.evaluate(() => document.getElementById('bOrtala').hidden),
    ortala0 = await ortala();
  await menuSec(A, 'bTk');
  await p.waitForSelector(K.panel + ':not([hidden])');
  dogrula(await p.evaluate(() => document.body.classList.contains('tkAcik')), 'oynatırken gövdede tkAcik');
  dogrula((await ortala()) && !(await p.isVisible('#hrtCubuk')), 'oynatırken harita çubuğu ve "Araca dön" saklı');
  // canlı araç işaretleri oynatma boyunca gizli (haritada yalnız oynatılan iz ve araç). Uzak yakınlaştırmada üst üste
  // binen işaretler tek işarette toplanır (480 aracYayil: diğerleri [hidden]); sayılan, toplanmamış olanların görüneni
  const canli = () =>
    p.evaluate(() => {
      const L = [...document.querySelectorAll('.leaflet-marker-pane .arac-yay')];
      return { n: L.length, gorunen: L.filter(e => !e.hidden && getComputedStyle(e).visibility === 'visible').length };
    });
  const c0 = await canli();
  dogrula(c0.n >= 1 && c0.gorunen === 0, 'oynatırken canlı araç işaretleri gizlenmeli: ' + JSON.stringify(c0));
  dogrula(
    (await p.locator('.oynat-rota').count()) === 1 && (await p.locator('.leaflet-marker-pane .arac-isaret.komuta').count()) === 1,
    'iz ve araç işareti'
  );
  // hız 30× seçilir; kendiliğinden oynatma başlar (2,8 sn)
  await p.click(K.panel + ' [data-h="30"]');
  dogrula(
    (await p.getAttribute(K.panel + ' [data-h="30"]', 'aria-pressed')) === 'true' &&
      (await p.getAttribute(K.panel + ' [data-h="600"]', 'aria-pressed')) === 'false',
    'hız seçimi'
  );
  await p.waitForFunction(() => document.getElementById('tkOy').getAttribute('aria-label') === 'Duraklat', null, { timeout: 8000 });
  const s0 = +(await p.inputValue(K.kaydirici)),
    saat0 = await p.textContent(K.saat);
  await p
    .waitForFunction(
      ([s0, saat0]) => +document.getElementById('tkSl').value > s0 && document.getElementById('tkSaat').textContent !== saat0,
      [s0, saat0],
      { timeout: 8000 }
    )
    .catch(() => {});
  dogrula(+(await p.inputValue(K.kaydirici)) > s0, 'oynarken zaman çubuğu ilerlemeli');
  // iz kısa (30×'te ~2,5 sn): her adımdan önce çubuk istenen yere alınır; oynatma bu arada bittiyse yeniden başlatılır
  const oynaBuradan = async deger => {
    await p.locator(K.kaydirici).fill(deger);
    if ((await p.getAttribute(K.oynat, 'aria-label')) === 'Oynat') await p.click(K.oynat);
  };
  await oynaBuradan('300');
  await ekran(A, 'tekrar-oynuyor');
  // haritanın kaynak yazısı (haritaların kullanım koşulu) oynatma panelinin altında yarım kalmaz
  const yazi = await p.evaluate(panel => {
    const a = document.querySelector('.ana-harita .leaflet-control-attribution').getBoundingClientRect(),
      b = document.querySelector(panel).getBoundingClientRect();
    return {
      yazi: [a.top, a.bottom],
      panel: [b.top, b.bottom],
      acik: a.height > 0 && a.top >= 0 && (a.bottom <= b.top || a.top >= b.bottom)
    };
  }, K.panel);
  dogrula(yazi.acik, 'haritanın kaynak yazısı oynatma panelinin altında: ' + JSON.stringify(yazi));
  // oynatılan araç da panelin altında kalmaz: harita ardından gelir
  for (const x of [0, 250, 500, 750, 1000]) {
    await p.locator(K.kaydirici).fill(String(x));
    const y = await p.evaluate(panel => {
      const a = document.querySelector('.leaflet-marker-pane .arac-isaret.komuta').getBoundingClientRect(),
        b = document.querySelector(panel).getBoundingClientRect(),
        u = document.getElementById('ustKap').getBoundingClientRect(),
        o = [a.left + a.width / 2, a.top + a.height / 2].map(Math.round);
      return {
        arac: o,
        ust: Math.round(u.bottom),
        panel: Math.round(b.top),
        acik: o[1] > u.bottom && o[1] < b.top && o[0] > 0 && o[0] < innerWidth
      };
    }, K.panel);
    dogrula(y.acik, 'oynatılan araç görünen haritada olmalı (' + x + '): ' + JSON.stringify(y));
  }
  await oynaBuradan('0');
  const oynarken = await kareSay(A, 1500, DONGU);
  // duraklat: çubuk başa alınır (oynuyorsa ~2,5 sn daha sürer); oynatma bitmişse ilk dokunuş yeniden başlatır, ikincisi
  // duraklatır. Duraklatılmış oynatma sonda değildir (bitmiş oynatmadan ayrılır)
  await p.locator(K.kaydirici).fill('0');
  await p.click(K.oynat);
  if ((await p.getAttribute(K.oynat, 'aria-label')) === 'Duraklat') await p.click(K.oynat);
  const s1 = await p.inputValue(K.kaydirici);
  dogrula((await p.getAttribute(K.oynat, 'aria-label')) === 'Oynat' && +s1 < 1000, 'duraklat (çubuk ' + s1 + ')');
  const durunca = await kareSay(A, 1500, DONGU),
    tumu = await kareSay(A, 1500);
  dogrula((await p.inputValue(K.kaydirici)) === s1, 'duraklatınca çubuk durmalı');
  yaz(
    '   tekrar oynatma döngüsünün kareleri (1,5 sn): kapalı ' +
      kapali +
      ' · oynarken ' +
      oynarken +
      ' · duraklatılmış ' +
      durunca +
      ' (sayfadaki bütün kare istekleri duraklatılmışken: ' +
      tumu +
      ')'
  );
  // yüklü makinede başsız tarayıcının kare hızı 10–30/sn'ye düşebilir: oynarken döngü çalışır, kapalıyken ve
  // duraklatılmışken hiç kare istemez
  dogrula(
    oynarken >= 5 && kapali === 0 && durunca === 0,
    'kare döngüsü yalnız oynarken çalışmalı (kapalı ' + kapali + ', oynarken ' + oynarken + ', duraklatılmış ' + durunca + ')'
  );
  // sar: zaman çubuğu yarıya → saat ve yol değişir
  const once = { saat: await p.textContent(K.saat), yol: await p.textContent(K.yol) };
  await p.locator(K.kaydirici).fill('0');
  const bas = { saat: await p.textContent(K.saat), yol: await p.textContent(K.yol) };
  await p.locator(K.kaydirici).fill('1000');
  const son = { saat: await p.textContent(K.saat), yol: await p.textContent(K.yol) };
  dogrula(bas.yol === '0' && +son.yol >= 1 && bas.saat !== son.saat, 'sarma: ' + JSON.stringify({ once, bas, son }));
  await p.locator(K.kaydirici).fill('500');
  await ekran(A, 'tekrar-duraklatildi');
  await tasmaYok(A, K.panel, 'tekrar oynatma paneli');
  // Android geri tuşu kapatır: katman ve döngü temizlenir
  await geri(A);
  await p.waitForSelector(K.panel + '[hidden]', { state: 'attached' });
  dogrula(
    !(await p.evaluate(() => document.body.classList.contains('tkAcik'))) && !(await p.locator('.oynat-rota').count()),
    'kapanınca iz ve kip temizlenmeli'
  );
  const c1 = await canli();
  dogrula(c1.gorunen >= 1, 'kapanınca canlı araç işaretleri geri gelmeli: ' + JSON.stringify(c1));
  dogrula((await ortala()) === ortala0 && (await p.isVisible('#hrtCubuk')), 'kapanınca harita çubuğu ve "Araca dön" eski hâline dönmeli');
  const sonra = await kareSay(A, 1500, DONGU);
  dogrula(sonra === 0, 'kapanınca kare döngüsü durmalı (' + sonra + ')');
}

// ── 11) Konvoydan ayrılma: araç çekimsizken ayrılır; "ayrıldı" satırı bağlantı gelince yazılır, ana araç aracı
//        listeden çıkarır (satır yazılamasaydı araç 10 dakika sonra "konum yok" diye sorunlu görünürdü) ──
async function ayrilBolumu(dunya) {
  const A = T.A,
    C = T.C,
    { sunucu } = dunya,
    R = KONVOY.arac,
    c = hesapAl(dunya, KISILER.nisanci).c;
  const n0 = await aracSayisi(A);
  dogrula(n0 >= 4, 'ayrılmadan önce konvoy özeti: ' + (await metin(A, R.ozet)));
  await kartGoster(C);
  await cekim(C, false);
  await C.page.click(R.ayril);
  await C.page.waitForSelector('#ovOnay.open');
  dogrula(/^Konvoydan ayrılınsın mı\?$/.test(await metin(C, '#onT')), 'ayrılma sorusu: ' + (await metin(C, '#onT')));
  ONAY_ADI.ayril = await onayDugmesi(C, 'Ayrıl', true);
  await ekran(C, 'ayril-onay');
  await C.page.click('#onE');
  await toastBekle(C, /^Konum gönderimi durdu; ayrıldığınız bağlantı gelince bildirilecek$/);
  await C.page.waitForSelector(R.katil);
  dogrula(
    (await C.depoOku('it_ayrilBekle')) === 1 && (coz(dunya, 'v' + c) || {}).ayril === false,
    'çekimsizken ayrılış telefonda beklemeli: ' + JSON.stringify(coz(dunya, 'v' + c)).slice(0, 120)
  );
  await kartGoster(C);
  await ekran(C, 'ayril-cekimsiz');
  await cekim(C, true);
  await sunucu.bekle(() => (coz(dunya, 'v' + c) || {}).ayril === true, {
    aciklama: 'bağlantı gelince "ayrıldı" satırı yazılmadı',
    zamanAsimi: 20000
  });
  await bekle(async () => !(await C.depoOku('it_ayrilBekle')), { zamanAsimi: 5000, aciklama: 'bekleyen ayrılış temizlenmeli' });
  await A.page.waitForFunction(
    n => +((/(\d+) araç/.exec((document.getElementById('arcListeAna') || {}).textContent || '') || [])[1] || 0) === n,
    n0 - 1,
    { timeout: 30000 }
  );
  await konvoyDurumuAc(A);
  await A.page.waitForFunction(k => !document.getElementById('kdIc').textContent.includes(k), PLAKA_C, { timeout: 10000 });
  await pencereKapat(A, 'ovKd');
}

// ── 12) Plandan başlat ──
async function planBolumu(dunya) {
  const A = T.A,
    p = A.page,
    { sunucu } = dunya;
  if ((await A.depoOku('it_takip')) === 1) await intikalDurdur(A);
  await planlarAc(A);
  // hızlı konvoyun yerini aldığı, daha yola çıkılmamış güzergah Planlar'da adıyla durur (310)
  const plan = p.locator(KONVOY.plan.satir, { hasText: 'Çınarlı → Güneşli' }).first();
  await plan.locator(KONVOY.plan.baslat).click();
  await p.waitForSelector('#ovOnay.open');
  dogrula(/rotasıyla intikal başlatılsın mı\?/.test(await metin(A, '#ovOnay')), 'onay sorusu: ' + (await metin(A, '#ovOnay')));
  ONAY_ADI.baslat = await onayDugmesi(A, 'Başlat', false);
  await ekran(A, 'plan-onay');
  await A.yenilenmeBekle(() => p.click('#onE'));
  await p.waitForSelector('#ovHizliOk.open', { timeout: 25000 });
  // nereden nereye gidildiği yazar; plandan başlayan intikal "hızlı konvoy" diye duyurulmaz (v259)
  dogrula(/^Çınarlı → Güneşli/.test(await metin(A, '#hzOkAlt')), 'başlayan güzergah: ' + (await metin(A, '#hzOkAlt')));
  await ekran(A, 'plan-tamam');
  const g = coz(dunya, 'g');
  dogrula(g && g.pts.length === 4 && g.pts[3][2] === 'Güneşli', 'plandan yayılan güzergah: ' + JSON.stringify(g && g.pts.map(x => x[2])));
  await sunucu.bekle(() => ileti(dunya, /^▶ İNTİKAL başladı: Çınarlı → Güneşli$/), {
    aciklama: 'plandan başlatma iletisi',
    zamanAsimi: 20000
  });
  dogrula((await A.depoOku('it_takip')) === 1, 'takip başlamalı');
  await pencereKapat(A, 'ovHizliOk');
}

// ── koşturucu ──
const dunya = await dunyaKur();
const tarayici = await tarayiciAc({
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, EXCLUDE ' + new URL(dunya.url).hostname
  ]
});
let kod = 0;
const t0 = Date.now();
const bolum = async (ad, f, ozet) => {
  if (!BOLUM.has(ad)) return;
  const b = Date.now();
  await f();
  yaz('✓ ' + ad + ': ' + ozet + ' (' + ((Date.now() - b) / 1000).toFixed(1) + ' sn)');
};
try {
  // A: kurucu, ana araç. Konvoy ve ihlal okumaları başta bozuk (hata durumları için); konum başta yok
  T.A = await telefonKur(dunya, tarayici, 'A', KISILER.kurucu, { kurucu: true, kurulum: true, konum: null, depo: { it_izle: 0 } });
  ARIZA.v = ARIZA.h = 'hata';
  await okumaArizasiKur(T.A);
  await T.A.git('#a=' + dunya.kurulum.kisa.kod);
  if (!BOLUM.has('durum')) ARIZA.v = ARIZA.h = '';
  await bolum('hiznot', hiznotBolumu, 'bilgi notu 5 örnek kayıtta v220 ile bayt bayt aynı');
  await bolum('durum', () => durumBolumu(dunya), 'konvoy durumu ve hız ihlalleri: hata, yükleniyor, boş; kayıtsız tekrar oynatma');
  await bolum('hizli', () => hizliBolumu(dunya), 'konum bekleniyor/yok, haritadan seçim + geri tuşu, varış, ara durak, başlat, linkler');
  await bolum('arac', () => aracBolumu(dunya, tarayici), 'davetle katılma, tip seçici, hata, düzenleme; özet, işaret, ayrıntı, durum sor');
  await bolum('kd', () => kdBolumu(dunya, tarayici), '4 araç (önde, geride, sessiz), aralık, uyarı şeridi, yalnız değişen satır');
  await bolum(
    'ihlal',
    () => ihlalBolumu(dunya),
    'uyarı, kayıt, çekimsiz bekleme, gönderim, bildirim; liste, ayrıntı, bilgi notu, sınır, silme'
  );
  await bolum(
    'rota',
    () => rotaBolumu(dunya),
    'eşik 500 m; hareketten önce ileti yok; sapma → uyarı iletisi, ana araçta rota dışında, geri dönüş'
  );
  await bolum('duz', () => duzBolumu(dunya, tarayici), 'yol verisi yok (düz çizgi): eşik notu, sapmada ileti yok');
  await bolum('yetkisiz', yetkisizBolumu, 'hız ihlalleri yetkisiz hesaba ve sürücüye kapalı');
  await bolum('tekrar', () => tekrarBolumu(dunya), 'oynat, hız, duraklat, sar; kare döngüsü yalnız oynarken; geri tuşu kapatır');
  await bolum('ayril', () => ayrilBolumu(dunya), 'çekimsiz ayrılma: onay, bekleyen satır, bağlantı gelince yazılır, listeden çıkar');
  await bolum('plan', () => planBolumu(dunya), 'plandan başlat: onay → yenileme → konvoy başladı');
  await bolum(
    'toplu',
    () => topluBolumu(dunya, tarayici),
    'toplu silme: seçim, vazgeçme, kesinti, 130 kayıt; yetkili yalnız sunucu izin verirse, sürücü hiç'
  );
  if (Object.keys(KUTU).length)
    yaz(
      '   komutan mesajı kutusu "Sonra" ile kapatıldı: ' +
        Object.entries(KUTU)
          .map(([k, n]) => k + ' ' + n)
          .join(', ')
    );
  const ad = Object.keys(ONAY_ADI);
  if (ad.length)
    yaz(
      '   onay düğmesi adları (' +
        ad.join(', ') +
        '): ' +
        (ad.every(k => ONAY_ADI[k]) ? 'sınandı' : 'çekirdeğin onay()\'ı seçeneksiz; "Evet" kaldı, sınanmadı')
    );
  for (const t of TELEFONLAR) dogrula(t.hatalar().length === 0, t.ad + ' sayfa hatası: ' + t.hatalar().join(' | '));
  dogrula(dunya.sunucu.uyarilar.length === 0, 'sunucu uyarısı: ' + dunya.sunucu.uyarilar.join(' | '));
  dogrula(
    dunya.sunucu.istekBul(k => k.engellendi).length === 0,
    'taklit edilmeyen dış istek: ' +
      dunya.sunucu
        .istekBul(k => k.engellendi)
        .map(k => k.ad + k.yol.slice(0, 60))
        .join(' | ')
  );
  yaz('GEÇTİ · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn · ' + EN + 'x' + BOY);
} catch (e) {
  console.error('BAŞARISIZ:', e);
  if (OLAY.length) console.error('gezinme/çökme:', OLAY.slice(-12).join(' | '));
  console.error(
    'son istekler:\n' +
      dunya.sunucu.istekler
        .slice(-12)
        .map(k => '   ' + istekOzeti(k))
        .join('\n')
  );
  const klasor = EKRAN || path.join(path.dirname(new URL(import.meta.url).pathname), 'cikti');
  fs.mkdirSync(klasor, { recursive: true });
  for (const t of TELEFONLAR) {
    try {
      await t.page.screenshot({ path: path.join(klasor, 'konvoy-HATA-' + t.ad + '-' + EN + '.png') });
      console.error(t.ad + ': açık pencereler ' + JSON.stringify(await t.acikPencereler()) + ' · toast ' + JSON.stringify(await t.toast()));
      if (t.hatalar().length) console.error(t.ad + ' hataları:', t.hatalar());
    } catch (_) {}
  }
  kod = 1;
} finally {
  await tarayici.close();
  await dunya.kapat();
}
process.exit(kod);
