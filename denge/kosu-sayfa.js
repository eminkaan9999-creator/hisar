/*
 * Koşu ölçümü ekranı: bitiş çizgisi kamerası, numaralı yelek, elle geçiş tuşları, tur ve derece. Çekirdek: kosu.js. sayfa.js kurar: window.SayimKosuKur(api).
 * Görüntü yalnız bellekte işlenir. Yüz tanıma yoktur. Süren koşu (başlangıç anı, geçiş süreleri, yelek numaraları) sayfa yenilense de kaybolmasın diye yalnız bu cihazda
 * tutulur; koşu kapatılınca silinir. Grup testinde dereceler onay ekranına verilir (plan.bitti).
 */
(function () {
  'use strict';
  const K = window.SayimKosu, N = window.SayimYelek, Z = window.SayimCizim, EN_COK_KISI = 4, OKUMA_BOY = 160;
  window.SayimKosuKur = function (api) {
    const { $, el, form, konus, ton, ortam } = api;
    const kok = $('[data-ks-kosu]'), video = $('video', kok), tuval = $('canvas', kok), cx = tuval.getContext('2d'), goruntu = $('[data-kosu-goruntu]');
    const D = Object.fromEntries(['basla', 'gecti', 'kamera', 'bitir', 'kapat', 'kopyala', 'excel', 'saat', 'ipucu', 'cizgi', 'ozet', 'sonuc', 'gecisler', 'baslik', 'onay', 'tuslar', 'tus-liste', 'bos'].map((a) => [a, $(`[data-kosu-${a}]`, kok)]));
    const kirp = document.createElement('canvas'), kcx = kirp.getContext('2d', { willReadFrequently: true });
    let nesil = 0, akis = null, model = null, takip = null, bas = 0, durdu = null, tur = 1, kilit = null, saatZ = 0, adres = null, asama = 'kapali', geriZ = 0;
    /** plan: grup testinde { anahtar, ad, tur, kisiler: [{ no, ad }], bitti(sonuclar), vazgec() }; serbest ölçümde null. */
    let plan = null, planBekle = false;
    const numaralar = () => (plan ? plan.kisiler.map((k) => k.no) : [...(K.numaraListesi(alan('kosuListe').value) || [])].sort((a, b) => a - b).slice(0, 80));
    const adi = (no) => plan?.kisiler.find((k) => k.no === no)?.ad || '';
    const asamaYap = (a) => { asama = a; kok.dataset.asama = a; };
    const ipucu = (m) => { if (D.ipucu.textContent !== m) D.ipucu.textContent = m; };
    const alan = (ad) => form.querySelector(`input[name="${ad}"]`);
    const an = () => (durdu ?? (Date.now() - bas) / 1000);
    const cizgi = () => ({ yon: form.querySelector('input[name="cizgi"]:checked').value, yer: Number(D.cizgi.value) / 100 });

    function sakla() { if (asama !== 'kosu' && asama !== 'bitti') return; ortam.yaz('kosu', { bas, durdu, tur, gecisler: takip.gecisler, plan: plan?.anahtar || null }); }
    function kilitAl() { const n = nesil; if (!kilit && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then((k) => { if (n === nesil && !kilit) { kilit = k; k.addEventListener?.('release', () => { if (kilit === k) kilit = null; }); } else k.release().catch(() => {}); }, () => {}); }
    function yeniTakip(gecisler = []) {
      tur = Math.max(1, Math.min(60, Math.round(Number(plan ? plan.tur : alan('kosuTur').value) || 1)));
      takip = new K.KosuTakip({ cizgi: cizgi(), liste: plan ? new Set(numaralar()) : K.numaraListesi(alan('kosuListe').value), en: (video.videoWidth || 16) / (video.videoHeight || 9) });
      takip.gecisler = gecisler; takip._id = Math.max(0, ...gecisler.map((g) => g.id));
    }

    /** Kişinin göğsündeki numara; listede yoksa ya da emin değilse null. */
    function yelekOku(g, W, H) {
      const h = OKUMA_BOY, w = Math.max(24, Math.min(320, Math.round(g.w * W / (g.h * H) * h))); kirp.width = w; kirp.height = h;
      kcx.drawImage(video, g.x * W, g.y * H, g.w * W, g.h * H, 0, 0, w, h); return N.numaraOku(K.griYap(kcx.getImageData(0, 0, w, h).data), w, h, takip.liste);
    }
    /** Bir kare: pozlar, yelek numaraları, çizgi geçişi. t: koşu zamanı (sn) ya da null (koşu başlamadı: yalnız önizleme). */
    function kare(ms, t) {
      const W = video.videoWidth, H = video.videoHeight; if (!W || !model) return;
      if (tuval.width !== W || tuval.height !== H) { tuval.width = W; tuval.height = H; }
      const kisiler = ((model.detectForVideo(video, ms) || {}).landmarks || []).map((lm) => ({ lm, numara: null, g: K.govdeKutusu(lm) }));
      const okunur = kisiler.filter((k) => k.g && k.g.h * H >= 40 && k.g.w * W >= 16), q = takip && okunur[takip.okunacak(okunur)]; if (q) { q.okundu = true; q.numara = yelekOku(q.g, W, H); }
      if (t != null) {
        takip.cizgi = cizgi();
        const once = takip.gecisler.map((g) => g.no).join();
        const yeni = takip.kare(kisiler, t);
        if (yeni.length) ton(1040, 0.15);
        for (const g of takip.gecisler) if (g.no != null && !g.soylendi && !g.elle) { g.soylendi = true; konus(`${g.no} numara`); } // numara kesinleşince
        if (yeni.length || once !== takip.gecisler.map((g) => g.no).join()) { yaz(); sakla(); }
      }
      ciz(kisiler, W, H);
      return kisiler;
    }
    function ciz(kisiler, W, H) {
      const c = cizgi(), ayna = goruntu.dataset.ayna === '1'; cx.clearRect(0, 0, W, H);
      cx.strokeStyle = '#ff5a4d'; cx.lineWidth = Math.max(3, W / 240); cx.beginPath();
      if (c.yon === 'yatay') { cx.moveTo(0, c.yer * H); cx.lineTo(W, c.yer * H); } else { cx.moveTo(c.yer * W, 0); cx.lineTo(c.yer * W, H); } cx.stroke();
      cx.font = `800 ${Math.round(Math.max(18, H / 22))}px -apple-system, system-ui, sans-serif`; cx.textAlign = 'center';
      for (const k of kisiler) {
        if (!k.g) continue; const z = takip && takip.izler.find((i) => i.gecis || i.oy.size ? Math.abs(i.m.x / takip.en - (k.g.x + k.g.w / 2)) < 0.03 : false);
        const no = z ? takip._karar(z) : null, m = no != null ? String(no) : k.numara ? k.numara.no + '?' : '';
        cx.strokeStyle = no != null ? '#3be282' : '#ffb11a'; cx.strokeRect(k.g.x * W, k.g.y * H, k.g.w * W, k.g.h * H);
        if (m) { cx.save(); cx.translate((k.g.x + k.g.w / 2) * W, k.g.y * H - 8); if (ayna) cx.scale(-1, 1); cx.lineWidth = 6; cx.strokeStyle = '#000'; cx.strokeText(m, 0, 0); cx.fillStyle = '#fff'; cx.fillText(m, 0, 0); cx.restore(); cx.lineWidth = Math.max(3, W / 240); }
      }
    }

    // ── Sonuç ve geçiş listesi ──
    /** Tur sayılacak en kısa ara: kısa koşuda ve testte aynı kişinin ikinci okuması tur sanılmasın. */
    const sonuc = () => K.kosuSonucu(takip.gecisler, tur);
    function yaz() {
      const s = sonuc(), T = K.turDenetimi(takip.gecisler, tur, 15, numaralar()), biten = s.kisiler.filter((k) => k.bitti).length, toplam = numaralar().length;
      D.ozet.textContent = takip.gecisler.length ? (toplam ? `${toplam} kişiden ${biten} kişi bitirdi.` : `${biten} kişi bitirdi.`) + (s.belirsiz.length ? ` ${s.belirsiz.length} geçişin numarası okunamadı.` : '') : toplam ? `${toplam} kişi koşacak${tur > 1 ? `, ${tur} tur` : ''}.` : 'Henüz geçiş yok.';
      let sira = 0;
      D.sonuc.replaceChildren(...s.kisiler.map((k) => {
        const li = el('li'), a = adi(k.no); li.append(el('span', k.bitti ? `${++sira}.` : '–'), el('b', a ? `${k.no} ${a}` : `${k.no} numara`), el('b', k.bitti ? K.sureYaz(k.sure) : `${k.turlar.length}/${tur} tur`));
        if (tur > 1) li.append(el('small', 'Turlar: ' + k.turlar.map((t, i) => K.sureYaz(t - (i ? k.turlar[i - 1] : 0))).join(', ')));
        for (const x of T.supheli.get(k.no) || []) { const u = el('small', x.tip === 'kisa' ? `${x.tur}. tur çok kısa: kestirme ya da yanlış okunmuş numara olabilir` : `${x.tur}. tur çok uzun: bir geçişi kaçmış olabilir`); u.dataset.supheli = x.tip; li.append(u); }
        return li;
      }));
      D.sonuc.closest('section').hidden = !s.kisiler.length; D.gecisler.closest('section').hidden = !takip.gecisler.length; D.bos.hidden = !!(s.kisiler.length || takip.gecisler.length);
      D.kopyala.hidden = D.excel.hidden = !s.kisiler.length || !!plan;
      tusYaz(s); api.tahtaYay();
      // Elle yazılan alan, yeni geçiş gelince silinmesin: satırlar yerinde güncellenir.
      const var_ = new Map([...D.gecisler.children].map((l) => [Number(l.dataset.id), l]));
      for (const g of takip.gecisler) {
        let li = var_.get(g.id);
        if (!li) {
          li = el('li'); li.dataset.id = g.id; const i = el('input'), b = el('button', 'Sil');
          i.type = 'number'; i.min = '1'; i.max = '9999'; i.inputMode = 'numeric'; i.placeholder = 'Numara'; i.setAttribute('aria-label', `${K.sureYaz(g.t)} geçişinin yelek numarası`);
          i.addEventListener('change', () => { const n = Number(i.value); g.no = i.value !== '' && Number.isInteger(n) && n > 0 && n <= 9999 ? n : null; g.elle = true; yaz(); sakla(); });
          b.type = 'button'; b.setAttribute('aria-label', `${K.sureYaz(g.t)} geçişini sil`); b.addEventListener('click', () => { takip.gecisler = takip.gecisler.filter((x) => x !== g); yaz(); sakla(); });
          const o = el('div', null); o.className = 'ks-oneriler'; o.hidden = true;
          li.append(el('span', K.sureYaz(g.t)), i, o, b); D.gecisler.prepend(li);
        }
        var_.delete(g.id);
        const i = $('input', li), o = $('.ks-oneriler', li), n = (g.no == null && T.adaylar.get(g.id)) || []; if (document.activeElement !== i) i.value = g.no ?? '';
        o.hidden = !n.length; if (o.dataset.liste !== n.join()) { o.dataset.liste = n.join(); o.replaceChildren(...n.map((no) => { const d = el('button', n.length > 1 ? `${no}?` : `${no} olabilir`); d.type = 'button'; d.dataset.oneri = String(no); d.setAttribute('aria-label', `${K.sureYaz(g.t)} geçişine ${no} numarayı yaz`); d.addEventListener('click', () => { g.no = no; g.elle = true; yaz(); sakla(); }); return d; })); }
        li.toggleAttribute('data-belirsiz', g.no == null); li.title = s.yinelenen.has(g.id) ? 'Aynı numara az önce geçti; tur sayılmadı' : '';
      }
      for (const l of var_.values()) l.remove();
    }
    /** Elle geçiş tuşları: kamera kaçırırsa hakem numaraya dokunur. Az önce numarası okunamayan geçiş varsa onun anı kullanılır. */
    function tusYaz(s) {
      const l = numaralar(), kap = D['tus-liste']; D.tuslar.hidden = !l.length || !['kosu', 'geri'].includes(asama); if (D.tuslar.hidden) return;
      if (kap.dataset.liste !== l.join()) { kap.dataset.liste = l.join(); kap.replaceChildren(...l.map((n) => { const b = el('button', String(n)); b.type = 'button'; b.dataset.no = n; b.append(el('small', '')); b.addEventListener('click', () => tusBas(n)); return b; })); }
      for (const b of kap.children) { const k = s.kisiler.find((x) => x.no === Number(b.dataset.no)); b.disabled = asama !== 'kosu'; b.dataset.bitti = k?.bitti ? '1' : '0'; b.lastChild.textContent = k?.bitti ? K.sureYaz(k.sure, 0) : k && tur > 1 ? `${k.turlar.length}/${tur} tur` : adi(Number(b.dataset.no)).split(' ').at(-1); }
    }
    function tusBas(no) {
      if (asama !== 'kosu') return; const k = sonuc().kisiler.find((x) => x.no === no); if (k?.bitti) { ipucu(`${no} numara zaten bitirdi. Yanlışsa aşağıdan silin.`); return; }
      const t = an(), g = takip.gecisler.filter((x) => x.no == null && t - x.t < 8).sort((a, b) => a.t - b.t)[0];
      if (g) { g.no = no; g.elle = true; } else takip.elleEkle(t, no); ton(1040, 0.15); ipucu(`${no} numara: ${K.sureYaz(g ? g.t : t)}`); yaz(); sakla();
    }
    async function kopyala() {
      const s = K.kosuSonucu(takip.gecisler, tur); let i = 0;
      const m = [`Koşu ölçümü (${new Date().toLocaleDateString('tr-TR')}, ${tur} tur)`, ...s.kisiler.map((k) => (k.bitti ? `${++i}. ${k.no} numara: ${K.sureYaz(k.sure)}` : `${k.no} numara: bitirmedi (${k.turlar.length}/${tur} tur)`)), ...(s.belirsiz.length ? [`Numarası okunamayan geçiş: ${s.belirsiz.map((g) => K.sureYaz(g.t)).join(', ')}`] : [])].join('\n');
      try { await navigator.clipboard.writeText(m); ipucu('Sonuçlar kopyalandı.'); } catch { ipucu(m); }
    }

    /** Türkçe Excel'in doğrudan açtığı biçim: noktalı virgül, ondalık virgül, UTF-8 BOM. */
    function excel() {
      const s = K.kosuSonucu(takip.gecisler, tur); let i = 0;
      const satir = [['Sıra', 'Numara', 'Derece', 'Saniye', 'Tur', ...Array.from({ length: tur }, (_, n) => `${n + 1}. tur`)],
        ...s.kisiler.map((k) => [k.bitti ? ++i : '', k.no, k.bitti ? K.sureYaz(k.sure) : 'Bitirmedi', k.bitti ? k.sure.toFixed(1).replace('.', ',') : '', `${Math.min(k.turlar.length, tur)} / ${tur}`, ...k.turlar.slice(0, tur).map((t, n) => K.sureYaz(t - (n ? k.turlar[n - 1] : 0)))])];
      const g = new Date(), ad = `kosu-sonuclari-${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, '0')}-${String(g.getDate()).padStart(2, '0')}.csv`; ortam.dosyaVer(new File(['\ufeff' + satir.map((r) => r.join(';')).join('\r\n')], ad, { type: 'text/csv;charset=utf-8' }));
    }
    function yelekYazdir() {
      const l = K.numaraListesi(alan('kosuListe').value);
      if (!l) { api.hataGoster('Önce "Koşan numaralar" alanına yazdırılacak numaraları girin (ör. 1-20).'); alan('kosuListe').focus(); return; }
      if (l.size > 200) { api.hataGoster('Bir seferde en çok 200 numara yazdırılır.'); return; }
      api.hataGoster('');
      numaraYazdir([...l]);
    }
    function numaraYazdir(l) { ortam.yazdir(...l.sort((a, b) => a - b).map((n) => { const p = el('p', String(n)); p.dataset.hane = String(n).length; return p; })); }

    // ── Kamera ──
    function kameraKapat() {
      if (akis) for (const t of akis.getTracks()) t.stop(); akis = null; video.srcObject = null;
      if (adres) { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(adres); adres = null; }
      if (model) { try { model.close(); } catch { /* yok */ } model = null; }
      cx.clearRect(0, 0, tuval.width, tuval.height);
    }
    async function kameraAc() {
      const n = ++nesil; kameraKapat(); D.kamera.hidden = true; ipucu('Kamera açılıyor…');
      let a = null, m = null;
      try {
        await api.hazirla();
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Bu tarayıcı kamera erişimi vermiyor.');
        const kisit = api.kameraKisit('environment', true);
        a = await navigator.mediaDevices.getUserMedia({ audio: false, video: kisit }); api.aygitlariYaz();
        m = await api.yeniIsaretleyici(EN_COK_KISI);
        if (n !== nesil || document.visibilityState === 'hidden') throw null;
        akis = a; model = m; video.srcObject = a; a.getVideoTracks()[0]?.addEventListener('ended', () => { if (akis === a) koptu('Kamera bağlantısı kesildi.'); });
        await video.play().catch(() => {});
        goruntu.dataset.ayna = '0'; dongu(n);
        ipucu(asama === 'kosu' ? 'Koşu sürüyor; kamera bitişi izliyor.' : 'Kırmızı çizgiyi bitişe getirin, sonra koşuyu başlatın.');
      } catch (e) {
        if (a) for (const t of a.getTracks()) t.stop(); if (m) { try { m.close(); } catch { /* yok */ } }
        if (n === nesil && e !== null) koptu(api.kameraHatasi(e)); else if (n === nesil) koptu('Kamera kapalı.');
      }
    }
    function koptu(m) { kameraKapat(); D.kamera.hidden = false; ipucu(m + (asama === 'kosu' ? ' Süre işliyor; geçenleri elle ekleyebilirsiniz.' : '')); }
    function dongu(n) {
      const adim = () => {
        if (n !== nesil || !akis) return;
        try { if (video.readyState >= 2) kare(performance.now(), asama === 'kosu' ? an() : null); } catch (e) { console.warn('Koşu: kare işlenemedi', e); }
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(adim); else requestAnimationFrame(adim);
      };
      adim();
    }

    // ── Akış ──
    const dugmeler = () => {
      const k = asama === 'kosu', h = asama === 'hazir';
      D.basla.hidden = !h; D.gecti.hidden = !k; D.bitir.hidden = !k; D.kapat.hidden = k; D.cizgi.disabled = asama === 'video';
      D.onay.hidden = !(plan && asama === 'bitti'); D.onay.textContent = 'Dereceleri onaya al'; D.kapat.textContent = { hazir: 'Geri', geri: 'Vazgeç' }[asama] || 'Kapat';
    };
    function saat() { clearInterval(saatZ); const f = () => { Z.led(D.saat, K.sureYaz(asama === 'hazir' || asama === 'geri' ? 0 : an()), 0); }; f(); if (asama === 'kosu') saatZ = setInterval(f, 100); }
    function goster(a) { D.baslik.textContent = plan ? plan.ad : 'Koşu'; asamaYap(a); api.goster('kosu'); dugmeler(); saat(); yaz(); }
    function ac(yeniPlan = null) {
      api.hataGoster(''); api.sesHazirla(); plan = yeniPlan; durdu = null; bas = 0; yeniTakip(); D.gecisler.replaceChildren(); D.cizgi.value = cizgi().yon === 'yatay' ? 80 : 50;
      goster('hazir'); kilitAl(); kameraAc();
    }
    /** Koşu bitti, dereceler hakemin onay ekranına. */
    async function onayla() {
      const p = plan, s = sonuc(); if (!p) return;
      if (s.belirsiz.length && !await ortam.sor(`${s.belirsiz.length} geçişin numarası yazılmadı; o dereceler alınmayacak. Devam edilsin mi?`, { evet: 'Devam et' })) return; if (plan !== p) return;
      kapatIc(); p.bitti(s.kisiler.filter((k) => k.bitti).map((k) => ({ no: k.no, sure: k.sure, turlar: k.turlar })));
    }
    function basla() {
      if (asama !== 'hazir') return; api.sesHazirla(); asamaYap('geri'); dugmeler();
      let k = 3; const n = nesil;
      const adim = () => {
        if (n !== nesil) { asamaYap('hazir'); dugmeler(); return; }
        if (k > 0) { ipucu(`${k}…`); ton(520, 0.15); k--; geriZ = setTimeout(adim, 1000); return; }
        yeniTakip(); bas = Date.now(); durdu = null; ton(1200, 0.6); konus('Başla'); asamaYap('kosu'); dugmeler(); saat(); yaz(); sakla(); ipucu('Koşu sürüyor; kamera bitişi izliyor.');
      };
      konus('Dikkat'); adim();
    }
    async function bitir() {
      if (asama !== 'kosu') return; const t = an(); if (!await ortam.sor('Koşu bitirilsin mi? Süre durur.', { evet: 'Bitir' }) || asama !== 'kosu') return; // soru açıkken geçen olursa yazılır
      durdu = Math.max(t, ...takip.gecisler.map((g) => g.t)); asamaYap('bitti'); nesil++; kameraKapat(); D.kamera.hidden = true; dugmeler(); saat(); yaz(); sakla(); ipucu('Koşu bitti. Numaraları denetleyin.');
    }
    function kapatIc() {
      clearTimeout(geriZ); clearInterval(saatZ); nesil++; kameraKapat(); if (kilit) { kilit.release().catch(() => {}); kilit = null; }
      ortam.yaz('kosu', null);
      asamaYap('kapali'); plan = null; planBekle = false; D.gecisler.replaceChildren(); api.tahtaYay();
    }
    /** Geri sayım sürerken vazgeçilir: süre başlamaz, hazırlığa dönülür. */
    function geriVazgec() { clearTimeout(geriZ); asamaYap('hazir'); dugmeler(); saat(); yaz(); ipucu('Kırmızı çizgiyi bitişe getirin, sonra koşuyu başlatın.'); }
    async function kapat() {
      if (asama === 'geri') { geriVazgec(); return; }
      if (asama === 'bitti' && takip.gecisler.length && !await ortam.sor('Sonuçlar silinip kapatılsın mı?', { evet: 'Sil ve kapat', sil: true })) return;
      const p = plan; kapatIc(); if (p) p.vazgec(); else api.git('serbest', { degistir: true });
    }
    /** Bitiş çizgisi videosu: süre videonun başından ölçülür. */
    async function videodan(dosya, yeniPlan = null) {
      api.hataGoster(''); plan = yeniPlan; yeniTakip(); D.gecisler.replaceChildren(); durdu = 0; bas = 0; D.cizgi.value = cizgi().yon === 'yatay' ? 80 : 50; goster('video'); kilitAl(); const n = ++nesil; ipucu('Video açılıyor…');
      try {
        await api.hazirla(); model = await api.yeniIsaretleyici(EN_COK_KISI); if (n !== nesil) return;
        adres = URL.createObjectURL(dosya); const y = api.videoOlay(video, 'loadeddata', 20000); video.src = adres; video.load(); video.play().then(() => video.pause(), () => {}); await y; video.pause();
        if (!Number.isFinite(video.duration) || !video.videoWidth) throw new Error('video');
        yeniTakip(); takip.ilk = 0; goruntu.dataset.ayna = '0'; const son = Math.floor(video.duration * 15); let atlanan = 0;
        for (let i = 0; i < son; i++) {
          const t = i / 15, geldi = await api.gitAn(t, video); if (n !== nesil) return; if (!geldi) { if (++atlanan > 20) throw new Error('video'); continue; }
          durdu = t; kare(Math.round(t * 1000) + 1, t); Z.led(D.saat, K.sureYaz(t), 0); ipucu(`Video işleniyor: %${Math.round(i / son * 100)}`);
        }
        ipucu('Video bitti. Süreler videonun başından ölçüldü.');
      } catch (e) { if (n !== nesil) return; console.warn('Koşu videosu', e); ipucu('Bu video okunamadı. Telefonun kendi kamerasıyla çekilmiş bir video seçin.'); }
      nesil++; kameraKapat(); asamaYap('bitti'); dugmeler(); yaz();
    }

    const dosyaG = $('[data-ks-kosu-dosya]');
    $('[data-ks-kosu-ac]').addEventListener('click', () => ac());
    $('[data-ks-kosu-video]').addEventListener('click', () => { dosyaG.plan = null; dosyaG.click(); });
    dosyaG.addEventListener('change', () => { const f = dosyaG.files && dosyaG.files[0], p = dosyaG.plan || null; dosyaG.value = ''; if (f) videodan(f, p); });
    D.basla.addEventListener('click', basla); D.bitir.addEventListener('click', bitir); D.kapat.addEventListener('click', kapat); D.kamera.addEventListener('click', kameraAc); D.kopyala.addEventListener('click', kopyala); D.excel.addEventListener('click', excel);
    if (ortam.yazdirilir) $('[data-ks-yelek-yazdir]').addEventListener('click', yelekYazdir); else $('[data-ks-yelek-yazdir]').remove(); D.onay.addEventListener('click', onayla);
    D.gecti.addEventListener('click', () => { takip.elleEkle(an()); ton(1040, 0.15); yaz(); sakla(); });
    // Sayfa gizlenince kamera kapanır, süre işlemeye devam eder; dönüşte kamera kendiliğinden açılır.
    document.addEventListener('visibilitychange', () => {
      if (asama === 'geri' && document.visibilityState === 'hidden') geriVazgec();
      if (asama !== 'kosu' && asama !== 'hazir') return;
      if (document.visibilityState === 'hidden') { nesil++; kameraKapat(); } else { kilitAl(); kameraAc(); }
    });
    addEventListener('pagehide', () => { nesil++; kameraKapat(); });

    // Yarıda kalan koşu (sayfa yenilendi / uygulama kapandı): süre ve geçişler geri gelir.
    try {
      const e = ortam.oku('kosu');
      if (e && Array.isArray(e.gecisler) && e.bas > 0 && Date.now() - e.bas < 6 * 3600e3) {
        yeniTakip(e.gecisler); tur = e.tur || 1; if (!e.plan) alan('kosuTur').value = tur; else planBekle = e.plan; bas = e.bas; durdu = e.durdu ?? null;
        setTimeout(() => { goster(durdu == null ? 'kosu' : 'bitti'); if (durdu == null) { kilitAl(); kameraAc(); } else ipucu('Son koşunun sonuçları.'); }, 0);
      } else if (e) ortam.yaz('kosu', null);
    } catch { /* yok */ }
    return {
      surer: () => asama !== 'kapali', ac, numaraYazdir,
      /** Geri hareketi: hazırlık kapanır, geri sayımdan vazgeçilir; süren ya da biten koşu silinmez. */
      geri() { if (asama === 'hazir' || asama === 'geri') kapat(); else ipucu(asama === 'kosu' ? 'Koşu sürüyor. Bitirmek için "Bitir"e dokunun.' : asama === 'bitti' && plan ? 'Dereceleri onaya alın ya da "Kapat"a dokunun.' : 'Çıkmak için "Kapat"a dokunun.'); }, videoSec(p) { dosyaG.plan = p; dosyaG.click(); },
      /** Sayfa yenilendikten sonra süren test koşusuna adlar ve onay yolu geri bağlanır. */
      planBekler: () => planBekle, planVer(p) { if (!planBekle || p.anahtar !== planBekle) return; plan = p; planBekle = false; takip.liste = new Set(numaralar()); goster(asama); },
      tahta() {
        if (asama === 'kapali') return null; const s = sonuc();
        return { baslik: plan ? plan.ad : 'Koşu', alt: D.ozet.textContent, bas: ['kosu', 'bitti'].includes(asama) && bas ? bas : null, durdu: durdu != null && bas ? bas + durdu * 1000 : null, sure: 0, seritler: s.kisiler.slice(0, 10).map((k) => ({ no: k.no, ad: adi(k.no) || `${k.no} numara`, metin: k.bitti ? ' ' : `${k.turlar.length}/${tur} tur`, deger: k.bitti ? K.sureYaz(k.sure) : '' })) };
      },
    };
  };
})();
