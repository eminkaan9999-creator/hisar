#!/usr/bin/env node
// "ses" alanının uçtan uca sınaması: sesli uyarılar (aç/kapa, kontrol noktasına yaklaşınca okuma), Ses seçimi penceresi,
// sesli asistan (yazılı ve sesli komutlar, geri sayım, hatırlatıcı, onay sorusu) ve yapay zekâ sohbeti (sahte sunucuyla).
// Konuşma (speechSynthesis), konuşma tanıma (SpeechRecognition) ve ses bağlamı (AudioContext) sahtedir; çağrılar kaydedilir.
//
//   node derle.mjs && node sinama/akis/ses.mjs                     390×844, ekranlar sinama/akis/cikti/ses/ altına
//   node sinama/akis/ses.mjs --boyut=360x640 --ekran=<klasör>       başka ekran boyu ve ekran görüntüsü klasörü
//   --kapi=8900 (uygulama sunucusunun kapısı; verilmezse 8900)
// Çıkış kodu: 0 geçti · 1 doğrulama tutmadı ya da beklenmeyen hata.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  kurulumUret,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  menuSec,
  pencereKapat,
  intikalBaslat,
  konumYurut,
  satirCoz,
  bekle,
  dogrula,
  istekOzeti,
  KISILER
} from '../dunya.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
const [GEN, YUK] = (arg('boyut') || '390x844').split('x').map(Number);
const EKRAN = arg('ekran') || path.join(path.dirname(fileURLToPath(import.meta.url)), 'cikti', 'ses');
const KAPI = +(arg('kapi') || 8900);
const bas = Date.now();
const yaz = (...a) => console.log('[' + ((Date.now() - bas) / 1000).toFixed(1).padStart(5) + ' sn]', ...a);

// ─────────────────────────── güzergah: ilk kontrol noktası başlangıçtan tam istenen uzaklıkta, güneyde ───────────────────────────
const ENLEM0 = 39.7079,
  BOYLAM0 = 34.4588,
  METRE_DERECE = 111195; /* 1 derece enlem ≈ 111,2 km */
const guneyde = m => [+(ENLEM0 - m / METRE_DERECE).toFixed(6), BOYLAM0];
const noktalar = ilkKm => [
  ['YÇN', 'YBN', 'Çınarlı', '', ENLEM0, BOYLAM0, 0],
  ['YKN-1', 'YKN-2', 'Akpınar', '', ...guneyde(ilkKm), 0],
  ['YKN-2', 'YKN-1', 'Yeşiltepe', '', 39.574, 33.8497, 1],
  ['YBN', 'YÇN', 'Güneşli', '', 39.9004, 32.8322, 0]
];
const GUZERGAH_ADLARI = ['Çınarlı', 'Akpınar', 'Yeşiltepe', 'Güneşli'];

/**
 * Sayfada, uygulamadan önce çalışır: konuşma, konuşma tanıma ve ses bağlamı yerine denetlenebilir sahteler koyar.
 * window.__ses: okunan (konuşma kaydı), dinleme (açılan tanımalar), ses (ses bağlamı çağrıları), konus/duyur/sustur/hata (tanımayı sürer).
 */
function sahteSes() {
  const K = (window.__ses = { okunan: [], dinleme: [], ses: [], dinleyen: null, sure: 200, harf: 6 });
  // ---- konuşma ----
  const SESLER = [
    { name: 'Google Türkçe', lang: 'tr-TR', voiceURI: 'Google Türkçe', localService: false, default: false },
    { name: 'Cem', lang: 'tr-TR', voiceURI: 'com.apple.voice.compact.tr-TR.Cem', localService: true, default: false },
    { name: 'Yelda', lang: 'tr-TR', voiceURI: 'com.apple.voice.compact.tr-TR.Yelda', localService: true, default: true },
    { name: 'Samantha', lang: 'en-US', voiceURI: 'com.apple.voice.compact.en-US.Samantha', localService: true, default: false }
  ];
  function Soz(t) {
    this.text = String(t == null ? '' : t);
    this.lang = '';
    this.rate = 1;
    this.pitch = 1;
    this.volume = 1;
    this.voice = null;
    this.onstart = this.onend = this.onerror = null;
  }
  const sira = [],
    dinleyici = new Set();
  let simdiki = null;
  const sonraki = () => {
    if (simdiki || !sira.length) return;
    const u = (simdiki = sira.shift());
    setTimeout(() => u.onstart && u.onstart({ utterance: u }), 0);
    setTimeout(
      () => {
        if (simdiki !== u) return;
        simdiki = null;
        try {
          if (u.onend) u.onend({ utterance: u });
        } finally {
          sonraki();
        }
      },
      Math.min(1500, K.sure + u.text.length * K.harf)
    );
  };
  const SS = {
    get speaking() {
      return !!simdiki;
    },
    get pending() {
      return sira.length > 0;
    },
    paused: false,
    onvoiceschanged: null,
    getVoices: () => SESLER.slice(),
    speak(u) {
      K.okunan.push({
        t: u.text,
        ses: (u.voice && u.voice.name) || '',
        ton: u.pitch,
        hiz: u.rate,
        sessiz: u.volume === 0,
        zaman: Date.now()
      });
      sira.push(u);
      sonraki();
    },
    cancel() {
      const L = [simdiki, ...sira.splice(0)].filter(Boolean);
      simdiki = null;
      L.forEach(u => setTimeout(() => u.onerror && u.onerror({ error: 'interrupted', utterance: u }), 0));
    },
    pause() {},
    resume() {},
    addEventListener(t, f) {
      if (t === 'voiceschanged') dinleyici.add(f);
    },
    removeEventListener(t, f) {
      dinleyici.delete(f);
    }
  };
  K.SS = SS;
  K.sesDinleyiciSayisi = () => dinleyici.size;
  try {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => SS });
  } catch (_) {}
  window.SpeechSynthesisUtterance = Soz;
  // ---- konuşma tanıma ----
  class Tanima {
    constructor() {
      this.lang = '';
      this.interimResults = false;
      this.continuous = false;
      this.maxAlternatives = 1;
      this.onstart = this.onresult = this.onerror = this.onend = null;
      this.__durum = 'yeni';
      K.dinleme.push(this);
    }
    start() {
      if (this.__durum !== 'yeni') throw new DOMException('tanıma zaten başladı', 'InvalidStateError');
      this.__durum = 'dinliyor';
      K.dinleyen = this;
      setTimeout(() => this.onstart && this.onstart({}), 0);
    }
    stop() {
      this.__son();
    }
    abort() {
      this.__son('aborted');
    }
    __son(hata) {
      if (this.__durum !== 'dinliyor') return;
      this.__durum = 'bitti';
      if (K.dinleyen === this) K.dinleyen = null;
      setTimeout(() => {
        if (hata && this.onerror) this.onerror({ error: hata });
        if (this.onend) this.onend({});
      }, 0);
    }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Tanima;
  const sonuc = (t, kesin, alt) => {
    const a = [t, ...(kesin ? alt || [] : [])].map(x => ({ transcript: x, confidence: 0.9 }));
    a.isFinal = kesin;
    return a;
  };
  // tanımaya söz iletir (bitirmeden): kesin değilse ara sonuçtur
  K.duyur = (metin, kesin = true, alt = []) => {
    const r = K.dinleyen;
    if (!r || !r.onresult) return false;
    r.onresult({ resultIndex: 0, results: [sonuc(metin, kesin, alt)] });
    return true;
  };
  // bir cümle söylenir ve tanıma biter
  K.konus = (metin, alt = []) => {
    const r = K.dinleyen;
    if (!r) return false;
    if (r.interimResults) K.duyur(metin.split(' ')[0], false);
    K.duyur(metin, true, alt);
    r.__son();
    return true;
  };
  K.sustur = () => (K.dinleyen ? (K.dinleyen.__son('no-speech'), true) : false);
  K.hata = kod => (K.dinleyen ? (K.dinleyen.__son(kod), true) : false);
  // ---- ses bağlamı (bip sesleri) ----
  function SesBaglami() {
    K.ses.push('baglam');
    this.state = 'running';
    this.currentTime = 0;
    this.destination = {};
  }
  SesBaglami.prototype.createOscillator = function () {
    K.ses.push('osilator');
    const o = { frequency: { value: 0 }, connect: x => x, start: () => K.ses.push('cal'), stop: () => {} };
    return o;
  };
  SesBaglami.prototype.createGain = () => ({ gain: { value: 1 }, connect: x => x });
  SesBaglami.prototype.resume = () => Promise.resolve();
  SesBaglami.prototype.close = () => Promise.resolve();
  window.AudioContext = window.webkitAudioContext = SesBaglami;
}

