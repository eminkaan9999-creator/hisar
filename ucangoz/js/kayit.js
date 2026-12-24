/* HİSAR UÇAN GÖZ — kayıt: uçuşun hafızası, video, fotoğraf ve uçuşu yeniden izleme
   UG.iz       son uçuşun hafızası: saniyede 30 örnek (çubuk, gaz, hız, irtifa, olaylar), konum ve yöneliş her fizik adımında; son 10 dakika
               {n, ilk, son, sure, hiz[] cm/sn, irt[] cm, bay[], olay [{i, tur, o}], oku(örnek, çıktı)}   örnek k → dizide k % N
   UG.kayit    {destek, kayitta, basla(), durdur(), foto(), kareAl(uzunKenar) → tuval, paylas(dosya, baslik), goster({dosya, baslik, not})}
   UG.tekrar   {ac(), kapat(), acik, kamera('pilot' | 'takip' | 'yer' | 'ust' | 'serbest', üstten bakışın yüksekliği 1 = 34 m), git(oran 0..1)}   uçuşu yeniden gösterir; uçuşun durumuna dokunmaz */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, M = UG.models, DEG = Math.PI / 180;
  const $ = (id) => document.getElementById(id);
  let game = null;

  /* ---------------- uçuşun hafızası ---------------- */
  const HZ = 30, N = HZ * 600;                                  // fizik 120 Hz: bir örnekte dört ara yer
  const KAZA = 1, TERMAL = 2, KESIK = 4, SABIT = 8, YERDE = 16;  // örnek bayrakları; KESIK: bir öncekinden buraya ışınlandı
  const iz = (UG.iz = {
    HZ, N, n: 0, olay: [],
    get ilk() { return Math.max(0, iz.n - N); },
    get son() { return Math.max(0, iz.n - 1); },
    get sure() { return (iz.son - iz.ilk) / HZ; },
  });
  let yazar = false, ara = 0, bekle = 0, sira = 0, bulunan = [], yerde = true, carpT = 0, sonHiz = 0;
  const sonYer = new THREE.Vector3();

  function sifirla() {
    if (!iz.p) {                                                // 94 bayt × 18 000 örnek ≈ 1,7 MB, bir kez ayrılır
      iz.p = new Float32Array(N * 12); iz.q = new Int16Array(N * 16); iz.c = new Int8Array(N * 4);
      iz.hiz = new Uint16Array(N); iz.irt = new Uint16Array(N);   // cm/sn, cm
      iz.gaz = new Uint8Array(N); iz.dev = new Uint8Array(N); iz.yak = new Uint8Array(N); iz.kam = new Int8Array(N); iz.bay = new Uint8Array(N); iz.has = new Uint8Array(N);
    }
    if (game.movers.length && !iz.har) iz.har = new Float32Array(N * 4);   // konvoydaki araçların yoldaki yeri
    iz.n = 0; iz.olay = []; yazar = true;
    ara = bekle = sira = 0; bulunan = []; yerde = true; carpT = -99;
  }
  const olay = (tur, o) => { iz.olay.push({ i: iz.n, tur, o }); if (iz.olay.length > 900) iz.olay = iz.olay.filter((o) => o.i >= iz.ilk); };

  function yer(k, a) {                                           // k. örneğin a. ara yeri (ve sonrası: yarım kalırsa sonuncusunda durur)
    const d = game.drone, P = iz.p, Q = iz.q, q = d.quat, x = Math.round(q.x * 32767), y = Math.round(q.y * 32767), z = Math.round(q.z * 32767), w = Math.round(q.w * 32767);
    for (; a < 4; a++) {
      let j = (k * 4 + a) * 3;
      P[j] = d.pos.x; P[j + 1] = d.pos.y; P[j + 2] = d.pos.z;
      j = (k * 4 + a) * 4;
      Q[j] = x; Q[j + 1] = y; Q[j + 2] = z; Q[j + 3] = w;
    }
  }
  function ornek(bay) {
    const g = game, d = g.drone, k = iz.n % N, q = k * 4, i = g.inp || d.rates, H = d.hasarDurum;
    yer(k, 0);
    iz.c[q] = (i.thr || 0) * 127; iz.c[q + 1] = (i.yaw || 0) * 127; iz.c[q + 2] = (i.pitch || 0) * 127; iz.c[q + 3] = (i.roll || 0) * 127;
    iz.hiz[k] = Math.min(65535, d.vel.length() * 100); iz.irt[k] = U.clamp((g.env.agl - d.rest) * 100, 0, 65535);
    iz.gaz[k] = d.thrust * 255; iz.dev[k] = Math.min(255, d.tel.rpm / 200); iz.yak[k] = Math.min(255, g.zoom * 40); iz.kam[k] = U.clamp(Math.round(g.gimA), -127, 127);
    iz.has[k] = Math.round(H[0] * 3) | (Math.round(H[1] * 3) << 2) | (Math.round(H[2] * 3) << 4) | (Math.round(H[3] * 3) << 6);
    if (iz.har) for (let m = 0; m < 4 && m < g.movers.length; m++) iz.har[q + m] = g.movers[m].move.s;
    iz.bay[k] = bay | (g.thermal ? TERMAL : 0) | (d.sabitKamera != null || d.mode === 'akro' ? SABIT : 0) | (d.landed ? YERDE : 0);
    iz.n++;
  }
  function adim() {                                              // her fizik adımında
    const d = game.drone, v = d.vel.length(), kopuk = iz.n > 0 && d.pos.distanceTo(sonYer) > 0.6 + (v + sonHiz) / 80;
    if (!ara || kopuk) { ornek(kopuk ? KESIK : 0); ara = 0; } else yer((iz.n - 1) % N, ara);
    ara = (ara + 1) & 3; sonYer.copy(d.pos); sonHiz = v;
  }

  // f: örnek sırası (kesirli) → o: {pos, quat, thr, yaw, pitch, roll, hiz m/sn, irt m, gaz 0..1, dev devir/dk, yak, kam derece, bay, has, har[]}
  const yeniCikti = () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), thr: 0, yaw: 0, pitch: 0, roll: 0, hiz: 0, irt: 0, gaz: 0, dev: 0, yak: 1, kam: 0, bay: 0, has: 255, har: [0, 0, 0, 0] });
  iz.oku = (f, o) => {
    const z = iz.son, B = iz.bay, P = iz.p, Q = iz.q;
    f = U.clamp(f, iz.ilk, z);
    const i = Math.floor(f), k1 = i % N, k2 = Math.min(z, i + 1) % N, kes = !!(B[k2] & KESIK);
    // konum ve yöneliş: iki fizik adımının arası düz geçiş; ışınlanmada (KESIK) ara değer yok
    const g = Math.floor(f * 4), a = g & 3, e1 = k1 * 4 + a, e2 = a < 3 ? e1 + 1 : k2 === k1 || kes ? e1 : k2 * 4, u = f * 4 - g, p1 = e1 * 3, p2 = e2 * 3, q1 = e1 * 4, q2 = e2 * 4;
    o.pos.set(P[p1] + (P[p2] - P[p1]) * u, P[p1 + 1] + (P[p2 + 1] - P[p1 + 1]) * u, P[p1 + 2] + (P[p2 + 2] - P[p1 + 2]) * u);
    const w1 = 1 - u, w2 = Q[q1] * Q[q2] + Q[q1 + 1] * Q[q2 + 1] + Q[q1 + 2] * Q[q2 + 2] + Q[q1 + 3] * Q[q2 + 3] < 0 ? -u : u;
    o.quat.set(Q[q1] * w1 + Q[q2] * w2, Q[q1 + 1] * w1 + Q[q2 + 1] * w2, Q[q1 + 2] * w1 + Q[q2 + 2] * w2, Q[q1 + 3] * w1 + Q[q2 + 3] * w2).normalize();
    const t = kes ? 0 : f - i, C = iz.c, L = (A, n, c) => A[k1 * n + c] * (1 - t) + A[k2 * n + c] * t;
    o.thr = L(C, 4, 0) / 127; o.yaw = L(C, 4, 1) / 127; o.pitch = L(C, 4, 2) / 127; o.roll = L(C, 4, 3) / 127;
    o.hiz = L(iz.hiz, 1, 0) / 100; o.irt = L(iz.irt, 1, 0) / 100; o.gaz = L(iz.gaz, 1, 0) / 255; o.dev = L(iz.dev, 1, 0) * 200; o.yak = L(iz.yak, 1, 0) / 40; o.kam = L(iz.kam, 1, 0);
    o.bay = B[k1]; o.has = iz.has[k1];
    if (iz.har) for (let m = 0; m < 4; m++) o.har[m] = L(iz.har, 4, m);
    return o;
  };

  /* ---------------- dosya paylaşma ---------------- */
  const ikiHane = (n) => (n < 10 ? '0' : '') + n;
  const dosyaAdi = (on, uz) => { const t = new Date(); return on + '-' + t.getFullYear() + '-' + ikiHane(t.getMonth() + 1) + '-' + ikiHane(t.getDate()) + '-' + ikiHane(t.getHours()) + ikiHane(t.getMinutes()) + '.' + uz; };
  // telefonda paylaşım penceresi (oradan fotoğraflara da kaydedilir), bilgisayarda indirme. sonuç: 'paylas' | 'indir' | 'iptal'
  async function paylas(dosya, baslik) {
    const fare = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
    try {
      if (!fare && navigator.canShare && navigator.canShare({ files: [dosya] })) { await navigator.share({ files: [dosya], title: baslik || 'HİSAR UÇAN GÖZ' }); return 'paylas'; }
    } catch (e) { if (e && e.name === 'AbortError') return 'iptal'; }
    const u = URL.createObjectURL(dosya), a = document.createElement('a');
    a.href = u; a.download = dosya.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    return 'indir';
  }

  /* ---------------- küçük pencere: video, fotoğraf ya da belge ---------------- */
  let P = null, klip = null, video = null;                      // klip: pencerede duran dosya; video: saklanan son video
  const boyut = (b) => (b > 9.5e6 ? Math.round(b / 1e6) + ' MB' : b > 1e6 ? (b / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
  const dkSn = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ikiHane(s % 60); };
  function pencereKur() {
    P = UG.ui.pencere({ id: 'klip', baslik: 'Video', kapaninca: () => { const v = P.govde.querySelector('video'); v.pause(); if (klip && (klip !== video || klip.saklandi)) birak(klip); klip = null; } });
    P.govde.innerHTML = '<div class="kl-on"><video playsinline controls preload="auto"></video><img alt=""></div><small class="keys kl-not"></small><div class="btns"><button class="btn danger">Sil</button><button class="btn go">Kaydet / Paylaş</button></div>';
    const [sil, pay] = P.govde.querySelectorAll('.btn');
    sil.addEventListener('click', () => {
      const k = klip, at = () => { P.kapat(); if (k && k.dosya) birak(k); };
      if (k === video && !k.saklandi) UG.ui.sor({ baslik: 'Video silinsin mi?', metin: 'Kaydetmediğin video geri gelmez.', evet: 'Sil', tamam: at }); else at();
    });
    pay.addEventListener('click', async () => {
      if (!klip) return;
      const k = klip, r = await paylas(k.dosya, k.baslik);
      if (r !== 'iptal') { k.saklandi = true; if (klip === k) P.govde.querySelector('.kl-not').textContent = r === 'indir' ? 'İndirildi: ' + k.dosya.name : 'Paylaşıldı'; }
    });
  }
  // o: {dosya, baslik, not}   tür dosyadan anlaşılır
  function goster(o) {
    const v = P.govde.querySelector('video'), im = P.govde.querySelector('img'), vid = /^video/.test(o.dosya.type);
    if (klip && klip !== o && klip !== video) birak(klip);
    klip = o; o.url = o.url || URL.createObjectURL(o.dosya);
    P.baslik.textContent = o.baslik;
    v.hidden = !vid; im.hidden = vid;
    if (vid) { v.poster = o.afis || ''; v.src = o.url; } else im.src = o.url;
    P.kok.classList.toggle('kl-uzun', !!o.uzun);
    P.govde.querySelector('.kl-not').textContent = o.not || boyut(o.dosya.size);
    P.ac();
  }
  function birak(o) {                                            // belleği bırak
    if (o.url) URL.revokeObjectURL(o.url);
    const v = P.govde.querySelector('video');
    if (v.src === o.url) { v.removeAttribute('src'); v.load(); }
    P.govde.querySelector('img').removeAttribute('src');
    o.url = null; o.dosya = null;
    if (o === video) { video = null; sonVideo(); }
  }
  const sonVideo = () => { for (const id of ['pVideo', 'rVideo']) if ($(id)) $(id).hidden = !video; };

  /* ---------------- video ---------------- */
  const EN_UZUN = 1280, EN_COK_SN = 300, EN_COK_BAYT = 300e6;
  const TUR = (() => {                                           // iPhone ve çoğu telefon mp4 yazar; ötekiler webm
    try {
      if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return '';
      return ['video/mp4;codecs=avc1.4D4028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.4D4028,opus', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    } catch (e) { return ''; }
  })();
  let K = null;                                                  // süren kayıt: {mr, cv, g, parca[], bayt, sn, once, dur, ses[], …}

  function basla() {
    if (K || !TUR) return false;
    const v = $('view'), s = game.sound, k = Math.min(1, EN_UZUN / Math.max(v.width, v.height)), kat = (n) => Math.max(160, Math.round((n * k) / 16) * 16);
    if (video) birak(video);
    const cv = document.createElement('canvas');
    cv.width = kat(v.width); cv.height = kat(v.height);
    K = { cv, g: cv.getContext('2d', { alpha: false }), parca: [], bayt: 0, sn: 0, once: 0, cizim: 0, kare: 0, dur: false, ses: null, tekrar: T.acik };
    K.g.fillStyle = '#05090b'; K.g.fillRect(0, 0, cv.width, cv.height);
    const akis = cv.captureStream();
    // oyunun sesi: çıkıştan ikinci bir kol alınır, duyulan ses değişmez; kısık dinlense de kayıtta tam duyulur
    try {
      if (s && s.unlock) s.unlock();
      const c = s && s.ctx, a = s && s.master;
      if (c && a && c.state === 'running') {
        const kz = c.createGain(), cmp = c.createDynamicsCompressor(), son = c.createMediaStreamDestination();
        kz.gain.value = a.gain.value > 0.01 ? U.clamp(0.46 / a.gain.value, 1, 3) : 1;
        cmp.threshold.value = -20; cmp.knee.value = 18; cmp.ratio.value = 4;
        a.connect(kz); kz.connect(cmp); cmp.connect(son);
        akis.addTrack(son.stream.getAudioTracks()[0]);
        K.ses = [a, kz, cmp];
      }
    } catch (e) { K.ses = null; }
    try {
      K.akis = akis;
      const mr = (K.mr = new MediaRecorder(akis, { mimeType: TUR, videoBitsPerSecond: Math.round(U.clamp(cv.width * cv.height * 6.5, 1.5e6, 6e6)), audioBitsPerSecond: 128000 }));
      const bu = K;
      mr.ondataavailable = (e) => { if (e.data && e.data.size) { bu.parca.push(e.data); bu.bayt += e.data.size; if (bu.bayt > EN_COK_BAYT) durdur('Kayıt 300 MB sınırına geldi.'); } };
      mr.onstop = () => bitir(bu);
      mr.onerror = () => durdur('Kayıt durdu.');
      mr.start(1000);
    } catch (e) { temizle(K); K = null; game.hud.toast('Bu cihazda video kaydı açılamadı', true, 3); dugme(); return false; }
    dugme();
    return true;
  }
  function temizle(k) {
    if (k.akis) for (const t of k.akis.getTracks()) t.stop();
    if (k.ses) { try { k.ses[0].disconnect(k.ses[1]); k.ses[1].disconnect(); k.ses[2].disconnect(); } catch (e) { /* bağ zaten kopmuş */ } }
    k.cv.width = k.cv.height = 1; k.ses = k.akis = null;
  }
  // neden: kendiliğinden durduysa ekrana yazılacak cümle
  function durdur(neden) {
    const k = K;
    if (!k) return;
    K = null; k.neden = neden || ''; k.bekler = true;
    dugme();
    try { k.mr.stop(); } catch (e) { bitir(k); }
  }
  async function bitir(k) {
    if (K === k) { K = null; dugme(); }                          // tarayıcı kendi durdurduysa
    if (k.bitti) return;
    k.bitti = true;
    const afis = k.cv.toDataURL('image/jpeg', 0.7);
    temizle(k);
    const tur = TUR.split(';')[0];
    let b = new Blob(k.parca, { type: tur });
    k.parca = null;
    if (b.size < 2000) { game.hud.toast('Video oluşturulamadı', true, 3); return; }
    if (tur === 'video/webm') b = await sureYaz(b, k.sn * 1000);
    video = { dosya: new File([b], dosyaAdi('ucus', tur === 'video/mp4' ? 'mp4' : 'webm'), { type: tur }), baslik: 'Video', not: dkSn(k.sn) + '  ·  ' + boyut(b.size) + (k.neden ? '  ·  ' + k.neden : ''), sn: k.sn, afis, yeni: true };
    sonVideo();
    if (ucusta()) game.hud.toast((k.neden ? k.neden + ' ' : '') + 'Duraklatınca izleyebilirsin.', false, 4);   // uçarken pencere açılmaz
    else videoAc();
  }
  const ucusta = () => !T.acik && (game.state === 'fly' || game.state === 'count' || game.state === 'crash');
  function videoAc() { if (video && video.yeni && !(UG.tur && UG.tur.acik)) { video.yeni = false; if (T.acik) oynat(false); goster(video); } }

  // webm dosyasına süreyi yazar (tarayıcı canlı yayın gibi yazdığı için eksik kalır, oynatıcılar ileri saramaz)
  async function sureYaz(b, ms) {
    try {
      const bas = new Uint8Array(await b.slice(0, 4096).arrayBuffer());
      for (let i = 0; i < bas.length - 12; i++) {
        if (bas[i] !== 0x15 || bas[i + 1] !== 0x49 || bas[i + 2] !== 0xa9 || bas[i + 3] !== 0x66) continue;   // Info öğesi
        let n = 1, m = 0x80;
        while (!(bas[i + 4] & m) && n < 8) { n++; m >>= 1; }
        let boy = bas[i + 4] & (m - 1);
        for (let k = 1; k < n; k++) boy = boy * 256 + bas[i + 4 + k];
        const ic = i + 4 + n, son = ic + boy;
        if (son > bas.length) return b;
        for (let k = ic; k < son - 1; k++) if (bas[k] === 0x44 && bas[k + 1] === 0x89) return b;                // süre zaten var
        const ek = new Uint8Array(4 + 8 + 11), dv = new DataView(ek.buffer), y = boy + 11;
        ek.set([0x15, 0x49, 0xa9, 0x66, 0x01], 0);
        for (let k = 0; k < 7; k++) ek[5 + k] = Math.floor(y / Math.pow(256, 6 - k)) & 255;
        ek[12] = 0x44; ek[13] = 0x89; ek[14] = 0x88; dv.setFloat64(15, ms);
        return new Blob([b.slice(0, i), ek, b.slice(ic)], { type: b.type });
      }
    } catch (e) { /* süre yazılamadı: video yine oynar */ }
    return b;
  }

  const duraklat = (on) => {                                     // duraklatılan süre videoya girmez
    if (!K || K.dur === on) return;
    K.dur = on; K.once = 0;
    if (on && K.mr.state === 'recording') K.mr.pause(); else if (!on && K.mr.state === 'paused') K.mr.resume();
  };
  // kayıt düğmeleri: uçuşta ve tekrar izlerken; kayıtta kırmızı ve süreli
  let dSure = '';
  function dugme() {
    dSure = '';
    for (const b of [$('btnKayit'), T.rec]) if (b) { b.classList.toggle('kayitta', !!K); b.setAttribute('aria-label', K ? 'Kaydı durdur' : 'Videoya kaydet'); }
    sureCiz();
  }
  function sureCiz() {
    const t = K ? dkSn(Math.floor(K.sn)) : '';
    if (t === dSure) return;
    dSure = t;
    for (const b of [$('btnKayit'), T.rec]) if (b) b.lastChild.textContent = t;
  }
  function dugmeBas() {
    if (!K) { if (basla() && !T.acik) game.hud.toast('Kayıt başladı', false, 1.4); return; }
    durdur();
    if (T.acik) oynat(false); else UG.ui.pause();                // pencere açılınca drone düşmesin
  }

  // görüntü + pilot ekranı + altyazı → kayıt tuvali (saniyede 30 kare)
  function kareYaz() {
    const t = performance.now(), k = K;
    if (k.once) k.sn += (t - k.once) / 1000;
    k.once = t;
    if (t - k.cizim < 29) return;
    k.cizim = t;
    const v = $('view'), g = k.g, W = k.cv.width, H = k.cv.height, fark = (v.width / v.height) / (W / H);
    const o = (Math.abs(fark - 1) < 0.05 ? Math.max : Math.min)(W / v.width, H / v.height), w = v.width * o, h = v.height * o, x = (W - w) / 2, y = (H - h) / 2;
    if (o * v.width < W - 1 || o * v.height < H - 1) { g.fillStyle = '#05090b'; g.fillRect(0, 0, W, H); }   // telefon döndüyse kırpmadan ortala
    g.drawImage(v, x, y, w, h);
    if (game.thermal && !game.post) { g.globalCompositeOperation = 'color'; g.fillStyle = '#35d36a'; g.fillRect(x, y, w, h); g.globalCompositeOperation = 'source-over'; }   // görüntü işleme kapalıyken termal rengi biçemden gelir
    const s = $('osd');
    if (s && s.width > 1 && !T.acik) {
      if (k.kare++ % 15 === 0) {
        const a = v.getBoundingClientRect(), b = s.getBoundingClientRect(), c = getComputedStyle(s);
        k.osd = b.width > 1 && c.visibility !== 'hidden' && +c.opacity > 0.05 ? { x: (b.left - a.left) / a.width, y: (b.top - a.top) / a.height, w: b.width / a.width, h: b.height / a.height } : null;
      }
      if (k.osd) g.drawImage(s, x + k.osd.x * w, y + k.osd.y * h, k.osd.w * w, k.osd.h * h);
    }
    const al = $('altyazi');
    if (al && al.classList.contains('on') && al.textContent) altyaziYaz(g, al.textContent, W, H);
    sureCiz();
    if (k.sn >= EN_COK_SN) durdur('Kayıt 5 dakikada durdu.');
  }
  let ySon = '', yBol = null, yBoy = 0;                          // son altyazının satırları (her karede yeniden ölçülmez)
  function altyaziYaz(g, metin, W, H) {
    const p = Math.round(Math.max(14, Math.min(W * 0.034, H * 0.052)));
    g.font = '500 ' + p + 'px Barlow, "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (metin !== ySon || p !== yBoy) {
      ySon = metin; yBoy = p; yBol = [''];
      for (const s of metin.split(' ')) { const q = yBol[yBol.length - 1], t = q ? q + ' ' + s : s; if (q && g.measureText(t).width > W * 0.82) yBol.push(s); else yBol[yBol.length - 1] = t; }
    }
    let en = 0;
    for (const s of yBol) en = Math.max(en, g.measureText(s).width);
    const sa = p * 1.36, bh = sa * yBol.length + p * 0.9, y = H - bh - H * 0.05;
    const ex = (W - en) / 2 - p * 0.9, ew = en + p * 1.8, yr = p * 0.5;
    g.fillStyle = 'rgba(5,9,11,0.78)'; g.beginPath(); g.moveTo(ex + yr, y); g.arcTo(ex + ew, y, ex + ew, y + bh, yr); g.arcTo(ex + ew, y + bh, ex, y + bh, yr); g.arcTo(ex, y + bh, ex, y, yr); g.arcTo(ex, y, ex + ew, y, yr); g.fill();
    g.fillStyle = '#e9f5f3';
    yBol.forEach((s, i) => g.fillText(s, W / 2, y + p * 0.45 + sa * (i + 0.5)));
  }

  /* ---------------- fotoğraf ---------------- */
  let kendi = false;                                             // kendi çizdiğimiz kareler videoya girmesin
  // o anki görüntüyü yüksek çözünürlükte bir kez çizer → 2B tuval (gösterge yok)
  function kareAl(uzun) {
    const r = game.renderer, v = $('view'), eski = r.getPixelRatio(), gl = r.getContext(), sinir = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), 4096);
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { alpha: false });
    kendi = true;
    try {
      r.setPixelRatio(Math.min(uzun, sinir) / Math.max(game.W, game.H));
      UG.present(0);
      cv.width = v.width; cv.height = v.height;
      g.drawImage(v, 0, 0);
      if (game.thermal && !game.post) { g.globalCompositeOperation = 'color'; g.fillStyle = '#35d36a'; g.fillRect(0, 0, cv.width, cv.height); }
    } finally { r.setPixelRatio(eski); UG.present(0); kendi = false; }
    return cv;
  }
  function foto() {
    const g = game, st = g.state;
    g.state = 'menu'; g._visuals();                              // sıradaki kapının ışığı gibi yol gösterenler fotoğrafa girmesin
    const cv = kareAl(g.settings.gfx === 'dusuk' ? 1920 : 2560);
    g.state = st; g._visuals();
    cv.toBlob((b) => {
      const not = cv.width + ' × ' + cv.height;
      cv.width = cv.height = 1;
      if (b) goster({ dosya: new File([b], dosyaAdi('ucus', 'jpg'), { type: 'image/jpeg' }), baslik: 'Fotoğraf', not: not + '  ·  ' + boyut(b.size) });
    }, 'image/jpeg', 0.92);
  }

  /* ---------------- uçuşu yeniden izle ---------------- */
  const T = (UG.tekrar = { acik: false, ac, kapat, kamera, git(oran) { f = iz.ilk + oran * (iz.son - iz.ilk); }, get kare() { return f; } });
  const KAM = [['pilot', 'Pilot'], ['takip', 'Takip'], ['yer', 'Yerden'], ['ust', 'Üstten'], ['serbest', 'Serbest']];
  const HIZLAR = [[1, '1×'], [0.5, '½×'], [0.25, '¼×']];
  const O = yeniCikti(), B = yeniCikti(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _yon = new THREE.Vector3(0, 0, -1), _son = new THREE.Vector3(0, 0, -1);
  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion();
  let f = 0, oynar = false, hizi = 0, kam = 'takip', S = null, E = null, serit = null, durak = null, donme = 0, tutuyor = false, hayalet = null, sonHas = -1;
  const el = { a: 0.9, e: 0.35, r: 1, h: 1, bos: 9 };            // elle döndürülen kameranın açıları ve uzaklığı; h: üstten bakışın yüksekliği

  function arayuz() {
    UG.css([
      '#tekrar { position: absolute; inset: 0; z-index: 8; pointer-events: none; --kx: max(10px, var(--sl)); --ky: max(10px, var(--sr)); --ka: max(10px, var(--sb)); }',
      '#app.kumanda #tekrar { left: var(--gl); right: var(--gr); bottom: var(--gb); --kx: 10px; --ky: 10px; --ka: 10px; }',
      '#app.tekrarda .zone { pointer-events: none; } #app.tekrarda .zl { opacity: 0; } #app.tekrarda #altyazi, #app.tekrarda #osd { display: none; }',
      '#app.tekrarda:not(.kumanda) .zone { transform: translateY(-88px) scale(0.56); transform-origin: 100% 100%; } #app.tekrarda:not(.kumanda) #zoneL { transform-origin: 0 100%; }',
      '.tk-yuzey { position: absolute; inset: 0; pointer-events: auto; touch-action: none; }',
      '.tk-ust, .tk-alt { position: absolute; left: 0; right: 0; display: grid; align-items: center; gap: 6px 8px; padding: 8px var(--ky) 8px var(--kx); transition: opacity 0.18s; }',
      '.tk-ust > *, .tk-alt > * { pointer-events: auto; }',
      '.tk-ust { top: 0; padding-top: max(8px, var(--st)); grid-template-columns: auto 1fr auto auto; }',
      '.tk-alt { bottom: 0; padding: 26px var(--ky) var(--ka) var(--kx); grid-template-columns: auto 1fr auto auto; background: linear-gradient(0deg, rgba(5, 9, 11, 0.86), rgba(5, 9, 11, 0.6) 62%, rgba(5, 9, 11, 0)); }',
      '#tekrar.gizli .tk-ust, #tekrar.gizli .tk-alt { opacity: 0; } #tekrar.gizli .tk-ust > *, #tekrar.gizli .tk-alt > * { pointer-events: none; }',
      '#tekrar .ib { width: 44px; height: 44px; background: rgba(5, 9, 11, 0.7); } #tekrar .ib.tx { width: 48px; min-width: 0; padding: 0; font-family: var(--label); font-weight: 700; font-size: 16px; }',
      '#tekrar .oyna { fill: currentColor; } #tekrar .dur, #tekrar .oynar .oyna { display: none; } #tekrar .oynar .dur { display: block; stroke-width: 2.6; }',
      '#tekrar .ib.kayitta, #btnKayit.kayitta { color: #fff; background: var(--red); border-color: var(--red); }',
      '.kysn { display: none; font-family: var(--display); font-weight: 700; font-size: 17px; font-variant-numeric: tabular-nums; text-shadow: none; } .kayitta > .kysn { display: block; } .kayitta > svg { display: none; }',
      '#tekrar .seg { background: rgba(5, 9, 11, 0.7); border-color: rgba(233, 245, 243, 0.2); justify-self: center; width: 100%; max-width: 440px; } #tekrar .seg button { height: 42px; font-size: 13.5px; color: var(--ink); border-color: rgba(233, 245, 243, 0.14); } #tekrar .seg button[aria-pressed="true"] { color: #022623; }',
      '.tk-cizgi { position: relative; height: 44px; min-width: 0; } .tk-cizgi input { position: absolute; left: 0; right: 0; bottom: 0; }',
      '.tk-isaret { position: absolute; left: 12px; right: 12px; top: 3px; height: 13px; } .tk-isaret i { position: absolute; top: 0; width: 3px; height: 11px; margin-left: -1.5px; border-radius: 1.5px; background: var(--turq); } .tk-isaret i.hedef { background: var(--amber); } .tk-isaret i.inis { background: var(--ink); height: 7px; top: 4px; } .tk-isaret i.carpma { background: var(--red); width: 9px; height: 9px; margin-left: -4.5px; top: 1px; border-radius: 50%; }',
      '.tk-sure { font-family: var(--label); font-weight: 600; font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; min-width: 74px; text-align: right; }',
      '.tk-olcu { grid-column: 1 / -1; display: flex; align-items: baseline; gap: 5px 16px; flex-wrap: wrap; font-family: var(--label); font-weight: 600; font-size: 12.5px; color: var(--ink); text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9); font-variant-numeric: tabular-nums; } .tk-olcu b { font-family: var(--display); font-weight: 800; font-size: 23px; line-height: 1; margin-right: 3px; }',
      '.tk-renk { margin-left: auto; display: flex; align-items: center; gap: 6px; } .tk-renk i { width: 64px; height: 5px; border-radius: 3px; background: linear-gradient(90deg, var(--turq), var(--amber) 55%, var(--red)); }',
      '#klip .kl-on { display: grid; place-items: center; border-radius: 12px; overflow: hidden; background: var(--night); } #klip video, #klip img { max-width: 100%; max-height: min(56vh, 520px); display: block; } #klip.kl-uzun img { max-height: min(62vh, 720px); }',
      '@media (max-height: 420px) and (orientation: landscape) { #klip .box { gap: 8px; padding: 10px 16px 12px; } #klip .govde { gap: 8px; } #klip video, #klip img { max-height: calc(100vh - 176px); } }',
      '@media (orientation: portrait) { #app.tekrarda:not(.kumanda) .zone { transform: translateY(-136px) scale(0.56); } .tk-ust { grid-template-columns: 1fr auto auto; } .tk-ust > :first-child { justify-self: start; } .tk-ust > .seg { grid-row: 2; grid-column: 1 / -1; max-width: none; } .tk-alt { grid-template-columns: auto 1fr auto; } .tk-alt > .tk-cizgi { grid-row: 2; grid-column: 1 / -1; } .tk-sure { text-align: left; } }',
    ].join('\n'));
    E = document.createElement('div');
    E.id = 'tekrar'; E.hidden = true;
    const ik = (yol, ad, sinif) => '<button class="ib' + (sinif || '') + '" aria-label="' + ad + '"><svg viewBox="0 0 24 24">' + yol + '</svg><b class="kysn"></b></button>';
    const VID = '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="M15 11l6-3.500v9L15 13z"/>';
    E.innerHTML = '<div class="tk-yuzey"></div><div class="tk-ust">' + ik('<path d="M15 5l-7 7 7 7"/>', 'Geri dön') + '<div class="seg" role="group" aria-label="Kamera"></div>' +
      ik('<path d="M4 8h3l1.500-2.500h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.300"/>', 'Fotoğraf çek') + ik(VID, 'Videoya kaydet') + '</div>' +
      '<div class="tk-alt"><div class="tk-olcu"><span><b></b>km/sa</span><span><b></b>m</span><span class="tk-renk">yavaş<i></i>hızlı</span></div>' +
      ik('<path class="oyna" d="M8 5l11 7-11 7z"/><path class="dur" d="M9 5v14M15 5v14"/>', 'Oynat ya da duraklat') +
      '<div class="tk-cizgi"><div class="tk-isaret"></div><input type="range" min="0" max="1" step="any" value="0" aria-label="Uçuşta ileri geri git"></div><span class="tk-sure"></span><button class="ib tx" aria-label="Oynatma hızı"></button></div>';
    $('app').appendChild(E);
    const q = (s) => E.querySelector(s), d = E.querySelectorAll('.ib'), seg = q('.seg');
    Object.assign(T, { rec: d[2], oynD: d[3], hizD: d[4], cizgi: q('input'), isaret: q('.tk-isaret'), sureY: q('.tk-sure'), olcu: E.querySelectorAll('.tk-olcu b') });
    d[0].addEventListener('click', kapat); d[1].addEventListener('click', () => { oynat(false); foto(); }); d[2].addEventListener('click', dugmeBas);
    d[2].hidden = !TUR;
    d[3].addEventListener('click', () => oynat(!oynar));
    d[4].addEventListener('click', () => { hizi = (hizi + 1) % HIZLAR.length; d[4].textContent = HIZLAR[hizi][1]; });
    d[4].textContent = HIZLAR[0][1];
    for (const [id, ad] of KAM) { const b = document.createElement('button'); b.textContent = ad; b._k = id; b.addEventListener('click', () => kamera(id)); seg.appendChild(b); }
    T.seg = seg;
    const c = T.cizgi;
    c.addEventListener('pointerdown', () => { tutuyor = true; });
    c.addEventListener('input', () => T.git(+c.value));
    const birakti = () => { tutuyor = false; };
    c.addEventListener('pointerup', birakti); c.addEventListener('pointercancel', birakti); c.addEventListener('change', birakti);
    // görüntüye dokunma: sürükle → döndür, iki parmak ya da teker → uzaklaştır, kısa dokunuş → düğmeleri gizle / göster
    const yuz = q('.tk-yuzey'), par = new Map();
    let ara = 0, yol = 0;
    const aralik = () => { const a = Array.from(par.values()); return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
    const yakin = (k) => { if (kam === 'ust') el.h = U.clamp(el.h * k, 0.3, 4); else { if (kam !== 'serbest') kamera('serbest'); el.r = U.clamp(el.r * k, 0.4, 14); } el.bos = 0; };
    yuz.addEventListener('pointerdown', (e) => { par.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (par.size === 1) yol = 0; if (par.size === 2) ara = aralik(); try { yuz.setPointerCapture(e.pointerId); } catch (x) { /* yoksay */ } });
    yuz.addEventListener('pointermove', (e) => {
      const p = par.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY; yol += Math.abs(dx) + Math.abs(dy);
      if (par.size === 2) { const a = aralik(); if (ara > 0 && a > 0) yakin(ara / a); ara = a; return; }
      if (yol < 8) return;
      if (kam !== 'serbest') kamera('serbest');
      el.a -= dx * 0.008; el.e = U.clamp(el.e + dy * 0.006, -0.2, 1.45); el.bos = 0;
    });
    const biter = (e) => { if (!par.delete(e.pointerId)) return; if (!par.size && yol < 8 && e.type === 'pointerup') E.classList.toggle('gizli'); ara = 0; };
    yuz.addEventListener('pointerup', biter); yuz.addEventListener('pointercancel', biter);
    yuz.addEventListener('wheel', (e) => { e.preventDefault(); yakin(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (!T.acik || UG.ui.pencereler.some((p) => p.acik) || !$('confirm').hidden) return;
      if (e.code === 'Escape') { e.stopPropagation(); kapat(); }
      else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) oynat(!oynar); }
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); f = U.clamp(f + (e.code === 'ArrowLeft' ? -HZ : HZ) * 2, iz.ilk, iz.son); }
    }, true);
  }
  function oynat(on) {
    if (on && f >= iz.son - 1) f = iz.ilk;                       // sona gelmişse baştan
    oynar = on;
    T.oynD.classList.toggle('oynar', on);
  }
  function kamera(id, yuk) {
    kam = id; if (yuk) el.h = yuk;
    for (const b of T.seg.children) b.setAttribute('aria-pressed', b._k === id ? 'true' : 'false');
    if (id === 'serbest') { el.a = Math.atan2(-_yon.x, -_yon.z) + 0.6; el.e = 0.3; el.r = 1; el.bos = 9; }
    game.fx.cut = true;
  }

  // havadaki iz: hıza göre renkli kurdele; ekranda en az iki nokta kalın
  const SV = 'attribute vec3 teget; attribute vec3 bilgi; uniform float uPx; varying vec3 vB; varying float vD;\nvoid main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 t = (modelViewMatrix * vec4(teget, 0.0)).xyz; vec3 s = normalize(cross(t, p.xyz) + vec3(1e-6)); p.xyz += s * bilgi.x * max(0.016, -p.z * uPx * 1.35); vB = bilgi; vD = -p.z; gl_Position = projectionMatrix * p; }';
  const SF = 'uniform float uSon; uniform float uPar; varying vec3 vB; varying float vD;\nvoid main() { float y = uSon - vB.z; if (y < 0.0) discard; vec3 c = vB.y < 0.55 ? mix(vec3(0.010, 0.65, 0.56), vec3(1.0, 0.46, 0.063), vB.y / 0.55) : mix(vec3(1.0, 0.46, 0.063), vec3(1.0, 0.102, 0.074), (vB.y - 0.55) / 0.45); float a = (0.42 + 0.5 * exp(-y / 240.0)) * smoothstep(0.5, 2.2, vD) * (1.0 - 0.25 * abs(vB.x)); gl_FragColor = vec4(c * uPar, a);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
  function seritKur() {
    const a = iz.ilk, z = iz.son, ad = Math.max(1, Math.ceil((z - a) / 5000)), P = [], G = [], I = [], X = [];
    let en = 6, n = 0, kop = true;
    for (let i = a; i <= z; i++) en = Math.max(en, iz.hiz[i % N] / 100);
    T.enHiz = en;
    for (let i = a; i <= z; i += ad) {
      const k = (i % N) * 12, o = (Math.min(z, i + ad) % N) * 12, e = (Math.max(a, i - ad) % N) * 12, p = iz.p;
      for (let j = Math.max(a, i - ad + 1); j <= i; j++) if (iz.bay[j % N] & KESIK) kop = true;
      const h = Math.min(1, iz.hiz[i % N] / 100 / en);
      for (const y of [-1, 1]) { P.push(p[k], p[k + 1], p[k + 2]); G.push(p[o] - p[e], p[o + 1] - p[e + 1] + 1e-5, p[o + 2] - p[e + 2]); I.push(y, h, i - a); }
      if (!kop) X.push(n - 2, n - 1, n, n, n - 1, n + 1);
      kop = false; n += 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('teget', new THREE.Float32BufferAttribute(G, 3)); g.setAttribute('bilgi', new THREE.Float32BufferAttribute(I, 3)); g.setIndex(X);
    const m = new THREE.ShaderMaterial({ vertexShader: SV, fragmentShader: SF, uniforms: { uPx: { value: 0.002 }, uSon: { value: 0 }, uPar: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    serit = new THREE.Mesh(g, m);
    serit.frustumCulled = false; serit.renderOrder = 5;
    game.scene.add(serit);
  }

  const vur = { nx: 0, ny: 0, nz: 0, depth: 0, kind: '' };
  // iki nokta arasında arazi ya da yapı var mı
  function kapali(a, b) {
    const w = game.world, x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, n = Math.ceil(Math.hypot(x, y, z) / 1.5);
    if (w.losBlocked(a.x, a.y, a.z, b.x, b.y + 0.2, b.z)) return true;
    for (let i = 1; i < n; i++) if (w.hit(a.x + (x * i) / n, a.y + (y * i) / n, a.z + (z * i) / n, 0.2, vur)) return true;
    return false;
  }
  // yer kameraları: uçuş yolunun yanında, drone'u gören noktalar; görüş kapanınca ya da uzaklaşınca sıradakine geçilir
  function duraklar() {
    const L = [], w = game.world, a = iz.ilk, z = iz.son;
    let s = null, son = -99;
    for (let i = a; i <= z; i += 12) {
      iz.oku(i, B);
      const p = _w.copy(B.pos), uz = s ? Math.hypot(p.x - s.x, p.z - s.z) : 1e9;
      if (s && uz < 24 + B.irt * 0.8 && uz > 2.2 && (i - son < 45 || !kapali(s, p))) continue;
      if (s && i - son < 40 && uz < 90) continue;                 // çok sık geçiş göz yorar
      iz.oku(Math.min(z, i + 50), B); _v.copy(B.pos).sub(p); _v.y = 0;
      if (_v.length() < 1.5) { iz.oku(i, B); const h = 2 * Math.atan2(B.quat.y, B.quat.w); _v.set(-Math.sin(h), 0, -Math.cos(h)); }
      _v.normalize();
      let en = null, puan = -1e9;
      const q = iz.oku(Math.min(z, i + 60), B).pos;
      for (const y of [1, -1]) for (const u of [9, 15, 5]) for (const il of [16, 8, 26]) {
        const c = { i, x: p.x + _v.x * il - _v.z * y * u, z: p.z + _v.z * il + _v.x * y * u, y: 0 }, su = w.suY(c.x, c.z);
        c.y = Math.max(w.heightAt(c.x, c.z) + 1.6, su == null ? -1e9 : su + 1.4);
        let pu = -Math.abs(u - 9) * 0.3 - Math.abs(il - 16) * 0.2;
        if (w.hit(c.x, c.y, c.z, 0.7, vur)) pu -= 60;
        if (w.surfaceBelow(c.x, c.z, 1e9) > c.y) pu -= 60;         // bir çatının altında
        for (const o of game.gates) if (Math.hypot(c.x - o.c.x, c.z - o.c.z) < o.hw + 1.5) pu -= 30;   // kapının içinden bakma
        if (kapali(c, p)) pu -= 40;
        if (kapali(c, q)) pu -= 25;
        if (pu > puan) { puan = pu; en = c; }
      }
      if (puan < -50) en = { i, x: p.x - _v.z * 6, y: p.y + 7, z: p.z + _v.x * 6 };   // kapalı yer: yukarıdan bak
      L.push(en); s = en; son = i;
    }
    return L;
  }

  function isaretler() {
    const top = Math.max(1, iz.son - iz.ilk);
    T.isaret.textContent = '';
    for (const o of iz.olay) {
      if (o.i < iz.ilk || o.tur === 'kalkis') continue;
      const i = document.createElement('i');
      i.className = o.tur; i.style.left = ((o.i - iz.ilk) / top) * 100 + '%';
      T.isaret.appendChild(i);
    }
  }

  function ac() {
    const g = game, d = g.drone, c = g.camera, w = g.world, tr = w.traffic;
    if (T.acik || iz.n < HZ || g.state === 'menu') return;
    S = {
      durum: g.state, mk: g.menuKamera, cp: c.position.clone(), cq: c.quaternion.clone(), cu: c.up.clone(), fov: c.fov, gfov: g.fov, gor: d.model.visible, hay: !!d.model.userData.ghost,
      termal: g.thermal, golge: g.shadow.visible, cam: g.fx.cam, glitch: g.fx.glitch, har: g.movers.map((o) => [o.move.s, o.move.v]), araba: tr ? tr.cars.map((a) => Object.assign({}, a)) : null,
      pen: ['pause', 'result'].filter((id) => !$(id).hidden), zaman: w.time,
    };
    for (const id of S.pen) $(id).hidden = true;
    T.acik = true;
    g.state = 'menu'; g.menuKamera = ilerle;                      // oyun durur; kare başına yalnız bizim işlev çalışır
    g.hud.root.hidden = true; g.app.classList.add('tekrarda');
    g._visuals();
    hayalet = Object.create(d);                                   // ses için: o anki devirle dönen motorlar
    hayalet.vel = new THREE.Vector3(); hayalet.tel = Object.assign({}, d.tel); hayalet.fiz = d.fiz ? Object.assign({}, d.fiz, { w: [0, 0, 0, 0] }) : null;
    f = iz.ilk; sonHas = -1; donme = 0; tutuyor = false; T.cizgi.value = 0;
    seritKur(); durak = duraklar(); isaretler();
    E.hidden = false; E.classList.remove('gizli');
    if (K) T.rec.hidden = true;                                   // uçuşun yarım kalan kaydı sürüyor: tek kayıt olur
    kamera('takip'); oynat(true);
  }

  function kapat() {
    if (!T.acik) return;
    const g = game, d = g.drone, c = g.camera, w = g.world, u = d.model.userData;
    if (K && K.tekrar) durdur();
    T.acik = false; oynar = false;
    g.scene.remove(serit); serit.geometry.dispose(); serit.material.dispose(); serit = null; durak = null;
    g.state = S.durum; g.menuKamera = S.mk;
    if (g.thermal !== S.termal) g.setThermal(S.termal);
    S.har.forEach((h, i) => { g.movers[i].move.s = h[0]; g.movers[i].move.v = h[1]; });
    if (S.araba) w.traffic.cars.forEach((a, i) => { Object.assign(a, S.araba[i]); a.obj.visible = w.traffic.on && a.state !== 'gone'; if (a.state !== 'gone') w._carPlace(a); });
    for (const o of g.objs) if (o.t === 'tag') o.mark.visible = o.done;
    w.time = S.zaman;
    g._moveTargets(0); g._visuals();
    d.sync(0);
    if (u.hasar) for (let i = 0; i < 4; i++) u.hasar(i, d.hasarDurum[i]);
    d.model.scale.setScalar(1); M.ghost(d.model, S.hay); d.model.visible = S.gor; g.shadow.visible = S.golge;
    c.position.copy(S.cp); c.quaternion.copy(S.cq); c.up.copy(S.cu); c.fov = S.fov; g.fov = S.gfov;
    c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
    g.fx.cam = S.cam; g.fx.glitch = S.glitch; g.fx.cut = true;
    g.input.goster(null); g.sound.motor(0, 0, false);
    g.app.classList.remove('tekrarda'); g.hud.root.hidden = false; E.hidden = true;
    T.rec.hidden = !TUR;
    for (const id of S.pen) $(id).hidden = false;
    S = null;
    kendi = true; UG.present(0); kendi = false;                   // pencerenin arkasında uçuşun son karesi dursun
  }

  // tekrar izlerken her karede (menuKamera yerine geçer)
  function ilerle(dt) {
    const g = game, d = g.drone, m = d.model, u = m.userData, c = g.camera, w = g.world;
    if (oynar && !tutuyor) { f += dt * HZ * HIZLAR[hizi][0]; if (f >= iz.son) { f = iz.son; oynat(false); } }
    iz.oku(f, O);
    m.position.copy(O.pos); m.quaternion.copy(O.quat);
    const yur = oynar && !tutuyor, kaza = !!(O.bay & KAZA), sabit = !!(O.bay & SABIT);
    if (yur) donme += dt * HIZLAR[hizi][0] * (8 + O.gaz * 90);
    for (const p of u.props) p.rotation.y = donme * p.userData.dir;
    if (u.spinFx) u.spinFx(O.bay & YERDE ? Math.min(O.gaz, 0.1) : Math.max(O.gaz, 0.32));
    _e.setFromQuaternion(O.quat, 'YXZ');
    u.setGimbal((sabit ? (d.sabitKamera == null ? 18 : d.sabitKamera) : O.kam) * DEG, sabit ? 0 : _e.x, sabit ? 0 : _e.z);
    if (u.hasar && O.has !== sonHas) { sonHas = O.has; for (let i = 0; i < 4; i++) u.hasar(i, ((O.has >> (i * 2)) & 3) / 3); }
    if (g.movers.length) { g.movers.forEach((o, i) => { o.move.s = O.har[i] || o.move.s; }); g._moveTargets(0); }
    for (const e of iz.olay) if (e.o) e.o.mark.visible = f >= e.i;
    const th = kam === 'pilot' && !!(O.bay & TERMAL);
    if (g.thermal !== th) g.setThermal(th);
    m.visible = !kaza || kam !== 'pilot'; M.ghost(m, kam === 'pilot');
    serit.visible = kam !== 'pilot';
    yonBul();
    cek(dt, sabit);
    // ekran: çubuklar, ölçüler, zaman
    g.input.goster(O);
    const ka = Math.round(O.hiz * 3.6), ir = O.irt < 9.95 ? O.irt.toFixed(1).replace('.', ',') : String(Math.round(O.irt));
    if (T.y1 !== ka) T.olcu[0].textContent = T.y1 = ka;
    if (T.y2 !== ir) T.olcu[1].textContent = T.y2 = ir;
    const sn = dkSn((f - iz.ilk) / HZ) + ' / ' + dkSn(iz.sure);
    if (T.y3 !== sn) T.sureY.textContent = T.y3 = sn;
    if (!tutuyor) T.cizgi.value = (f - iz.ilk) / Math.max(1, iz.son - iz.ilk);
    hayalet.thrust = O.gaz; hayalet.tel.rpm = O.dev; hayalet.tel.gaz = O.gaz; hayalet.vel.set(0, 0, -O.hiz);
    if (hayalet.fiz) hayalet.fiz.w.fill((O.dev * Math.PI) / 30);
    g.sound.motor(O.gaz, O.hiz, yur && !kaza, hayalet);
    const s = serit.material.uniforms;
    s.uSon.value = f - iz.ilk; s.uPx.value = (2 * Math.tan((c.fov * DEG) / 2)) / g.H; s.uPar.value = w.atmo.night ? 1.5 : 1.15;
    g.shadow.visible = kam !== 'pilot' && !kaza && !w.sun.castShadow && O.irt < 45;
    if (g.shadow.visible) { const y = O.irt + d.rest; g.shadow.position.set(O.pos.x, O.pos.y - y + 0.06, O.pos.z); g.shadow.scale.setScalar(0.42 + y * 0.03); g.shadow.material.opacity = (1 - O.irt / 45) * 0.9; }
  }
  // gidiş yönü: son yarım saniyenin dikey eksen çevresindeki dönüşü; taklada kamera savrulmaz
  function yonBul() {
    _yon.set(0, 0, 0);
    for (let k = 0; k < 5; k++) { iz.oku(f - k * 4, B); const q = B.quat, a = 2 * Math.atan2(q.y, q.w), w = q.y * q.y + q.w * q.w; _yon.x -= Math.sin(a) * w; _yon.z -= Math.cos(a) * w; }
    if (_yon.length() < 0.2) _yon.copy(_son); else _son.copy(_yon.normalize());
  }
  function cek(dt, sabit) {
    const g = game, d = g.drone, c = g.camera, w = g.world, r = Math.max(1, d.radius * 5.2);
    let fov = 50, buyut = 1;
    c.up.set(0, 1, 0);
    g.fx.cam = kam === 'pilot' ? 1 : 0.45; g.fx.glitch = 0;
    if (kam === 'pilot') {                                         // drone'un gördüğü (oyundaki kamerayla aynı)
      if (sabit) { _e.set((d.sabitKamera == null ? 18 : d.sabitKamera) * DEG, 0, 0, 'YXZ'); c.quaternion.copy(O.quat).multiply(_q.setFromEuler(_e)); fov = d.bakis || 78; }
      else { _e.setFromQuaternion(O.quat, 'YXZ'); _e.set(O.kam * DEG + _e.x * 0.03, _e.y, _e.z * 0.05, 'YXZ'); c.quaternion.setFromEuler(_e); fov = 68; }
      if (d.sabitKamera == null) _v.set(0, -0.03, -0.135); else _v.set(0, 0.018, -d.radius * 0.42);
      c.position.copy(O.pos).add(_v.applyQuaternion(O.quat));
      fov += U.clamp(O.hiz / 22, 0, 1) * 7;
      if (!sabit && O.yak > 1.02) fov = (2 * Math.atan(Math.tan((fov * DEG) / 2) / O.yak)) / DEG;
    } else if (kam === 'takip') {
      iz.oku(f - 6, B);
      _v.copy(B.pos).addScaledVector(_yon, -r * 1.25); _v.y += r * 0.42;
      _w.copy(_v).sub(O.pos);
      if (_w.length() > r * 2.6) _w.setLength(r * 2.6);
      c.position.copy(O.pos).add(_w);
      yereDegme(c.position, 0.35); onuAc(dt);
      c.lookAt(_w.copy(O.pos).addScaledVector(_yon, r * 0.8));
    } else if (kam === 'yer') {
      let k = 0;
      while (k < durak.length - 1 && durak[k + 1].i <= f) k++;
      const s = durak[k];
      if (T.durak !== k) { T.durak = k; g.fx.cut = true; }
      c.position.set(s.x, s.y, s.z); c.lookAt(O.pos);
      fov = U.clamp((2 * Math.atan((1.5 + d.radius * 4) / Math.max(1, c.position.distanceTo(O.pos)))) / DEG, 6, 56);
    } else if (kam === 'ust') {
      const y = 34 * el.h;                                         // uydu görüntüsü gibi: kuzey yukarıda; drone harita simgesi kadar büyütülür
      c.position.set(O.pos.x, O.pos.y + y, O.pos.z);
      c.up.set(0, 0, -1); c.lookAt(O.pos); fov = 42;
      buyut = Math.max(1, (y * 0.768 * 30) / (g.H * d.radius * 1.3));
    } else {
      el.bos += dt;
      if (el.bos > 2.5) el.a += dt * 0.16;
      const ce = Math.cos(el.e);
      c.position.set(O.pos.x + Math.sin(el.a) * ce * r * 1.7 * el.r, O.pos.y + Math.sin(el.e) * r * 1.7 * el.r, O.pos.z + Math.cos(el.a) * ce * r * 1.7 * el.r);
      yereDegme(c.position, 0.25); onuAc(dt);
      c.lookAt(O.pos);
    }
    if (c.aspect < 1) fov = U.clamp((2 * Math.atan((Math.tan((fov * DEG) / 2) * 0.9) / c.aspect)) / DEG, fov, 104);
    if (Math.abs(fov - c.fov) > 0.02) { c.fov = fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
    d.model.scale.setScalar(buyut);
  }
  let kisa = 1;                                                  // araya duvar girince kamera drone'a yaklaşır, yavaşça geri açılır
  function onuAc(dt) {
    const w = game.world, p = game.camera.position, a = O.pos, x = p.x - a.x, y = p.y - a.y, z = p.z - a.z, n = Math.ceil(Math.hypot(x, y, z) / 0.5);
    let k = 1;
    for (let i = 2; i <= n; i++) if (w.hit(a.x + (x * i) / n, a.y + (y * i) / n, a.z + (z * i) / n, 0.25, vur)) { k = Math.max(0.3, (i - 1) / n); break; }
    kisa = k < kisa ? k : kisa + (k - kisa) * U.damp(0.5, dt);
    p.set(a.x + x * kisa, a.y + y * kisa, a.z + z * kisa);
  }
  const yereDegme = (p, pay) => { const w = game.world, h = Math.max(w.heightAt(p.x, p.z), w.suY(p.x, p.z) || -1e9) + pay; if (p.y < h) p.y = h; };

  /* ---------------- oyuna bağlan ---------------- */
  UG.kayit = { destek: !!TUR, tur: TUR, get kayitta() { return !!K; }, get video() { return video; }, basla, durdur, foto, kareAl, paylas, goster, dosyaAdi, sure: dkSn };

  // çarpma, hasar bölümü olayı üstlense de duyulsun: en önde durur
  UG.ekler.unshift({
    ad: 'kayit-once',
    yerSec() { if (T.acik) { S.pen = []; kapat(); } },            // izlerken başka bir uçuş başlatılırsa izleme kapanır
    carpma() { if (yazar && iz.n - carpT > HZ * 0.6) { carpT = iz.n; olay('carpma'); } },
  });
  UG.ekle({
    ad: 'kayit',
    kur(g) {
      game = g;
      pencereKur(); arayuz();
      const b = $('btnKayit');
      b.appendChild(document.createElement('b')).className = 'kysn';
      b.addEventListener('click', dugmeBas);
      b.hidden = !TUR;
      const ui = UG.ui;
      ui.duraklatDugme({ id: 'pIzle', ad: 'Uçuşu izle', tikla: ac });
      ui.duraklatDugme({ id: 'pFoto', ad: 'Fotoğraf çek', tikla: foto });
      ui.sonucDugme({ id: 'rIzle', ad: 'Uçuşu izle', tikla: ac });
      for (const y of ['duraklatDugme', 'sonucDugme']) ui[y]({ id: y[0] === 'd' ? 'pVideo' : 'rVideo', ad: 'Son video', tikla: () => { if (video) goster(video); } });
      sonVideo();
      document.addEventListener('visibilitychange', () => { if (K && K.tekrar) duraklat(document.hidden); });   // uçuşta oyun kendisi duraklar
    },
    baslat() { sifirla(); duraklat(false); },
    duraklat() {
      $('pIzle').hidden = iz.n < HZ;
      duraklat(true); videoAc();
    },
    surdur() { duraklat(false); },
    sonuc() { yazar = false; $('rIzle').hidden = iz.n < HZ; if (K) durdur(); else videoAc(); },
    menu() { yazar = false; if (T.acik) { S.durum = 'menu'; S.pen = []; kapat(); } if (K) durdur(); else videoAc(); },
    boyut() { if (T.acik) { const c = game.camera; c.clearViewOffset(); c.updateProjectionMatrix(); } },
    fizik() {
      if (!yazar) return;
      const g = game, d = g.drone;
      if (!g.running && g.state !== 'done') return;
      if (!iz.n) { olay('kalkis'); for (let i = 0; i < HZ / 2; i++) ornek(0); yerde = d.landed; sonYer.copy(d.pos); }   // kalkıştan önceki yarım saniye
      while (sira < g.cur) { const t = g.seq[sira++].t; if (t === 'gate' || t === 'hover') olay('kapi'); }
      if (d.landed !== yerde) { yerde = d.landed; if (yerde) olay('inis'); }
      adim();
    },
    kare(dt) {                                                   // çarpınca fizik durur: bekleme de zaman çizgisinde yer tutar
      if (!yazar || T.acik) return;
      const g = game;
      if (g.state === 'crash' && iz.n) { bekle += dt; while (bekle >= 1 / HZ) { bekle -= 1 / HZ; ornek(KAZA); ara = 0; } }
      if (g.nTags > bulunan.length) for (const o of g.objs) if (o.t === 'tag' && o.done && !bulunan.includes(o)) { bulunan.push(o); olay('hedef', o); }
    },
    cizildi() { if (K && !K.dur && !kendi && K.tekrar === T.acik) kareYaz(); },
  });
})();
