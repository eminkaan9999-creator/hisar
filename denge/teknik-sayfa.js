/*
 * Koşu tekniği ekranı: koşan kişi yandan çekilir (ya da videosu seçilir); adım temposu, ayağın basışı, gövde, zıplama, diz ve kollar ölçülür. Çekirdek: kosu-teknik.js. sayfa.js kurar: window.SayimTeknikKur(api).
 *
 * Neden önce çekilir sonra incelenir: basış anı saniyenin otuzda biri kadar sürer; yavaş cihaz canlı görüntüde o kareyi kaçırır. Kareler belleğe alınır, inceleme her karede yapılır.
 * Görüntü yalnız bellektedir; ekran kapanınca silinir. Hiçbir şey gönderilmez. Süren testte yelek numarası seçilirse ölçünün sayıları kişinin karnesinde durur (test.js teknikYaz).
 */
(function () {
  'use strict';
  const HIZ = 30, KAYIT_SN = 15, INCELE_SN = 20, KENAR = 960, ARA = 0.3; // ARA: önce bu aralıkla (sn) kişinin göründüğü yer aranır
  const BAK = 3; // aynı kareye en çok üç kez bakılır: tek bakışta hızlı savrulan bacak bir önceki karenin yerine çekiliyor, basış açısı küçük ölçülüyordu
  window.SayimTeknikKur = function (api) {
    const T = window.SayimTeknik, Z = window.SayimCizim, K = window.SayimKart, { Izleyici } = window.SayimIzleyici, { $, konus, ton, ortam } = api;
    const h = (ad, oz = {}, ...ic) => { const e = document.createElement(ad); for (const [k, v] of Object.entries(oz)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'data') Object.assign(e.dataset, v); else if (k === 'on') for (const [a, f] of Object.entries(v)) e.addEventListener(a, f); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...ic.flat().filter((x) => x != null && x !== false)); return e; };
    const dugme = (metin, on, sinif = '', oz = {}) => h('button', { type: 'button', class: sinif, on: { click: on }, ...oz }, metin), tr = (x, n = 1) => x.toFixed(n).replace('.', ',');
    const kok = $('[data-ks-ekran="teknik"]'), sahne = $('[data-ks-ekran="teknik-sahne"]'), sonucE = $('[data-ks-ekran="teknik-sonuc"]'), video = $('video', sahne), tuval = $('canvas', sahne), cx = tuval.getContext('2d'), dosyaG = $('[data-teknik-dosya]');
    const E = Object.fromEntries(['ipucu', 'durum', 'sure', 'ilerleme', 'kapat', 'kaydet', 'bitir', 'goruntu'].map((a) => [a, $(`[data-teknik-${a}]`, sahne)]));
    let nesil = 0, asama = 'kapali', akis = null, adres = null, model = null, kayit = null, kaynak = null, sonuc = null, kimin = '', kilit = null, oynat = 0, kisiId = null, testten = false; // kisiId: süren testte seçilen kişi
    const ipucu = (m) => { if (E.ipucu.textContent !== m) E.ipucu.textContent = m; }, asamaYap = (a) => { asama = a; sahne.dataset.asama = a; E.kaydet.hidden = a !== 'hazir'; E.bitir.hidden = a !== 'kayit'; E.ilerleme.hidden = a !== 'inceleme'; E.kapat.textContent = a === 'inceleme' || a === 'kayit' ? 'Vazgeç' : 'Kapat'; if (a === 'inceleme') { E.durum.textContent = 'İnceleniyor'; E.durum.dataset.durum = ''; } };

    // ── Hazırlık ──
    function hazirlik() {
      const noOku = () => { const n = Number(ad.value); return Number.isInteger(n) && n > 0 && n <= 9999 ? `${n} numara` : ''; }, ad = h('input', { type: 'number', min: '1', max: '9999', step: '1', inputMode: 'numeric', value: kisiId == null ? kimin.replace(/\D/g, '') : '', autocomplete: 'off', name: 'teknikNo', placeholder: 'Boş bırakılabilir', on: { input: () => { kimin = noOku(); } } }), elle = h('label', { class: 'ks-aygit' }, 'Koşanın yelek numarası', ad), not = h('p', { class: 'ks-kucuk' });
      const kim = h('div', { class: 'ks-t-kim' }, elle, not), notYaz = () => { elle.hidden = kisiId != null; not.textContent = kisiId != null ? 'Ölçüleri kişi karnesine eklenir. Görüntü saklanmaz.' : 'Yalnız ekranda ve çıktıda görünür, kaydedilmez.'; }; notYaz();
      // Süren test varsa kişi listeden seçilir. Test kapatılmışsa önceki seçim düşer.
      const l = api.kisiler(); {
        if (!l.some((k) => k.id === kisiId)) { if (kisiId != null) kimin = ''; kisiId = null; } else kimin = l.find((k) => k.id === kisiId).ad; notYaz();
        if (l.length) kim.prepend(h('label', { class: 'ks-aygit' }, 'Kim koşuyor', h('select', { name: 'teknikKisi', on: { change: (e) => { kisiId = e.target.value ? Number(e.target.value) : null; kimin = kisiId == null ? noOku() : l.find((k) => k.id === kisiId).ad; notYaz(); } } }, h('option', { value: '' }, 'Testteki listede yok'), l.map((k) => h('option', { value: String(k.id), selected: k.id === kisiId }, k.ad)))));
      }
      kok.replaceChildren(
        h('p', {}, 'Adım, basış, gövde, zıplama, diz ve kollar ölçülür; hatanın nasıl düzeleceği yazılır.'),
        h('div', { class: 'ks-yer' }, Z.yerlesim('teknik'), h('p', { class: 'ks-kucuk' }, 'Kamerayı yolun yanına, 5–\u20606 metre uzağa, bel hizasına yatay koyun. Kişi tek başına geçsin, en az altı adımı görünsün; geri de koşarsa iki bacak ayrı ölçülür. Koşu bandında 2–\u20603 metre yeter.')),
        kim,
        K.kural('teknik'), h('p', { class: 'ks-hata', role: 'alert', hidden: true, data: { teknikHata: '' } }),
        h('div', { class: 'ks-alt-cubuk' }, dugme('Kamerayı aç', () => kameraAc(), 'ks-ana', { data: { teknikAc: '' } }), dugme('Videodan incele', () => dosyaG.click(), '', { data: { teknikVideo: '' } })));
    }
    const hata = (m) => { const p = $('[data-teknik-hata]', kok); if (p) { p.textContent = m; p.hidden = !m; } };

    // ── Kaynaklar ──
    function birak() {
      cancelAnimationFrame(oynat); if (akis) for (const t of akis.getTracks()) t.stop(); akis = null; video.srcObject = null; kayit = null;
      if (adres) { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(adres); adres = null; }
    }
    function modelBirak() { try { model?.close(); } catch { /* yok */ } model = null; if (kilit) { kilit.release().catch(() => {}); kilit = null; } }
    /** Yeni iş: önceki ne yapıyorsa bırakılır. Döner: bu işin numarası. */
    function yeniIs(a) { const n = ++nesil; birak(); kaynak = null; api.goster('teknik-sahne'); asamaYap(a); E.sure.className = ''; E.sure.textContent = ''; E.durum.textContent = ''; cx.clearRect(0, 0, tuval.width, tuval.height); if (!kilit && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then((k) => { if (n === nesil && !kilit) kilit = k; else k.release().catch(() => {}); }, () => {}); return n; }
    const modelAl = async () => (model ||= new Izleyici(await api.yeniIsaretleyici(1)));
    const boyutla = (c, W, H) => { const k = Math.min(1, KENAR / Math.max(W, H)), w = Math.round(W * k), y = Math.round(H * k); if (c.width !== w || c.height !== y) { c.width = w; c.height = y; } };
    /** Kişi işe yarar büyüklükte ve ayakları görünüyor mu? */
    const uygun = (lm) => !!lm && [23, 24].every((i) => (lm[i].visibility ?? 1) >= 0.4) && Math.max(lm[27].visibility ?? 1, lm[28].visibility ?? 1) >= 0.4 && Math.max(lm[27].y, lm[28].y) - lm[0].y >= 0.12;

    async function kameraAc() {
      hata(''); api.sesHazirla(); const n = yeniIs('aciliyor'); ipucu('Kamera açılıyor…'); let a = null;
      try {
        await api.hazirla(); if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('Bu tarayıcı kamera erişimi vermiyor.'), { hazir: true });
        a = await navigator.mediaDevices.getUserMedia({ audio: false, video: api.kameraKisit(api.yon(), true) }); api.aygitlariYaz(); await modelAl();
        if (n !== nesil || document.visibilityState === 'hidden') throw null;
        akis = a; video.srcObject = a; a.getVideoTracks()[0]?.addEventListener('ended', () => { if (akis === a) kapat('Kamera bağlantısı kesildi.'); }); await video.play().catch(() => {});
        asamaYap('hazir'); onizle(n);
      } catch (e) { if (a) for (const t of a.getTracks()) t.stop(); if (n === nesil) kapat(e === null ? 'Kamera kapatıldı.' : api.kameraHatasi(e)); }
    }
    /** Kayıttan önce: kişi görünüyor mu, bütün vücut sığıyor mu? (İskelet çizilmez: hızla geçen kişinin gerisinde kalır, yanlış ölçülüyor sanılır.) */
    async function onizle(n) {
      while (n === nesil && asama === 'hazir') {
        if (video.readyState >= 2 && video.videoWidth) { const lm = model.kare(video, 1), dik = video.videoHeight > video.videoWidth; ipucu(dik ? 'Telefonu yan çevirin, yolun daha uzunu görünsün.' : 'Kişi yerini alınca kaydı başlatın.'); E.durum.textContent = !lm ? 'Kimse görünmüyor' : uygun(lm) ? 'Kişi görülüyor' : 'Ayaklar görünmüyor'; E.durum.dataset.durum = uygun(lm) ? 'iyi' : 'uyari'; }
        await new Promise((c) => setTimeout(c, 180));
      }
    }
    /** Kareler en çok 960 piksellik JPEG olarak belleğe alınır (15 saniye yaklaşık 30 MB). */
    function kaydet() {
      if (asama !== 'hazir') return; const n = nesil, c = h('canvas'), k = c.getContext('2d'), l = []; let son = -1, bas = null, bekleyen = 0; kayit = l; asamaYap('kayit'); ton(1040, 0.2); konus('Koş'); ipucu('Kişi kameranın önünden koşsun.'); E.durum.textContent = 'Kayıt'; E.durum.dataset.durum = 'uyari'; cx.clearRect(0, 0, tuval.width, tuval.height);
      const kare = (simdi, bilgi) => {
        if (n !== nesil || asama !== 'kayit') return; const t = bilgi?.mediaTime ?? performance.now() / 1000; bas ??= t; const g = t - bas; Z.led(E.sure, `${Math.floor(g / 60)}:${String(Math.floor(g % 60)).padStart(2, '0')}`, 0);
        if (g >= KAYIT_SN) { bitir(); return; }
        if (g - son >= 0.9 / HIZ && bekleyen < 6 && video.videoWidth) { son = g; boyutla(c, video.videoWidth, video.videoHeight); k.drawImage(video, 0, 0, c.width, c.height); const o = { t: g, blob: null }; l.push(o); bekleyen++; c.toBlob((b) => { bekleyen--; o.blob = b; }, 'image/jpeg', 0.82); }
        siradaki();
      }, siradaki = () => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(kare) : requestAnimationFrame(() => kare())); siradaki();
    }
    async function bitir() {
      if (asama !== 'kayit') return; const l = kayit, n = ++nesil, en = video.videoWidth / video.videoHeight; asamaYap('inceleme'); ton(520, 0.2); if (akis) for (const t of akis.getTracks()) t.stop(); akis = null; ipucu('İnceleniyor…');
      for (let i = 0; i < 40 && l.some((x) => !x.blob); i++) await new Promise((c) => setTimeout(c, 50)); if (n !== nesil) return; video.srcObject = null;
      const k = l.filter((x) => x.blob); if (k.length < 10) { kapat('Kayıt alınamadı. Yeniden deneyin.'); return; }
      const resimle = async (b) => (typeof createImageBitmap === 'function' ? createImageBitmap(b) : new Promise((c, r) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { URL.revokeObjectURL(u); c(i); }; i.onerror = r; i.src = u; }));
      incele(n, { en, sure: k[k.length - 1].t, anlar: k.map((x) => x.t), async ciz(j, c) { const r = await resimle(k[j].blob); boyutla(c, r.width, r.height); c.getContext('2d').drawImage(r, 0, 0, c.width, c.height); r.close?.(); return true; } });
    }
    async function videodan(dosya) {
      hata(''); const n = yeniIs('inceleme'); ipucu('Video açılıyor…');
      try {
        await api.hazirla(); await modelAl(); if (n !== nesil) return; adres = URL.createObjectURL(dosya); const y = api.videoOlay(video, 'loadeddata', 20000); video.src = adres; video.load(); video.play().then(() => video.pause(), () => {}); await y; video.pause(); if (!Number.isFinite(video.duration) || !video.videoWidth) throw new Error('video');
        if (n !== nesil) return; const sure = Math.min(video.duration, 180), anlar = Array.from({ length: Math.floor(sure * HIZ) }, (_, i) => i / HIZ);
        await incele(n, { en: video.videoWidth / video.videoHeight, sure, anlar, async ciz(j, c) { if (!await api.gitAn(anlar[j], video)) return false; boyutla(c, video.videoWidth, video.videoHeight); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); return true; } });
      } catch (e) { if (n !== nesil) return; console.warn('Koşu tekniği videosu', e); kapat('Bu video okunamadı. Telefonun kendi kamerasıyla çekilmiş bir video seçin.'); }
    }

    // ── İnceleme ──
    /** k: { en, sure, anlar: [sn], ciz(j, tuval) }. Önce seyrek bakılıp kişinin göründüğü yerler bulunur, sonra oralarda her kareye bakılır. */
    async function incele(n, k) {
      try {
        await modelAl(); const N = k.anlar.length, ara = Math.max(1, Math.round(ARA * N / Math.max(k.sure, 0.1))), yaz = (u) => { E.ilerleme.value = u; E.sure.className = ''; E.sure.textContent = `%${Math.round(u * 100)}`; }, isle = async (j, bak) => { if (!await k.ciz(j, tuval)) return null; return model.kare(tuval, bak); };
        const gorulen = new Array(N).fill(false); ipucu('Koşan kişi aranıyor…'); model.son = null;
        for (let j = 0; j < N; j += ara) { const lm = await isle(j, 1); if (n !== nesil) return; if (uygun(lm)) for (let q = Math.max(0, j - ara); q <= Math.min(N - 1, j + ara); q++) gorulen[q] = true; if (lm) Z.iskelet(cx, lm, { W: tuval.width, H: tuval.height }); yaz(0.2 * j / N); await new Promise((c) => setTimeout(c, 0)); }
        const l = []; for (let j = 0; j < N; j++) if (gorulen[j]) l.push(j); const sinir = Math.round(INCELE_SN * N / Math.max(k.sure, 0.1)); l.length = Math.min(l.length, sinir);
        const kareler = []; ipucu('Adımlar inceleniyor…'); model.son = null;
        for (const [q, j] of l.entries()) { if (q && l[q - 1] !== j - 1) model.son = null; const lm = await isle(j, BAK); if (n !== nesil) return; kareler.push({ t: k.anlar[j], lm, j }); if (lm) Z.iskelet(cx, lm, { W: tuval.width, H: tuval.height }); yaz(0.2 + 0.8 * (q + 1) / l.length); if (q % 4 === 3) await new Promise((c) => setTimeout(c, 0)); }
        kaynak = k; sonuc = { ...T.degerlendir(kareler, k.en), kareler, pencere: pencereler(kareler, k.en) }; modelBirak(); asamaYap('kapali'); goster();
      } catch (e) { if (n !== nesil) return; console.warn('Koşu tekniği: inceleme sürmedi', e); kapat('İnceleme yarıda kaldı. Yeniden deneyin.'); }
    }

    // ── Sonuç ──
    const BOS = { yok: ['Koşan kişi bulunamadı', 'Bütün vücut görüntüye girmeli, ışık yeterli olmalı.'], capraz: ['Kamera koşuya yandan bakmıyor', 'Kamerayı yolun yanına koyun; kişi görüntüde sağa ya da sola doğru koşsun.'], az: ['Yeterli adım görülmedi', 'Kişi kameranın önünden en az altı adım geçmeli. Kamerayı biraz uzağa alın.'], yuruyus: ['Bu, yürüyüş gibi görünüyor', 'Kişi koşarken çekin.'] };
    const RENK = Z.RENK, AYAK = [[27, 31], [27, 29], [29, 31]];
    /**
     * Koşan kişi geniş görüntüde küçüktür: çevresi büyütülür. Pencere kişiyle kayar, boyu kayıt boyunca aynıdır (oynamasın); görüntünün dışına taşmaz.
     * Döner: kareler sırasıyla { x, y, w, h } (0..1) ya da kişi zaten büyükse null.
     */
    function pencereler(l, en) {
      const boy = T.dilim(l.filter((k) => k.lm).map((k) => Math.max(k.lm[27].y, k.lm[28].y, k.lm[31].y, k.lm[32].y) - k.lm[0].y), 0.8) * 1.5, h2 = Math.min(1, boy), w = Math.min(1, h2 * 1.4 / en); if (!(h2 < 0.8)) return null;
      let m = null; const ham = l.map((k) => { if (k.lm) m = [(k.lm[23].x + k.lm[24].x) / 2, (k.lm[0].y + Math.max(k.lm[27].y, k.lm[28].y)) / 2]; return m; }), ort = (i, q) => { let t = 0, n = 0; for (let j = Math.max(0, i - 5); j <= Math.min(l.length - 1, i + 5); j++) if (ham[j]) { t += ham[j][q]; n++; } return n ? t / n : 0.5; };
      return l.map((_, i) => ({ x: Math.max(0, Math.min(1 - w, ort(i, 0) - w / 2)), y: Math.max(0, Math.min(1 - h2, ort(i, 1) - h2 / 2)), w, h: h2 }));
    }
    const ara = h('canvas');
    /** Kareyi (gerekirse büyüterek) çizer; döner: çizilen görüntüye göre eklem noktaları ya da null (kare okunamadı). */
    async function kareAl(i, c) {
      const k = sonuc.kareler[i], w = sonuc.pencere?.[i]; if (!w) return (await kaynak.ciz(k.j, c)) ? k.lm : null; if (!await kaynak.ciz(k.j, ara)) return null;
      c.width = 960; c.height = Math.round(960 * (w.h * ara.height) / (w.w * ara.width)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(ara, w.x * ara.width, w.y * ara.height, w.w * ara.width, w.h * ara.height, 0, 0, c.width, c.height);
      return k.lm && k.lm.map((q) => ({ ...q, x: (q.x - w.x) / w.w, y: (q.y - w.y) / w.h }));
    }
    /** Bir kare: iskelet, ayaklar; basış anında kalçadan inen çizgi ve baldırın açısı. */
    function kareCiz(c, lm, b) {
      const x = c.getContext('2d'), W = c.width, H = c.height, kat = W / (c.clientWidth || W), k = Math.max(3, W / 170, 2.4 * kat), P = (i) => [lm[i].x * W, lm[i].y * H], cizgi = (a, d, renk, kal, kesik) => { x.strokeStyle = renk; x.lineWidth = kal; x.setLineDash(kesik || []); x.beginPath(); x.moveTo(...a); x.lineTo(...d); x.stroke(); x.setLineDash([]); }; if (!lm) return; const s = b?.nokta ?? ((lm[27].visibility ?? 1) >= (lm[28].visibility ?? 1) ? 0 : 1);
      Z.iskelet(x, lm, { W, H, k }); x.lineCap = 'round'; for (const [a, d] of AYAK) cizgi(P(a + s), P(d + s), RENK.yakin, k * 0.8);
      if (!b) return; const ka = P(23 + s), di = P(25 + s), bi = P(27 + s), hatali = sonuc.hatalar.includes('basis-onde'), boy = Math.hypot(ka[0] - bi[0], ka[1] - bi[1]);
      cizgi(ka, [ka[0], Math.max(bi[1], P(31 + s)[1]) + k * 2], '#ffb11a', k * 0.55, [k * 1.6, k * 1.4]); cizgi(di, bi, hatali ? RENK.kusur : RENK.iyi, k * 1.15); for (const q of [di, bi]) { x.beginPath(); x.arc(q[0], q[1], k * 1.15, 0, 2 * Math.PI); x.fillStyle = hatali ? RENK.kusur : RENK.iyi; x.fill(); }
      const yaz = T.satirlar(sonuc)[1].deger, by = Math.max(16, W / 38, 14 * kat); x.font = `600 ${by}px -apple-system, system-ui, sans-serif`; const w = x.measureText(yaz).width + by, sag = bi[0] < W / 2 ? 1 : -1, bx = sag > 0 ? Math.min(W - w - 4, bi[0] + boy * 0.35) : Math.max(4, bi[0] - boy * 0.35 - w), cy = Math.min(H - by * 1.8, di[1] - by * 0.4); x.fillStyle = 'rgba(0,0,0,.8)'; x.beginPath(); x.roundRect ? x.roundRect(bx, cy, w, by * 1.7, by * 0.4) : x.rect(bx, cy, w, by * 1.7); x.fill(); x.fillStyle = hatali ? RENK.kusur : '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(yaz, bx + by / 2, cy + by * 0.88);
    }
    /** Basışlar arasında gösterilecek örnek: baldır açısı ortancaya en yakın olan. */
    function ornekBasis() { const l = sonuc.basislar, m = T.orta(l.map((b) => b.baldir)); return l.reduce((e, b) => (Math.abs(b.baldir - m) < Math.abs(e.baldir - m) ? b : e), l[0]); }
    const enYakin = (t) => sonuc.kareler.reduce((e, k, i) => (Math.abs(k.t - t) < Math.abs(sonuc.kareler[e].t - t) ? i : e), 0);

    function goster() {
      const s = sonuc, tamam = s.durum === 'tamam'; cancelAnimationFrame(oynat); api.goster('teknik-sonuc', { odak: true });
      const alt = h('div', { class: 'ks-alt-cubuk' }, dugme('Yeniden çek', () => api.git('teknik', { degistir: true }), 'ks-ana', { data: { teknikYeniden: '' } }));
      if (!tamam) { const [b, m] = BOS[s.durum]; sonucE.replaceChildren(h('div', { class: 'ks-t-ozet', data: { teknikDurum: s.durum } }, h('h2', {}, b), h('p', {}, m)), ...(s.tempo ? [h('p', { class: 'ks-kucuk' }, `Görülen: ${s.adim} adım.`)] : []), alt); return; }
      const T2 = T.satirlar(s), H = s.hatalar.map((k) => T.HATA[k]), c = h('canvas', { role: 'img', 'aria-label': 'Koşan kişinin eklemleri' }), yazi = h('p', { class: 'ks-kucuk', role: 'status' }), kay = h('input', { type: 'range', min: '0', max: String(s.kareler.length - 1), step: '1', 'aria-label': 'Kare kare izle', data: { teknikKay: '' } });
      const basisAnlari = s.basislar.map((b) => [enYakin(b.t), b]); let sira = 0, calisan = false, istek = null;
      // Kaydırıcı hızlı oynatılınca kareler üst üste binmesin: hep en son istenen çizilir.
      const ciz = async (i) => { istek = i; if (calisan) return; calisan = true; while (istek != null) { const j = istek; istek = null; const k = s.kareler[j], b = basisAnlari.find((x) => x[0] === j)?.[1]; if (kaynak) kareCiz(c, await kareAl(j, c), b); c.dataset.kare = String(j); yazi.textContent = `${tr(k.t, 2)} sn${b ? `, ${b.s ? 'sağ' : 'sol'} ayak basıyor` : ''}`; } calisan = false; };
      const git = (i) => { kay.value = String(i); ciz(i); }, basisaGit = (d) => { sira = (sira + d + basisAnlari.length) % basisAnlari.length; git(basisAnlari[sira][0]); }; kay.addEventListener('input', () => { cancelAnimationFrame(oynat); ciz(Number(kay.value)); });
      sira = Math.max(0, basisAnlari.findIndex((x) => x[1] === ornekBasis()));
      const [sol, sag] = s.bacak, karne = kisiId != null && h('p', { class: 'ks-t-karne', role: 'status' }), karneYaz = (var_) => { const an = basisAnlari[sira] && { lm: s.kareler[basisAnlari[sira][0]].lm, en: kaynak.en, kusur: s.hatalar.find((k) => k !== 'tempo-dusuk') || '', olcu: T2[1].deger }, oldu = api.karneye(kisiId, var_ ? s : null, an);
        karne.replaceChildren(!oldu ? 'Test kapatıldığı için karneye eklenemedi.' : var_ ? 'Karnesine eklendi.' : 'Karnesinden çıkarıldı.', ...(oldu ? [dugme(var_ ? 'Geri al' : 'Karnesine ekle', () => karneYaz(!var_), 'ks-metin', { data: { teknikKarne: var_ ? 'var' : 'yok' } })] : [])); };
      if (karne) karneYaz(true);
      sonucE.replaceChildren(...[
        h('div', { class: 'ks-t-ozet', data: { teknikDurum: 'tamam', hata: String(H.length) } }, kimin && h('p', { class: 'ks-kucuk' }, kimin), h('h2', {}, H.length ? H[0].ad : 'Belirgin bir hata görülmedi'), h('p', {}, H.length ? H[0].duzelt : 'Ölçülen değerlerin hepsi sınırların içinde.'), h('p', { class: 'ks-kucuk' }, `${s.adim} adım${s.gecis > 1 ? `, ${s.gecis} geçiş` : ''}, ${tr(s.sure)} saniye.`), karne),
        h('figure', { class: 'ks-t-kare' }, c, h('div', { class: 'ks-t-oynat' }, dugme('', () => basisaGit(-1), 'ks-ikon', { 'aria-label': 'Önceki basış' }), kay, dugme('', () => basisaGit(1), 'ks-ikon', { 'aria-label': 'Sonraki basış' })), h('figcaption', {}, yazi, h('span', {}, 'Sarı çizgi kalçanın altını gösterir.'))),
        h('section', { class: 'ks-bolum' }, h('h3', {}, 'Ölçüler'), h('dl', { class: 'ks-t-olcu' }, T2.flatMap((x) => [h('dt', {}, x.ad, h('small', {}, x.sinir)), h('dd', { data: { durum: x.hata ? 'uyari' : x.deger === 'ölçülemedi' ? 'yok' : 'iyi' } }, x.deger)]))),
        sol && sag ? h('section', { class: 'ks-bolum' }, h('h3', {}, 'Sol ve sağ bacak'), h('table', { class: 'ks-t-bacak' }, h('thead', {}, h('tr', {}, h('th', {}), h('th', { scope: 'col' }, 'Sol'), h('th', { scope: 'col' }, 'Sağ'))), h('tbody', {}, bacakSatir(s).map(([a, l]) => h('tr', {}, h('th', { scope: 'row' }, a), l.map((v) => h('td', {}, v))))))) : h('p', { class: 'ks-kucuk' }, `Yalnız ${sol ? 'sol' : 'sağ'} bacak kameraya yakındı; basış ve diz ondan ölçüldü. Öbür bacak için kişi ters yöne de koşsun.`),
        H.length ? h('section', { class: 'ks-bolum' }, h('h3', {}, H.length > 1 ? 'Çalışılacak noktalar' : 'Çalışılacak nokta'), h('ol', { class: 'ks-t-hata' }, H.map((x) => h('li', {}, h('b', {}, x.ad), h('p', {}, x.duzelt), h('small', {}, x.neden))))) : null,
        h('p', { class: 'ks-kucuk' }, `${!s.sik ? 'Bu cihaz görüntüyü seyrek aldı; basış ve zıplama ölçülemedi. Telefonun kendi kamerasıyla çekip videodan inceleyin. ' : s.sabit ? '' : 'Kamera oynadığı için dikey salınım ölçülemedi. '}Sınırlar uygulamanın ölçütüdür, koşu tekniğinde herkes için kesin bir sınır yoktur. Ağrısı ya da sakatlığı olan kişi hekime görünmelidir.`),
        h('div', { class: 'ks-yan-yana' }, ortam.yazdirilir ? dugme('Kartı yazdır (A4)', yazdir, '', { data: { teknikYazdir: '' } }) : null, dugme('Sonucu kopyala', kopyala, '', { data: { teknikKopyala: '' } })), alt].filter(Boolean));
      const [geri, ileri] = sonucE.querySelectorAll('.ks-t-oynat .ks-ikon'); geri.append(Z.simge('geri')); ileri.append(Z.simge('ileri')); git(basisAnlari.length ? basisAnlari[sira][0] : 0);
    }
    /** Sol ve sağ bacağın ölçüleri: [ad, [sol, sağ]]. */
    const bacakSatir = (s) => [['Basarken baldır', 'baldir', 1], ['Basarken diz', 'basisDiz', 2], ['Havadaki dizin açısı', 'diz', 5]].map(([a, k, i]) => [a, s.bacak.map((b) => T.satirlar({ ...s, [k]: b[k] })[i].deger)]);
    const metin = () => { const s = sonuc; return [`Koşu tekniği${kimin ? `: ${kimin}` : ''} (${new Date().toLocaleDateString('tr-TR')})`, `${s.adim} adım, ${tr(s.sure)} saniye`, ...T.satirlar(s).map((x) => `${x.ad}: ${x.deger}${x.hata ? ` (${T.HATA[x.hata].ad.toLocaleLowerCase('tr')})` : ''}`), ...(s.hatalar.length ? ['Çalışılacak noktalar:', ...s.hatalar.map((k, i) => `${i + 1}. ${T.HATA[k].duzelt}`)] : ['Belirgin bir hata görülmedi.'])].join('\n'); };
    async function kopyala(e) { const d = e.currentTarget; try { await navigator.clipboard.writeText(metin()); d.textContent = 'Kopyalandı'; } catch { d.textContent = 'Kopyalanamadı'; } setTimeout(() => { d.textContent = 'Sonucu kopyala'; }, 2000); }
    /** A4 kart: ölçüler, basış anının çizgi figürü, çalışılacak noktalar. Görüntü basılmaz. */
    function yazdir() {
      const s = sonuc, b = ornekBasis(), f = b && Z.figurSvg(s.kareler[enYakin(b.t)].lm, { en: kaynak.en, kusur: s.hatalar.find((k) => k !== 'tempo-dusuk') || '', ad: 'Ayağın bastığı an', kosu: true, cekul: T.satirlar(s)[1].deger }), tarih = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
      ortam.yazdir(h('article', { class: 'ks-karne ks-t-kart' }, h('header', {}, h('div', {}, h('h1', {}, kimin || 'Koşu tekniği'), h('p', {}, `${s.adim} adım, ${tr(s.sure)} saniye`)), h('p', { class: 'kk-test' }, h('b', {}, 'Koşu tekniği kartı'), tarih)),
        h('div', { class: 'kk-govde' }, h('section', {}, h('h2', {}, 'Ölçüler'), h('table', {}, h('thead', {}, h('tr', {}, ['Ölçü', 'Değer', 'Sınır'].map((m) => h('th', { scope: 'col' }, m)))), h('tbody', {}, T.satirlar(s).map((x) => h('tr', {}, h('th', { scope: 'row' }, x.ad), h('td', { data: { durum: x.hata ? 'kaldi' : x.deger === 'ölçülemedi' ? '' : 'gecti' } }, h('b', {}, x.deger)), h('td', {}, x.sinir))))),
          ...(s.bacak[0] && s.bacak[1] ? [h('h2', {}, 'Sol ve sağ bacak'), h('table', {}, h('thead', {}, h('tr', {}, ['Ölçü', 'Sol', 'Sağ'].map((m) => h('th', { scope: 'col' }, m)))), h('tbody', {}, bacakSatir(s).map(([a, l]) => h('tr', {}, h('th', { scope: 'row' }, a), l.map((v) => h('td', {}, v))))))] : []),
          h('h2', {}, 'Çalışılacak noktalar'), s.hatalar.length ? h('ol', {}, s.hatalar.map((k) => h('li', {}, h('b', {}, `${T.HATA[k].ad}.`), ` ${T.HATA[k].duzelt} `, h('span', { class: 'kk-ince' }, T.HATA[k].neden)))) : h('p', {}, 'Belirgin bir hata görülmedi.')), h('section', {}, h('h2', {}, 'Ayağın bastığı an'), f)),
        h('footer', {}, h('p', {}, 'Yandan çekilen görüntüden ölçülmüştür. Sınırlar uygulamanın ölçütüdür, teşhis değildir.'), h('p', {}, 'Değerlendiren', h('b', {}, '\u00a0')), h('p', {}, 'Koşan', h('b', {}, kimin || '\u00a0')))));
    }

    /** Sahne kapanır, hazırlığa dönülür. m: hazırlıkta yazılacak neden. */
    function kapat(m = '') { nesil++; birak(); modelBirak(); asamaYap('kapali'); api.git('teknik', { degistir: true }); hata(m); }
    /** Başka ekrana geçiliyor: kamera, video ve kareler bırakılır. */
    function durdur() { if (asama === 'kapali' && !kaynak) return; nesil++; birak(); modelBirak(); kaynak = null; asamaYap('kapali'); }
    E.kapat.addEventListener('click', () => kapat()); E.kaydet.addEventListener('click', kaydet); E.bitir.addEventListener('click', bitir);
    dosyaG.addEventListener('change', () => { const f = dosyaG.files && dosyaG.files[0]; dosyaG.value = ''; if (f) videodan(f); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && ['aciliyor', 'hazir', 'kayit'].includes(asama)) kapat('Uygulamadan çıktığınız için kamera kapatıldı.'); }); addEventListener('pagehide', durdur);
    hazirlik();
    return { hazirlik, durdur, surer: () => asama !== 'kapali', testten: () => testten,
      /** Hangi kişi için açılıyor (süren testteki kayıt numarası); null: ana ekrandan, kişisiz. */
      sec(id) { kisiId = id == null ? null : Number(id); testten = kisiId != null; if (kisiId == null) kimin = ''; } };
  };
})();