// Bildirim şeridi ve onay kutusu gözcüleri: kısa süre görünen şeyler de kaydedilsin
async function gozcuKur(T) {
  await T.page.evaluate(() => {
    const t = document.getElementById('toast');
    window.__toastlar = [];
    new MutationObserver(() => {
      if (t.textContent) window.__toastlar.push(t.textContent);
    }).observe(t, { childList: true, characterData: true, subtree: true });
    window.__onaySay = 0;
    const o = document.getElementById('ovOnay');
    let acik = false;
    new MutationObserver(() => {
      const a = o.classList.contains('open');
      if (a && !acik) window.__onaySay++;
      acik = a;
    }).observe(o, { attributes: true, attributeFilter: ['class'] });
  });
}

// ─────────────────────────── yardımcılar ───────────────────────────
const ekran = async (T, ad) => {
  const f = path.join(EKRAN, ad + '-' + GEN + '.png');
  await T.page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await T.ekranGoruntusu(f);
  yaz('  ekran:', path.basename(f));
};
const okunanlar = T => T.page.evaluate(() => window.__ses.okunan.filter(o => !o.sessiz && o.t.trim()).map(o => ({ ...o })));
async function okunduBekle(T, rx, { sonra = 0, zamanAsimi = 10000, aciklama = '' } = {}) {
  let son = null;
  await bekle(
    async () => {
      const L = (await okunanlar(T)).slice(sonra);
      son = L.find(o => rx.test(o.t)) || null;
      return son;
    },
    { zamanAsimi, aciklama: aciklama || 'okunmadı: ' + rx }
  );
  return son;
}
const okunanSay = async T => (await okunanlar(T)).length;
const toastBekle = (T, rx, zamanAsimi = 8000) =>
  T.page.waitForFunction(([k, b]) => window.__toastlar.some(t => new RegExp(k, b).test(t)), [rx.source, rx.flags], { timeout: zamanAsimi });
const depo = (T, k) => T.depoOku(k);
const panelAcik = T => T.page.evaluate(() => document.getElementById('asPanel').classList.contains('open'));
// mevcut balonları işaretler: sonraki cevap yalnız yenilerde aranır
const yeniTur = T => T.page.evaluate(() => document.querySelectorAll('#asAkis .balon').forEach(b => (b.dataset.eski = '1')));
async function cevap(T, rx, { zamanAsimi = 10000 } = {}) {
  const h = await T.page.waitForFunction(
    ([k, b]) => {
      const r = new RegExp(k, b);
      for (const x of document.querySelectorAll('#asAkis .balon:not([data-eski]):not(.giden):not(.as-gecici)')) {
        const m = x.querySelector('.as-metin');
        if (m && r.test(m.textContent))
          return {
            metin: m.textContent,
            kim: (x.querySelector('.balon-kim') || {}).textContent || '',
            alt: (x.querySelector('.balon-alt') || {}).textContent || '',
            html: x.innerHTML
          };
      }
      return null;
    },
    [rx.source, rx.flags],
    { timeout: zamanAsimi }
  );
  return h.jsonValue();
}
async function yazGonder(T, metin) {
  await yeniTur(T);
  await T.page.fill('#asGirdi', metin);
  await T.page.press('#asGirdi', 'Enter');
}
const dinliyorMu = T => T.page.evaluate(() => !!window.__ses.dinleyen);
const dinlemeBekle = T => T.page.waitForFunction(() => !!window.__ses.dinleyen && !document.getElementById('asDurumEt').hidden);
/* asistanı açar ve dinletir: Menü → Diğer işler → Sesli asistan (v242: haritadaki asistan düğmesi kalktı; satır aynı işi yapar,
   asistanBaslat). Satır kapalı menüde olduğundan kullanıcının dokunuşu satırın kendi click'iyle verilir (menuSec gibi) */
const asistanAc = T => T.page.evaluate(() => document.getElementById('bAsistan').click());
// mikrofonu açar: pencere açıksa içindeki mikrofon düğmesi, değilse menüdeki Sesli asistan satırı
async function mikrofonAc(T) {
  if (await panelAcik(T)) await T.page.click('#asMik');
  else await asistanAc(T);
  await dinlemeBekle(T);
}
async function sesliSoyle(T, metin, alt = []) {
  if (!(await dinliyorMu(T))) await mikrofonAc(T);
  await yeniTur(T);
  dogrula(await T.page.evaluate(([m, a]) => window.__ses.konus(m, a), [metin, alt]), 'tanıma dinlemiyordu: ' + metin);
}
// dinleme göstergesi: asistan düğmesi (gizli de olsa durum sınıflarını taşır) ve dinleyen tanıma
const animasyon = T =>
  T.page.evaluate(() => {
    const b = document.getElementById('fAsist');
    return {
      ad: window.__ses.dinleyen ? 'nabiz' : 'none',
      on: b.classList.contains('on'),
      ana: b.classList.contains('ana'),
      basili: b.getAttribute('aria-pressed')
    };
  });
// görünen öğelerin dokunma alanı (en küçük kenar)
const olcu = (T, sec) =>
  T.page.evaluate(
    s =>
      [...document.querySelectorAll(s)]
        .filter(e => e.offsetParent !== null)
        .map(e => {
          const r = e.getBoundingClientRect();
          return { s, en: Math.round(r.width), boy: Math.round(r.height) };
        }),
    sec
  );
// seçici ya da [seçici, en küçük boy]: çip 36 px görünür, ::before ile 44 px'e genişleyen dokunma alanı tasarım sisteminindir
async function dokunmaDenetle(T, seciciler) {
  for (const x of seciciler) {
    const [s, enAz] = Array.isArray(x) ? x : [x, 44];
    const L = await olcu(T, s);
    dogrula(L.length > 0, 'ölçülecek görünür öğe yok: ' + s);
    for (const o of L) dogrula(o.en >= 44 && o.boy >= enAz, 'dokunma alanı küçük: ' + JSON.stringify(o));
  }
}
const mesajIstekleri = (S, ad) => S.istekBul({ telefon: ad, ad: 'konum', islem: 'yaz', ek: /^c[0-9a-z]{10}$/ });
const asistanIstekleri = (S, ad) => S.istekBul({ telefon: ad, ad: 'asistan', islem: 'sohbet' });
async function mesajMetniBekle(S, kurulum, kanal, ad, once, parca) {
  const k = await S.bekle(() => mesajIstekleri(S, ad)[once], { aciklama: ad + ': mesaj sunucuya yazılmadı (' + parca + ')' });
  dogrula(k.durum === 200, 'mesaj yazma reddedildi: ' + istekOzeti(k));
  const satir = S.satir(kanal, k.ek);
  const coz = JSON.stringify(satirCoz(kurulum, satir.veri));
  dogrula(coz.includes(parca), 'sunucudaki mesajda "' + parca + '" yok: ' + coz.slice(0, 300));
  return k;
}
async function adim(ad, f) {
  const t = Date.now();
  yaz('▶ ' + ad);
  await f();
  yaz('  tamam (' + ((Date.now() - t) / 1000).toFixed(1) + ' sn)');
}

// ─────────────────────────── dünya ───────────────────────────
const kurulum = kurulumUret({ noktalar: noktalar(5350) });
const dunya = await dunyaKur({ kurulum, uygulama: { port: KAPI } });
const { sunucu, kanal } = dunya;
/* şablondaki <link rel=preconnect> gerçek sunucuya, istek yönlendirmesinin (route) göremediği bir bağlantı açar.
   Tarayıcı bu alanın kapı aralığındaki kapalı bir yerel kapıyı vekil sanar: yerel adres dışındaki her bağlantı makineden çıkmadan düşer. */
const tarayici = await tarayiciAc({
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  proxy: { server: 'http://127.0.0.1:8909', bypass: '127.0.0.1,localhost' }
});
const telefonlar = [];
let kod = 0;
const baglam = { viewport: { width: GEN, height: YUK } };
async function telefon(ad, sec) {
  const T = await telefonAc(tarayici, sunucu, { url: dunya.url, ad, kurulumYolu: 'yerel', ac: false, baglam, ...sec });
  telefonlar.push(T);
  await T.context.addInitScript(sahteSes);
  await T.git('');
  await gozcuKur(T);
  return T;
}

