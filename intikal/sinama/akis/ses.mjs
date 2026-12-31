#!/usr/bin/env node
// "ses" alanının uçtan uca sınaması: sesli uyarılar (aç/kapa, kontrol noktasına yaklaşınca okuma), uygulamanın kendi sesi (indirme,
// erkek/kadın, saklanan söz, kesme, yedek), Ses seçimi penceresi, sesli asistan (yazılı ve sesli komutlar, geri sayım, hatırlatıcı,
// onay sorusu) ve yapay zekâ sohbeti (sahte sunucuyla).
// Konuşma (speechSynthesis), konuşma tanıma (SpeechRecognition) ve ses bağlamı (AudioContext) sahtedir; çağrılar kaydedilir.
// Gerçek ses modeli kullanılmaz: yerine birkaç satırlık sahte motor (SAHTE_MOTOR) konur, ama yol gerçektir – dosyalar SES_TABAN'dan
// istenir, sha256 denetlenir, IndexedDB'ye yazılır, Blob ile modül işçisi olarak açılır, akarken çalınır.
//
//   node derle.mjs && node sinama/akis/ses.mjs                     390×844, ekranlar sinama/akis/cikti/ses/ altına
//   node sinama/akis/ses.mjs --boyut=360x640 --ekran=<klasör>       başka ekran boyu ve ekran görüntüsü klasörü
//   --kapi=8900 (uygulama sunucusunun kapısı; verilmezse 8900)
// Çıkış kodu: 0 geçti · 1 doğrulama tutmadı ya da beklenmeyen hata.

