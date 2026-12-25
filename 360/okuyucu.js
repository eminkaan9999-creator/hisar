/* HİSAR 360 · PDF okuyucu. PDF.js (Mozilla, Apache-2.0) uygulamayla birlikte kuruludur; dosya cihazdan okunur, ağ yoktur. */
let kitaplik = null;
async function pdfjs() {
  kitaplik ??= import('./pdf/pdf.mjs').then((p) => { p.GlobalWorkerOptions.workerSrc = new URL('./pdf/pdf.worker.mjs', import.meta.url).href; return p; });
  return kitaplik;
}
// Belge işçiye aktarılınca bellekten çıkar; bu yüzden her açılışta kopyası verilir.
const ac = async (veri) => (await pdfjs()).getDocument({ data: new Uint8Array(veri.slice(0)), isEvalSupported: false, useSystemFonts: true, useWasm: false, stopAtErrors: false }).promise;
export async function sayfaSay(veri) { const b = await ac(veri); const n = b.numPages; await b.loadingTask.destroy(); return n; }

const ADIM = [1, 1.35, 1.8, 2.5];
const EN_COK_PIKSEL = 9e6; // iPhone tuval belleği sınırlıdır; daha büyük sayfa aynı boyda, daha az noktayla çizilir

/** Sayfalar alt alta; yalnız görünene yakın olanlar çizilir, uzaklaşanın tuvali bırakılır. */
export async function okuyucuAc(kap, veri, ilk, degisti) {
  if (!veri) throw Error('Dosya bulunamadı.');
  const belge = await ac(veri), birinci = await belge.getPage(1), oran0 = birinci.getViewport({ scale: 1 });
  let adim = 0, kapali = false, no = Math.min(Math.max(1, ilk || 1), belge.numPages);
  const yerler = Array.from({ length: belge.numPages }, (_, i) => {
    const y = document.createElement('div'); y.className = 'oku-sayfa'; y.dataset.no = i + 1; y.setAttribute('role', 'img'); y.setAttribute('aria-label', `Sayfa ${i + 1}`);
    y.style.setProperty('--oran', String(oran0.width / oran0.height)); return y;
  });
  kap.replaceChildren(...yerler);
  const genislik = () => Math.min(kap.clientWidth, 900) * ADIM[adim];
  const boyutla = () => kap.style.setProperty('--en', `${genislik()}px`);
  boyutla();

  const isler = new Map();
  async function ciz(y) {
    const n = Number(y.dataset.no); if (isler.has(n) || kapali) return;
    const is = { iptal: null }; isler.set(n, is);
    try {
      const s = await belge.getPage(n); if (isler.get(n) !== is) return;
      const v1 = s.getViewport({ scale: 1 }); y.style.setProperty('--oran', String(v1.width / v1.height));
      let olcek = (genislik() / v1.width) * Math.min(devicePixelRatio || 1, 2.5);
      const alan = v1.width * v1.height * olcek * olcek; if (alan > EN_COK_PIKSEL) olcek *= Math.sqrt(EN_COK_PIKSEL / alan);
      const v = s.getViewport({ scale: olcek }), c = document.createElement('canvas'); c.width = Math.floor(v.width); c.height = Math.floor(v.height);
      const r = s.render({ canvas: c, canvasContext: c.getContext('2d', { alpha: false }), viewport: v }); is.iptal = () => r.cancel(); await r.promise;
      if (isler.get(n) === is) y.replaceChildren(c); else c.width = 0;
    } catch (e) { if (e?.name !== 'RenderingCancelledException') { y.textContent = 'Bu sayfa çizilemedi.'; } }
  }
  function birak(y) { const n = Number(y.dataset.no), is = isler.get(n); if (!is) return; isler.delete(n); is.iptal?.(); const c = y.querySelector('canvas'); if (c) c.width = 0; y.replaceChildren(); }

  const yakin = new IntersectionObserver((l) => { for (const g of l) g.isIntersecting ? ciz(g.target) : birak(g.target); }, { rootMargin: '120% 0px' });
  yerler.forEach((y) => yakin.observe(y));
  let bekle = 0;
  const okunan = () => { bekle = 0; if (kapali) return; const orta = innerHeight * 0.4; const y = yerler.find((x) => x.getBoundingClientRect().bottom > orta); const n = y ? Number(y.dataset.no) : no; if (n !== no) { no = n; degisti(n); } };
  const kaydi = () => { bekle ||= requestAnimationFrame(okunan); };
  addEventListener('scroll', kaydi, { passive: true });
  const ustBosluk = () => (document.querySelector('.oku-ust')?.getBoundingClientRect().height || 0) + 8;
  function git(n) { no = n; scrollTo(0, scrollY + yerler[n - 1].getBoundingClientRect().top - ustBosluk()); degisti(n); }
  function yenidenBoyutla(is) { const y = yerler[no - 1], k = y.getBoundingClientRect(), pay = (ustBosluk() - k.top) / k.height; is(); boyutla(); yerler.forEach(birak); const s = y.getBoundingClientRect(); scrollTo(0, scrollY + s.top - ustBosluk() + pay * s.height); yerler.forEach((x) => { yakin.unobserve(x); yakin.observe(x); }); kap.scrollLeft = (kap.scrollWidth - kap.clientWidth) / 2; }
  let en = innerWidth; const boyut = () => { if (innerWidth !== en) { en = innerWidth; yenidenBoyutla(() => {}); } };
  addEventListener('resize', boyut);
  if (no > 1) requestAnimationFrame(() => git(no));
  return {
    git, yakinlik(y) { const a = Math.min(ADIM.length - 1, Math.max(0, adim + y)); if (a !== adim) yenidenBoyutla(() => { adim = a; }); },
    kapat() { kapali = true; yakin.disconnect(); removeEventListener('scroll', kaydi); removeEventListener('resize', boyut); yerler.forEach(birak); belge.loadingTask.destroy(); }
  };
}