try {
  yaz('ses sınaması · ' + GEN + '×' + YUK + ' · ' + dunya.url);
  // rehberde ikinci kişi (kişiye mesaj komutu için): uygulamayı bir kez açıp izleyen kaydını (w<c>) yazar
  const hesapM = hazirHesap(sunucu, kurulum, { profil: KISILER.surucu });
  const M = await telefon('M', { kurulum, hesap: hesapM });
  await sunucu.bekle(() => sunucu.satir(kanal, 'w' + hesapM.c), { aciklama: 'ikinci kişinin izleyen kaydı yazılmadı' });
  await M.kapat();
  const hesap = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
  sunucu.asistan.var = true; /* sunucuda yapay zekâ var (uygulama bunu bir saat aklında tutar) */
  const A = await telefon('A', { kurulum, hesap });
  const p = A.page;

  await adim('açılış: sahteler yerinde, asistan menüde (haritada düğme yok)', async () => {
    dogrula(
      await p.evaluate(() => window.speechSynthesis === window.__ses.SS && typeof window.soyle === 'function'),
      'sahte konuşma yerleşmedi'
    );
    const d = await p.evaluate(() => {
      const b = document.getElementById('fAsist'),
        s = document.getElementById('bAsistan');
      return {
        haritada: !!b && b.getClientRects().length > 0,
        menude: !!s && !!s.closest('#menuDiger') && !s.hidden && !s.classList.contains('menu-gizli'),
        ad: s && s.querySelector('.satir-ad') ? s.querySelector('.satir-ad').textContent.trim() : ''
      };
    });
    dogrula(!d.haritada && d.menude && d.ad === 'Sesli asistan', 'asistan girişi menüde olmalı, haritada düğme olmamalı: ' + JSON.stringify(d));
    const an = await animasyon(A);
    dogrula(an.ad === 'none' && !an.on && an.basili === 'false', 'dinlemiyorken düğme sakin olmalı: ' + JSON.stringify(an));
    await ekran(A, 'ana-ekran-asistan-dugmesi');
  });

  await adim('sesli uyarılar: menüden kapat / aç (kayıt + menü durumu + okuma)', async () => {
    const durum = id =>
      p.evaluate(i => {
        const b = document.getElementById(i),
          d = b.querySelector('[data-durum]');
        return { metin: d && !d.hidden ? d.textContent : '', basili: b.getAttribute('aria-pressed') };
      }, id);
    dogrula(
      JSON.stringify(await durum('bSes')) === JSON.stringify({ metin: 'Açık', basili: 'true' }),
      'başta açık görünmeli: ' + JSON.stringify(await durum('bSes'))
    );
    dogrula((await durum('bYonT')).metin === '', 'ses açıkken yön tarifi satırında uyarı olmamalı');
    await menuSec(A, 'bSes');
    await bekle(async () => (await depo(A, 'it_ses')) === 0, { aciklama: 'it_ses 0 yazılmadı' });
    dogrula(JSON.stringify(await durum('bSes')) === JSON.stringify({ metin: 'Kapalı', basili: 'false' }), 'kapalı görünmeli');
    dogrula((await durum('bYonT')).metin === 'Ses kapalı', 'yön tarifi satırı "Ses kapalı" demeli');
    await toastBekle(A, /^Sesli uyarılar kapatıldı$/);
    const n = await okunanSay(A);
    await p.evaluate(() => window.soyle('Deneme uyarısı'));
    dogrula((await okunanSay(A)) === n, 'kapalıyken uyarı okunmamalı');
    await menuSec(A, 'bSes');
    await bekle(async () => (await depo(A, 'it_ses')) === 1, { aciklama: 'it_ses 1 yazılmadı' });
    dogrula((await durum('bSes')).metin === 'Açık' && (await durum('bYonT')).metin === '', 'yeniden açık görünmeli');
    await okunduBekle(A, /^Sesli uyarılar açık$/, { sonra: n });
    await toastBekle(A, /^Sesli uyarılar açıldı$/);
  });

  await adim('ses seçimi: liste, ses seç, ton/hız, dene, kaydet, yeniden aç, varsayılana dön', async () => {
    await menuSec(A, 'bSesSec');
    await p.waitForSelector('#ovSesSec.open');
    const satirlar = () =>
      p.$$eval('#ssListe [role=option]', L =>
        L.map(b => ({
          ad: b.querySelector('.satir-ad').textContent,
          secili: b.getAttribute('aria-selected'),
          sinif: b.classList.contains('secili')
        }))
      );
    let L = await satirlar();
    dogrula(
      L.map(x => x.ad).join('|') === 'Otomatik|Google Türkçe|Cem',
      'ses listesi (Yelda ve İngilizce ses listelenmez): ' + JSON.stringify(L)
    );
    dogrula(L[0].secili === 'true' && L[0].sinif && L.filter(x => x.secili === 'true').length === 1, 'başta Otomatik seçili olmalı');
    dogrula(await p.isChecked('#ssAcik'), 'sesli uyarılar anahtarı açık olmalı');
    await dokunmaDenetle(A, ['#ssListe [role=option]', '#ssDene', '#ovSesSec .p-kapat']);
    await ekran(A, 'ses-secimi-varsayilan');

    let n = await okunanSay(A);
    await p.click('#ssListe [role=option]:has-text("Cem")');
    await bekle(async () => (await depo(A, 'it_sesAdi')) === 'Cem', { aciklama: 'seçilen ses kaydedilmedi' });
    let o = await okunduBekle(A, /^300 metre sonra sağa dönün$/, { sonra: n });
    dogrula(o.ses === 'Cem', 'örnek cümle seçilen sesle okunmalı: ' + JSON.stringify(o));
    L = await satirlar();
    dogrula(L[2].secili === 'true' && L[2].sinif && L[0].secili === 'false', 'Cem seçili görünmeli: ' + JSON.stringify(L));

    n = await okunanSay(A);
    await p.fill('#ssTon', '1.2');
    await bekle(async () => (await depo(A, 'it_sesTon')) === 1.2, { aciklama: 'ses tonu kaydedilmedi' });
    o = await okunduBekle(A, /^300 metre/, { sonra: n });
    dogrula(o.ton === 1.2, 'yeni tonla okunmalı: ' + JSON.stringify(o));
    n = await okunanSay(A);
    await p.fill('#ssHiz', '0.8');
    await bekle(async () => (await depo(A, 'it_konusmaHiz')) === 0.8, { aciklama: 'okuma hızı kaydedilmedi' });
    o = await okunduBekle(A, /^300 metre/, { sonra: n });
    dogrula(o.hiz === 0.8 && o.ton === 1.2 && o.ses === 'Cem', 'yeni hızla okunmalı: ' + JSON.stringify(o));
    dogrula((await p.textContent('#ssTonD')).trim() !== '' && (await p.textContent('#ssHizD')).trim() !== '', 'ayar değerleri yazılmalı');
    dogrula(await p.isVisible('#ssSifirla'), 'Varsayılana dön görünmeli');
    dogrula((await depo(A, 'it_sesHiz')) == null, 'mesajların sesli oynatma hızına (it_sesHiz) dokunulmamalı');

    // Sesi dene: okurken düğme "Durdur" olur, bitince eski hâline döner
    await p.evaluate(() => (window.__ses.harf = 60)); /* okuma uzun sürsün */
    await p.waitForSelector('#ssDene[aria-pressed=false]');
    n = await okunanSay(A);
    await p.click('#ssDene');
    await p.waitForFunction(
      () =>
        document.getElementById('ssDene').getAttribute('aria-pressed') === 'true' &&
        /Durdur/.test(document.getElementById('ssDene').textContent)
    );
    await ekran(A, 'ses-secimi-secili');
    await p.click('#ssDene'); /* ikinci dokunuş susturur */
    await p.waitForFunction(
      () =>
        document.getElementById('ssDene').getAttribute('aria-pressed') === 'false' &&
        /Sesi dene/.test(document.getElementById('ssDene').textContent)
    );
    await p.evaluate(() => (window.__ses.harf = 6));

    await pencereKapat(A, 'ovSesSec');
    await menuSec(A, 'bSesSec');
    await p.waitForSelector('#ovSesSec.open');
    L = await satirlar();
    dogrula(L[2].secili === 'true', 'yeniden açınca seçili ses görünmeli');
    dogrula((await p.inputValue('#ssTon')) === '1.2' && (await p.inputValue('#ssHiz')) === '0.8', 'yeniden açınca ayarlar yerinde olmalı');

    await p.click('#ssSifirla');
    await bekle(async () => (await depo(A, 'it_sesTon')) == null && (await depo(A, 'it_konusmaHiz')) == null, {
      aciklama: 'varsayılana dönmedi'
    });
    await toastBekle(A, /varsayılana döndü/);
    dogrula(!(await p.isVisible('#ssSifirla')), 'varsayılandayken düğme gizlenmeli');

    // Otomatik: doğal erkek sesi indirilmek istenir; sınamada ağ kitaplığı kesilir → telefonun sesiyle devam edilir
    n = await okunanSay(A);
    await p.click('#ssListe [role=option]:has-text("Otomatik")');
    await bekle(async () => (await depo(A, 'it_sesAdi')) == null, { aciklama: 'Otomatik seçilince kayıt silinmeli' });
    o = await okunduBekle(A, /^300 metre/, { sonra: n });
    dogrula(o.ses === 'Cem', 'Otomatik: adı erkek olan telefon sesi (Cem) kullanılmalı: ' + JSON.stringify(o));
    await sunucu.bekle(() => sunucu.istekBul(k => k.telefon === 'A' && k.tur === 'dis' && /vits-web/.test(k.yol) && k.kesildi).length, {
      aciklama: 'doğal ses kitaplığı istenmedi'
    });
    await p.waitForFunction(() => /indirilemedi/.test(document.getElementById('ovSesSec').textContent));
    await ekran(A, 'ses-secimi-dogal-ses-yok');
    await p.waitForSelector('#ssDene[aria-pressed=false]'); /* örnek cümle bitsin: okurken dokunuş susturur */
    n = await okunanSay(A);
    await p.click('#ssDene');
    await okunduBekle(A, /^300 metre/, { sonra: n, aciklama: 'doğal ses yokken telefonun sesiyle okunmalı' });

    await p.click('#ovSesSec .anahtar');
    await bekle(async () => (await depo(A, 'it_ses')) === 0, { aciklama: 'pencereden kapatılamadı' });
    dogrula((await p.textContent('#bSes [data-durum]')) === 'Kapalı', 'menü durumu pencereyle aynı olmalı');
    await ekran(A, 'ses-secimi-uyarilar-kapali');
    await p.click('#ovSesSec .anahtar');
    await bekle(async () => (await depo(A, 'it_ses')) === 1, { aciklama: 'pencereden açılamadı' });
    await pencereKapat(A, 'ovSesSec');
    dogrula(await p.evaluate(() => window.__ses.sesDinleyiciSayisi() === 0), 'pencere kapanınca ses listesi dinleyicisi kaldırılmalı');
  });

  await adim('intikal: kontrol noktasına 5 km kala bir kez sesli uyarı (sahte konum)', async () => {
    const n = await okunanSay(A);
    await intikalBaslat(A);
    dogrula(await p.evaluate(() => window.__ses.ses.includes('baglam')), 'intikal başlarken ses bağlamı açılmalı');
    let son = guneyde(0);
    const ilk = await okunanlar(A);
    dogrula(!ilk.slice(n).some(o => /kilometre kaldı/.test(o.t)), 'başlangıçta (5,35 km) uyarı okunmamalı');
    const r = await konumYurut(A, {
      dan: son,
      a: guneyde(5350),
      hiz: 45,
      adim: 1000,
      sure: 15000,
      kadar: async () => (await okunanlar(A)).slice(n).find(o => /kontrol noktasına 5 kilometre kaldı/.test(o.t))
    });
    dogrula(
      r.kosul && /^Akpınar kontrol noktasına 5 kilometre kaldı$/.test(r.kosul.t),
      '5 km uyarısı okunmadı: ' + JSON.stringify(r.kosul)
    );
    son = r.konum;
    await konumYurut(A, { dan: son, a: guneyde(5350), hiz: 45, adim: 1000, sure: 3000 });
    const say = (await okunanlar(A)).slice(n).filter(o => /5 kilometre kaldı/.test(o.t)).length;
    dogrula(say === 1, '5 km uyarısı bir kez okunmalı (okunan: ' + say + ')');
  });

  await adim('asistan: menüden açılınca dinler; yazı alanına dokununca mikrofon kapanır (boş durum)', async () => {
    await asistanAc(A);
    await p.waitForSelector('#asPanel.open');
    await dinlemeBekle(A);
    const an = await animasyon(A);
    dogrula(an.ad === 'nabiz' && an.on && an.ana && an.basili === 'true', 'dinlerken düğme nabız atmalı: ' + JSON.stringify(an));
    dogrula((await p.textContent('#asDurumEt')).includes('Dinliyor'), 'durum etiketi Dinliyor olmalı');
    dogrula(await p.isVisible('#asBos'), 'ilk açılışta boş durum görünmeli');
    await ekran(A, 'asistan-dinliyor');
    await p.click('#asGirdi');
    await p.waitForFunction(() => !window.__ses.dinleyen && document.getElementById('asDurumEt').hidden);
    dogrula((await animasyon(A)).ad === 'none', 'dinleme bitince nabız durmalı');
    dogrula(!(await p.$('#asAkis .balon')), 'mikrofon kapanınca "ses algılanamadı" yazılmamalı');
    const fs = await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('asGirdi')).fontSize));
    dogrula(fs >= 16, 'yazı alanı en az 16 px olmalı (iPhone yakınlaştırmasın): ' + fs);
    await dokunmaDenetle(A, ['#asMik', '#asGonder', '#asPanel .p-kapat', ['#asCipler .cip', 36]]);
    await ekran(A, 'asistan-bos');
    await pencereKapat(A, 'asPanel');
  });

  await adim('asistan sesli: sıradaki nokta → okunur, sohbet kipinde yeniden dinler, sessizlikte kapanır', async () => {
    const n = await okunanSay(A);
    await sesliSoyle(A, 'sıradaki nokta');
    const c = await cevap(A, /^Sıradaki nokta YKN-1 Akpınar\. .* kaldı, tahmini varış saat \d\d\.\d\d\.$/);
    await okunduBekle(A, /^Sıradaki nokta Ye Ka Ne 1 Akpınar\. .* kilometre kaldı/, { sonra: n }); /* okunurken kısaltmalar açılır */
    dogrula(await p.$('#asAkis .balon.giden:has-text("sıradaki nokta")'), 'söylenen söz balon olarak yazılmalı');
    await A.page.waitForFunction(() => window.__ses.dinleme.length >= 3 && !!window.__ses.dinleyen); /* ikinci dinleme */
    await ekran(A, 'asistan-cevap');
    await p.evaluate(() => window.__ses.sustur());
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'), null, { timeout: 8000 });
    yaz('  cevap:', c.metin);
  });

  // v242: basılı tut-konuş haritadaki asistan düğmesiyleydi; düğme kalktı, asistan menüden açılır
  await adim('menüden açılan asistan: "ne zaman varırız" sorusu cevaplanır', async () => {
    await sesliSoyle(A, 'ne zaman varırız');
    const d0 = await p.evaluate(() => window.__ses.dinleme.length);
    await cevap(A, /^Tahmini varış saat \d\d\.\d\d\./);
    /* cevap okunduktan sonra sohbet kipinde yeniden dinler; sessizlik ancak o zaman paneli kapatır (okunurken verilen sessizliği
       dinleyen olmadığı için kimse duymaz) */
    await p.waitForFunction(n => window.__ses.dinleme.length > n && !!window.__ses.dinleyen, d0, { timeout: 15000 });
    await p.evaluate(() => window.__ses.sustur());
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'), null, { timeout: 12000 });
  });

  await adim('mola: düğmeyle onay sorulur; sesli komutla sorulmaz (asOnaysiz)', async () => {
    await p.waitForSelector('#bMolaVer:not([hidden])');
    const once = await p.evaluate(() => window.__onaySay);
    await p.click('#bMolaVer');
    await p.waitForSelector('#ovOnay.open');
    dogrula((await p.evaluate(() => window.__onaySay)) === once + 1, 'düğmeyle mola onay sormalı');
    await p.click('#onH');
    dogrula(!(await p.evaluate(() => !!window.yolMola())), 'Hayır deyince mola başlamamalı');
    const n = await okunanSay(A);
    await sesliSoyle(A, 'mola ver');
    await cevap(A, /^Mola başlatıldı, saat \d\d\.\d\d\. Bilgi notuna eklendi\.$/);
    dogrula(await p.evaluate(() => !!window.yolMola()), 'sesli komutla mola başlamalı');
    dogrula((await p.evaluate(() => window.__onaySay)) === once + 1, 'sesli komutta onay kutusu açılmamalı');
    await okunduBekle(A, /^Mola başlatıldı/, { sonra: n });
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'), null, { timeout: 12000 });
    await sesliSoyle(A, 'mola bitti');
    await cevap(A, /^Mola sona erdi, saat \d\d\.\d\d\. İyi yolculuklar\.$/);
    dogrula(!(await p.evaluate(() => !!window.yolMola())), 'sesli komutla mola bitmeli');
    dogrula((await p.evaluate(() => window.__onaySay)) === once + 1, 'mola bitişinde de onay kutusu açılmamalı');
  });

  await adim('sesli konvoya mesaj: geri sayım, süre dolunca gönderilir', async () => {
    if (!(await panelAcik(A))) await mikrofonAc(A);
    const once = mesajIstekleri(sunucu, 'A').length;
    await sesliSoyle(A, 'konvoya mesaj yola çıkıyoruz');
    await p.waitForSelector('#asSayac:not([hidden])');
    dogrula(/Mesaj 3 saniye içinde konvoya gidecek/.test(await p.textContent('#asSayac')), 'geri sayım metni');
    await ekran(A, 'asistan-geri-sayim');
    dogrula(mesajIstekleri(sunucu, 'A').length === once, 'geri sayım bitmeden gönderilmemeli');
    await mesajMetniBekle(sunucu, kurulum, kanal, 'A', once, 'yola çıkıyoruz');
    await cevap(A, /^Mesaj konvoya gönderildi\.$/);
    dogrula(await p.isHidden('#asSayac'), 'geri sayım kartı kapanmalı');
  });

  await adim('sesli bildirim: geri sayım İptal ile durur, gönderilmez', async () => {
    if (!(await panelAcik(A))) await mikrofonAc(A);
    const once = mesajIstekleri(sunucu, 'A').length;
    await sesliSoyle(A, 'kaza var');
    await p.waitForSelector('#asSayac:not([hidden])');
    dogrula(/“Kaza var” bildirimi 5 saniye içinde gidecek/.test(await p.textContent('#asSayac')), 'bildirim geri sayım metni');
    await dokunmaDenetle(A, ['#asSayac button']);
    await ekran(A, 'asistan-geri-sayim-bildirim');
    await p.click('#asSayac button');
    await cevap(A, /^İptal edildi\.$/);
    dogrula(await p.isHidden('#asSayac'), 'iptalde kart kapanmalı');
    await bekle(() => false, { zamanAsimi: 5600 }).catch(() => {}); /* bildirimin gideceği an geçsin */
    dogrula(mesajIstekleri(sunucu, 'A').length === once, 'iptal edilen bildirim gönderilmemeli');
  });

  await adim('hatırlatıcı: sesle kur, sesle iptal, listeden sil (onay), zamanı gelince oku', async () => {
    if (!(await panelAcik(A))) await mikrofonAc(A);
    await sesliSoyle(A, '10 dakika sonra hatırlat yakıt al');
    await cevap(A, /^Tamam, saat \d\d\.\d\d için hatırlatma kuruldu: yakıt al\.$/);
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open') || !window.__ses.dinleyen, null, {
      timeout: 8000
    });
    if (!(await panelAcik(A))) await mikrofonAc(A);
    await sesliSoyle(A, '20 dakika sonra hatırlat su iç');
    await cevap(A, /hatırlatma kuruldu: su iç\.$/);
    let H = await depo(A, 'it_hatirlat');
    dogrula(H.length === 2 && H[0].metin === 'yakıt al' && H[1].metin === 'su iç', 'iki hatırlatma kaydedilmeli: ' + JSON.stringify(H));
    await p.waitForSelector('#asHatirlar:not([hidden])');
    dogrula((await p.$$('#asHatirlar [data-is=hatirlatSil]')).length === 2, 'iki hatırlatma listelenmeli');
    await dokunmaDenetle(A, ['#asHatirlar [data-is=hatirlatSil]']);
    await p.evaluate(() =>
      document.getElementById('asHatirlar').scrollIntoView({ block: 'start' })
    ); /* liste sohbetin üstünde: görüntüde görünsün */
    await ekran(A, 'asistan-hatirlatmalar');
    if (!(await dinliyorMu(A))) await mikrofonAc(A);
    await sesliSoyle(A, 'yakıt hatırlatmasını iptal et');
    await cevap(A, /^yakıt al hatırlatması iptal edildi\.$/);
    H = await depo(A, 'it_hatirlat');
    dogrula(H.length === 1 && H[0].metin === 'su iç', 'yalnız yakıt hatırlatması silinmeli: ' + JSON.stringify(H));
    if (await dinliyorMu(A)) await p.evaluate(() => window.__ses.sustur());
    if (!(await panelAcik(A))) {
      await mikrofonAc(A);
      await p.click('#asGirdi');
    }
    await p.click('#asHatirlar [data-is=hatirlatSil]');
    await p.waitForSelector('#ovOnay.open');
    await p.click('#onE');
    await bekle(async () => ((await depo(A, 'it_hatirlat')) || []).length === 0, { aciklama: 'listeden silinmedi' });
    await toastBekle(A, /^Hatırlatma silindi$/);
    await p.waitForSelector('#asHatirlar[hidden]', { state: 'attached' });
    // zamanı gelen hatırlatma: kaydı 1,5 sn sonraya kurup planlayıcıyı çalıştır (uygulamanın açılışta yaptığı gibi)
    await pencereKapat(A, 'asPanel');
    const n = await okunanSay(A);
    await p.evaluate(() => {
      localStorage.setItem('it_hatirlat', JSON.stringify([{ t: Date.now() + 1500, metin: 'lastik kontrolü' }]));
      window.asHatirlatPlanla();
    });
    await okunduBekle(A, /^Hatırlatma: lastik kontrolü/, { sonra: n, aciklama: 'hatırlatma okunmadı' });
    await toastBekle(A, /^Hatırlatma: lastik kontrolü/);
    dogrula(((await depo(A, 'it_hatirlat')) || []).length === 0, 'okunan hatırlatma listeden düşmeli');
    dogrula(await panelAcik(A), 'hatırlatma asistan penceresinde de yazılmalı');
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'), null, { timeout: 12000 });
  });

  await adim('yazılı komutlar: her v220 komut türünden bir örnek', async () => {
    await mikrofonAc(A);
    await p.click('#asGirdi'); /* yazmayı seçen kullanıcı: mikrofon kapanır */
    await p.waitForFunction(() => !window.__ses.dinleyen);
    const n = await okunanSay(A);
    const KOMUT = [
      ['ne kadar yol kaldı', /^Güneşli varış noktasına .* yol kaldı\. Tahmini varış saat \d\d\.\d\d\.$/],
      ['hızım kaç', /^Hızınız saatte \d+ kilometre\.$/],
      ['hava nasıl', /^(Bulunduğunuz yerde .*|Hava bilgisi henüz alınamadı\.)$/],
      ['ne önerirsin', /^(Önerim: .*|Şu an için bir önerim yok, her şey yolunda görünüyor\.)$/],
      ['bilgi notunu oku', /\S/],
      ['özet ver', /\S/],
      ['son mesajları oku', /^(Son mesajlar\. .*|Yeni mesaj yok\.)$/],
      ['haritayı yakınlaştır', /^Yakınlaştırdım\.$/],
      ['uydu haritası', /^Uydu haritası açıldı\.$/],
      ['kim geride kaldı', /^(Takip edilen araç yok\.|Geride kalan araç yok, konvoy toplu ilerliyor\.|.*geride.*)$/],
      ['konvoy nerede', /\S/],
      ['Taşköprü ne kadar uzak', /^Taşköprü kuş uçuşu .* uzakta\./],
      ['06 ABC 123 nerede', /^06 ABC 123 bulunamadı\./],
      ['yardım', /^Şunları söyleyebilirsiniz:/],
      ['merhaba', /^Yankı: merhaba$/] /* sohbet sözleri, varsa yapay zekâya gider */,
      ['sıradaki nokta', /^Sıradaki nokta YKN-1 Akpınar\./]
    ];
    for (const [metin, rx] of KOMUT) {
      await yazGonder(A, metin);
      const c = await cevap(A, rx).catch(async e => {
        throw new Error(
          '"' +
            metin +
            '" cevabı beklenen gibi değil; son balonlar: ' +
            (await p.$$eval('#asAkis .balon', L =>
              L.slice(-3)
                .map(b => b.textContent)
                .join(' | ')
            )) +
            '\n' +
            e.message
        );
      });
      yaz('  "' + metin + '" →', c.metin.slice(0, 90));
    }
    dogrula(
      (await depo(A, 'it_gunduz')) === 'uydu' && (await depo(A, 'it_altlikElle')) > 0,
      'katman komutu elle seçim olarak kaydedilmeli'
    );
    dogrula((await okunanSay(A)) === n, 'yazılı soruların cevabı sesli okunmamalı');
    dogrula(await panelAcik(A), 'yazılı sohbette pencere kendiliğinden kapanmamalı');
    await yazGonder(A, 'sokak haritası');
    await cevap(A, /^Sokak haritası açıldı\.$/);

    // pencere açan komutlar: asistan çekilir, açılan pencere görünür
    const pencereli = [
      ['konvoy durumu', 'ovKd'],
      ['bilgi notunu hazırla', null],
      ['en yakın benzinlik', null]
    ];
    for (const [metin, id] of pencereli) {
      await yazGonder(A, metin);
      await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'));
      const acik = await A.acikPencereler();
      dogrula(acik.length >= 1 && !acik.includes('asPanel') && (!id || acik.includes(id)), '"' + metin + '" bir pencere açmalı: ' + acik);
      yaz('  "' + metin + '" → açılan:', acik.join(','));
      for (const x of acik) await pencereKapat(A, x);
      await asistanAc(A);
      await dinlemeBekle(A);
      await p.click('#asGirdi');
      await p.waitForFunction(() => !window.__ses.dinleyen);
    }
    // yol tarifi: asistan kapanır, yol tarifi ekranı açılır
    await yazGonder(A, 'Taşköprü yol tarifi');
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'), null, { timeout: 10000 });
    yaz('  "Taşköprü yol tarifi" → açılan:', (await A.acikPencereler()).join(',') || '(pencere yok, harita)');
    for (const x of await A.acikPencereler()) await pencereKapat(A, x);
    // bilgi notunu gönder: paylaşım penceresine gider
    await asistanAc(A);
    await dinlemeBekle(A);
    await p.click('#asGirdi');
    const pay = (await A.paylasilanlar()).length;
    await yazGonder(A, 'bilgi notunu gönder');
    const ng = await cevap(A, /^(Bilgi notu paylaşıldı\.|Bilgi notunu ekranda açtım\..*|Bilgi notu henüz oluşmadı\.)$/);
    dogrula(!/paylaşıldı/.test(ng.metin) || (await A.paylasilanlar()).length > pay, 'paylaşıldı dendiyse paylaşım penceresine gitmeli');
    yaz('  "bilgi notunu gönder" →', ng.metin);
    for (const x of await A.acikPencereler()) if (x !== 'asPanel') await pencereKapat(A, x);
    // sesli mesaj: mesaj penceresi açılır, kayıt başlatılmak istenir (sınamada mikrofon izni yok)
    if (!(await panelAcik(A))) {
      await asistanAc(A);
      await dinlemeBekle(A);
      await p.click('#asGirdi');
    }
    await yazGonder(A, 'sesli mesaj gönder');
    await p.waitForSelector('#ovMsj.open');
    await toastBekle(A, /Mikrofon izni verilmedi|ses kaydını desteklemiyor/);
    for (const x of await A.acikPencereler()) await pencereKapat(A, x);
  });

  await adim('yazılı: kişiye mesaj (geri sayım + İptal), bildirim (gönderilir), geçildi (onaysız)', async () => {
    await asistanAc(A);
    await dinlemeBekle(A);
    await p.click('#asGirdi');
    await yazGonder(A, 'Murat’a yaz yarın görüşürüz');
    const km = await cevap(A, /(kişisine gönderiyorum: yarın görüşürüz|rehberde bulunamadı)/);
    yaz('  "Murat’a yaz …" →', km.metin);
    dogrula(/kişisine gönderiyorum/.test(km.metin), 'rehberdeki kişi bulunmalı: ' + km.metin);
    await p.waitForSelector('#asSayac:not([hidden])');
    dogrula(
      /Murat DEMİR kişisine gidecek/.test(await p.textContent('#asSayac')),
      'kişi geri sayım metni: ' + (await p.textContent('#asSayac'))
    );
    await p.click('#asSayac button');
    await cevap(A, /^İptal edildi\.$/);
    const once = mesajIstekleri(sunucu, 'A').length;
    await yazGonder(A, 'yol kapalı bildir');
    await p.waitForSelector('#asSayac:not([hidden])');
    await mesajMetniBekle(sunucu, kurulum, kanal, 'A', once, 'YOL KAPALI');
    await cevap(A, /^Yol kapalı bildirimi komutana ve konvoya iletildi\.$/, { zamanAsimi: 12000 });
    const onay = await p.evaluate(() => window.__onaySay);
    await yazGonder(A, 'geçildi');
    await cevap(A, /^YKN-1 Akpınar geçildi olarak işaretlendi, saat \d\d\.\d\d\. Bilgi notuna eklendi\.$/);
    dogrula((await p.evaluate(() => window.__onaySay)) === onay, 'komutla geçişte onay kutusu açılmamalı');
  });

  await adim('yapay zekâ: cevap yapay zekâ balonunda; gönderilen bağlamda ad/yer yok', async () => {
    sunucu.asistan.yanit = null;
    const n = asistanIstekleri(sunucu, 'A').length;
    await yazGonder(A, 'Türkiye’nin başkenti neresi');
    const c = await cevap(A, /^Yankı: Türkiye’nin başkenti neresi$/);
    dogrula(c.kim === 'Yapay zekâ', 'yapay zekâ cevabı ayrı etiketli olmalı: ' + JSON.stringify(c));
    const k = asistanIstekleri(sunucu, 'A')[n];
    dogrula(k && k.durum === 200, 'yapay zekâ isteği gitmeli');
    const g = k.govde;
    dogrula(
      g.mesaj === 'Türkiye’nin başkenti neresi' && Array.isArray(g.gecmis) && g.kanal && g.jeton && g.c && g.oturum,
      'istek gövdesi: ' + JSON.stringify(g).slice(0, 300)
    );
    const bk = JSON.stringify(g.baglam);
    dogrula(
      !GUZERGAH_ADLARI.some(x => bk.includes(x)) && !/Aydın|AYDIN|plaka/i.test(bk),
      'bağlamda yer adı, soyadı ya da plaka olmamalı: ' + bk
    );
    await ekran(A, 'asistan-yapay-zeka');
  });

  await adim('yapay zekâ: cevaptaki HTML yazı olarak görünür, çalışmaz', async () => {
    sunucu.asistan.yanit = '<b>kalın</b> <img src=x onerror="window.xss=1"> düz metin'; /* sunucu _ * # ` işaretlerini siler */
    await yazGonder(A, 'bana bir şey göster');
    const c = await cevap(A, /^<b>kalın<\/b> <img src=x onerror="window\.xss=1"> düz metin$/);
    dogrula(!c.html.includes('<img') && !c.html.includes('<b>'), 'HTML işlenmemeli: ' + c.html);
    dogrula(!(await p.$('#asAkis .balon img, #asAkis .balon .as-metin b')), 'balonda img/b öğesi olmamalı');
    dogrula(!(await p.evaluate(() => window.xss)), 'onerror çalışmamalı');
  });

  await adim('yapay zekâ: yalnız bilgi veren komut görünür biçimde çalışır', async () => {
    sunucu.asistan.yanit = 'Hemen bakıyorum. KOMUT: sıradaki nokta';
    await yazGonder(A, 'şimdi nereye doğru gidiyoruz acaba');
    const c = await cevap(A, /^Hemen bakıyorum\.$/);
    dogrula(c.kim === 'Yapay zekâ' && /İşlem: Sıradaki nokta/.test(c.alt), 'işlem notu görünmeli: ' + JSON.stringify(c));
    await cevap(A, /^Sıradaki nokta \S+ \S+\. .* kaldı, tahmini varış saat \d\d\.\d\d\.$/); /* önerilen işlem ardından yapılır */
  });

  await adim('yapay zekâ: yan etkili komut onay ister (Vazgeç → yapılmaz, Evet → yapılır)', async () => {
    sunucu.asistan.yanit = 'Peki, iletiyorum. KOMUT: konvoya mesaj: Toplanma yerine geçiyoruz';
    let once = mesajIstekleri(sunucu, 'A').length;
    await yazGonder(A, 'arkadaşlara haber ver toplanma yerine geçiyoruz diye');
    await cevap(A, /^Peki, iletiyorum\.$/);
    await p.waitForSelector('#asOnay:not([hidden])');
    dogrula(/Konvoya mesaj gönder: “Toplanma yerine geçiyoruz”/.test(await p.textContent('#asOnay')), 'onay kartında işlem yazmalı');
    await dokunmaDenetle(A, ['#asOnay button']);
    await ekran(A, 'asistan-onay');
    await p.click('#asOnay [data-is=onayHayir]');
    await cevap(A, /^Tamam, yapmıyorum\.$/);
    dogrula(await p.isHidden('#asOnay'), 'onay kartı kapanmalı');
    dogrula(mesajIstekleri(sunucu, 'A').length === once, 'Vazgeç denince mesaj gitmemeli');
    await yazGonder(A, 'arkadaşlara haber ver toplanma yerine geçiyoruz diye');
    await p.waitForSelector('#asOnay:not([hidden])');
    await p.click('#asOnay [data-is=onayEvet]');
    await mesajMetniBekle(sunucu, kurulum, kanal, 'A', once, 'Toplanma yerine geçiyoruz');
    await cevap(A, /^Mesaj konvoya gönderildi\.$/);
    // sesli: onay sorusu okunur, "evet" dinlenir; mola uygulamanın onay kutusu açılmadan başlar
    sunucu.asistan.yanit = 'Mola veriyorum. KOMUT: mola ver';
    once = await p.evaluate(() => window.__onaySay);
    const n = await okunanSay(A);
    await mikrofonAc(A);
    await sesliSoyle(A, 'biraz dinlenelim');
    await okunduBekle(A, /^Mola veriyorum\. Onaylıyor musunuz\?$/, { sonra: n });
    await p.waitForSelector('#asOnay:not([hidden])');
    await dinlemeBekle(A);
    await sesliSoyle(A, 'evet');
    await cevap(A, /^Mola başlatıldı, saat/);
    dogrula(await p.evaluate(() => !!window.yolMola()), 'onaylanan mola başlamalı');
    dogrula((await p.evaluate(() => window.__onaySay)) === once, 'onaylanan işlemde ikinci onay kutusu açılmamalı');
    if (await dinliyorMu(A)) await p.evaluate(() => window.__ses.sustur());
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open') || !window.__ses.dinleyen);
    if (!(await panelAcik(A))) {
      await asistanAc(A);
      await dinlemeBekle(A);
    }
    await p.click('#asGirdi');
    await yazGonder(A, 'mola bitti');
    await cevap(A, /^Mola sona erdi/);
  });

  await adim('yapay zekâ: yavaş cevap (düşünüyor), gecikme, sunucu hataları, bağlantı yok', async () => {
    sunucu.asistan.yanit = null;
    sunucu.ariza({ tur: 'islev', ad: 'asistan', islem: 'sohbet', gecikme: 2500 });
    await yazGonder(A, 'uzun bir soru soruyorum');
    await p.waitForFunction(
      () => document.getElementById('asGonder').disabled && /Düşünüyor/.test(document.getElementById('asDurumEt').textContent)
    );
    await p.waitForSelector('#asAkis .balon.as-gecici .donen');
    await ekran(A, 'asistan-dusunuyor');
    await p.fill('#asGirdi', 'ikinci soru');
    await p.press('#asGirdi', 'Enter');
    await toastBekle(A, /Önceki soru yanıtlanıyor/);
    await cevap(A, /^Yankı: uzun bir soru soruyorum$/);
    dogrula(!(await p.$('#asAkis .balon.as-gecici')), 'bekleme balonu kalkmalı');
    dogrula(!(await p.isDisabled('#asGonder')), 'gönder düğmesi yeniden açılmalı');
    await p.fill('#asGirdi', '');
    const HATA = [
      [{ durum: 500 }, /^Cevap alınamadı$/],
      [{ durum: 429, govde: { hata: 'Çok fazla istek' } }, /^Çok sık soruldu$/],
      [{ durum: 401, govde: { hata: 'Oturum geçersiz' } }, /^Oturum doğrulanamadı$/],
      [{ durum: 403, govde: { hata: 'Yetkisiz' } }, /^Yetki yok$/],
      [{ kes: true }, /^Bağlantı yok$/]
    ];
    for (const [a, rx] of HATA) {
      sunucu.ariza({ tur: 'islev', ad: 'asistan', islem: 'sohbet', ...a });
      await yazGonder(A, 'hata sınaması ' + (a.durum || 'kes'));
      await p.waitForFunction(
        ([k, b]) =>
          [...document.querySelectorAll('#asAkis .balon:not([data-eski]) .balon-kim')].some(x => new RegExp(k, b).test(x.textContent)),
        [rx.source, rx.flags]
      );
      if (a.durum === 500) await ekran(A, 'asistan-hata');
    }
    // gecikme: 11 sn içinde cevap gelmezse vazgeçilir
    sunucu.ariza({ tur: 'islev', ad: 'asistan', islem: 'sohbet', gecikme: 12500 });
    const say = sunucu.istekler.length;
    await yazGonder(A, 'çok yavaş bir soru');
    await p.waitForFunction(
      () => [...document.querySelectorAll('#asAkis .balon:not([data-eski]) .balon-kim')].some(x => /Cevap gecikti/.test(x.textContent)),
      null,
      { timeout: 16000 }
    );
    await sunucu.bekle(() => sunucu.istekler.slice(say).some(k => k.ad === 'asistan' && k.ariza), {
      zamanAsimi: 8000,
      aciklama: 'geciken istek bitmedi'
    });
    // bağlantı yok
    await A.context.setOffline(true);
    const n = asistanIstekleri(sunucu, 'A').length;
    await yazGonder(A, 'internet yokken soru');
    await cevap(A, /^İnternet bağlantısı yok; soru yapay zekâya gönderilemedi\./);
    dogrula(asistanIstekleri(sunucu, 'A').length === n, 'çevrimdışıyken istek gitmemeli');
    await yazGonder(A, 'merhaba');
    await cevap(A, /iyiyim, teşekkür ederim/); /* çevrimdışı: kısa sohbet cevabı telefonda üretilir */
    await ekran(A, 'asistan-cevrimdisi');
    await A.context.setOffline(false);
  });

  await adim('yapay zekâ: kapatma anahtarı, pencere kapanınca geç cevap gösterilmez, sunucuda yapay zekâ yok', async () => {
    await p.click('#asPanel .as-govde .anahtar');
    await bekle(async () => (await depo(A, 'it_yzKapali')) === 1, { aciklama: 'kapatma kaydedilmedi' });
    await toastBekle(A, /Yapay zekâ ile sohbet kapatıldı/);
    let n = asistanIstekleri(sunucu, 'A').length;
    await yazGonder(A, 'bugün maç var mı');
    await cevap(A, /Yapay zekâ ile sohbet kapalı\.$/);
    dogrula(asistanIstekleri(sunucu, 'A').length === n, 'kapalıyken istek gitmemeli');
    await ekran(A, 'asistan-yz-kapali');
    await p.click('#asPanel .as-govde .anahtar');
    await bekle(async () => (await depo(A, 'it_yzKapali')) == null, { aciklama: 'açma kaydedilmedi' });
    // geç gelen cevap: kullanıcı pencereyi kapattıysa yeniden açılmaz, okunmaz
    sunucu.ariza({ tur: 'islev', ad: 'asistan', islem: 'sohbet', gecikme: 1500 });
    n = asistanIstekleri(sunucu, 'A').length;
    await yazGonder(A, 'geç cevaplanacak soru');
    await p.waitForSelector('#asAkis .balon.as-gecici');
    await pencereKapat(A, 'asPanel');
    await sunucu.bekle(() => asistanIstekleri(sunucu, 'A').length > n, { aciklama: 'geç istek bitmedi' }).catch(() => {});
    await bekle(() => false, { zamanAsimi: 1600 }).catch(() => {});
    dogrula(!(await panelAcik(A)), 'kapatılan pencere geç cevapla yeniden açılmamalı');
    dogrula(!(await p.$('#asAkis .balon:has-text("Yankı: geç cevaplanacak soru")')), 'geç cevap yazılmamalı');
    // sunucuda yapay zekâ yoksa: hata değil, yerel cevap (uygulama bunu bir saat aklında tutar; bu yüzden en sonda)
    sunucu.asistan.var = false;
    await asistanAc(A);
    await dinlemeBekle(A);
    await p.click('#asGirdi');
    await yazGonder(A, 'bugün maç var mı');
    await cevap(A, /^Bunu anlayamadım\./);
    await yazGonder(A, 'merhaba');
    await cevap(A, /iyiyim, teşekkür ederim/);
    await pencereKapat(A, 'asPanel');
  });

  await adim('uzun sohbet: en fazla 40 balon, eski balonlar yerinde kalır (baştan çizilmez)', async () => {
    await asistanAc(A);
    await dinlemeBekle(A);
    await p.click('#asGirdi');
    await p.evaluate(() => (document.querySelector('#asAkis .balon:last-child').dataset.isaret = '1'));
    for (let i = 0; i < 6; i++) {
      await yazGonder(A, 'yardım');
      await cevap(A, /^Şunları söyleyebilirsiniz/);
    }
    dogrula(await p.$('#asAkis .balon[data-isaret]'), 'yeni balon eklenince eski balon yeniden çizilmemeli');
    for (let i = 0; i < 18; i++) {
      await yazGonder(A, 'yardım');
      await cevap(A, /^Şunları söyleyebilirsiniz/);
    }
    const say = await p.$$eval('#asAkis .balon', L => L.length);
    dogrula(say <= 40, 'balon sayısı 40’ı aşmamalı: ' + say);
    dogrula(
      await p.evaluate(() => {
        const g = document.getElementById('asGovde');
        return g.scrollHeight - g.scrollTop - g.clientHeight < 4;
      }),
      'son cevap görünmeli (en alta kaydırılmalı)'
    );
    await ekran(A, 'asistan-uzun-sohbet');
    await pencereKapat(A, 'asPanel');
  });

  // ───── ikinci telefon: kanalsız kurulum, hesap yok, sesli uyarılar kapalı başlar ─────
  const kurulumB = kurulumUret({ noktalar: noktalar(1250), kanalli: false });
  /* bozuk kayıtlar: v220'de ton değeri pencereye kaçışsız yazılıyordu (R3b-17) */
  const B = await telefon('B', {
    kurulum: kurulumB,
    depo: { it_ses: 0, it_sesTon: '"><img src=x onerror="window.xssTon=1">', it_konusmaHiz: 'hızlı' }
  });
  const q = B.page;

  await adim('B: kayıtlı ses ayarı bozuksa pencere varsayılanı gösterir, kayıttaki HTML çalışmaz (R3b-17)', async () => {
    await menuSec(B, 'bSesSec');
    await q.waitForSelector('#ovSesSec.open');
    dogrula((await q.inputValue('#ssTon')) === '1' && (await q.textContent('#ssTonD')) === 'Otomatik', 'bozuk ton varsayılan görünmeli');
    dogrula((await q.inputValue('#ssHiz')) === '1' && (await q.textContent('#ssHizD')) === 'Normal', 'bozuk hız varsayılan görünmeli');
    dogrula((await q.$$('#ovSesSec img')).length === 0 && !(await q.evaluate(() => window.xssTon)), 'kayıttaki HTML çalışmamalı');
    await q.click('#ssSifirla');
    await bekle(async () => (await depo(B, 'it_sesTon')) == null && (await depo(B, 'it_konusmaHiz')) == null, {
      aciklama: 'bozuk kayıtlar silinmedi'
    });
    await pencereKapat(B, 'ovSesSec');
  });

  await adim('B: ses kapalıyken yaklaşma uyarısı okunmaz; menüden açınca 1 km uyarısı okunur', async () => {
    dogrula((await q.textContent('#bSes [data-durum]')) === 'Kapalı', 'B kapalı başlamalı');
    await intikalBaslat(B);
    let son = guneyde(0);
    let r = await konumYurut(B, { dan: son, a: guneyde(1250), hiz: 45, adim: 1000, sure: 3500 });
    dogrula(!(await okunanlar(B)).some(o => /kilometre kaldı/.test(o.t)), 'ses kapalıyken okunmamalı');
    await menuSec(B, 'bSes');
    await bekle(async () => (await depo(B, 'it_ses')) === 1);
    son = r.konum;
    r = await konumYurut(B, {
      dan: son,
      a: guneyde(1250),
      hiz: 45,
      adim: 1000,
      sure: 8000,
      kadar: async () => (await okunanlar(B)).find(o => /kontrol noktasına 1 kilometre kaldı/.test(o.t))
    });
    dogrula(r.kosul && /^Akpınar kontrol noktasına 1 kilometre kaldı$/.test(r.kosul.t), '1 km uyarısı okunmadı');
  });

  await adim('B: hesap yokken mesaj ve yapay zekâ cevapları yönlendirir, istek gitmez', async () => {
    await asistanAc(B);
    await dinlemeBekle(B);
    await q.click('#asGirdi');
    await yazGonder(B, 'konvoya mesaj geliyoruz');
    await cevap(B, /^Mesaj için hesabınızla giriş yapın\.$/);
    await yazGonder(B, 'Türkiye’nin başkenti neresi');
    await cevap(B, /hesabınızla giriş yapın/);
    dogrula(sunucu.istekBul({ telefon: 'B', ad: 'asistan' }).length === 0, 'hesapsız telefondan yapay zekâya istek gitmemeli');
  });

  // ───── üçüncü telefon: sıradaki nokta 2,6 km ötede (öneri satırı 1,5–3 km arasında çıkar) ─────
  await adim('C: öneri satırı görünür, kapatılınca bir daha çıkmaz', async () => {
    const C = await telefon('C', { kurulum: kurulumUret({ noktalar: noktalar(2600), kanalli: false }) });
    const r = C.page;
    await intikalBaslat(C);
    await r.evaluate(() => window.onerCiz()); /* uygulama bunu açılıştan 6 sn sonra ve 20 sn'de bir kendisi yapar */
    await r.waitForSelector('#asOneri:not([hidden]) [data-is=oneriYap]');
    const t = await r.textContent('#asOneri');
    dogrula(/YKN-1 Akpınar 2,[5-7] km sonra/.test(t) && /Geçişe hazırlanın/.test(t), 'öneri metni: ' + t);
    await dokunmaDenetle(C, ['#asOneri [data-is=oneriYap]', '#asOneri [data-is=oneriKapat]']);
    await r.evaluate(() => document.getElementById('asOneri').scrollIntoView({ block: 'center' }));
    await ekran(C, 'ana-ekran-oneri');
    await r.click('#asOneri [data-is=oneriKapat]');
    /* sırada başka öneri varsa o çıkar: varış gün batımından sonraysa (öğleden sonra koşulan sınamada) "Varış gün batımından
       sonra" gelir. Denetlenen, kapatılan önerinin bir daha görünmemesidir */
    const gorunenOneri = () =>
      r.evaluate(() => {
        const e = document.getElementById('asOneri');
        return e && !e.hidden ? e.textContent : '';
      });
    await r.waitForFunction(() => {
      const e = document.getElementById('asOneri');
      return !e || e.hidden || !/YKN-1 Akpınar/.test(e.textContent);
    });
    await r.evaluate(() => window.onerCiz());
    const sonraki = await gorunenOneri();
    dogrula(!/YKN-1 Akpınar/.test(sonraki), 'kapatılan öneri yeniden çıkmamalı: ' + sonraki);
    dogrula(/yk1/.test(await r.evaluate(() => sessionStorage.getItem('it_onerG'))), 'kapatılan öneri oturum boyunca hatırlanmalı');
  });

  // ───── dördüncü telefon: hesaplı, yapay zekâ durumu henüz sorulmamış ─────
  await adim('D: yapay zekâ durum sorgusu sunucu hatası verirse hata gösterilir, "yapay zekâ yok" diye saklanmaz', async () => {
    sunucu.asistan.var = true;
    const D = await telefon('D', { kurulum, hesap: hesapM });
    const d = D.page;
    await asistanAc(D);
    await dinlemeBekle(D);
    await d.click('#asGirdi');
    sunucu.ariza({ tur: 'islev', ad: 'asistan', islem: 'durum', durum: 503, govde: { hata: 'Geçici hata' } });
    await yazGonder(D, 'Türkiye’nin başkenti neresi');
    await d.waitForFunction(() =>
      [...document.querySelectorAll('#asAkis .balon:not([data-eski]) .balon-kim')].some(x => x.textContent === 'Cevap alınamadı')
    );
    await yazGonder(D, 'Türkiye’nin başkenti neresi');
    await cevap(D, /^Yankı: Türkiye’nin başkenti neresi$/);
    dogrula(sunucu.istekBul({ telefon: 'D', ad: 'asistan', islem: 'durum' }).length === 2, 'durum ikinci soruda yeniden sorulmalı');
  });

  // ───── son denetimler ─────
  for (const T of telefonlar) dogrula(T.hatalar().length === 0, T.ad + ' sayfa/konsol hatası: ' + T.hatalar().join(' | '));
  dogrula(sunucu.uyarilar.length === 0, 'sahte sunucu uyarıları: ' + sunucu.uyarilar.join(' | '));
  dogrula(
    sunucu.istekBul(k => k.engellendi).length === 0,
    'taklit edilmeyen dış istek: ' +
      sunucu
        .istekBul(k => k.engellendi)
        .map(istekOzeti)
        .join(' | ')
  );
  yaz('GEÇTİ · ' + GEN + '×' + YUK);
} catch (e) {
  kod = 1;
  console.error('BAŞARISIZ:', (e && e.stack) || e);
  for (const T of telefonlar) {
    try {
      await T.ekranGoruntusu(path.join(EKRAN, 'HATA-' + T.ad + '-' + GEN + '.png'));
    } catch (_) {}
    if (T.hatalar().length) console.error(T.ad + ' hataları:', T.hatalar().join('\n  '));
  }
  console.error('son istekler:\n  ' + sunucu.istekler.slice(-12).map(istekOzeti).join('\n  '));
} finally {
  await tarayici.close();
  await dunya.kapat();
}
process.exit(kod);