import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import {
  dunyaKur,
  kurulumUret,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  menuSec,
  pencereKapat,
  dokunSurukle,
  haritaAc,
  panelAc,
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

// ─────────────────────────── uygulamanın sesi: sahte motor ve küçük paket ───────────────────────────
/* Gerçek motorun ileti düzeni (ses-modeli/kaynak/motor.mjs): her birim için üç parça 'ses' (24 kHz ton), sonra bitiş. Sözün içindeki
   sözcükler davranışı seçer: "yavaşça" 7 sn sonra üretir, "bozukluk" hata verir, "upuzun" 40 parça üretir. */
const SAHTE_MOTOR = `
const bekle = ms => new Promise(r => setTimeout(r, ms));
const kesik = new Set();
let sira = Promise.resolve();
const ton = f => Float32Array.from({ length: 4800 }, (_, i) => 0.3 * Math.sin(i * f));
self.onmessage = ({ data: x }) => {
  if (x.is === 'kur') return self.postMessage({ kuruldu: 1 });
  if (x.is === 'kes') return kesik.add(x.id);
  if (x.is !== 'soyle') return;
  sira = sira.then(async () => {
    for (let b = 0; b < x.birim.length; b++) {
      const m = x.birim[b];
      if (/bozukluk/.test(m)) return self.postMessage({ id: x.id, hata: 'sınama hatası' });
      if (/yavaşça/.test(m)) await bekle(7000);
      for (let k = 0; k < (/upuzun/.test(m) ? 40 : 3); k++) {
        if (kesik.has(x.id)) return self.postMessage({ id: x.id, hata: 'kesildi' });
        const pcm = ton(x.ses === 'male_1' ? 0.03 : 0.06);
        self.postMessage({ id: x.id, b, pcm }, [pcm.buffer]);
        await bekle(20);
      }
      self.postMessage({ id: x.id, b, son: 1, tam: 1 });
    }
    self.postMessage({ id: x.id, bitti: 1 });
  });
};`;
// hazır sözler dosyası (162 sesHazirAc), gzip: [başlık boyu][başlık: [[metin, örnek]…]][µ-yasası ses]; ses 0,5 sn'lik ton
const hazirDosya = (metinler, adim) => {
  const ton = Buffer.from(
      Array.from({ length: 12000 }, (_, i) => (Math.sin(i * adim) < 0 ? 0x80 : 0) | Math.round(100 * Math.abs(Math.sin(i * adim)) ** 0.2))
    ),
    bas = Buffer.from(JSON.stringify(metinler.map(m => [m, ton.length]))),
    boy = Buffer.alloc(4);
  boy.writeUInt32LE(bas.length);
  return gzipSync(Buffer.concat([boy, bas, ...metinler.map(() => ton)]), { level: 0 });
};
const HAZIR_SOZ = [', üç yüz metre sonra,', ', sağa dönün.', ', güzergaha geri dönüldü.'];
const PAKET_DOSYA = {
  'motor.mjs': Buffer.from(SAHTE_MOTOR),
  'parca/hazir-erkek.bin': hazirDosya(HAZIR_SOZ, 0.03),
  'parca/a.bin': Buffer.alloc(200000, 7),
  'parca/b.bin': Buffer.alloc(100000, 9),
  'parca/hazir-kadin.bin': hazirDosya(HAZIR_SOZ, 0.06)
};
const PAKET = {
  surum: 'sinama01',
  boy: Object.values(PAKET_DOSYA).reduce((a, b) => a + b.length, 0),
  dosya: Object.entries(PAKET_DOSYA).map(([ad, b]) => [ad, b.length, createHash('sha256').update(b).digest('hex')]),
  hazir: { erkek: 1, kadin: 4 },
  ic: {}
};
/* Sonradan eklenen hazır sözler (v263): paketin sürümü aynı kalır, her sese bir dosya daha gelir */
const EK_SOZ = [', sekiz yüz metre sonra,', ', soldan bağlantı yoluna girin.', ', ardından ana yola katılın.'];
const EK_DOSYA = {
  'parca/hazir-erkek-2.bin': hazirDosya(EK_SOZ, 0.03),
  'parca/hazir-kadin-2.bin': hazirDosya(EK_SOZ, 0.06)
};
const PAKET_EK = {
  ...PAKET,
  boy: PAKET.boy + Object.values(EK_DOSYA).reduce((a, b) => a + b.length, 0),
  dosya: [...PAKET.dosya, ...Object.entries(EK_DOSYA).map(([ad, b]) => [ad, b.length, createHash('sha256').update(b).digest('hex')])],
  hazir: { erkek: [1, 5], kadin: [4, 6] }
};
/* ses paketinin sunucusu: kip 'yok' (404) · 'kes' (bağlantı kopuk) · 'bozuk' (b.bin'in içi değişik) · 'var' */
const PAKET_SUNUCU = { kip: 'yok', istek: [] };
const paketYanit = url => {
  const ad = (/^\/eminkaan9999-creator\/hisar\/[^/]+\/ses-modeli\/(.+)$/.exec(url.pathname) || [])[1];
  PAKET_SUNUCU.istek.push(ad || url.href);
  const b = PAKET_DOSYA[ad] || EK_DOSYA[ad];
  if (PAKET_SUNUCU.kip === 'kes') return null;
  if (PAKET_SUNUCU.kip === 'yok' || !b) return { durum: 404, tur: 'text/plain', govde: '404: Not Found' };
  return {
    durum: 200,
    tur: 'text/plain; charset=utf-8',
    govde: PAKET_SUNUCU.kip === 'bozuk' && ad === 'parca/b.bin' ? Buffer.alloc(b.length, 8) : b
  };
};

/**
 * Sayfada, uygulamadan önce çalışır: konuşma, konuşma tanıma ve ses bağlamı yerine denetlenebilir sahteler koyar.
 * window.__ses: okunan (konuşma kaydı), dinleme (açılan tanımalar), ses (ses bağlamı çağrıları), konus/duyur/sustur/hata (tanımayı sürer),
 * calan (uygulamanın sesinin çalınan parçaları), motor (ses motoruna giden iletiler), baglam (ses bağlamları; bozuk/donuk: arıza).
 */
function sahteSes(paket) {
  const K = (window.__ses = {
    okunan: [],
    dinleme: [],
    ses: [],
    dinleyen: null,
    sure: 200,
    harf: 6,
    calan: [],
    motor: [],
    baglam: [],
    ariza: ''
  });
  window.__sesPaket = paket;
  // ses motoruna giden iletiler
  const Isci = window.Worker;
  window.Worker = class extends Isci {
    constructor(...a) {
      super(...a);
      K.motor.push({ is: 'ac' });
    }
    postMessage(m, ...a) {
      if (m && m.is) K.motor.push({ is: m.is, birim: m.birim, ses: m.ses, id: m.id, hazirlik: m.hazirlik, zaman: Date.now() });
      return super.postMessage(m, ...a);
    }
    terminate() {
      K.motor.push({ is: 'kapat' });
      return super.terminate();
    }
  };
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
  // ---- ses bağlamı (bip sesleri ve uygulamanın sesi): saati yalnız çalışırken ilerler ----
  class SesBaglami {
    constructor() {
      K.ses.push('baglam');
      K.baglam.push(this);
      this.state = 'suspended';
      this.sampleRate = 48000;
      this.destination = {};
      this._t = 0;
      this._b = 0;
      if (!navigator.audioSession) navigator.audioSession = { type: 'auto' };
    }
    get currentTime() {
      return this._t + (this.state === 'running' && K.ariza !== 'donuk' ? (performance.now() - this._b) / 1000 : 0);
    }
    resume() {
      if (K.ariza === 'bozuk') return new Promise(() => {});
      if (this.state === 'suspended') {
        this._b = performance.now();
        this.state = 'running';
      }
      return Promise.resolve();
    }
    suspend() {
      this._t = this.currentTime;
      this.state = 'suspended';
      return Promise.resolve();
    }
    close() {
      this.state = 'closed';
      return Promise.resolve();
    }
    createOscillator() {
      K.ses.push('osilator');
      return { frequency: { value: 0 }, connect: x => x, start: () => K.ses.push('cal'), stop: () => {} };
    }
    createGain() {
      return { gain: { value: 1, setTargetAtTime() {} }, connect: x => x, disconnect() {} };
    }
    createBuffer(k, n, hz) {
      return new AudioBuffer({ numberOfChannels: k, length: n, sampleRate: hz });
    }
    createBufferSource() {
      const c = this;
      return {
        buffer: null,
        connect: x => x,
        disconnect() {},
        start(t) {
          if (this.buffer.length < 100) return; /* kilit açma */
          const v = this.buffer.getChannelData(0);
          let gecis = 0;
          for (let i = 1; i < v.length; i++) if (v[i - 1] < 0 !== v[i] < 0) gecis++;
          this.k = {
            t,
            sure: this.buffer.duration,
            hz: Math.round(gecis / 2 / this.buffer.duration),
            durdu: false,
            zaman: Date.now(),
            baglam: K.baglam.indexOf(c),
            oturum: navigator.audioSession.type
          };
          K.calan.push(this.k);
          this.z = setTimeout(() => this.onended && this.onended(), Math.max(0, t + this.buffer.duration - c.currentTime) * 1000);
        },
        stop() {
          if (this.k) this.k.durdu = true;
          clearTimeout(this.z);
        }
      };
    }
  }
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
// uygulamanın sesi: çalınan parçalar, motora giden işler, ses kartlarının görünümü
const calanlar = T => T.page.evaluate(() => window.__ses.calan.map(x => ({ ...x })));
const uretilen = T => T.page.evaluate(() => window.__ses.motor.filter(m => m.is === 'soyle').map(m => ({ ...m })));
const kartlar = T =>
  T.page.$$eval('#ssKartlar .ses-kart', L =>
    L.map(k => ({
      tur: k.dataset.tur,
      ad: k.querySelector('.satir-ad').textContent,
      durum: k.querySelector('[data-durum]').textContent,
      secili: k.classList.contains('secili') && k.querySelector('[role=radio]').getAttribute('aria-checked') === 'true',
      caliyor: k.classList.contains('caliyor')
    }))
  );
const seciliKart = async T =>
  (await kartlar(T))
    .filter(k => k.secili)
    .map(k => k.tur)
    .join();
// telefonda saklanan söz sayısı
const sozSay = T =>
  T.page.evaluate(
    () =>
      new Promise((c, r) => {
        const q = indexedDB.open('hisar-ses');
        q.onerror = () => r(q.error);
        q.onsuccess = () => {
          const k = q.result.transaction('soz').objectStore('soz').count();
          k.onsuccess = () => {
            q.result.close();
            c(k.result);
          };
        };
      })
  );
const susBekle = T => T.page.waitForFunction(() => !window.sesSuruyor(), null, { timeout: 15000 });
// uygulamanın okuma işlevi (asistan ve "dinle" kullanır): bitiş işlevi çağrılınca kaç kez çağrıldığını döndürür
const okut = (T, metin, sec) =>
  T.page.evaluate(
    ([m, x]) =>
      new Promise(r => {
        let n = 0;
        window.sesOku(
          m,
          () => {
            n++;
            setTimeout(() => r(n), 50);
          },
          x
        );
      }),
    [metin, sec]
  );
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
// asistan kapalıysa açar, yazar ve cevabı bekler
async function yazGonderAc(T, metin, rx) {
  if (!(await panelAcik(T))) {
    await asistanAc(T);
    await dinlemeBekle(T);
  }
  await T.page.click('#asGirdi');
  await yazGonder(T, metin);
  return cevap(T, rx);
}
const dinliyorMu = T => T.page.evaluate(() => !!window.__ses.dinleyen);
const dinlemeBekle = T => T.page.waitForFunction(() => !!window.__ses.dinleyen && !document.getElementById('asDurumEt').hidden);
/* asistanı açar ve dinletir: Menü → Sesli asistan (v242: haritadaki asistan düğmesi kalktı; satır aynı işi yapar,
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
// dinleme göstergesi: yüzen ses küresi (v248; pencere üstünü örtse de durum sınıflarını taşır) ve dinleyen tanıma
const animasyon = T =>
  T.page.evaluate(() => {
    const b = document.getElementById('fAsist');
    return {
      ad: window.__ses.dinleyen ? 'nabiz' : 'none',
      on: b.classList.contains('dinliyor'),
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
// saat: telefonun saati (ms); verilmezse gerçek saat
async function telefon(ad, { saat, ...sec }) {
  const T = await telefonAc(tarayici, sunucu, {
    url: dunya.url,
    ad,
    kurulumYolu: 'yerel',
    ac: false,
    baglam,
    dis: { kutuphane: paketYanit },
    ...sec
  });
  telefonlar.push(T);
  await T.context.addInitScript(sahteSes, PAKET);
  if (saat) await T.page.clock.install({ time: saat });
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
  // yolun solunda bir istasyon, kenarında bir hastane; yoldan uzakta bir eczane (en yakın … soruları)
  const yer = [
    { ll: [guneyde(3000)[0], BOYLAM0 + 0.0005], tur: 'fuel', marka: 'Örnek Enerji' },
    { ll: guneyde(4000), tur: 'hospital', ad: 'Sahte Devlet Hastanesi' },
    { ll: [ENLEM0, BOYLAM0 + 0.1], tur: 'pharmacy', ad: 'Uzak Eczane' }
  ];
  const A = await telefon('A', { kurulum, hesap, yer });
  const p = A.page;

  await adim('açılış: sahteler yerinde, ses küresi haritada, asistan "Tümü"nde', async () => {
    dogrula(
      await p.evaluate(() => window.speechSynthesis === window.__ses.SS && typeof window.soyle === 'function'),
      'sahte konuşma yerleşmedi'
    );
    const d = await p.evaluate(() => {
      const b = document.getElementById('fAsist'),
        s = document.getElementById('bAsistan');
      return {
        haritada: !!b && b.getClientRects().length > 0,
        menude: !!s && !!s.closest('#ovMenu') && !s.hidden && !s.classList.contains('menu-gizli'),
        ad: s && s.querySelector('.satir-ad') ? s.querySelector('.satir-ad').textContent.trim() : ''
      };
    });
    dogrula(d.haritada && d.menude && d.ad === 'Sesli asistan', 'ses küresi haritada, asistan "Tümü"nde olmalı: ' + JSON.stringify(d));
    const an = await animasyon(A);
    dogrula(an.ad === 'none' && !an.on && an.basili === 'false', 'dinlemiyorken küre sakin olmalı: ' + JSON.stringify(an));
    await ekran(A, 'ana-ekran-asistan-dugmesi');
  });

  await adim('yüzen küre: dokununca dinler, sürükleyince kenara oturur ve yeri hatırlanır, basılı tutunca konuşma', async () => {
    const yer = () => p.locator('#fAsist').boundingBox();
    // ana ekranda kartın köşesinde sabittir (v261); yeri haritada seçilir
    const e0 = await yer();
    dogrula(e0.width >= 48 && e0.x > GEN / 2, 'küre ana ekranda sağda durmalı: ' + JSON.stringify(e0));
    await dokunSurukle(A, [e0.x + 26, e0.y + 26], [90, Math.max(150, e0.y - 160)], { sure: 260 });
    const e1 = await yer();
    dogrula(
      Math.abs(e1.x - e0.x) <= 1 && Math.abs(e1.y - e0.y) <= 1 && !(await depo(A, 'it_kure')),
      'ana ekranda küre yerinde kalmalı: ' + JSON.stringify([e0, e1])
    );
    await p.evaluate(() => asKapat());
    await haritaAc(A);
    const k0 = await yer();
    dogrula(k0.width >= 56 && k0.x > GEN / 2, 'küre başta sağda durmalı (v257): ' + JSON.stringify(k0));
    // dokun: asistan açılır ve dinler
    await p.click('#fAsist');
    await p.waitForSelector('#asPanel.open');
    await dinlemeBekle(A);
    await pencereKapat(A, 'asPanel');
    await p.waitForFunction(() => !window.__ses.dinleyen);
    // sürükle: parmağı izler, bırakınca sol kenara oturur; dinleme başlamaz
    const x = Math.round(k0.x + k0.width / 2),
      y = Math.round(k0.y + k0.height / 2);
    await dokunSurukle(A, [x, y], [90, Math.max(150, y - 160)], { sure: 260 });
    await bekle(async () => (await yer()).x < GEN / 2, { aciklama: 'küre sol kenara oturmadı' });
    await p.waitForFunction(() => !document.getElementById('fAsist').getAnimations().length);
    const k1 = await yer(),
      kayit = await depo(A, 'it_kure');
    dogrula(Math.abs(k1.x - 12) <= 2, 'küre sol kenarda değil: ' + JSON.stringify(k1));
    dogrula(kayit && kayit.sol === 1 && kayit.y > 0.08 && kayit.y < 0.85, 'yeri kaydedilmedi: ' + JSON.stringify(kayit));
    dogrula(!(await p.evaluate(() => !!window.__ses.dinleyen)) && !(await p.$('#asPanel.open')), 'sürüklemek dinlemeyi başlatmamalı');
    await A.yenile();
    await gozcuKur(A);
    await haritaAc(A);
    const k2 = await yer();
    dogrula(Math.abs(k2.x - k1.x) <= 2 && Math.abs(k2.y - k1.y) <= 3, 'yeniden açılınca yeri hatırlanmadı: ' + JSON.stringify([k1, k2]));
    await ekran(A, 'ses-kuresi-solda');
    // basılı tut: konuşurken dinler, bırakınca biter
    const c = await A.context.newCDPSession(p),
      nokta = [{ x: Math.round(k2.x + 30), y: Math.round(k2.y + 30), id: 1 }];
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: nokta });
    await dinlemeBekle(A);
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForFunction(() => !window.__ses.dinleyen, null, { timeout: 5000 });
    // pencere parmağın altında açılır: parmak kalkınca oradaki "Yapay zekâ ile sohbet"e basılmış sayılmaz (005 DOKUN)
    await p.waitForTimeout(150);
    dogrula(
      (await p.isChecked('#asYzAcik')) && (await depo(A, 'it_yzKapali')) == null,
      'basılı tutup konuşmak pencerenin ayarını değiştirmemeli'
    );
    await c.detach();
    await pencereKapat(A, 'asPanel').catch(() => {});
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

  await adim('ses seçimi: üç kart, varsayılan kadın; ses dosyaları yokken telefonun sesi okur (seçilen cinsiyette)', async () => {
    await menuSec(A, 'bSesSec');
    await p.waitForSelector('#ovSesSec.open');
    let K = await kartlar(A);
    dogrula(K.map(k => k.ad).join('|') === 'Kadın sesi|Erkek sesi|Telefonun sesi', 'üç ses kartı olmalı: ' + JSON.stringify(K));
    dogrula(
      (await seciliKart(A)) === 'kadin' && (await depo(A, 'it_sesTur')) == null,
      'varsayılan kadın sesi olmalı: ' + JSON.stringify(K)
    );
    dogrula(await p.isChecked('#ssAcik'), 'sesli uyarılar anahtarı açık olmalı');
    dogrula((await p.textContent('#bSesSec [data-durum]')) === 'Kadın', 'menü satırında okuyan ses yazmalı');
    await dokunmaDenetle(A, ['.ses-kart-sec', '.ses-kart [data-is=sesDinle]', '#ssHiz button', '#ovSesSec .p-kapat']);
    await bekle(async () => PAKET_SUNUCU.istek.length > 0, { aciklama: 'ses dosyaları istenmedi' });
    await p.waitForFunction(() => /^Hazırlanıyor %\d+$/.test(document.querySelector('.ses-kart[data-tur=kadin] [data-durum]').textContent));
    await ekran(A, 'ses-secimi-hazirlaniyor');

    let n = await okunanSay(A);
    await p.evaluate(() => window.soyle('Dikkat, rota dışına çıkıldı'));
    let o = await okunduBekle(A, /^Dikkat, rota dışına çıkıldı$/, { sonra: n });
    dogrula(o.ses === 'Yelda', 'kadın seçiliyken telefonun kadın sesi okumalı: ' + JSON.stringify(o));
    // hazır olmayan sesin ▶'i: açıklar, telefonun sesini o ses gibi okutmaz
    n = await okunanSay(A);
    await p.click('.ses-kart[data-tur=erkek] [data-is=sesDinle]');
    await toastBekle(A, /^Erkek sesi hazırlanıyor/);
    dogrula((await okunanSay(A)) === n && (await seciliKart(A)) === 'kadin', '▶ seçimi değiştirmemeli, başka sesle okumamalı');
    // erkek seçilince: kaydolur, hazır olana dek telefonun erkek sesi okur
    await p.click('.ses-kart[data-tur=erkek] .ses-kart-sec');
    o = await okunduBekle(A, /^üç yüz metre sonra sağa dönün\.$/, { sonra: n });
    dogrula(
      o.ses === 'Cem' && (await depo(A, 'it_sesTur')) === 'erkek',
      'erkek seçiliyken telefonun erkek sesi okumalı: ' + JSON.stringify(o)
    );
    await susBekle(A);
    dogrula((await uretilen(A)).length === 0 && (await calanlar(A)).length === 0, 'dosyalar inmeden motor açılmamalı');
    dogrula(PAKET_SUNUCU.istek.length <= 4, 'dosya sunucuda yokken her uyarıda yeniden istenmemeli: ' + PAKET_SUNUCU.istek.length);
    await p.click('.ses-kart[data-tur=kadin] .ses-kart-sec');
    await bekle(async () => (await depo(A, 'it_sesTur')) === 'kadin', { aciklama: 'kadın sesi kaydedilmedi' });
    await susBekle(A);
    await p.click('.ses-kart[data-tur=erkek] .ses-kart-sec'); // sonraki adımlar erkek sesle başlar
    await bekle(async () => (await depo(A, 'it_sesTur')) === 'erkek', { aciklama: 'erkek sesi kaydedilmedi' });
    await susBekle(A);
    await pencereKapat(A, 'ovSesSec');
  });

  await adim('ses dosyaları: önce hazır sözler; bozuk parça kullanılmaz, kaldığı yerden sürer; inince uygulamanın sesi okur', async () => {
    PAKET_SUNUCU.kip = 'bozuk';
    PAKET_SUNUCU.istek.length = 0;
    await menuSec(A, 'bSesSec');
    await bekle(() => PAKET_SUNUCU.istek.includes('parca/b.bin'), { aciklama: 'parçalar istenmedi' });
    await p.waitForTimeout(300);
    dogrula(
      PAKET_SUNUCU.istek.join() === 'parca/hazir-erkek.bin,parca/hazir-kadin.bin,motor.mjs,parca/a.bin,parca/b.bin',
      'önce hazır sözler inmeli (pencere açıkken iki sesinki de): ' + PAKET_SUNUCU.istek
    );
    const K = await kartlar(A);
    dogrula(/^Hazırlanıyor %7\d$/.test(K[0].durum), 'bozuk parça sayılmamalı, inen parçalar kalmalı: ' + K[0].durum);
    // model daha inmeden: hazır söz uygulamanın sesiyle (iki ses de dinlenebilir), öbürleri telefonun sesiyle
    let n = await okunanSay(A);
    await p.click('.ses-kart[data-tur=erkek] [data-is=sesDinle]');
    await bekle(async () => (await calanlar(A)).length > 0, { aciklama: 'hazır söz çalınmadı' });
    await susBekle(A);
    await p.evaluate(() => window.soyle('Güzergaha geri dönüldü'));
    await susBekle(A);
    let C = await calanlar(A);
    dogrula(
      C.length === 3 && C.every(x => Math.abs(x.hz - 115) < 12) && (await okunanSay(A)) === n,
      'hazır sözler çalınmalı ("üç yüz metre sonra" + "sağa dönün" ayrı birim): ' + JSON.stringify(C)
    );
    await p.click('.ses-kart[data-tur=kadin] [data-is=sesDinle]');
    await bekle(async () => (await calanlar(A)).slice(3).filter(x => Math.abs(x.hz - 229) < 12).length === 2, {
      aciklama: 'öbür sesin örneği model inmeden dinlenemedi'
    });
    await susBekle(A);
    await p.evaluate(() => window.soyle('Yeşiltepe kontrol noktası geçildi'));
    await okunduBekle(A, /^Yeşiltepe kontrol noktası geçildi$/, { sonra: n });
    dogrula((await uretilen(A)).length === 0, 'model inmeden motor açılmamalı');
    await susBekle(A);
    await pencereKapat(A, 'ovSesSec');

    PAKET_SUNUCU.kip = 'var';
    PAKET_SUNUCU.istek.length = 0;
    await menuSec(A, 'bSesSec');
    await p.waitForFunction(() => /^Hazır ·/.test(document.querySelector('.ses-kart[data-tur=erkek] [data-durum]').textContent));
    dogrula(PAKET_SUNUCU.istek.join() === 'parca/b.bin', 'yalnız eksik parça inmeli: ' + PAKET_SUNUCU.istek);
    dogrula(
      !(await p.evaluate(() => caches.keys())).some(x => /ses|kitaplik/.test(x)),
      'ses dosyaları için önbellek adı üretilmemeli (tek depo: IndexedDB)'
    );
    await ekran(A, 'ses-secimi-hazir');

    // hazır olmayan söz: motor üretir, akarken çalınır
    n = await okunanSay(A);
    const c0 = (await calanlar(A)).length,
      s0 = await sozSay(A);
    dogrula((await okut(A, 'Deneme cümlesi')) === 1, 'bitiş bir kez bildirilmeli');
    let U = await uretilen(A);
    dogrula(U.length === 1 && U[0].ses === 'male_1' && U[0].birim.join() === ', deneme cümlesi.', 'motora giden söz: ' + JSON.stringify(U));
    C = (await calanlar(A)).slice(c0);
    const sure = C.reduce((a, x) => a + x.sure, 0);
    dogrula(C.length >= 2 && sure > 0.55 && sure < 0.65, 'üç parça (0,6 sn) çalınmalı: ' + JSON.stringify(C));
    for (let i = 1; i < C.length; i++)
      dogrula(
        Math.abs(C[i].t - C[i - 1].t - C[i - 1].sure) < 0.0002,
        'parçalar boşluksuz dizilmeli: ' + JSON.stringify(C.slice(i - 1, i + 1))
      );
    dogrula(C[0].oturum === 'playback', 'iPhone sessizdeyken de duyulmalı (oynatma oturumu)');
    dogrula((await okunanSay(A)) === n, 'uygulamanın sesi okurken telefonun sesi okumamalı');
    // boşta: ses bağlamı durur, oturum geri verilir (şarj, mikrofon)
    await p.waitForFunction(() => window.__ses.baglam.every(b => b.state !== 'running') && navigator.audioSession.type === 'auto', null, {
      timeout: 5000
    });

    // aynı söz ikinci kez: üretilmez, saklanandan çalınır
    await bekle(async () => (await sozSay(A)) === s0 + 1, { aciklama: 'söz saklanmadı' });
    await okut(A, 'Deneme cümlesi');
    U = await uretilen(A);
    dogrula(
      U.length === 1 && (await calanlar(A)).length > c0 + C.length,
      'aynı söz yeniden üretilmemeli, yine çalınmalı: ' + JSON.stringify(U)
    );
  });

  await adim('kadın sesi: seçilince okur, yeniden açılışta sürer; dosyalar yeniden inmez', async () => {
    await p.click('.ses-kart[data-tur=kadin] .ses-kart-sec');
    await p.waitForSelector('.ses-kart.caliyor[data-tur=kadin]');
    dogrula((await seciliKart(A)) === 'kadin' && (await depo(A, 'it_sesTur')) === 'kadin', 'kadın sesi seçili ve kayıtlı olmalı');
    await ekran(A, 'ses-secimi-kadin');
    await susBekle(A);
    await okut(A, 'Deneme cümlesi');
    dogrula((await uretilen(A)).pop().ses === 'female_2', 'kadın sesiyle üretilmeli (erkek sesin sakladığı söz kullanılmaz)');
    await p.waitForTimeout(300);
    PAKET_SUNUCU.istek.length = 0;
    await A.yenile();
    await gozcuKur(A);
    await menuSec(A, 'bSesSec');
    await p.waitForFunction(() => /^Hazır ·/.test(document.querySelector('.ses-kart[data-tur=kadin] [data-durum]').textContent));
    dogrula(
      (await seciliKart(A)) === 'kadin' && (await p.textContent('#bSesSec [data-durum]')) === 'Kadın',
      'yeniden açılışta kadın sesi sürmeli'
    );
    dogrula(PAKET_SUNUCU.istek.length === 0, 'inmiş dosyalar yeniden istenmemeli: ' + PAKET_SUNUCU.istek);
    // saklanan söz yeniden açılışta da üretilmeden çalınır
    await okut(A, 'Deneme cümlesi');
    dogrula((await calanlar(A)).length > 0 && (await uretilen(A)).length === 0, 'saklanan söz yeniden üretilmeden çalınmalı');
  });

  await adim(
    'sonradan eklenen hazır sözler: yalnız yeni dosyalar iner, eskiler ve üretilenler durur; dönüş beklemeden okunur',
    async () => {
      const s0 = await sozSay(A);
      PAKET_SUNUCU.istek.length = 0;
      await A.context.addInitScript(x => (window.__sesPaket = x), PAKET_EK); // uygulamanın yeni sürümü
      await A.yenile();
      await gozcuKur(A);
      await menuSec(A, 'bSesSec');
      await bekle(async () => (await sozSay(A)) === s0 + 2 * EK_SOZ.length, { aciklama: 'yeni sözler depoya yazılmadı' });
      dogrula(
        PAKET_SUNUCU.istek.join() === 'parca/hazir-kadin-2.bin,parca/hazir-erkek-2.bin',
        'yalnız yeni hazır sözler inmeli, önce seçili sesinki: ' + PAKET_SUNUCU.istek
      );
      await p.waitForFunction(() => /^Hazır ·/.test(document.querySelector('.ses-kart[data-tur=kadin] [data-durum]').textContent));
      const n = await okunanSay(A);
      await okut(A, '800 metre sonra soldan bağlantı yoluna girin, ardından ana yola katılın');
      await okut(A, 'Güzergaha geri dönüldü');
      await okut(A, 'Deneme cümlesi');
      dogrula(
        (await uretilen(A)).length === 0 && (await okunanSay(A)) === n && (await calanlar(A)).length >= 5,
        'yeni, eski ve önceden üretilmiş söz motor açılmadan çalınmalı: ' + JSON.stringify(await uretilen(A))
      );
      // yeniden açılışta bir daha inmez
      PAKET_SUNUCU.istek.length = 0;
      await A.yenile();
      await gozcuKur(A);
      await menuSec(A, 'bSesSec');
      await p.waitForFunction(() => /^Hazır ·/.test(document.querySelector('.ses-kart[data-tur=kadin] [data-durum]').textContent));
      dogrula(PAKET_SUNUCU.istek.length === 0, 'inmiş ek dosyalar yeniden istenmemeli: ' + PAKET_SUNUCU.istek);
    }
  );

  await adim('konuşma hızı: seçilir, kaydolur, uygulamanın sesine de telefonun sesine de uygulanır', async () => {
    await p.click('#ssHiz button:has-text("Yavaş")');
    await bekle(async () => (await depo(A, 'it_konusmaHiz')) === 0.85, { aciklama: 'hız kaydedilmedi' });
    await susBekle(A);
    let C = await calanlar(A);
    const n = C.length,
      sure = L => L.reduce((a, x) => a + x.sure, 0);
    await okut(A, 'Deneme cümlesi', { tur: 'kadin' });
    C = (await calanlar(A)).slice(n);
    dogrula(sure(C) > 0.66 && sure(C) < 0.78, 'yavaş okuma daha uzun sürmeli (0,6 / 0,85 ≈ 0,71 sn): ' + sure(C));
    dogrula(
      C.filter(x => x.sure > 0.2).every(x => Math.abs(x.hz - 229) < 12),
      'hız sesi inceltmemeli/kalınlaştırmamalı (ton ≈229 Hz): ' + JSON.stringify(C.map(x => x.hz))
    );
    dogrula((await p.getAttribute('#ssHiz button:has-text("Yavaş")', 'aria-checked')) === 'true', 'Yavaş seçili görünmeli');
    const k = await okunanSay(A);
    await p.click('.ses-kart[data-tur=telefon] [data-is=sesDinle]');
    const o = await okunduBekle(A, /^üç yüz metre/, { sonra: k });
    dogrula(o.hiz === 0.85 && o.ses === '', 'telefonun kendi varsayılan sesi, seçilen hızla: ' + JSON.stringify(o));
    dogrula((await seciliKart(A)) === 'kadin', '▶ seçimi değiştirmemeli');
    await susBekle(A);
    dogrula((await depo(A, 'it_sesHiz')) == null, 'mesajların oynatma hızına (it_sesHiz) dokunulmamalı');
    await p.click('#ssHiz button:has-text("Normal")');
    await bekle(async () => (await depo(A, 'it_konusmaHiz')) == null, { aciklama: 'Normal hız kaydı silmeli' });
    await susBekle(A);
    await pencereKapat(A, 'ovSesSec');
    dogrula(await p.evaluate(() => window.__ses.sesDinleyiciSayisi() === 0), 'pencere kapanınca ses listesi dinleyicisi kaldırılmalı');
  });

  await adim('uygulamanın sesi: cümle cümle okur, sesKes keser, bitiş bir kez bildirilir, ardındaki söz okunur', async () => {
    let n = (await calanlar(A)).length;
    dogrula((await okut(A, 'Birinci cümle. İkinci cümle! Üçüncü cümle.')) === 1, 'okuma bitince bir kez bildirilmeli');
    let C = (await calanlar(A)).slice(n);
    const son = (await uretilen(A)).pop();
    dogrula(son.birim.length === 3 && C.length >= 6, 'üç cümle ayrı birim olmalı: ' + JSON.stringify(son.birim));
    // kes: ses durur, motor bırakır, bitiş bildirilir, kuyruktakiler okunmaz
    n = (await calanlar(A)).length;
    await p.evaluate(() => {
      window.__bit = [];
      window.sesOku('Bu upuzun bir cümledir.', () => window.__bit.push('uzun'));
      window.soyle('Sıradaki uyarı');
    });
    await bekle(async () => (await calanlar(A)).length > n + 2, { aciklama: 'uzun söz çalmaya başlamadı' });
    dogrula(await p.evaluate(() => window.sesSuruyor()), 'okurken sesSuruyor doğru olmalı');
    await p.evaluate(() => window.sesKes());
    dogrula(await p.evaluate(() => !window.sesSuruyor() && window.__bit.join() === 'uzun'), 'kesince okuma biter ve bir kez bildirilir');
    const k = (await calanlar(A)).length;
    await p.waitForTimeout(500);
    C = await calanlar(A);
    dogrula(C.length <= k + 1 && C[k - 1].durdu, 'kesilen söz çalmayı sürdürmemeli');
    dogrula(await p.evaluate(() => window.__ses.motor.some(m => m.is === 'kes')), 'motora kesildiği bildirilmeli');
    dogrula(
      await p.evaluate(() => window.__ses.baglam.every(b => b.state !== 'running')),
      'kesilince ses bağlamı hemen bırakılmalı (mikrofon)'
    );
    dogrula((await okut(A, 'Kesildikten sonra')) === 1, 'kesildikten sonra yeni söz okunmalı');
    // uyarı ile asistanın sözü karışmaz: sesOku öncekini keser, uyarılar sırayla okunur
    n = (await uretilen(A)).length;
    await p.evaluate(() => {
      window.soyle('Uyarı bir');
      window.soyle('Uyarı iki');
    });
    await bekle(async () => (await uretilen(A)).length >= n + 2, { aciklama: 'iki uyarı da okunmadı' });
    await susBekle(A);
    dogrula(
      (await uretilen(A))
        .slice(n)
        .map(u => u.birim.join())
        .join('|') === ', uyarı bir.|, uyarı iki.',
      'uyarılar sırayla okunmalı'
    );
  });

  await adim('uyarı sessiz kalmaz: motor hatası, geç kalan motor, açılmayan ses bağlamı → telefonun sesi', async () => {
    let n = await okunanSay(A);
    dogrula((await okut(A, 'Motorda bozukluk')) === 1, 'hatada da bitiş bildirilmeli');
    let o = await okunduBekle(A, /^Motorda bozukluk$|^motorda bozukluk\.$/, { sonra: n });
    dogrula(o.ses === 'Yelda', 'motor üretemezse telefonun kadın sesi okumalı: ' + JSON.stringify(o));
    n = await okunanSay(A);
    const t0 = Date.now();
    await p.evaluate(() => window.soyle('Yavaşça gelen uyarı'));
    o = await okunduBekle(A, /^Yavaşça gelen uyarı$/, { sonra: n });
    const gecen = o.zaman - t0;
    dogrula(gecen > 3500 && gecen < 5500, 'geç kalan motor en çok 4,5 sn beklenmeli: ' + gecen);
    await susBekle(A);
    // arkada tamamlanan söz saklanır: ikinci kez hemen çalınır
    await p.waitForTimeout(3500);
    n = (await calanlar(A)).length;
    await okut(A, 'Yavaşça gelen uyarı');
    dogrula((await calanlar(A)).length > n, 'geç üretilen söz saklanmalı, sonra uygulamanın sesiyle okunmalı');
    // manevra hazır, yol adı yetişmiyor: manevra hemen uygulamanın sesiyle, kalanı telefonun sesiyle okunur
    n = await okunanSay(A);
    const c1 = (await calanlar(A)).length;
    await p.evaluate(() => window.soyle('Sağa dönün, yavaşça gelen sokak'));
    await bekle(async () => (await calanlar(A)).length > c1, { zamanAsimi: 1500, aciklama: 'hazır manevra beklemeden okunmalı' });
    await okunduBekle(A, /^yavaşça gelen sokak\.$/, { sonra: n });
    await susBekle(A);
    // iki kez geç kalan telefonda yeni söz motoru beklemez: telefonun sesi okur, söz arkada hazırlanır
    n = await okunanSay(A);
    const s1 = await sozSay(A),
      t1 = Date.now();
    await p.evaluate(() => window.soyle('Yeni bir uyarı'));
    o = await okunduBekle(A, /^Yeni bir uyarı$/, { sonra: n });
    dogrula(o.zaman - t1 < 1500, 'yavaş telefonda söz bekletilmemeli: ' + (o.zaman - t1));
    await bekle(async () => (await sozSay(A)) > s1, { aciklama: 'söz arkada hazırlanmadı' });
    await susBekle(A);
    await okut(A, 'Motor yetişti'); /* yetişince yeniden motora güvenilir */
    for (const ariza of ['bozuk', 'donuk']) {
      n = await okunanSay(A);
      await p.evaluate(a => {
        window.__ses.ariza = a;
        window.__ses.baglam.forEach(b => (b.state = 'suspended'));
      }, ariza);
      await p.evaluate(() => window.soyle('Dikkat, rota dışına çıkıldı'));
      await okunduBekle(A, /^Dikkat, rota dışına çıkıldı$/, { sonra: n, aciklama: 'ses bağlamı ' + ariza + ': telefonun sesi okumadı' });
      await susBekle(A);
      await p.evaluate(() => (window.__ses.ariza = ''));
    }
    // dokunuşla toparlanır
    await p.evaluate(() => document.body.click());
    n = (await calanlar(A)).length;
    await okut(A, 'Dikkat, rota dışına çıkıldı');
    dogrula((await calanlar(A)).length > n, 'dokunuştan sonra uygulamanın sesi geri gelmeli');
  });

  await adim('gelen mesajın sesi saklanmaz; telefonun sesi seçilince uygulamanın sesi kullanılmaz', async () => {
    const once = await sozSay(A);
    let n = (await uretilen(A)).length;
    await p.evaluate(() => window.soyle('Mesaj, Murat. Akşam görüşürüz', 'msjdeneme', 720));
    await bekle(async () => (await uretilen(A)).length > n);
    await susBekle(A);
    await p.waitForTimeout(200);
    dogrula((await sozSay(A)) === once, 'mesajın sesi telefonda saklanmamalı');
    await menuSec(A, 'bSesSec');
    await p.waitForSelector('#ovSesSec.open');
    await p.click('.ses-kart[data-tur=telefon] .ses-kart-sec');
    await bekle(async () => (await depo(A, 'it_sesTur')) === 'telefon', { aciklama: 'telefonun sesi kaydedilmedi' });
    dogrula((await seciliKart(A)) === 'telefon', 'Telefonun sesi seçili görünmeli');
    await susBekle(A);
    n = (await uretilen(A)).length;
    const k = await okunanSay(A);
    await p.evaluate(() => window.soyle('Güzergaha geri dönüldü'));
    await okunduBekle(A, /^Güzergaha geri dönüldü$/, { sonra: k });
    dogrula((await uretilen(A)).length === n, 'telefonun sesi seçiliyken motor kullanılmamalı');

    await p.click('#ovSesSec .anahtar');
    await bekle(async () => (await depo(A, 'it_ses')) === 0, { aciklama: 'pencereden kapatılamadı' });
    dogrula((await p.textContent('#bSes [data-durum]')) === 'Kapalı', 'menü durumu pencereyle aynı olmalı');
    await ekran(A, 'ses-secimi-uyarilar-kapali');
    await p.click('#ovSesSec .anahtar');
    await bekle(async () => (await depo(A, 'it_ses')) === 1, { aciklama: 'pencereden açılamadı' });
    await pencereKapat(A, 'ovSesSec');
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
      kadar: async () => (await okunanlar(A)).slice(n).find(o => /kontrol noktasına beş kilometre kaldı/.test(o.t))
    });
    dogrula(
      r.kosul && /^Akpınar kontrol noktasına beş kilometre kaldı$/.test(r.kosul.t),
      '5 km uyarısı okunmadı: ' + JSON.stringify(r.kosul)
    );
    son = r.konum;
    await konumYurut(A, { dan: son, a: guneyde(5350), hiz: 45, adim: 1000, sure: 3000 });
    const say = (await okunanlar(A)).slice(n).filter(o => /beş kilometre kaldı/.test(o.t)).length;
    dogrula(say === 1, '5 km uyarısı bir kez okunmalı (okunan: ' + say + ')');
  });

  await adim('asistan: menüden açılınca dinler; yazı alanına dokununca mikrofon kapanır (boş durum)', async () => {
    await asistanAc(A);
    await p.waitForSelector('#asPanel.open');
    await dinlemeBekle(A);
    const an = await animasyon(A);
    dogrula(an.ad === 'nabiz' && an.on && an.basili === 'true', 'dinlerken küre nefes almalı: ' + JSON.stringify(an));
    dogrula((await p.textContent('#asDurumEt')).includes('Dinliyor'), 'durum etiketi Dinliyor olmalı');
    dogrula(await p.isVisible('#asBos'), 'ilk açılışta boş durum görünmeli');
    await ekran(A, 'asistan-dinliyor');
    // yazı alanına dokunup hemen mikrofona basan: bırakılan dinleme daha kapanıyorken basılan düğme boşa gitmez (v269)
    await p.evaluate(() => {
      document.getElementById('asGirdi').dispatchEvent(new Event('focus'));
      document.getElementById('asMik').click();
    });
    await dinlemeBekle(A);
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
    const c = await cevap(A, /^Sıradaki nokta YKN-1 Akpınar\. .* kaldı, tahmini varış (yarın )?saat \d\d\.\d\d\.$/);
    await okunduBekle(A, /^Sıradaki nokta Yeke ne bir Akpınar\. .* kilometre kaldı/, {
      sonra: n
    }); /* okunurken kısaltma ve sayılar açılır */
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
    await cevap(A, /^Tahmini varış (yarın )?saat \d\d\.\d\d\./);
    /* cevap okunduktan sonra sohbet kipinde yeniden dinler; sessizlik ancak o zaman paneli kapatır (okunurken verilen sessizliği
       dinleyen olmadığı için kimse duymaz) */
    await p.waitForFunction(n => window.__ses.dinleme.length > n && !!window.__ses.dinleyen, d0, { timeout: 15000 });
    await p.evaluate(() => window.__ses.sustur());
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'), null, { timeout: 12000 });
  });

  // araç son yerinden güneye sürer; dönen işlev çağrılınca durur. Uygulama hıza birkaç saniye gidince inanır (000 hizDogrula)
  const suruyor = async () => {
    const k = await p.evaluate(() => window.__sinamaKonum.konum);
    let bitti = false;
    const is = konumYurut(A, { dan: [k.enlem, k.boylam], a: guneyde(5350), hiz: 20, adim: 1000, sure: 60000, kadar: () => bitti });
    await bekle(() => p.evaluate(() => benimHareket().sp === 20), { zamanAsimi: 25000, aciklama: 'araç hareketli görünmedi' });
    return () => ((bitti = true), is);
  };
  const dur = async () => {
    await p.evaluate(() => window.__sinamaKonum.ayarla({ ...window.__sinamaKonum.konum, hiz: 0 }));
    await bekle(() => p.evaluate(() => benimHareket().sp < 1), { aciklama: 'araç durmadı' });
  };
  await adim('giderken "mola ver": mola başlamaz, ilerideki yer önerilir; "hayır" ile hiçbir şey yapılmaz (v270)', async () => {
    const once = mesajIstekleri(sunucu, 'A').length,
      birak = await suruyor();
    await sesliSoyle(A, 'mola ver');
    await cevap(A, /^Örnek Enerji, 2,\d kilometre ileride, varış saat \d\d\.\d\d\. Mola yeri olarak konvoya bildirilsin mi\?$/);
    dogrula(!(await p.evaluate(() => !!window.yolMola())), 'giderken mola başlamamalı');
    await birak();
    await dokunmaDenetle(A, ['#asOnay button']);
    await p.click('#asOnay [data-is=onayHayir]');
    await cevap(A, /^Tamam, yapmıyorum\.$/);
    dogrula(mesajIstekleri(sunucu, 'A').length === once, '"Vazgeç" denince bildirilmemeli');
    if (await dinliyorMu(A)) await p.evaluate(() => window.__ses.sustur());
    if (await panelAcik(A)) await pencereKapat(A, 'asPanel');
  });

  await adim('mola: düğme "Mola ver" penceresini açar; sesli komutla pencere de onay da çıkmaz (asOnaysiz)', async () => {
    await dur();
    await panelAc(A); // yaprak yeni ana ekrandan çıkınca küçük başlar (v261)
    await p.waitForSelector('#bMolaVer:not([hidden])');
    const once = await p.evaluate(() => window.__onaySay);
    await p.click('#bMolaVer');
    await p.waitForSelector('#ovMola.open');
    await pencereKapat(A, 'ovMola');
    dogrula(!(await p.evaluate(() => !!window.yolMola())), 'pencere kapatılınca mola başlamamalı');
    const n = await okunanSay(A);
    await sesliSoyle(A, 'mola ver');
    await cevap(A, /^Mola başlatıldı, saat \d\d\.\d\d\. Bilgi notuna eklendi\.$/);
    dogrula(await p.evaluate(() => !!window.yolMola()), 'sesli komutla mola başlamalı');
    dogrula(
      (await p.evaluate(() => window.__onaySay)) === once && !(await p.$('#ovMola.open')),
      'sesli komutta onay kutusu ya da pencere açılmamalı'
    );
    await okunduBekle(A, /^Mola başlatıldı/, { sonra: n });
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'), null, { timeout: 12000 });
    await sesliSoyle(A, 'mola bitti');
    await cevap(A, /^Mola sona erdi, saat \d\d\.\d\d\. İyi yolculuklar\.$/);
    dogrula(!(await p.evaluate(() => !!window.yolMola())), 'sesli komutla mola bitmeli');
    dogrula((await p.evaluate(() => window.__onaySay)) === once, 'mola bitişinde de onay kutusu açılmamalı');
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
    await cevap(A, /^Tamam, (yarın )?saat \d\d\.\d\d için hatırlatma kuruldu: yakıt al\.$/);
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

  /* Saate bağlı sözler, sorulara verilen cevaplar, haber cümleleri ve komutan adları: sinama/sozler.mjs (tarayıcısız, uzun listeler)
     Söz → komut (v259): soru, olumsuz ve "sonra" bir iş yaptırmaz ("molayı bitirme" molayı bitiriyor, "yaklaşık kaçta varırız" haritayı
     yakınlaştırıyordu); sorulan yer yolun sonu değilse onun uzaklığı söylenir */
  await adim('sözlerin anlaşılması: sorular, olumsuz sözler, yer adları', async () => {
    const ANLA = {
      kalan: [
        'ne kadar kaldı',
        'yaklaşık kaç kilometre kaldı',
        'geriye kalan yol ne kadar',
        'varış noktası nerede',
        'varışa kaç kilometre',
        'bitişe ne kadar kaldı',
        'garnizona ne kadar kaldı',
        'yolumuz kaç kilometre'
      ],
      varis: [
        'yaklaşık kaçta varırız',
        'ne zaman varacağımızı söyler misin',
        'nereye gidiyoruz',
        'geç mi kalacağız',
        'gecikme var mı',
        'kaç dakika kaldı',
        'ne kadar sürer'
      ],
      sonraki: ['sıradaki nokta nerede', 'yaklaşan nokta hangisi', 'noktayı geçtik mi', 'noktayı geçmedik', 'sonraki durağa kaç kilometre'],
      molaSoru: [
        'mola bitti mi',
        'mola verelim mi',
        'ne zaman yola çıkıyoruz',
        'yola devam ediyor muyuz',
        'mola yerine ne kadar kaldı',
        'gece nerede kalacağız'
      ],
      molaVer: ['mola veriyoruz', 'mola ver'],
      molaBit: [
        'mola bitti',
        'yola devam ediyoruz',
        '2 saat mola verdik, hareket ediyoruz',
        'saat 3’te mola verdik, yola devam ediyoruz',
        'gece burada konakladık, yola devam ediyoruz',
        'akşam yemeğini yedik, yola çıkıyoruz',
        'hep birlikte yola çıkıyoruz',
        'bu sabah yola çıktık'
      ],
      // ileride yapılacak iş şimdi yapılmaz: "akşam yola çıkıyoruz" intikali başlatmaz (v269)
      sonraya: [
        'akşam yola çıkıyoruz',
        'pazartesi Ilgaz’a yola çıkıyoruz',
        'ayın beşinde yola çıkıyoruz',
        'yola çıkacağız',
        'yola çıkmak üzereyiz',
        'gece yola devam edeceğiz',
        'birazdan hareket ediyoruz',
        'dün yola çıktık',
        'varınca komutana haber ver',
        'ılgazı geçtikten sonra mola verelim',
        'yarın saat sekizde mola vereceğiz',
        'yarın Ilgaz’da konaklayacağız',
        'Ilgaz’a varınca konaklayacağız',
        'Ilgaz’da konaklama planla'
      ],
      olmaz: [
        'molayı bitirme',
        'mola vermeyelim',
        'kaza yok',
        'yol kapalı değil',
        'ambulansa gerek yok',
        'kaza oldu bildirmeyin',
        'burada konaklamıyoruz',
        'gece burada kalmayacağız',
        'Yeşiltepe’de kalmayacağız',
        'konaklamayı kaldır',
        'konaklama planını sil',
        'konvoya mesaj gönderme',
        'bilgi notunu gönderme',
        'güzergahı silme',
        'rotayı silmeyin',
        'yönlendirmeyi kapatma',
        'navigasyonu iptal etme',
        'komutana haber verme',
        'yola çıkmayalım'
      ],
      guzSil: [
        'güzergahı sil',
        'eski rotayı kaldır',
        'bu güzergahı haritadan sil',
        'eski güzergahları siler misin',
        'eski intikalin güzergahını temizle',
        'intikali iptal et',
        'güzergahı silinsin',
        'güzergahı silip yenisini kuralım',
        'rotayı kaldırır mısın'
      ],
      konakla: [
        'burada konaklayacağız',
        'geceyi burada geçireceğiz, sabah altıda çıkacağız',
        'Ilgaz’da konaklayacağız, sabah altıda çıkacağız',
        'gece Ilgaz’da kalacağız',
        'Yeşiltepe’de kalacağız',
        'geceyi Ilgaz’da geçireceğiz sabah yedide hareket edeceğiz'
      ],
      gecildi: ['Akpınarı geçtik', 'sıradaki noktayı geçtik', 'noktayı geçtik komutanım', 'üçüncü noktayı geçtik'],
      bildir: [
        'kaza var',
        'radar var',
        'hız kamerası var',
        'jandarma kontrolü var',
        'yol çalışması var',
        'trafik çok yoğun',
        'yolda kaldık',
        // kime söylenirse söylensin olay konvoya bildirilir, mesaj olup gitmez
        'hasta var, komutana haber ver',
        'komutana kaza olduğunu bildir'
      ],
      yolSoru: [
        'kaza var mı',
        'yol kapalı mı',
        'ileride radar var mı',
        'hız koridoru var mı',
        'kırmızı ışık kamerası var mı',
        'ileride HGS geçişi var mı',
        'gişeye ne kadar kaldı',
        'radara kaç km var',
        'yakındaki kameralar',
        'polis kontrolü nerede',
        'trafik nasıl',
        'kapalı yolları gösterir misin'
      ],
      konvoyNerede: ['konvoya ne kadar kaldı'],
      hiz: ['hızımız kaç kilometre'],
      yer: ['en yakın benzinlik', 'en yakın karakol nerede', 'yakında lokanta var mı', 'dinlenme tesisi nerede'],
      yolTarifi: [
        'beni Polatlıya götür',
        'Çorumdan Yozgata yol tarifi',
        'buradan Yozgat’a yol tarifi',
        'Ilgaz’a yönlendir',
        'Ilgaz’a konvoy kur',
        'Ilgaz’a yola çıkıyoruz',
        'Pazar’a hareket ediyoruz',
        'Ilgaz intikalini başlat'
      ],
      uzaklik: ['Ankara’ya kaç kilometre kaldı', 'Çorum Yozgat arası kaç kilometre', 'Kazan’a ne kadar yol var'],
      ytBitir: ['navigasyon kapat', 'yol tarifini kapat', 'yönlendirmeyi bitir', 'yol tarifinden çık'],
      bilinmiyor: [
        'trafikte kalacağız',
        'planı sil',
        'güzergah silindi mi',
        'eski güzergahlar silinmiyor',
        'intikal raporunu sil',
        'güzergahı Silifke’ye çevir',
        'intikalde silahlar emniyette',
        'intikal silsilesi',
        'rotada silindir çalışıyor',
        'rota kaldırıldı mı',
        'güzergahı kaldırımdan geçirme',
        // günlük söz hiçbir ekranı açmaz (v269)
        'arayı kapat',
        'kapıyı aç',
        'müziği kapat',
        'u dönüşü yap',
        'çıkışı göster',
        'yeniden dene',
        'konumumu gönderdim',
        'notu gönderdim',
        'komutanı ara',
        'not al',
        'uygulamayı kapat',
        'intikal bitti mi',
        'harita açılmıyor',
        'aç',
        'durdur'
      ],
      // v269: özelliklerin adı aşağıda; yola çıkma, durdurma, izlemeyi bırakma
      yolaCik: [
        'yola çık',
        'hadi yola çıkalım',
        'intikali başlat',
        'intikali başlatır mısın',
        'konvoyu başlat',
        'takibi başlat',
        'harekete geç',
        'dönüşü başlat',
        'hazır intikali başlat',
        'göreve yola çık',
        'kışlaya hareket ediyoruz',
        'yol tarifini başlat',
        'yönlendirmeyi aç'
      ],
      intikalDur: ['intikali durdur', 'intikali bitirelim', 'takibi kapat', 'intikal bitti', 'konvoydan ayrıl'],
      izleBirak: ['izlemeyi bırak', 'konvoyu izlemeyi durdur'],
      mesajOku: ['mesajlara bak', 'mesajları göster', 'son mesajları oku'],
      notHazirla: ['bilgi notu', 'bilgi notunu aç', 'notu gönderdin mi'],
      konvoy: ['konvoy durumu', 'araçları göster', 'konvoyu aç', 'kimler konvoyda', 'kaç aracımız var'],
      gecmis: [
        'geçmiş intikaller',
        'geçmiş intikalleri göster',
        'önceki intikalin raporunu aç',
        'önceki intikal ne kadar sürdü',
        'son intikal raporu',
        'eski intikalleri listele',
        'intikal geçmişini aç',
        'geçmiş intikalleri sil'
      ],
      brifing: ['ortalama hızımız kaç', 'kaç kilometre gittik', 'işler nasıl gidiyor'],
      hava: ['hava durumunu söyler misin', 'yol durumu nasıl'],
      yardim: ['asistan yardım et'],
      // v270: yoldaki durak ve mola yeri (776), yolun seçimi (778), yolda sorular (779)
      ugra: [
        'Opet’e uğrayalım',
        'nerede mola verelim',
        'mola yeri Tepe Tesisleri olsun',
        'mola yerini kaldır',
        'Opet durağını sil',
        'Shell’e ne kadar var',
        'acıktık'
      ],
      yolSec: ['otoyola girmeyelim', 'en kısa yoldan gidelim', 'ikinci yolu seç', 'hangi yoldan gidelim'],
      onumde: ['ileride ne var', 'önümüzde neler var'],
      cikisSoru: ['kaçta çıktık', 'kaç saattir yoldayız'],
      ilce: ['sıradaki ilçe hangisi', 'sonraki şehir ne', 'en yakın ilçe neresi'],
      kapan: ['tamam', 'sus', 'devam et'],
      // yolda sorulanlar (774)
      donusSoru: [
        'nereden döneceğim',
        'sıradaki dönüş ne',
        'sonraki dönüş ne zaman',
        'kaçıncı çıkıştan çıkacağım',
        'sıradaki çıkış nerede',
        'sağa mı döneceğim',
        'dönüşe ne kadar var',
        'yolu tarif et',
        'tarifi tekrar et'
      ],
      tekrar: ['tekrar söyle', 'bir daha söyler misin', 'ne dedin', 'duymadım', 'anlamadım tekrar et', 'efendim'],
      yolFark: ['yol ne kadar uzadı', 'yolu uzattık mı', 'kaç kilometre fazla gittik'],
      yerim: ['koordinatımı söyle', 'bulunduğum yerin koordinatı', 'rakım kaç', 'yükseklik kaç'],
      konumGonder: [
        'konumumu gönder',
        'konum at',
        'konumumu komutana gönder',
        'Ahmet’e konumumu gönder',
        'komutana nerede olduğumuzu bildir'
      ],
      mesaj: ['herkese geldik yaz', 'konvoya selam söyle', 'herkese duyur yola çıkıyoruz', 'konvoya durumu bildir'],
      kisiMesaj: ['komutana geldik yaz', 'Ahmet’e yola çıktığımızı bildir', 'komutana ne zaman varacağımızı bildir', 'komutana bilgi ver'],
      notGonder: ['notu gönder', 'bilgi notunu paylaş'],
      aracNerede: ['06 ABC 123 nerede']
    };
    const yanlis = await p.evaluate(
      A_ => Object.entries(A_).flatMap(([tip, L]) => L.map(s => [s, tip, asistanAnla(s)]).filter(([, t, k]) => (k && k.tip) !== t)),
      ANLA
    );
    dogrula(!yanlis.length, 'yanlış anlaşılan sözler: ' + JSON.stringify(yanlis));
    const ek = await p.evaluate(() =>
      ['beni Polatlı’ya götür', 'Ankara’ya kaç kilometre kaldı', 'en yakın karakol nerede', 'Ilgaz’a doğru yola çıktık'].map(s => {
        const k = asistanAnla(s);
        return k.hedef || k.kat;
      })
    );
    dogrula(JSON.stringify(ek) === '["Polatlı","Ankara","Polis","Ilgaz"]', 'sözdeki yer: ' + JSON.stringify(ek));
    /* Özellikler sesle açılır (772): "Tümü"ndeki her satır, adı ve ekleriyle söylenince kendisidir; yeni satır buraya kendiliğinden girer */
    const satirlar = await p.evaluate(() => {
      const ekli = w => {
        // belirtme eki, son ünlüye uyar: "planlar" → "planları", "rapor" → "raporu", "Hesaplar" → "Hesapları"
        const u = [...w.toLocaleLowerCase('tr')].reverse().find(c => 'aeıioöuü'.includes(c)),
          i = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[u];
        return 'aeıioöuü'.includes(w.slice(-1)) ? w + 'n' + i : w + i;
      };
      return [...document.querySelectorAll('#ovMenu .satir')]
        .filter(r => r.id && r.id !== 'ckHes')
        .flatMap(r => {
          const ad = r.querySelector('.satir-ad').textContent.trim(),
            W = ad.replace(' / ', ' ').split(' '),
            e = W.slice(0, -1)
              .concat(ekli(W[W.length - 1]))
              .join(' ');
          return [ad + ' aç', e + ' aç', e + ' göster', e + ' açar mısın', ad + ' nerede', e + ' kapat'].map(s => [
            r.id,
            s,
            asistanAnla(s)
          ]);
        });
    });
    // "ses aç" uyarıları açar, "yol tarifini kapat" yol tarifini bitirir; öbür adların kendi komutu vardı
    const OZEL = { bSonInt: 'gecmis', bKd: 'konvoy', bAsistan: 'yardim' },
      kotu = satirlar.filter(([id, s, k]) =>
        id === 'bYt' && /kapat/.test(s)
          ? k.tip !== 'ytBitir'
          : OZEL[id] && !/kapat/.test(s)
            ? k.tip !== OZEL[id]
            : !(k.tip === 'ozellik' && (k.L[0] === id || (id === 'bSesSec' && k.L[0] === 'bSes')))
      );
    dogrula(satirlar.length > 240 && !kotu.length, 'adıyla bulunamayan satırlar: ' + satirlar.length + ' ' + JSON.stringify(kotu));
    // sesle haber (774): dolaylı söz mesaja doğrudan yazılır; kime gideceği ve kalan yol sorulduğu da anlaşılır
    const haber = await p.evaluate(() =>
      [
        ['komutana yola çıktığımızı bildir', 'komutana|Yola çıktık|'],
        ['Ahmet’e molada olduğumuzu yaz', 'Ahmet|Moladayız|'],
        ['komutana hazır olduğumu söyle', 'komutana|Hazırım|'],
        ['herkese gecikeceğimizi bildir', '|Gecikeceğiz|'],
        ['komutana haber ver geldik', 'komutana|Geldik|'],
        ['konvoya ne zaman varacağımızı yaz', '||1'],
        ['konvoya ne zaman varacağız de', '|Ne zaman varacağız|'],
        ['konumumu Ahmet’e gönderebilir misin', 'Ahmet||'],
        // kime olduğu sonda da söylenir
        ['Ilgaz’a vardığımızı komutana bildir', 'komutana|Ilgaz’a vardık|'],
        ['geldiğimizi konvoya bildir', '|Geldik|'],
        ['durumu komutana bildir', 'komutana||1'],
        ['Ahmet’e yola çıktığımızı söyle', 'Ahmet|Yola çıktık|'],
        ['komutana akşam yola çıkacağız de', 'komutana|Akşam yola çıkacağız|']
      ]
        .map(([s, b]) => [s, b, (k => [k.hedef, k.metin, k.durum].map(x => x || '').join('|'))(asistanAnla(s))])
        .filter(([, b, o]) => b !== o)
    );
    dogrula(!haber.length, 'sesle haber: ' + JSON.stringify(haber));
    // başka adlar, ekler ve kendi penceresinde yapılan işler: söz → satır ve ne isteniyor
    const OZELLIK = {
        'bRapor ac': ['raporu aç', 'raporu yazdır', 'raporu pdf olarak kaydet', 'çizelgeyi göster', 'intikal çizelgesini açar mısın'],
        'bRapor bul': ['raporu nasıl gönderirim', 'raporumu bulamıyorum'],
        'bPlan ac': ['planları aç', 'kayıtlı planları göster', 'planlarımı göster'],
        'bHz ac': ['hız ihlallerini göster', 'hız ihlallerini sil', 'hız aşımlarını aç'],
        'bHizli ac': ['konvoy kur', 'yeni intikal oluşturalım', 'nasıl konvoy kurarım'],
        'bGG ac': ['gece görüşünü aç'],
        'bGG kapat': ['gece görüşünü kapat'],
        'bGG soru': ['gece görüşü açık mı'],
        'bGG bul': ['gece görüşü nasıl açılır'],
        'bSes kapat': ['sesi kapat', 'sesli uyarıları kapat'],
        'bSesSec ac': ['ses ayarlarını aç'],
        'bCanli ac': ['konumumu paylaş', 'canlı konumu aç'],
        'bFollow kapat': ['aracı takip etme', 'aracı takip etmeyi bırak'],
        'bGorunum koyu': ['koyu temaya geç', 'görünümü koyu yap'],
        'bGorunum acik': ['açık tema'],
        'bGuvMod kapat': ['normal moda geç'],
        'bYonDegis D': ['dönüşe geç', 'dönüş güzergahını aç'],
        'bProfil ac': ['hesabımı aç', 'çıkış yap', 'şifremi değiştir'],
        'bIzl ac': ['hesapları aç', 'izleyenleri göster'],
        'bAyar ac': ['bilgi notu biçimini aç'],
        'anMesaj ac': ['mesajları aç', 'mesajı sil', 'mesajım var'],
        'harita ac': ['haritayı aç'],
        'ev ac': ['ana ekrana dön'],
        'tumu ac': ['menüyü aç', 'tüm özellikleri göster'],
        'ayar bul': ['ayarlar nerede'],
        'pencere kapat': ['kapat', 'pencereyi kapat', 'menüyü kapat'],
        'konum ac': ['konumu aç']
      },
      sapan = await p.evaluate(
        O =>
          Object.entries(O).flatMap(([e, L]) =>
            L.map(s => [s, e, asistanAnla(s)]).filter(([, b, k]) => (k.L || [k.tip])[0] + ' ' + k.ne !== b)
          ),
        OZELLIK
      );
    dogrula(!sapan.length, 'yanlış anlaşılan özellikler: ' + JSON.stringify(sapan));
    // mola ve konaklama yeri: araya giren zaman ve yerin türü ad değildir; "burada" ve şimdiki söz uzaktaki bir yer değildir
    const isYeri = await p.evaluate(() =>
      [
        'Ilgaz’da konaklayacağız',
        'Ilgaz’a varınca konaklayacağız',
        'Ilgaz ilçesinde konaklayacağız',
        'bu gece Ilgaz’daki otelde kalacağız',
        'Ilgaz’da konaklama planla',
        'YKN-2’de konaklayacağız',
        'ikinci noktada konaklayacağız',
        'sıradaki noktada mola vereceğiz',
        'Ilgaz’da konaklıyoruz',
        'burada konaklayacağız',
        'saat sekizde konaklayacağız',
        'geceyi yolda geçireceğiz'
      ].map(s => asistanAnla(s).yer || '')
    );
    dogrula(
      isYeri.join() === 'Ilgaz,Ilgaz,Ilgaz,Ilgaz,Ilgaz,YKN-2,YKN-2,sıradaki nokta,Ilgaz,,,',
      'mola ve konaklama yeri: ' + isYeri.join()
    );
    /* bildirimin konusu: olumsuz parça ("yaralı yok"), "ama önemli değil" ve ricalar ("çağırır mısın") haberi düşürmez. Bunların hepsine
       "Tamam, bildirim göndermiyorum" deniyor, kaza haberi konvoya gitmiyordu (v259) */
    const OLAY = {
        'Kaza oldu, yaralı yok': 'Kaza var',
        'kaza oldu ama ciddi değil': 'Kaza var',
        'Önümüzde kazalı araç var': 'Kaza var',
        'araç bozuldu ama önemli değil': 'Araç arızası',
        'lastiğimiz patladı': 'Araç arızası',
        'Ambulans lazım, çağırır mısın': 'Sağlık desteği gerekli',
        'yaralı yok ama ambulans lazım': 'Sağlık desteği gerekli',
        'yol çalışması var, yol kapalı değil': 'Yol çalışması',
        'yol heyelan yüzünden kapalı': 'Yol kapalı',
        'ileride polis var': 'Jandarma/polis kontrolü'
      },
      ters = await p.evaluate(
        O =>
          Object.entries(O).flatMap(([s, e]) => ((k => k.tip === 'bildir' && k.etiket === e)(asistanAnla(s)) ? [] : [[s, asistanAnla(s)]])),
        OLAY
      );
    dogrula(!ters.length, 'olay bildirimi yanlış anlaşıldı: ' + JSON.stringify(ters));
    // "geçtik"te hangi nokta: adı, numarası ya da sıradaki
    const gec = await p.evaluate(() =>
      ['sıradaki noktayı geçtik', 'üçüncü noktayı geçtik', 'YKN-3’ü geçtik', 'Akpınar’dan geçtik'].map(s => {
        const k = asistanAnla(s);
        return [k.tip, k.ad, k.no || 0].join(' ');
      })
    );
    dogrula(gec.join('|') === 'gecildi  0|gecildi  3|gecildi  3|gecildi akpinar 0', 'geçilen nokta: ' + gec.join('|'));
  });

  await adim('yazılı komutlar: her v220 komut türünden bir örnek', async () => {
    await mikrofonAc(A);
    await p.click('#asGirdi'); /* yazmayı seçen kullanıcı: mikrofon kapanır */
    await p.waitForFunction(() => !window.__ses.dinleyen);
    const n = await okunanSay(A);
    const KOMUT = [
      ['ne kadar yol kaldı', /^Güneşli varış noktasına .* yol kaldı\. Tahmini varış (yarın )?saat \d\d\.\d\d\.$/],
      ['hızım kaç', /^Hızınız saatte \d+ kilometre\.$/],
      ['hava nasıl', /^((Bulunduğunuz|\S+ çıkış) yerinde? .*|Hava bilgisi henüz alınamadı\.)$/], // konum yokken alınan hava çıkışındır (v259)
      ['ne önerirsin', /^(Önerim: .*|Şu an için bir önerim yok, her şey yolunda görünüyor\.)$/],
      ['bilgi notunu oku', /\S/],
      ['özet ver', /\S/],
      ['son mesajları oku', /^(Son mesajlar\. .*|Yeni mesaj yok\.)$/],
      ['haritayı yakınlaştır', /^Yakınlaştırdım\.$/],
      ['uydu haritası', /^Uydu haritası açıldı\.$/],
      ['kim geride kaldı', /^(Takip edilen araç yok\.|Geride kalan araç yok(, konvoy toplu ilerliyor)?\.|.*geride.*)$/],
      ['konvoy nerede', /\S/],
      ['geçmiş intikaller', /^Bu telefonda biten intikal kaydı yok\.$/],
      ['Taşköprü ne kadar uzak', /^Taşköprü kuş uçuşu .* uzakta\./],
      ['06 ABC 123 nerede', /^06 ABC 123 bulunamadı\./],
      ['yardım', /^Şunları söyleyebilirsiniz:/],
      ['merhaba', /^Yankı: merhaba$/] /* sohbet sözleri, varsa yapay zekâya gider */,
      ['sıradaki nokta', /^Sıradaki nokta YKN-1 Akpınar\./],
      // yoldayken yolun üstündeki söylenir, pencere açılmaz (v261)
      ['en yakın benzinlik', /^Yolunuzdaki ilk benzinlik: Örnek Enerji, .+ ileride, yolun solunda\.$/],
      ['en yakın hastane', /^Yolunuzdaki en yakın hastane: Sahte Devlet Hastanesi, .+ ileride\.$/],
      ['yakında eczane var mı', /^Kalan yolda kayıtlı eczane yok\. En yakın eczane: Uzak Eczane, kuş uçuşu .+ uzakta\.$/]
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
      // özellikler adıyla (772); "mesajları aç" v268'de konvoya "aç" diye mesaj gönderiyordu
      ['raporu aç', 'ovRapor'],
      ['planları göster', 'ovPlan'],
      ['hız ihlallerini aç', 'ovHz'],
      ['harekât merkezini açar mısın', 'hxOv'],
      ['güzergahı düzenle', 'ovDz'],
      ['mesajları aç', 'ovMsj']
    ];
    const mesajOnce = mesajIstekleri(sunucu, 'A').length;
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
    dogrula(mesajIstekleri(sunucu, 'A').length === mesajOnce, '"mesajları aç" mesaj göndermemeli');
    // yol tarifi: asistan kapanır, yol tarifi ekranı açılır
    await yazGonder(A, 'Taşköprü yol tarifi');
    await p.waitForFunction(() => !document.getElementById('asPanel').classList.contains('open'), null, { timeout: 10000 });
    yaz('  "Taşköprü yol tarifi" → açılan:', (await A.acikPencereler()).join(',') || '(pencere yok, harita)');
    for (const x of await A.acikPencereler()) await pencereKapat(A, x);
    // sesle istenince uzunluğu ve süresi okunur, başlasın mı diye sorulur: "evet" yönlendirmeyi başlatır (v269, 774 asYtSor)
    await sesliSoyle(A, 'Taşköprü yol tarifi');
    const sr = await cevap(A, /^Taşköprü,? .+\. Varış .*saat \d\d\.\d\d\. Yol tarifi başlasın mı\?$/, { zamanAsimi: 20000 });
    yaz('  sesle "Taşköprü yol tarifi" →', sr.metin);
    await p.waitForSelector('#asOnay:not([hidden])');
    await ekran(A, 'asistan-yol');
    await dinlemeBekle(A);
    await sesliSoyle(A, 'evet');
    await p.waitForFunction(
      () => document.body.classList.contains('ytYolda') && !document.getElementById('asPanel').classList.contains('open')
    );
    await okunduBekle(A, /^Yol tarifi başladı/);
    await yazGonderAc(A, 'ne zaman varırım', /^Taşköprü varış noktasına .+ yol kaldı\. Tahmini varış/);
    await yazGonder(A, 'bitir');
    await cevap(A, /^Yol tarifi kapatıldı\.$/);
    dogrula(await p.evaluate(() => !document.body.classList.contains('ytYolda')), '"bitir" yol tarifini bitirmeli');
    dogrula((await depo(A, 'it_takip')) === 1, 'süren intikal bitmemeli');
    if (await panelAcik(A)) await pencereKapat(A, 'asPanel');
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

  await adim('özellikler sesle: açma, kapatma, "açık mı", "nerede"; açılmayan işin nedeni', async () => {
    if (!(await panelAcik(A))) await asistanAc(A);
    await dinlemeBekle(A).catch(() => {});
    await p.click('#asGirdi');
    const gg = () => p.evaluate(() => document.body.classList.contains('gg')),
      de = async (soz, rx) => {
        await yazGonder(A, soz);
        return cevap(A, rx);
      };
    await de('gece görüşünü aç', /^Gece görüşü açıldı\.$/);
    dogrula(await gg(), 'gece görüşü açılmalı');
    await de('gece görüşü açık mı', /^Gece görüşü açık\.$/);
    await de('gece görüşünü kapat', /^Gece görüşü kapatıldı\.$/);
    dogrula(!(await gg()), 'gece görüşü kapanmalı');
    await de('koyu temaya geç', /^Koyu görünüm açıldı\.$/);
    dogrula((await depo(A, 'it_tema')) === 'koyu', 'koyu görünüm seçilmeli');
    await de('otomatik tema', /^Görünüm gün ışığına göre/);
    dogrula((await depo(A, 'it_tema')) == null, 'görünüm kendiliğinden değişmeli');
    await de('sesi kapat', /^Sesli uyarılar kapatıldı\.$/);
    dogrula((await depo(A, 'it_ses')) === 0, 'ses kapanmalı');
    await de('sesi aç', /^Sesli uyarılar açıldı\.$/);
    dogrula((await depo(A, 'it_ses')) === 1, 'ses açılmalı');
    await de('dönüşe geç', /^İntikal sürerken yön değişmez; önce intikali durdurun\.$/);
    // paylaşma ekranını tarayıcı yalnız dokununca açar: sesle istenince düğmesi gösterilir ("evet" demek yetmez), dokununca açılır
    await p.evaluate(kod => {
      localStorage.setItem('it_kodham', JSON.stringify(kod));
      Object.defineProperty(navigator, 'userActivation', { configurable: true, get: () => ({ isActive: false, hasBeenActive: true }) });
    }, kurulum.kisa.kod);
    const pay = (await A.paylasilanlar()).length;
    for (const soz of ['davet linki gönder', 'evet']) {
      await sesliSoyle(A, soz);
      await cevap(A, /^Davet linki hazır\. Göndermek için Paylaş düğmesine dokunun\.$/);
      await p.waitForSelector('#asOnay:not([hidden])');
      dogrula((await A.paylasilanlar()).length === pay, 'dokunulmadan paylaşma ekranı açılamaz: ' + soz);
      await dinlemeBekle(A);
    }
    await p.click('#asOnay [data-is=onayEvet]');
    await bekle(async () => (await A.paylasilanlar()).length === pay + 1, { aciklama: 'Paylaş düğmesi davet linkini paylaşmadı' });
    dogrula(/#a=\S+\.arac$/.test((await A.paylasilanlar()).pop().metin), 'paylaşılan, araç davet linki olmalı');
    await p.evaluate(() => {
      delete navigator.userActivation;
      localStorage.removeItem('it_kodham');
    });
    // paylaşırken yeniden dinleyen asistan, biten işi "açıldı" diye söyleyip dinlemeyi kesmez
    await asistanAc(A);
    await dinlemeBekle(A);
    await p.waitForTimeout(500);
    dogrula((await dinliyorMu(A)) && !/açıldı/.test(await p.textContent('#asAkis .balon:last-child')), 'yeni dinleme kesilmemeli');
    await p.click('#asGirdi');
    // hâl değiştiren özelliğin yeri sorulunca yapılmaz, "Tümü"nde gösterilir; "kapat" açık olanı kapatır
    await de('gece görüşü nerede', /^Gece görüşü burada\./);
    dogrula(!(await gg()) && (await p.isVisible('#cekmece #bGG')), 'aranan özellik "Tümü"nde görünmeli');
    await asistanAc(A);
    await dinlemeBekle(A);
    await p.click('#asGirdi');
    await yazGonder(A, 'menüyü kapat');
    await p.waitForFunction(() => !document.querySelector('#cekmece.acik, #asPanel.open'));
    // sesle: asistan çekilir, harita bütün ekranı alır
    await sesliSoyle(A, 'haritayı aç');
    await cevap(A, /^Harita açıldı\.$/);
    dogrula(!(await panelAcik(A)) && !(await p.evaluate(() => document.body.classList.contains('ev'))), 'harita bütün ekranda olmalı');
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

  /* Yolda sorulanlar ve haberler (v269, 774): cevap o andaki yoldan, haber doğrudan sözle; konum Mesajlar'daki "Konumumu gönder" iletisidir */
  await adim('yolda: "nereden döneceğim", "tekrar söyle", koordinat; komutana ve konvoya sesle haber', async () => {
    await yazGonder(A, 'saat kaç');
    const saat = (await cevap(A, /^Saat \d\d\.\d\d\.$/)).metin;
    await yazGonder(A, 'tekrar söyle');
    dogrula((await cevap(A, /^Saat /)).metin === saat, '"tekrar söyle" son sözü yinelemeli');
    await yazGonder(A, 'nereden döneceğim');
    yaz('  "nereden döneceğim" →', (await cevap(A, /( sonra |dönüş|Dönüş|devam edin)/)).metin);
    await yazGonder(A, 'koordinatımı söyle');
    await cevap(A, /^Bulunduğunuz yer 36S [A-Z]{2} \d{5} \d{5}\.$/);
    await yazGonder(A, 'yol ne kadar uzadı');
    await cevap(A, /^(Hazırlanan yoldan gidiliyor, yol uzamadı\.|(Gidilen yol|Başka yoldan) .+ Toplam \d+ kilometre\.)$/);
    await yazGonder(A, 'Murat’a ne zaman varacağımızı yaz');
    await cevap(A, /kişisine gönderiyorum: Güneşli varış noktasına [\d,]+ km yol kaldı, tahmini varış .*saat \d\d\.\d\d\.$/);
    await p.click('#asSayac button');
    await cevap(A, /^İptal edildi\.$/);
    let once = mesajIstekleri(sunucu, 'A').length;
    await yazGonder(A, 'herkese yola çıktığımızı bildir');
    await cevap(A, /^Konvoya gönderiyorum: Yola çıktık$/);
    await mesajMetniBekle(sunucu, kurulum, kanal, 'A', once, 'Yola çıktık');
    await cevap(A, /^Mesaj konvoya gönderildi\.$/, { zamanAsimi: 12000 });
    once = mesajIstekleri(sunucu, 'A').length;
    await yazGonder(A, 'konumumu gönder');
    await p.waitForSelector('#asSayac:not([hidden])');
    dogrula(/Konumunuz konvoya gönderilecek/.test(await p.textContent('#asSayac')), 'konum geri sayımı');
    await mesajMetniBekle(sunucu, kurulum, kanal, 'A', once, 'MGRS 36S');
    await cevap(A, /^Konumunuz konvoya gönderildi\.$/, { zamanAsimi: 12000 });
    // çekim yokken verilen haber kaybolmaz: bağlantı gelince gider
    once = mesajIstekleri(sunucu, 'A').length;
    await A.context.setOffline(true);
    await yazGonder(A, 'herkese geldik yaz');
    await cevap(A, /^Bağlantı yok\. Mesaj bağlantı gelince konvoya gönderilecek\.$/, { zamanAsimi: 14000 });
    await A.context.setOffline(false);
    await mesajMetniBekle(sunucu, kurulum, kanal, 'A', once, 'Geldik');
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
    await cevap(A, /^Sıradaki nokta \S+ \S+\. .* kaldı, tahmini varış (yarın )?saat \d\d\.\d\d\.$/); /* önerilen işlem ardından yapılır */
  });

  await adim('yapay zekâ: yan etkili komut onay ister (Vazgeç → yapılmaz, Evet → yapılır)', async () => {
    sunucu.asistan.yanit = 'Peki, iletiyorum. KOMUT: konvoya mesaj: Toplanma yerine geçiyoruz';
    let once = mesajIstekleri(sunucu, 'A').length;
    const soz = 'bizimkilere toplanma yerine geçtiğimizi anlat'; // telefonun kendisinin anlamadığı söz
    await yazGonder(A, soz);
    await cevap(A, /^Peki, iletiyorum\.$/);
    await p.waitForSelector('#asOnay:not([hidden])');
    dogrula(/Konvoya mesaj gönder: “Toplanma yerine geçiyoruz”/.test(await p.textContent('#asOnay')), 'onay kartında işlem yazmalı');
    await dokunmaDenetle(A, ['#asOnay button']);
    await ekran(A, 'asistan-onay');
    dogrula(/Yapay zekânın önerdiği işlem/.test(await p.textContent('#asOnay')), 'önerinin kimin olduğu yazmalı');
    await p.click('#asOnay [data-is=onayHayir]');
    await cevap(A, /^Tamam, yapmıyorum\.$/);
    dogrula(await p.isHidden('#asOnay'), 'onay kartı kapanmalı');
    dogrula(mesajIstekleri(sunucu, 'A').length === once, 'Vazgeç denince mesaj gitmemeli');
    await yazGonder(A, soz);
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

  await adim('sesle durdurma ve yola çıkma: durdurmadan önce sorulur, yola çıkış geri sayımla', async () => {
    const takip = () => depo(A, 'it_takip');
    dogrula((await takip()) === 1, 'intikal sürüyor olmalı');
    await sesliSoyle(A, 'intikali durdur');
    await cevap(A, /^İntikal durdurulsun mu\?$/);
    await p.waitForSelector('#asOnay:not([hidden])');
    const kart = await p.textContent('#asOnay');
    dogrula(/Konumunuz artık konvoya gönderilmez/.test(kart) && !/Yapay zek/.test(kart), 'soru kullanıcının kendi isteğidir: ' + kart);
    await ekran(A, 'asistan-durdur');
    await dinlemeBekle(A);
    await sesliSoyle(A, 'durdurma');
    await cevap(A, /^Tamam, yapmıyorum\.$/);
    dogrula((await takip()) === 1, '"durdurma" denince intikal sürmeli');
    await sesliSoyle(A, 'intikali durdur');
    await cevap(A, /^İntikal durdurulsun mu\?$/);
    await dinlemeBekle(A);
    await sesliSoyle(A, 'durdur');
    await cevap(A, /^İntikal durduruldu\.$/);
    dogrula((await takip()) === 0, 'intikal durmalı');
    await p.evaluate(() => intikalYeniden()); // önceki adımlarda varılmış olabilir: o zaman soru sorulur (sonraki adım)
    await yazGonder(A, 'yola çık');
    await p.waitForSelector('#asSayac:not([hidden])');
    dogrula(/ – .+ intikali başlatılacak/.test(await p.textContent('#asSayac')), 'nereden nereye gidileceği yazmalı');
    await yazGonder(A, 'dur');
    await cevap(A, /^İptal edildi\.$/);
    dogrula((await takip()) === 0, 'vazgeçilen intikal başlamamalı');
    await yazGonder(A, 'yola çıkıyoruz');
    await p.waitForSelector('#asSayac:not([hidden])');
    await cevap(A, /^İntikal başladı\. İyi yolculuklar\.$/, { zamanAsimi: 12000 });
    dogrula((await takip()) === 1 && !(await panelAcik(A)), 'intikal başlamalı, asistan çekilmeli');
    await yazGonderAc(A, 'intikali başlat', /^İntikal zaten sürüyor\.$/);
    await pencereKapat(A, 'asPanel');
  });

  /* Uygulamanın sorusu ("Önceki intikal tamamlanmış") ekranda sessizce beklemez: asistan okur, cevabı sesle alır (774 asSoruluIs) */
  await adim('sesle yola çıkarken sorulan soru okunur, cevabı sesle verilir', async () => {
    const takip = () => depo(A, 'it_takip'),
      kutu = () => p.evaluate(() => document.getElementById('ovOnay').classList.contains('open'));
    await asistanAc(A);
    for (let i = 0; i < 4 && !(await p.evaluate(() => varisVar())); i++) {
      await yazGonder(A, 'geçildi');
      await cevap(A, /olarak işaretlendi/);
    }
    dogrula(await p.evaluate(() => varisVar()), 'bütün noktalar geçilmiş olmalı');
    await yazGonder(A, 'intikali durdur');
    await p.waitForSelector('#asOnay:not([hidden])');
    await yazGonder(A, 'evet');
    await cevap(A, /^İntikal durduruldu\.$/);
    const n = await okunanSay(A);
    await sesliSoyle(A, 'yola çık');
    await cevap(A, /^Önceki intikal tamamlanmış$/);
    dogrula(await p.$('#asSayac[hidden]'), 'soru varken ayrıca geri sayılmamalı');
    const kart = await p.textContent('#asOnay');
    dogrula(
      /yeni intikal başlatılsın mı\?.*silinir\.\s*Vazgeç\s*Yeniden başlat\s*$/s.test(kart) && !(await kutu()),
      'soru asistanda olmalı: ' + kart
    );
    await okunduBekle(A, /^Önceki intikal tamamlanmış\. Aynı güzergahta yeni intikal başlatılsın mı\?/, { sonra: n });
    await ekran(A, 'asistan-soru');
    await dinlemeBekle(A);
    await sesliSoyle(A, 'efendim');
    await cevap(A, /^Önceki intikal tamamlanmış\. Aynı güzergahta yeni intikal başlatılsın mı\?/);
    await dinlemeBekle(A);
    // koşullu "evet" evet değildir: soru yinelenir
    await sesliSoyle(A, 'tamam ama sonra');
    await cevap(A, /^Önceki intikal tamamlanmış\. Aynı güzergahta yeni intikal başlatılsın mı\?/);
    dogrula((await takip()) === 0, '"tamam ama sonra" intikali başlatmamalı');
    await dinlemeBekle(A);
    await sesliSoyle(A, 'hayır');
    await cevap(A, /^Tamam, yapmıyorum\.$/);
    dogrula((await takip()) === 0 && !(await kutu()), 'hayır denince intikal başlamamalı');
    await sesliSoyle(A, 'yola çık');
    await cevap(A, /^Önceki intikal tamamlanmış$/);
    await dinlemeBekle(A);
    await sesliSoyle(A, 'yeniden başlat');
    await cevap(A, /^İntikal başladı\. İyi yolculuklar\.$/, { zamanAsimi: 15000 });
    dogrula((await takip()) === 1 && !(await panelAcik(A)) && !(await kutu()), 'evet denince intikal başlamalı');
    // iki işten birini seçtiren soruda yalın "evet" cevap sayılmaz; "silme", "başlatma" hayırdır
    const cevaplar = await p.evaluate(() => {
      const iki = { sec: ['Yeni intikal', 'Öncekini sürdür'] },
        sil = { sec: ['Güzergahı sil', 'Vazgeç'] },
        bas = { sec: ['Yeniden başlat', 'Vazgeç'] };
      return [
        [iki, 'yeni intikal', true],
        [iki, 'yenisini başlat', true],
        [iki, 'öncekini sürdür', false],
        [iki, 'eskisi devam etsin', false],
        [iki, 'evet', 0],
        [iki, 'hava nasıl', null],
        [sil, 'evet sil', true],
        [sil, 'güzergahı sil', true],
        [sil, 'silme', false],
        [sil, 'güzergahı göster', null],
        [bas, 'başlat', true],
        [bas, 'başlatma', false],
        [bas, 'vazgeç', false]
      ].map(([k, t, b]) => [t, b, asEvetHayir(t, k)]);
    });
    dogrula(!cevaplar.some(([, b, o]) => b !== o), 'soruya verilen cevaplar: ' + JSON.stringify(cevaplar.filter(([, b, o]) => b !== o)));
  });

  await adim('S: yetkisi olmayan telefonda özelliğin neden açılmadığı söylenir', async () => {
    const S = await telefon('S', { kurulum, hesap: hesapM });
    await yazGonderAc(S, 'hız ihlallerini aç', /^Hız ihlallerini yalnız komutanlar görebilir\.$/);
    await yazGonderAc(S, 'yönetimi aç', /^Yönetim ekranı yalnız kurucuya açıktır\.$/);
    await S.kapat();
  });

  // ───── ikinci telefon: kanalsız kurulum, hesap yok, sesli uyarılar kapalı başlar ─────
  const kurulumB = kurulumUret({ noktalar: noktalar(1250), kanalli: false });
  /* eski ve bozuk kayıtlar: eskiden telefon seslerinden birini seçmiş (it_sesAdi) kullanıcı; hız kaydı sayı değil (R3b-17) */
  const B = await telefon('B', {
    kurulum: kurulumB,
    depo: { it_ses: 0, it_sesAdi: 'Cem', it_sesOto156: 1, it_sesTon: '"><img src=x onerror="window.xssTon=1">', it_konusmaHiz: 'hızlı' }
  });
  const q = B.page;

  await adim('B: eskiden telefon sesi seçmiş kullanıcıda o ses korunur; bozuk kayıt varsayılanı gösterir, HTML çalışmaz', async () => {
    PAKET_SUNUCU.istek.length = 0;
    await menuSec(B, 'bSesSec');
    await q.waitForSelector('#ovSesSec.open');
    dogrula((await seciliKart(B)) === 'telefon', 'eski seçim (Cem) Telefonun sesi olarak görünmeli');
    dogrula((await kartlar(B))[2].durum === 'Cem', 'kartta eski seçilen sesin adı yazmalı');
    dogrula((await q.getAttribute('#ssHiz button:has-text("Normal")', 'aria-checked')) === 'true', 'bozuk hız Normal görünmeli');
    dogrula((await q.$$('#ovSesSec img')).length === 0 && !(await q.evaluate(() => window.xssTon)), 'kayıttaki HTML çalışmamalı');
    const n = await okunanSay(B);
    await q.click('.ses-kart[data-tur=telefon] [data-is=sesDinle]');
    const o = await okunduBekle(B, /^üç yüz metre/, { sonra: n });
    dogrula(o.ses === 'Cem' && o.hiz === 1 && o.ton === 1, 'eski seçilen sesle, doğal tonla okunmalı: ' + JSON.stringify(o));
    await susBekle(B);
    // telefonun sesini kullanan boşuna indirmez; öbür sesin örneğini dinlemek isterse yalnız hazır sözler iner
    dogrula(
      PAKET_SUNUCU.istek.length === 0 && (await kartlar(B))[0].durum === 'Doğal ses',
      'telefonun sesi seçiliyken ses dosyaları inmemeli: ' + PAKET_SUNUCU.istek
    );
    await q.click('.ses-kart[data-tur=erkek] [data-is=sesDinle]');
    await bekle(async () => (await calanlar(B)).length === 2, { aciklama: 'erkek sesinin örneği inince okunmadı' });
    dogrula(
      PAKET_SUNUCU.istek.length === 2 && PAKET_SUNUCU.istek.every(x => /hazir-/.test(x)) && (await seciliKart(B)) === 'telefon',
      'dinlemek modeli indirmemeli, seçimi değiştirmemeli: ' + PAKET_SUNUCU.istek
    );
    await susBekle(B);
    await pencereKapat(B, 'ovSesSec');
  });

  await adim('B: ses kapalıyken yaklaşma uyarısı okunmaz; menüden açınca 1 km uyarısı okunur', async () => {
    dogrula((await q.textContent('#bSes [data-durum]')) === 'Kapalı', 'B kapalı başlamalı');
    await intikalBaslat(B);
    let son = guneyde(0);
    let r = await konumYurut(B, { dan: son, a: guneyde(1250), hiz: 22, adim: 1000, sure: 3500 });
    dogrula(!(await okunanlar(B)).some(o => /kilometre kaldı/.test(o.t)), 'ses kapalıyken okunmamalı');
    await menuSec(B, 'bSes');
    await bekle(async () => (await depo(B, 'it_ses')) === 1);
    son = r.konum;
    r = await konumYurut(B, {
      dan: son,
      a: guneyde(1250),
      hiz: 22,
      adim: 1000,
      sure: 14000, // ses açılınca önce sıradaki dönüş söylenir (512), uyarı ondan 6 sn sonra
      kadar: async () => (await okunanlar(B)).find(o => /kontrol noktasına bir kilometre kaldı/.test(o.t))
    });
    dogrula(r.kosul && /^Akpınar kontrol noktasına bir kilometre kaldı$/.test(r.kosul.t), '1 km uyarısı okunmadı');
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

  // ───── üçüncü telefon: 17 Aralık saat 16.30, güneş ≈17.20'de batar, varış ondan sonradır ─────
  await adim('C: öneri satırı görünür, kapatılınca bir daha çıkmaz; sıradaki nokta öneri değildir', async () => {
    const C = await telefon('C', {
      kurulum: kurulumUret({ noktalar: noktalar(2600), kanalli: false }),
      saat: Date.parse('2026-12-17T13:30:00Z')
    });
    const r = C.page;
    await intikalBaslat(C);
    await r.evaluate(() => window.onerCiz()); /* uygulama bunu açılıştan 6 sn sonra ve 20 sn'de bir kendisi yapar */
    await r.waitForSelector('#asOneri:not([hidden]) [data-is=oneriYap]');
    const t = await r.textContent('#asOneri');
    dogrula(/^Varış karanlıkta olacakGün batımı 17\.\d\d · farları kontrol edin$/.test(t.trim()), 'öneri metni: ' + t);
    await dokunmaDenetle(C, ['#asOneri [data-is=oneriYap]', '#asOneri [data-is=oneriKapat]']);
    await r.evaluate(() => document.getElementById('asOneri').scrollIntoView({ block: 'center' }));
    await ekran(C, 'ana-ekran-oneri');
    await r.click('#asOneri [data-is=oneriKapat]');
    // sıradaki nokta 2,6 km ötededir: adı ve uzaklığı sürüş bandında yazar, öneri olarak yinelenmez
    await r.waitForSelector('#asOneri', { state: 'hidden' });
    await r.evaluate(() => window.onerCiz());
    dogrula(await r.isHidden('#asOneri'), 'kapatılan öneri yeniden çıkmamalı: ' + (await r.textContent('#asOneri')));
    dogrula(/"kr/.test(await r.evaluate(() => sessionStorage.getItem('it_onerG'))), 'kapatılan öneri oturum boyunca hatırlanmalı');
  });

  // ───── dördüncü telefon: hesaplı, yapay zekâ durumu henüz sorulmamış ─────
  await adim('E: veri tasarrufunda ses dosyaları kendiliğinden inmez; ▶ yalnız hazır sözleri indirir, inince okur', async () => {
    const E = await telefon('E', { kurulum, hesap: hesapM });
    const r = E.page,
      // yalnız bu telefonun istekleri: öbür açık telefonlar o sırada kendi seslerini indirebilir
      istekler = () => sunucu.istekBul({ telefon: 'E', islem: 'kutuphane' }).map(x => x.yol.replace(/.*\/ses-modeli\//, ''));
    await r.evaluate(() =>
      Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true, effectiveType: '4g' } })
    );
    await r.evaluate(() => window.sesIndirBak());
    await menuSec(E, 'bSesSec');
    await r.waitForFunction(() =>
      /^Veri tasarrufu açık/.test(document.querySelector('.ses-kart[data-tur=erkek] [data-durum]').textContent)
    );
    await r.waitForTimeout(300);
    dogrula(!istekler().length, 'pencere açılınca bile inmemeli: ' + istekler());
    await r.click('.ses-kart[data-tur=erkek] [data-is=sesDinle]');
    await toastBekle(E, /^Erkek sesi hazırlanıyor/);
    await bekle(async () => (await calanlar(E)).length === 2, { aciklama: 'dinlenmek istenen ses inince okunmadı' });
    dogrula(
      (await calanlar(E)).every(x => Math.abs(x.hz - 115) < 12) && (await seciliKart(E)) === 'kadin',
      '▶ o sesin örneğini okumalı, seçimi değiştirmemeli'
    );
    dogrula(istekler().length === 2 && istekler().every(x => /hazir-/.test(x)), 'veri tasarrufunda model inmemeli: ' + istekler());
    await E.kapat();
  });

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
