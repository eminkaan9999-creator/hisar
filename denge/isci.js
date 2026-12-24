/*
 * İşçi. Poz modellerini ayrı bir işlemci çekirdeğinde çalıştırır (yönetimi: havuz.js).
 * Görüntü bellekten belleğe gelir, işlenince bırakılır; saklanmaz, ağa çıkmaz. Çalışma zamanı ve model sayfadan verilir: işçi model indirmez.
 *
 * Klasik işçidir (type: 'module' değil): MediaPipe'ın yükleyicisi importScripts kullanır. Her model kendi belleğini açar; ekran kartı
 * bağlamı sayısı sınırlı olduğundan işçideki bütün modeller tek tuvali paylaşır.
 */
'use strict';
let vision = null, dosyalar = null, veri = null, tuval = null;
/** Dosya adres olarak ya da (tek dosyalık biçimde) içeriğiyle gelir. */
const yol = (x) => (typeof x === 'string' ? x : URL.createObjectURL(x));
const modeller = new Map(); // ad → arayan model ya da kişinin izleyicisi (izleyici.js)

const IS = {
  async kur(d) { importScripts(yol(d.izleyici)); vision = await import(yol(d.vision)); dosyalar = { wasmLoaderPath: yol(d.yukleyici), wasmBinaryPath: yol(d.wasm) }; veri = d.model; tuval = new OffscreenCanvas(1, 1); },
  /** ad: 'ara' (tek karede herkes) ya da kişinin sırası (video: kişiyi kareden kareye izler). */
  async ekle({ ad, poz }) {
    if (modeller.has(ad)) return;
    const m = await vision.PoseLandmarker.createFromOptions(dosyalar, { baseOptions: { modelAssetBuffer: veri.slice(), delegate: 'CPU' }, runningMode: ad === 'ara' ? 'IMAGE' : 'VIDEO', numPoses: poz, canvas: tuval,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    modeller.set(ad, ad === 'ara' ? m : new self.SayimIzleyici.Izleyici(m));
  },
  /** bak: aynı kareye en çok kaç kez bakılsın. Döner: bulunan kişilerin noktaları, art arda (kişi başına 33 × [x, y, z, görünürlük]). */
  kare({ ad, resim, bak }) {
    const m = modeller.get(ad); if (!m) { resim.close(); throw new Error('model yok: ' + ad); }
    let l;
    try { l = ad === 'ara' ? m.detect(resim).landmarks : [m.kare(resim, bak)].filter(Boolean); } finally { resim.close(); }
    const o = new Float32Array(l.length * 132); let i = 0; for (const lm of l) for (const p of lm) { o[i++] = p.x; o[i++] = p.y; o[i++] = p.z; o[i++] = p.visibility ?? 1; }
    return o;
  },
};

self.onmessage = async ({ data }) => {
  try { const r = await IS[data.is](data); self.postMessage({ no: data.no, r }, r ? [r.buffer] : []); } catch (e) { self.postMessage({ no: data.no, hata: String((e && e.message) || e) }); }
};
