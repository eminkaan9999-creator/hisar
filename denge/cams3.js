/*
 * Unit CamS3 (M5Stack): kendi Wi-Fi ağını kuran küçük kamera. Uygulamanın geri kalanı için sıradan bir kamera gibidir: ac() bir MediaStream verir.
 *
 * Kamera fabrika yazılımıyla çalışır: açık ağ "UnitCamS3-WiFi", adres 192.168.4.1, aynı anda tek cihaz, 640×480, saniyede yaklaşık 12 kare.
 *   GET /api/v1/stream   art arda JPEG (multipart/x-mixed-replace, her parçada Content-Length)
 *   GET /api/v1/capture  tek JPEG; akışı okutmayan tarayıcıda kareler böyle tek tek istenir
 * Kareler bir tuvale çizilir, tuvalin akışı (captureStream) verilir. İz durdurulunca (stop) bağlantı kapanır; kamera susarsa iz "ended" olayı verir, kablosu çıkmış USB kamera gibi.
 *
 * Yalnız sitede çalışır: güvenlik kuralında bu tek adrese izin vardır (tasinma/denge-site.py). Kameradan yalnız görüntü okunur, ona hiçbir şey gönderilmez.
 * Chrome ve Edge (142+) ilk bağlantıda yerel ağ izni sorar. iPhone ve iPad'de tarayıcılar güvenli sayfayı yerel ağdaki http cihazına bağlamaz; orada seçenek gösterilmez.
 */
