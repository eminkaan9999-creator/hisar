/*
 * Ortam: uygulamanın tarayıcıyla konuştuğu yer. Görünüm, soru penceresi, cihazdaki kayıt, dosya verme, yazdırma, büyük dosyalar.
 *
 * Aynı uygulama üç biçimde üretilir (yap.py), aralarındaki fark yalnız burada durur:
 *   site   kendi adresinde açılır, ana ekrana eklenir, ilk açılıştan sonra internetsiz çalışır (sw.js),
 *   dosya  tek HTML dosyası, bilgisayarda çift tıklanır; her şey dosyanın içindedir, ağa hiç çıkmaz,
 *   cerceve Claude'daki özel sayfa: orada yazdırma ve ikinci pencere yoktur, dosyalar Claude'un kendi penceresiyle indirilir.
 *
 * Kayıtlar yalnız bu cihazdadır (localStorage, "sayim." ile başlayan anahtarlar). Hiçbir şey gönderilmez; gönderecek kod yoktur, sayfanın güvenlik kuralı da izin vermez.
 */
(function () {
  'use strict';
  const H = document.documentElement, BICIM = H.dataset.bicim || 'site', AD = H.dataset.ad, ON = 'sayim.'; // AD: uygulamanın adı, yalnız yap.py'de yazılıdır

  // ── Cihazdaki kayıt ──
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('cetele.')) { localStorage.setItem(ON + k.slice(7), localStorage.getItem(k)); localStorage.removeItem(k); } } catch { /* yok */ } // ilk denemenin kayıtları
  function oku(ad, yoksa = null) { try { const m = localStorage.getItem(ON + ad); return m == null ? yoksa : JSON.parse(m); } catch { return yoksa; } }
  function yaz(ad, v) { try { if (v == null) localStorage.removeItem(ON + ad); else localStorage.setItem(ON + ad, JSON.stringify(v)); return true; } catch { return false; } }
  /** Bu uygulamanın cihazdaki bütün kayıtlarını siler. */
  function hepsiniSil() { try { for (const k of Object.keys(localStorage)) if (k.startsWith(ON)) localStorage.removeItem(k); return true; } catch { return false; } }

  // ── Görünüm: cihaza göre, açık, koyu ──
  function tema(t = null) {
    if (t) yaz('tema', t === 'oto' ? null : t); const s = oku('tema', 'oto'), c = H.dataset.theme, d = s === 'light' || s === 'dark' ? s : c === 'light' || c === 'dark' ? c : '';
    if (d) H.dataset.tema = d; else delete H.dataset.tema;
    const koyu = d ? d === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches, m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = koyu ? '#000000' : '#f2f2f7'; return s;
  }
  tema(); new MutationObserver(() => tema()).observe(H, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => tema());

  // ── Soru ve bildirim ──
  /** Sayfanın kendi penceresi: tarayıcının onay kutusu bazı yerlerde hiç açılmaz. Döner: evet mi. Vazgeçme, dışına dokunma ve Esc "hayır"dır. */
  function sor(metin, { evet = 'Evet', hayir = 'Vazgeç', sil = false } = {}) {
    return new Promise((coz) => {
      const d = document.createElement('dialog'), p = document.createElement('p'), a = document.createElement('div'), e = document.createElement('button'), y = hayir ? document.createElement('button') : null; let sonuc = false;
      d.className = 'ks-pencere ks-soru'; d.setAttribute('role', 'alertdialog'); p.id = `ksSoru${Date.now()}`; p.textContent = metin; d.setAttribute('aria-labelledby', p.id); a.className = 'ks-yan-yana'; e.type = 'button'; e.textContent = evet; e.className = sil ? 'ks-sil' : 'ks-ana'; e.dataset.soruEvet = '';
      e.addEventListener('click', () => { sonuc = true; d.close(); }); if (y) { y.type = 'button'; y.textContent = hayir; y.dataset.soruHayir = ''; y.addEventListener('click', () => d.close()); a.append(y); } a.append(e);
      d.append(p, a); d.addEventListener('click', (o) => { if (o.target === d) d.close(); }); d.addEventListener('close', () => { d.remove(); coz(sonuc); }); document.body.append(d); d.showModal(); (y || e).focus();
    });
  }
  const bildir = (metin) => sor(metin, { evet: 'Tamam', hayir: null });

  // ── Dosya verme ──
  const cerceve = BICIM === 'cerceve' && window.claude?.use ? Promise.race([window.claude.use('downloads').catch(() => null), new Promise((c) => setTimeout(() => c(null), 15000))]) : Promise.resolve(null);
  /** Telefonda paylaşma ekranı, bilgisayarda indirme. Döner: 'verildi' | 'vazgecildi' | 'olmadi'. */
  async function dosyaVer(dosya) {
    if (BICIM === 'cerceve') { const i = await cerceve; if (!i) return 'olmadi'; try { await i.save({ filename: dosya.name, data: dosya }); return 'verildi'; } catch { return 'vazgecildi'; } }
    try { if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [dosya] })) { await navigator.share({ files: [dosya] }); return 'verildi'; } } catch (e) { if (e?.name === 'AbortError') return 'vazgecildi'; }
    const u = URL.createObjectURL(dosya), a = document.createElement('a'); a.href = u; a.download = dosya.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); return 'verildi';
  }

  // ── Yazdırma ──
  const yazdirilir = BICIM !== 'cerceve', ikinciPencere = BICIM !== 'cerceve' && 'BroadcastChannel' in window;
  function yazdir(...ogeler) {
    document.querySelector('[data-ks-baski]').replaceChildren(...ogeler); document.body.classList.add('ks-yazdir'); let acildi = false; addEventListener('beforeprint', () => { acildi = true; }, { once: true }); window.print();
    // Ana ekrana eklenmiş uygulamada bazı telefonlar yazdırma ekranını hiç açmaz: sessiz kalınmaz.
    if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) setTimeout(() => { if (!acildi) { document.body.classList.remove('ks-yazdir'); bildir('Yazdırma ekranı açılmadıysa uygulamanın adresini tarayıcıda açıp yeniden deneyin.'); } }, 1200);
  }
  addEventListener('afterprint', () => document.body.classList.remove('ks-yazdir'));

  // ── Büyük dosyalar: model, çalışma zamanı, işçi ──
  const TUR = { js: 'text/javascript', mjs: 'text/javascript' }, adresler = new Map(), icerikler = new Map(), gomulu = (ad) => document.querySelector(`script[data-dosya="${ad}"]`);
  function cozumle(metin) { const m = metin.trim(); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(m); const s = atob(m), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  const icerik = (ad) => { if (!icerikler.has(ad)) icerikler.set(ad, new Blob([cozumle(gomulu(ad).textContent)], { type: TUR[ad.split('.').pop()] || 'application/octet-stream' })); return icerikler.get(ad); };
  /** Betik dosyasının adresi (işçi, MediaPipe). Tek dosyada içerik belleğe açılır, adresi oradan verilir. */
  function adres(ad) { if (BICIM !== 'dosya') return new URL(ad, document.baseURI).href; if (!adresler.has(ad)) adresler.set(ad, URL.createObjectURL(icerik(ad))); return adresler.get(ad); }
  /** İşçiye verilecek dosya: adresi, tek dosyada içeriği. Diskten açılan sayfanın işçisi, sayfanın açtığı bellek adresini okuyamaz; içeriği alıp kendi adresini açar (isci.js). */
  const parca = (ad) => (BICIM === 'dosya' ? icerik(ad) : adres(ad));
  const DEPO = 'sayim-model-1';
  /** Çerçeve yalnız bildiği dosya türlerini verir: çalışma zamanı açık hâliyle, model ağırlıkları metin olarak gelir ve burada sırayla birleştirilir (sonuç özgün dosyayla bayt bayt aynıdır, yap.py). */
  const CERCEVEDE = { 'vendor/mediapipe-0.10.35/wasm/vision_wasm_internal.wasm.gz': ['vendor/mediapipe-0.10.35/wasm/vision_wasm_internal.wasm'], 'vendor/pose_landmarker_lite.task': ['vendor/model-1.json', 'vendor/model-2.json'] };
  const birlestir = (l) => { const v = new Uint8Array(l.reduce((t, p) => t + p.length, 0)); let i = 0; for (const p of l) { v.set(p, i); i += p.length; } return v; };
  /** Dosyanın baytları. Sitede sw.js saklar; çerçevede tarayıcının deposu kullanılır ki sonraki açılışta yeniden inmesin. ilerleme(0..1) */
  async function baytlar(ad, ilerleme = null) {
    if (BICIM === 'dosya') { const e = gomulu(ad), b = cozumle(e.textContent); e.remove(); return b; } // metin hâli bellekte ikinci kez durmasın
    if (BICIM === 'cerceve' && CERCEVEDE[ad]) { const l = CERCEVEDE[ad], u = l.map(() => 0), p = await Promise.all(l.map((x, i) => getir(x, ilerleme && ((v) => { u[i] = v; ilerleme(u.reduce((t, q) => t + q, 0) / l.length); })))); return l.length < 2 ? p[0] : birlestir(p.flatMap((b) => JSON.parse(new TextDecoder().decode(b)).map(cozumle))); }
    return getir(ad, ilerleme);
  }
  async function getir(ad, ilerleme) {
    const u = new URL(ad, document.baseURI).href; let depo = null, r = null;
    if (BICIM === 'cerceve') { try { depo = await caches.open(DEPO); r = await depo.match(u); } catch { depo = null; } }
    if (!r) { r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) throw new Error(`${ad}: ${r.status}`); if (depo) depo.put(u, r.clone()).catch(() => {}); }
    const toplam = Number(r.headers.get('content-length')) || 0; if (!r.body || !toplam || !ilerleme) return new Uint8Array(await r.arrayBuffer());
    const okur = r.body.getReader(), l = []; let n = 0; for (;;) { const { done, value } = await okur.read(); if (done) break; l.push(value); n += value.length; ilerleme(Math.min(1, n / toplam)); }
    return birlestir(l);
  }
  const depoSil = () => { try { return caches.delete(DEPO).catch(() => {}); } catch { return Promise.resolve(); } };

  // ── İnternetsiz açılış ve güncelleme (yalnız sitede) ──
  /** Yeni sürüm arka planda iner. Uygulama boştayken (bos() doğruysa) kendiliğinden yenilenir; süren işin ortasında yenilenmez, sonraki açılışa kalır. */
  function kur(bos) {
    const d = document.querySelector('[data-ks-cihaza-kur]'), n = document.querySelector('[data-ks-ekle-notu]'); let istem = null;
    if (BICIM === 'cerceve' && matchMedia('(pointer: coarse)').matches) { n.textContent = 'Canlı kamera Claude uygulamasının içinde açılmaz. Bu sayfayı Safari ya da Chrome\'da açın ya da burada video seçerek deneyin.'; n.hidden = false; }
    if (BICIM === 'site' && navigator.standalone === false) { n.textContent = 'Telefona kurmak için Paylaş\'a, sonra Ana Ekrana Ekle\'ye dokunun. İnternetsiz de açılır.'; n.hidden = false; }
    if (BICIM === 'site') { addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); istem = e; d.hidden = false; }); addEventListener('appinstalled', () => { d.hidden = true; }); d.addEventListener('click', () => { d.hidden = true; istem?.prompt(); }); }
    try { navigator.storage?.persist?.().catch(() => {}); } catch { /* yok */ }
    if (BICIM !== 'site' || !('serviceWorker' in navigator)) return; let yenile = false; const varmis = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (varmis && yenile) location.reload(); });
    navigator.serviceWorker.register('sw.js').then((k) => {
      if (!k) return;
      const bak = () => { if (k.waiting && navigator.serviceWorker.controller && bos()) { yenile = true; k.waiting.postMessage('gec'); } };
      bak(); k.addEventListener('updatefound', () => { const y = k.installing; y?.addEventListener('statechange', () => { if (y.state === 'installed') bak(); }); });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { k.update().catch(() => {}); bak(); } });
    }).catch((e) => console.warn('Sayım: internetsiz açılış kurulamadı', e));
  }

  window.SayimOrtam = Object.freeze({ BICIM, AD, yazdirilir, ikinciPencere, oku, yaz, hepsiniSil, tema, sor, bildir, dosyaVer, yazdir, adres, parca, baytlar, depoSil, kur });
})();
