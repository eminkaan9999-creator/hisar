/*! HİSAR İntikal ses motoru – sözü telefonun içinde sese çevirir; ağ isteği yapmaz.
 *  Model: Pocket TTS Türkçe (WiteTech; Kyutai Pocket TTS'ten türetilmiştir), CC-BY-4.0. Çalışma zamanı: ONNX Runtime Web, MIT.
 *  Ayrıntı ve değişiklikler: LISANS.txt */
// Modül işçisi olarak çalışır (uygulama: kaynak/js/163-ses-motor.js). Dosyalar uygulamanın indirdiği IndexedDB deposundan
// ('hisar-ses' → 'dosya') okunur. İletiler:
//   ← {is:'kur', paket, sesler: ['male_1']}            → {kuruldu: ms} ya da {id: 0, hata}
//   ← {is:'soyle', id, birim: ['metin', …], ses, ayar, hazirlik}  → {id, b, pcm (24 kHz)} … {id, b, son: 1, tam} … {id, bitti: 1} | {id, hata}
//   ← {is:'kes', id}   ← {is:'kesHepsi'}
// ayar: { tohum, isi, ilk, sonra, suz: süzgeç bölümleri } (uretec.mjs)
import * as ort from 'ort';
import { suzgec, uretecKur } from './uretec.mjs';

// ───────────── bellek: en baştan gerektiği kadar ayrılır (büyütme basamakları ve boşa ayrılan yer olmasın). Telefon büyük adres
// aralığı vermiyorsa daha küçük üst sınırla denenir ─────────────
const SAYFA_ILK = 2816; /* 176 MB (ölçüldü: model + çalışma alanı) */
const Bellek0 = WebAssembly.Memory;
function Bellek(o) {
  if (o && o.shared && o.maximum > 1024)
    for (const [ilk, ust] of [
      [SAYFA_ILK, o.maximum],
      [SAYFA_ILK, 16384],
      [o.initial, 16384],
      [o.initial, 8192]
    ])
      try {
        return new Bellek0({
          initial: ilk,
          maximum: Math.min(ust, o.maximum),
          shared: true
        });
      } catch (_) {}
  return new Bellek0(o);
}
Bellek.prototype = Bellek0.prototype;
WebAssembly.Memory = Bellek;

// ───────────── depo ─────────────
let PAKET = null,
  dbP = null;
const depo = () =>
  dbP ||
  (dbP = new Promise((coz, red) => {
    const r = indexedDB.open('hisar-ses');
    r.onsuccess = () => coz(r.result);
    r.onerror = () => red(r.error);
  }));
async function depoIs(kip, f) {
  const d = await depo();
  return new Promise((coz, red) => {
    const t = d.transaction('dosya', kip),
      r = f(t.objectStore('dosya'));
    t.oncomplete = () => coz(r && r.result);
    t.onabort = t.onerror = () => red(t.error || new Error('depo'));
  });
}
// Paketin içindeki dosya: parçalar sırayla açılıp tek belleğe yazılır (aynı anda yalnız bir parça fazladan bellekte durur)
async function oku(ad) {
  const [boy, parcalar] = PAKET.ic[ad],
    y = new Uint8Array(boy);
  let n = 0;
  for (const i of parcalar) {
    const b = await depoIs('readonly', d => d.get(PAKET.dosya[i][2]));
    if (!b) throw new Error('eksik dosya: ' + PAKET.dosya[i][0]);
    const o = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    for (;;) {
      const { done, value } = await o.read();
      if (done) break;
      y.set(value, n);
      n += value.length;
    }
  }
  if (n !== boy) throw new Error('bozuk dosya: ' + ad);
  return y;
}
// Gelen "kes" iletisi araya girebilsin diye olay döngüsüne kısa bir geçiş (setTimeout en az 4 ms bekletir)
const KANAL = new MessageChannel();
let nefesCoz = null;
KANAL.port1.onmessage = () => nefesCoz && nefesCoz();
const nefes = () =>
  new Promise(r => {
    nefesCoz = r;
    KANAL.port2.postMessage(0);
  });

let U = null;
async function kur(paket, sesler) {
  PAKET = paket;
  ort.env.logLevel = 'error';
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = (await oku('ort.wasm')).buffer;
  const anah = ad => 'durum|' + ad + '|' + PAKET.surum;
  U = await uretecKur({
    ort,
    oku,
    nefes,
    sakla: {
      al: ad => depoIs('readonly', d => d.get(anah(ad))),
      koy: (ad, v) => depoIs('readwrite', d => d.put(v, anah(ad)))
    }
  });
  ort.env.wasm.wasmBinary = undefined;
  for (const s of sesler || []) await U.sesDurumu(s);
}

// ───────────── iş sırası: okunacak söz, önceden hazırlanan sözün önüne geçer ─────────────
let sira = [],
  suren = null,
  kurulu = null;
const hataYaz = e => String((e && e.message) || e);
async function yurut() {
  if (suren) return;
  while (sira.length) {
    const i = sira.findIndex(x => !x.hazirlik);
    suren = sira.splice(i < 0 ? 0 : i, 1)[0];
    const is = suren,
      ayar = is.ayar || {};
    try {
      await kurulu;
      for (; is.b < is.birim.length; is.b++) {
        const suz = suzgec(ayar.suz);
        const tam = await U.uret(
          is.birim[is.b],
          is.ses,
          ayar,
          pcm => self.postMessage({ id: is.id, b: is.b, pcm: suz(pcm) }, [pcm.buffer]),
          () => is.kes || (is.hazirlik && sira.some(x => !x.hazirlik))
        );
        self.postMessage({ id: is.id, b: is.b, son: 1, tam: tam ? 1 : 0 });
      }
      self.postMessage({ id: is.id, bitti: 1 });
    } catch (e) {
      if (is.hazirlik && !is.kes && hataYaz(e) === 'kesildi') {
        self.postMessage({
          id: is.id,
          b: is.b,
          bastan: 1
        }); /* yarım kalan birim sonra baştan üretilir */
        sira.push(is);
      } else self.postMessage({ id: is.id, hata: hataYaz(e) });
    }
    suren = null;
  }
}
self.onmessage = ({ data: x }) => {
  if (x.is === 'kur') {
    const a = performance.now();
    kurulu = kur(x.paket, x.sesler);
    kurulu.then(
      () => self.postMessage({ kuruldu: Math.round(performance.now() - a) }),
      e => self.postMessage({ id: 0, hata: hataYaz(e) })
    );
  } else if (x.is === 'soyle') {
    sira.push({ ...x, b: 0 });
    yurut();
  } else if (x.is === 'kes' || x.is === 'kesHepsi') {
    if (suren && (x.is === 'kesHepsi' || suren.id === x.id)) suren.kes = true;
    sira = sira.filter(y => x.is === 'kes' && y.id !== x.id);
  }
};