(function () {
  'use strict';
  const KOK = 'http://192.168.4.1', AG = 'UnitCamS3-WiFi', KIMLIK = 'cams3', AD = 'Unit CamS3 (Wi-Fi kamera)';
  const ILK_MS = 7000;      // ilk kare bu kadar beklenir
  const IZIN_MS = 60000;    // tarayıcı yerel ağ iznini soruyorsa yanıt bu kadar beklenir
  const SESSIZ_MS = 4000;   // bu kadar kare gelmezse bağlantı kopmuş sayılır; daha kısa kesintide kendisi yeniden bağlanır
  const TEK_ARA = 70, TEK_SURE = 4000, EN_BUYUK = 8e6;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const varMi = document.documentElement.dataset.bicim === 'site' && !ios && typeof HTMLCanvasElement.prototype.captureStream === 'function' && typeof createImageBitmap === 'function';
  const bekle = (ms) => new Promise((c) => setTimeout(c, ms));
  let acik = null, tekTek = false; // tekTek: bu tarayıcı akışı okutmuyor, bir daha denenmez

  function bul(b, p, i = 0) { dis: for (const n = b.length - p.length; i <= n; i++) { for (let j = 0; j < p.length; j++) if (b[i + j] !== p[j]) continue dis; return i; } return -1; }
  /** Tampondaki ilk tam parça: { jpg, son }. jpg null: atlanacak bozuk parça. Parça tamamlanmadıysa null. */
  function kareBul(b) {
    const h = bul(b, [13, 10, 13, 10]); if (h < 0) return b.length > 65536 ? { jpg: null, son: b.length - 3 } : null;
    const m = /content-length:\s*(\d+)/i.exec(String.fromCharCode(...b.subarray(Math.max(0, h - 400), h))), s = h + 4;
    if (m) { const n = Number(m[1]); if (!(n > 0 && n < EN_BUYUK)) return { jpg: null, son: s }; return b.length < s + n ? null : { jpg: b.subarray(s, s + n), son: s + n }; }
    if (b.length < s + 2) return null; if (b[s] !== 0xFF || b[s + 1] !== 0xD8) return { jpg: null, son: s };
    const e = bul(b, [13, 10, 45, 45], s + 2); return e < 0 ? (b.length > EN_BUYUK ? { jpg: null, son: b.length - 3 } : null) : { jpg: b.subarray(s, e), son: e };
  }

  /** Yerel ağ izni: 'granted' | 'prompt' | 'denied'; tarayıcı bilmiyorsa ''. */
  async function izin() { for (const name of ['local-network', 'local-network-access']) try { return (await navigator.permissions.query({ name })).state; } catch { /* bu adı bilmiyor */ } return ''; }
  async function hata() {
    const i = await izin();
    const m = i === 'denied' ? 'Tarayıcı yerel ağdaki kameraya erişimi engelliyor. Adres çubuğunun solundaki simgeden yerel ağ erişimine izin verip yeniden deneyin.'
      : `Unit CamS3'e ulaşılamadı. Kameranın açık olduğunu ve bu cihazın "${AG}" ağına bağlı olduğunu denetleyin. Kamera aynı anda tek cihaza görüntü verir.${i ? '' : ' Güncel Chrome ya da Edge gerekir.'}`;
    return Object.assign(new Error(m), { hazir: true, kaynak: KIMLIK });
  }

  /** Kameraya bağlanır. Döner: ilk karesi gelmiş MediaStream. Önceki bağlantı kapanır (kamera tek cihaza, tek akış verir). */
  async function ac() {
    acik?.();
    const kes = new AbortController(), tuval = document.createElement('canvas'), cx = tuval.getContext('2d', { alpha: false }), istek = { mode: 'cors', cache: 'no-store', credentials: 'omit' };
    let son = 0, coz = null, cozuluyor = false, sirada = null;
    const birak = () => { kes.abort(); sirada = null; if (acik === birak) acik = null; }; acik = birak;
    const ilk = new Promise((c) => { coz = c; });

    /** Kareyi çözüp çizer. Çözme yetişmezse aradakiler atlanır, en yenisi kalır: görüntü geriden gelmez. */
    async function ciz(jpg) {
      if (cozuluyor) { sirada = jpg; return; } cozuluyor = true;
      for (let j = jpg; j && !kes.signal.aborted; j = sirada, sirada = null) {
        try {
          const r = await createImageBitmap(new Blob([j], { type: 'image/jpeg' }));
          if (!kes.signal.aborted) { if (tuval.width !== r.width || tuval.height !== r.height) { tuval.width = r.width; tuval.height = r.height; } cx.drawImage(r, 0, 0); son = performance.now(); coz(true); }
          r.close();
        } catch { /* bozuk kare atlanır */ }
      }
      cozuluyor = false;
    }
    /** Döner: hiç kare geldi mi. */
    async function akisOku() {
      const d = new AbortController(), dur = () => d.abort(); kes.signal.addEventListener('abort', dur); let geldi = false, z = 0;
      const say = () => { clearTimeout(z); z = setTimeout(dur, SESSIZ_MS / 2); }; // yarıda susan akış bırakılır, yeniden istenir
      try {
        const r = await fetch(`${KOK}/api/v1/stream`, { ...istek, signal: d.signal }); if (!r.ok || !r.body) return false;
        const okur = r.body.getReader(); let b = new Uint8Array(0); say();
        for (;;) {
          const { done, value } = await okur.read(); if (done) break;
          const c = new Uint8Array(b.length + value.length); c.set(b); c.set(value, b.length); b = c;
          for (let k; (k = kareBul(b)); b = b.subarray(k.son)) if (k.jpg) { geldi = true; say(); ciz(k.jpg.slice()); }
        }
      } catch { /* kesildi */ } finally { clearTimeout(z); d.abort(); kes.signal.removeEventListener('abort', dur); }
      return geldi;
    }
    async function tekOku() {
      const d = new AbortController(), dur = () => d.abort(), z = setTimeout(dur, TEK_SURE); kes.signal.addEventListener('abort', dur);
      try { const r = await fetch(`${KOK}/api/v1/capture`, { ...istek, signal: d.signal }); if (!r.ok) return false; await ciz(new Uint8Array(await r.arrayBuffer())); return true; } catch { return false; }
      finally { clearTimeout(z); kes.signal.removeEventListener('abort', dur); }
    }
    (async () => {
      while (!kes.signal.aborted) {
        if (!tekTek && await akisOku()) { await bekle(200); continue; }
        if (kes.signal.aborted) return;
        const t = performance.now(), oldu = await tekOku(); if (oldu && !son) tekTek = true; // akış hiç kare vermedi, tek kare geldi
        await bekle(Math.max(0, (oldu ? TEK_ARA : 300) - (performance.now() - t)));
      }
    })();

    const bas = performance.now();
    while (!await Promise.race([ilk, bekle(500).then(() => false)])) {
      const g = performance.now() - bas; if (!kes.signal.aborted && (g < ILK_MS || (g < IZIN_MS && await izin() === 'prompt'))) continue;
      birak(); throw await hata();
    }
    const akis = tuval.captureStream(), iz = akis.getVideoTracks()[0], durdur = iz.stop.bind(iz);
    const bekci = setInterval(() => { if (performance.now() - son < SESSIZ_MS) return; iz.stop(); iz.dispatchEvent(new Event('ended')); }, 500);
    iz.stop = () => { clearInterval(bekci); birak(); durdur(); };
    cx.drawImage(tuval, 0, 0); // akış ilk karesini beklemeden versin
    return akis;
  }

  window.SayimCams3 = Object.freeze({ KIMLIK, AD, varMi, ac });
})();
