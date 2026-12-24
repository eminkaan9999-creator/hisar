/* HİSAR UÇAN GÖZ — gerçek kumandalar: oyun kolları ve USB'den oyun kolu gibi görünen model uçak kumandaları
   Takılınca kendiliğinden tanınır; "Kumandanı tanıt" penceresi eksenleri, yönleri, uçları ve anahtarları adım adım öğrenir, kumanda adına göre saklar.
   Kumandayla menüde gezinme ve uçuş düğmeleri de buradadır. Çubukların okunması input.js'tedir.
   UG.kumanda  {ad, tur: 'kol' | 'radyo' | null, tanit(), titret(güç, ms)} */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, $ = (id) => document.getElementById(id);
  UG.ayarVarsayilan.akroHiz = 'orta';                        // sakin | orta | hizli
  UG.ayarVarsayilan.yumusak = 'orta';                        // az | orta | cok
  let g = null, I = null, app = null;

  /* ================= tanıma ve saklama ================= */
  const EYLEM = { geri: 'Geri al', ev: 'Eve dön', kamera: 'Kamera', yardim: 'Uçuş yardımı', ters: 'Doğrult', kayit: 'Video kaydı', dur: 'Duraklat' };
  const TUS_AD = ['A / ✕', 'B / ○', 'X / □', 'Y / △', 'Sol üst', 'Sağ üst', 'Sol tetik', 'Sağ tetik', 'Geri', 'Başlat', 'Sol çubuk', 'Sağ çubuk', 'Yukarı', 'Aşağı', 'Sol', 'Sağ'];
  const tam = (i, ters) => ({ i, a: ters ? 1 : -1, o: 0, u: ters ? -1 : 1 });
  function varsayilan(p) {
    const radyo = p.mapping !== 'standard' && !/xbox|045e|054c|057e|game ?pad|controller/i.test(p.id) && (p.axes.length >= 5 || /radio|tx|taranis|transmit|joystick/i.test(p.id));
    return radyo
      ? { tur: 'radyo', ham: true, oto: false, eks: { roll: tam(0), pitch: tam(1), thr: tam(2), yaw: tam(3) }, tus: {} }                                  // kanat, irtifa, gaz, dönüş
      : { tur: 'kol', ham: false, oto: true, eks: { yaw: tam(0), thr: tam(1, true), roll: tam(2), pitch: tam(3, true) }, tus: { geri: { b: 0 }, ters: { b: 1 }, yardim: { b: 2 }, ev: { b: 3 }, kayit: { b: 5 }, kamera: { b: 8 }, dur: { b: 9 } } };
  }
  const depo = () => { const s = U.store.load(); return s.kumandalar || (s.kumandalar = {}); };
  const kisaAd = (id) => id.replace(/\s*\((STANDARD GAMEPAD|Vendor|Bluetooth).*$/i, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim().slice(0, 34) || 'Kumanda';
  function sakla() { const K = I.kol, k = Object.assign({}, K); delete k.sira; delete k.id; depo()[K.id] = k; U.store.save(); }

  function takildi(p) {
    const k = depo()[p.id], K = Object.assign({ sira: p.index, id: p.id }, k || varsayilan(p)), yeni = !k && !depo()['#' + p.id];
    ilkOkuma = gezer = true;
    I.kolTak(K);
    if (yeni) { depo()['#' + p.id] = 1; U.store.save(); }    // bir kez tanıtım önerilir
    if (!don) dongu();
    ayarYaz();
    if (T && P.acik) { basla(); return; }
    if (yeni && p.mapping !== 'standard') duyur('Kumanda bağlandı. Bir kez tanıtırsan çubuklar tam oturur.', 9, 'Tanıt', tanit);
    else duyur(yeni ? 'Kumanda bağlandı, hazır.' : 'Kumanda bağlandı', 2.6);
  }
  function cikarildi() {
    const ucus = I.kolda && (g.state === 'fly' || g.state === 'count' || g.state === 'crash');
    I.kolTak(null);
    if (I.tamEkran) { I.tamEkran = false; duzen(); }
    ayarYaz(); odakla(null);
    if (ucus) UG.ui.pause();
    if (T && P.acik) basla();
    duyur(ucus ? 'Kumanda bağlantısı kesildi, uçuş durdu.' : 'Kumanda çıkarıldı', ucus ? 6 : 2.6);
  }
  function ara() {
    let L = null;
    try { L = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { return; }
    if (!L) return;
    if (I.kol) { const p = L[I.kol.sira]; if (p && p.connected && p.id === I.kol.id) return; cikarildi(); }
    for (let i = 0; i < L.length; i++) if (L[i] && L[i].connected && L[i].axes.length >= 4) { takildi(L[i]); return; }
  }
  // denetim ekran ile kumanda arasında el değiştirdi
  function kaynak(kol) {
    app.classList.toggle('gercek-kol', kol);
    if (kol) I.tamEkran = gezer = true;
    duzen();
  }
  function duzen() {
    const m = g.drone.mode, k = app.classList.contains('kumanda');
    g.applySettings();
    if (I.kopuk) g.drone.mode = m;                           // sinyal kopukken kip değişmesin
    if (k !== app.classList.contains('kumanda')) window.dispatchEvent(new Event('resize'));
    if (UG.osd) UG.osd.yenile();
  }

  /* ---------- kısa bildirim ---------- */
  let dy = null, dyT = 0;
  function duyur(metin, sn, dugme, tikla) {
    if (!dugme && (g.state === 'fly' || g.state === 'count')) { g.hud.toast(metin, false, Math.min(sn, 3)); return; }
    if (!dy) { dy = document.createElement('div'); dy.id = 'kmDuyuru'; dy.setAttribute('role', 'status'); app.appendChild(dy); }
    dy.textContent = metin;
    if (dugme) { const b = document.createElement('button'); b.className = 'btn go'; b.textContent = dugme; b.addEventListener('click', () => { dy.hidden = true; tikla(); }); dy.appendChild(b); }
    dy.hidden = false;
    clearTimeout(dyT); dyT = setTimeout(() => { dy.hidden = true; }, sn * 1000);
  }

  /* ================= düğmeler ================= */
  let don = 0, sonZ = 0, ilkOkuma = true;
  const bas = new Uint8Array(40), kon = new Int8Array(16);
  function dongu() {
    if (!I.kol) { don = 0; return; }
    don = requestAnimationFrame(dongu);
    const p = I._pad(), z = performance.now(), dt = Math.min(0.1, (z - sonZ) / 1000);
    sonZ = z;
    if (!p) { ara(); return; }
    I._kolOku();
    tuslar(p);
    const pen = P.acik, tur = UG.tur && UG.tur.acik;
    if (pen) tanitKare(p, dt);
    const k = pen || tur || (!UG.ui.pencereler.some((q) => q.acik) && (g.state === 'fly' || g.state === 'count' || g.state === 'crash')) ? null : katman();
    if (k !== kat) { kat = k; notr = false; if (odak) odakla(null); }
    if (k) gezin(p, k, dt); else if (g.state === 'fly' && !tur) yonTus(p, dt);
  }
  function tuslar(p) {
    const b = p.buttons, e = p.axes, E = I.kol.eks;
    for (let i = 0; i < b.length && i < 40; i++) { const v = b[i].pressed || b[i].value > 0.6 ? 1 : 0; if (v && !bas[i] && !ilkOkuma) basildi({ b: i }); bas[i] = v; }
    for (let i = 0; i < e.length && i < 16; i++) {           // model uçak kumandasında anahtarlar eksen gibi görünür
      if (i === E.thr.i || i === E.yaw.i || i === E.pitch.i || i === E.roll.i) continue;
      const v = e[i] > 0.5 ? 1 : e[i] < -0.5 ? -1 : 0;
      if (v !== kon[i]) { kon[i] = v; if (v && !ilkOkuma) basildi({ e: i, y: v }); }
    }
    ilkOkuma = false;
  }
  function basildi(t) {
    gezer = true;
    if (P.acik) {
      if (T.bekle) {                                         // anahtar tanıtma
        const K = I.kol;
        for (const a in K.tus) if (K.tus[a].b === t.b && K.tus[a].e === t.e && K.tus[a].y === t.y) delete K.tus[a];
        K.tus[T.bekle] = t; T.bekle = ''; sakla(); tusYaz(); g.sound.tick();
      } else if (t.b === 1 && T.ad === 'son') P.kapat();
      return;
    }
    if (UG.tur && UG.tur.acik) {                             // tanıtım: A durdurur ya da sürdürür, omuz düğmeleri sahne değiştirir, B ve Başlat çıkar
      if (t.b === 0) UG.tur.oynat(); else if (t.b === 4) UG.tur.once(); else if (t.b === 5) UG.tur.sonra(); else if (t.b === 1 || t.b === 9) UG.tur.kapat();
      return;
    }
    const k = kat;
    if (k) {
      if (t.b === 0) sec(); else if (t.b === 1) geri();
      else if (t.b === 9) { if (k.id === 'pause') UG.ui.resume(); else if (k.id === 'menu') $('btnStart').click(); }
      else if (t.b === 4 || t.b === 5) sekme(k, t.b === 4 ? -1 : 1);
      return;
    }
    const kaza = UG.hasar && UG.hasar.kip;                   // araç devrilmiş yatıyorsa ilk dört düğmeden herhangi biri doğrultur
    if (t.b < 4 && (kaza === 'yerde' || kaza === 'cevir')) { if (kaza === 'yerde' && !UG.hasar.tersCevir()) g.manualReset(); return; }
    const L = I.kol.tus;
    for (const a in L) if (L[a].b === t.b && L[a].e === t.e && L[a].y === t.y) { eylem(a); return; }
  }
  function eylem(a) {
    const uc = g.state === 'fly', h = g.hud;
    if (a === 'dur') UG.ui.pause();
    else if (!uc) return;
    else if (a === 'geri') g.manualReset();
    else if (a === 'kamera') g.toggleView();
    else if (a === 'ev') g.toggleHome();
    else if (a === 'yardim') {
      if (g.mission.mod) { h.toast('Bu görevde uçuş yardımı sabit', false, 1.6); return; }
      g._rthEnd();
      const L = Object.keys(UG.MODES), m = L[(L.indexOf(UG.settings.mode) + 1) % L.length], d = $('segMode').querySelector('[data-v="' + m + '"]');
      if (d) d.click();
      h.toast('Uçuş yardımı: ' + UG.MODES[m].ad, false, 1.8);
    } else if (a === 'ters') { if (UG.hasar && UG.hasar.tersCevir) UG.hasar.tersCevir(); }
    else if (a === 'kayit') { const b = $('btnKayit'); if (b && !b.hidden) b.click(); }
  }
  // yön tuşları: askılı kameranın açısı ve yakınlaştırma
  function yonTus(p, dt) {
    const b = p.buttons;
    if (I.kol.tur !== 'kol' || b.length < 16 || g.drone.sabitKamera != null) return;
    const y = (b[13].pressed ? 1 : 0) - (b[12].pressed ? 1 : 0), x = (b[14].pressed ? 1 : 0) - (b[15].pressed ? 1 : 0);
    if (y) g.gimbalDrag(y * 110 * dt);
    if (x) g.zoomDrag(x * 100 * dt);
  }
  function titret(guc, ms) {
    const p = I && I.kolda && I._pad(), t = p && p.vibrationActuator;
    if (t && t.playEffect) try { t.playEffect('dual-rumble', { duration: ms, strongMagnitude: guc, weakMagnitude: guc * 0.7 }).catch(() => {}); } catch (e) { /* desteklenmiyor */ }
  }

  /* ================= kumandayla menüde gezinme ================= */
  let kat = null, odak = null, notr = false, gezer = false, tekT = 0, sonYon = 0, sonSec = 0;
  // en üstteki açık ekran
  function katman() {
    let en = null, enZ = -1;
    for (const s of app.children) {
      if (s.tagName !== 'SECTION' || s.hidden || !s.getClientRects().length) continue;
      const z = +getComputedStyle(s).zIndex || 0;
      if (z >= enZ) { enZ = z; en = s; }
    }
    return en;
  }
  const adaylar = (k) => Array.from(k.querySelectorAll('button, input, select, a[href]')).filter((e) => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  function odakla(e) {
    if (odak) odak.classList.remove('km-odak');
    odak = e;
    if (e) { e.classList.add('km-odak'); if (e.scrollIntoView) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  function ilk(k, L) { return L.find((e) => e.classList.contains('go') || e.classList.contains('primary')) || L.find((e) => e.getAttribute('aria-current') === 'true' || e.getAttribute('aria-pressed') === 'true') || L.find((e) => !e.classList.contains('x')) || L[0]; }
  const kaydir = (e) => { for (let q = e.parentElement; q && q !== app; q = q.parentElement) if (q.scrollHeight > q.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(q).overflowY)) return q; return null; };
  function gez(k, dx, dy) {
    const L = adaylar(k);
    if (!odak || L.indexOf(odak) < 0) { odakla(ilk(k, L)); return; }
    if (odak.type === 'range' && dx) { odak.value = +odak.value + dx * (+odak.step || 1); odak.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const a = odak.getBoundingClientRect(), kap = kaydir(odak);
    let en = null, enS = 1e9;
    for (const e of L) {
      if (e === odak) continue;
      const b = e.getBoundingClientRect(), q = kaydir(e);
      if (q && q !== kap) { const r = q.getBoundingClientRect(); if (b.top > r.bottom - 8 || b.bottom < r.top + 8) continue; }                                        // başka bir listenin görünmeyen satırı
      const ileri = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
      if (ileri < -8) continue;
      const yan = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right), orta = dx ? Math.abs(a.top + a.bottom - b.top - b.bottom) / 2 : Math.abs(a.left + a.right - b.left - b.right) / 2;
      const s = Math.max(0, ileri) + yan * 3 + orta * 0.15;
      if (s < enS) { enS = s; en = e; }
    }
    const li = en && en.closest('ol, [role=tablist]');
    if (li && !li.contains(odak)) en = li.querySelector('[aria-current=true], [aria-selected=true]') || en;                                                     // listeye seçili satırdan girilir
    if (en) { odakla(en); g.sound.tick(); }
  }
  function sec() {
    if (!odak || !kat) return;
    const k = kat, i = adaylar(k).indexOf(odak);
    odak.click();
    if (!k.hidden && !document.contains(odak)) { const L = adaylar(k); odakla(L.find((e) => e.getAttribute('aria-current') === 'true') || L[Math.min(i, L.length - 1)] || null); }      // liste yeniden çizildiyse
  }
  function geri() { if (kat && kat.id === 'result') $('rMenu').click(); else I.onKey({ code: 'Escape' }); }
  function sekme(k, y) {
    const L = Array.from(k.querySelectorAll('[role=tab]')).filter((e) => e.getClientRects().length), i = L.findIndex((e) => e.getAttribute('aria-selected') === 'true');
    if (L.length) { L[(i + y + L.length) % L.length].click(); odakla(null); }
  }
  function gezin(p, k, dt) {
    const V = I.kolV, b = p.buttons, e = p.axes, kol = I.kol.tur === 'kol';
    if (!odak && gezer) { const L = adaylar(k); if (L.length) odakla(ilk(k, L)); }
    let x = 0, y = 0, s = 0;
    if (kol) {
      x = (b[15] && b[15].pressed ? 1 : 0) - (b[14] && b[14].pressed ? 1 : 0) || (Math.abs(e[0]) > 0.6 ? Math.sign(e[0]) : Math.abs(e[2]) > 0.6 ? Math.sign(e[2]) : 0);
      y = (b[13] && b[13].pressed ? 1 : 0) - (b[12] && b[12].pressed ? 1 : 0) || (Math.abs(e[1]) > 0.6 ? Math.sign(e[1]) : Math.abs(e[3]) > 0.6 ? Math.sign(e[3]) : 0);
    } else {                                                 // model uçak kumandası: ileri-geri ve yana çubuğuyla gez, sağa dönüş seçer, sola dönüş geri gider
      x = Math.abs(V.roll) > 0.55 ? Math.sign(V.roll) : 0; y = Math.abs(V.pitch) > 0.55 ? -Math.sign(V.pitch) : 0;
      s = Math.abs(V.yaw) > 0.6 ? Math.sign(V.yaw) : 0;
    }
    if (y) x = 0;
    if (x || y || s) gezer = true;
    if (!notr) { if (!x && !y && !s) notr = true; return; }  // uçuştan kalan çubuk konumu menüyü oynatmasın
    if (s !== sonSec) { sonSec = s; if (s > 0) { sec(); return; } if (s < 0) { geri(); return; } }
    const yon = x + 3 * y;
    tekT -= dt;
    if (yon !== sonYon) tekT = 0;
    if (yon && tekT <= 0) { gez(k, x, y); tekT = yon === sonYon ? 0.13 : 0.42; }
    sonYon = yon;
  }

  /* ================= Kumandanı tanıt ================= */
  // [ad, başlık, açıklama, gösterilen kanal, yön]
  const ADIM = [
    ['bos', 'Çubukları bırak', 'Gaz çubuğu kendi ortalanmıyorsa en aşağı indir.'],
    ['ust', 'Gazı en yukarı it', '', 'thr', 1],
    ['alt', 'Gazı en aşağı indir', '', 'thr', -1],
    ['brk', 'Gaz çubuğunu bırak', 'Kendi ortalanıyor mu, ona bakılıyor.', 'thr', 0],
    ['yaw', 'Sola dön', 'Dönüş çubuğunu sonuna kadar sola it.', 'yaw', -1],
    ['pitch', 'İleri git', 'Çubuğu sonuna kadar ileri it.', 'pitch', 1],
    ['roll', 'Sağa yat', 'Çubuğu sonuna kadar sağa it.', 'roll', 1],
    ['uc', 'Çubukları kenarda çevir', 'İkisini de kenara dayayıp birkaç tur döndür, sonra bırak.'],
  ];
  let P = { acik: false }, T = null, kv = null, kc = null;
  const NW = 16, son = new Float32Array(NW), dur = new Float32Array(NW), mn = new Float32Array(NW), mx = new Float32Array(NW);

  function tanit() { P.ac(); }
  function basla() {                                         // pencere açılınca, kumanda takılınca ya da "Baştan" denince
    const K = I.kol;
    if (dy) dy.hidden = true;
    T = { ad: K ? 'bos' : 'yok', t: 0, z: 0, e0: new Float32Array(NW), eks: {}, ham: false, kol: !!K && K.tur === 'kol', bekle: '' };
    dur.fill(0);
    yazAdim();
  }
  function ilerle(ad) { T.ad = ad; T.t = 0; dur.fill(0); g.sound.tag(); if (ad === 'uc') { mn.set(son); mx.set(son); } yazAdim(); }
  function yazAdim() {
    const i = ADIM.findIndex((a) => a[0] === T.ad), a = ADIM[i];
    $('kmBas').textContent = T.ad === 'yok' ? 'Kumandanı tak' : T.ad === 'son' ? 'Kumandan hazır' : a[1];
    $('kmAc').textContent = T.ad === 'yok' ? 'Kabloyla ya da kablosuz bağla, sonra bir düğmesine bas. Model uçak kumandasında USB türü olarak Joystick seç.' : T.ad === 'son' ? 'Çubukları oynat: ekrandakiler aynı yöne gitmeli. Ters giden varsa baştan tanıt.' : a[2];
    $('kmNok').innerHTML = T.ad === 'yok' ? '' : ADIM.map((q, j) => '<i class="' + (T.ad === 'son' || j < i ? 'ol' : j === i ? 'su' : '') + '"></i>').join('');
    $('kmAd').textContent = I.kol ? kisaAd(I.kol.id) : '';
    $('kmTus').hidden = T.ad !== 'son'; $('kmBt').hidden = !I.kol;
    $('kmBit').textContent = T.ad === 'son' ? 'Tamam' : 'Böyle kullan';
    $('kmBit').className = T.ad === 'son' ? 'btn go' : 'btn';
    if (T.ad === 'son') tusYaz();
    if (kv) cizCubuk(0);
  }
  const tusAdi = (t) => (!t ? 'Yok' : t.b != null ? (T.kol && TUS_AD[t.b]) || 'Düğme ' + (t.b + 1) : 'Anahtar ' + (t.e + 1) + (t.y > 0 ? ' ↑' : ' ↓'));
  function tusYaz() {
    for (const b of $('kmTus').children) { const a = b.dataset.a; if (!a) continue; b.lastChild.textContent = T.bekle === a ? 'Bir düğmeye bas' : tusAdi(I.kol && I.kol.tus[a]); b.setAttribute('aria-pressed', T.bekle === a ? 'true' : 'false'); }
  }
  // en çok oynayan, daha önce kullanılmamış eksen (sonuna itilip bekletilince); yoksa -1
  function oynayan(e) {
    let en = -1, f = 0.55;
    for (let i = 0; i < e.length && i < NW; i++) { let dolu = false; for (const a in T.eks) if (T.eks[a].i === i) dolu = true; const v = Math.abs(e[i] - T.e0[i]); if (!dolu && v > f) { f = v; en = i; } }
    return en >= 0 && dur[en] > 0.25 ? en : -1;
  }
  function tanitKare(p, dt) {
    const e = p.axes, n = Math.min(NW, e.length), E = T.eks;
    if (T.ad === 'yok') return;
    let hepsi = 9;                                           // bütün eksenlerin kıpırdamadan durduğu süre
    for (let i = 0; i < n; i++) { if (Math.abs(e[i] - son[i]) > 0.03) { son[i] = e[i]; dur[i] = 0; } else dur[i] += dt; hepsi = Math.min(hepsi, dur[i]); }
    T.t += dt; T.z += dt;
    let i;
    if (T.ad === 'bos') { if (T.t > 0.9 && hepsi > 0.7) { for (i = 0; i < n; i++) T.e0[i] = e[i]; ilerle('ust'); } }
    else if (T.ad === 'ust') { if ((i = oynayan(e)) >= 0) { E.thr = { i, u: e[i], a: 0, o: 0 }; ilerle('alt'); } }
    else if (T.ad === 'alt') {
      const k = E.thr, f = Math.abs(k.u - T.e0[k.i]);        // ortalanan çubukta öteki uca, ortalanmayanda en dibe kadar
      if (Math.abs(e[k.i] - k.u) > f * (f > 1.4 ? 0.85 : 1.6) && dur[k.i] > 0.25) { k.a = e[k.i]; if (p.mapping === 'standard') { k.o = T.e0[k.i]; T.ham = false; ilerle('yaw'); } else ilerle('brk'); }
    } else if (T.ad === 'brk') {
      const k = E.thr, f = (e[k.i] - k.a) / (k.u - k.a), orta = f > 0.3 && f < 0.7;
      if (dur[k.i] > 0.35 && (orta || T.t > 2.4)) { T.ham = !orta; k.o = orta ? e[k.i] : (k.a + k.u) / 2; ilerle('yaw'); }
    } else if (T.ad === 'yaw' || T.ad === 'pitch' || T.ad === 'roll') {
      if ((i = oynayan(e)) >= 0) {
        const o = T.e0[i], v = e[i], k = (E[T.ad] = { i, o, a: 2 * o - v, u: v });
        if (T.ad === 'yaw') { k.a = v; k.u = 2 * o - v; }
        ilerle(T.ad === 'yaw' ? 'pitch' : T.ad === 'pitch' ? 'roll' : 'uc');
      }
    } else if (T.ad === 'uc') {
      let uc = 0, bos = true;
      for (const a in E) {
        i = E[a].i; mn[i] = Math.min(mn[i], e[i]); mx[i] = Math.max(mx[i], e[i]);
        const r = Math.abs(E[a].u - E[a].a); if (mx[i] - mn[i] > r * 0.8) uc++;
        if (!(a === 'thr' && T.ham) && Math.abs(e[i] - E[a].o) > 0.2) bos = false;
      }
      T.uc = uc;
      if (uc === 4 && bos && hepsi > 0.6) {
        for (const a in E) { const k = E[a], ters = k.u < k.a; k.u = ters ? mn[k.i] : mx[k.i]; k.a = ters ? mx[k.i] : mn[k.i]; k.o = a === 'thr' && T.ham ? (k.a + k.u) / 2 : e[k.i]; }
        const K = I.kol;
        I.kolTak({ sira: K.sira, id: K.id, tur: T.ham ? 'radyo' : K.tur, ham: T.ham, oto: false, eks: E, tus: K.tus });
        sakla(); g.sound.finish(); ilerle('son');
      }
    }
    cizCubuk(dt);
  }

  // iki çubuğun canlı görüntüsü: beyaz topuz elindeki, turkuaz halka istenen hareket
  function cizCubuk() {
    const r = kv.getBoundingClientRect(), k = Math.min(3, window.devicePixelRatio || 1), W = Math.round(r.width * k), H = Math.round(r.height * k), c = kc;
    if (!W) return;
    if (kv.width !== W || kv.height !== H) { kv.width = W; kv.height = H; }
    c.clearRect(0, 0, W, H);
    const m1 = I.mode1, sol = m1 ? ['yaw', 'pitch'] : ['yaw', 'thr'], sag = m1 ? ['roll', 'thr'] : ['roll', 'pitch'], R = Math.min(H * 0.46, W * 0.195), ad = ADIM.find((a) => a[0] === T.ad), dal = 0.5 - 0.5 * Math.cos(Math.min(1, (T.z % 1.7) / 1.1) * Math.PI);
    const deger = (a) => {
      if (!I.kol) return 0;
      if (T.ad === 'son') return I.kol.ham && a === 'thr' ? I.kolV.gaz * 2 - 1 : I.kolV[a];
      const q = T.eks[a];
      if (!q || (a === 'thr' && T.ad === 'alt')) return q ? U.clamp((son[q.i] - T.e0[q.i]) / Math.abs(q.u - T.e0[q.i]) * Math.sign(q.u - T.e0[q.i]), -1, 1) : 0;
      return U.clamp(((son[q.i] - q.a) / (q.u - q.a)) * 2 - 1, -1, 1);
    };
    [[sol, 0.27], [sag, 0.73]].forEach(([ek, x]) => {
      const cx = W * x, cy = H / 2;
      c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = '#0b1114'; c.fill();
      c.lineWidth = 1.5 * k; c.strokeStyle = 'rgba(233,245,243,0.28)'; c.stroke();
      c.beginPath(); c.moveTo(cx - R * 0.8, cy); c.lineTo(cx + R * 0.8, cy); c.moveTo(cx, cy - R * 0.8); c.lineTo(cx, cy + R * 0.8); c.strokeStyle = 'rgba(233,245,243,0.12)'; c.stroke();
      const hedef = ad && ek.indexOf(ad[3]) >= 0, yol = R * 0.7;
      if (T.ad === 'uc') { c.beginPath(); c.arc(cx, cy, R * 0.86, 0, 7); c.lineWidth = 4 * k; c.strokeStyle = 'rgba(25,211,197,0.25)'; c.stroke(); const a = T.z * 3; c.beginPath(); c.arc(cx, cy, R * 0.86, a, a + 1.1); c.strokeStyle = '#19d3c5'; c.stroke(); }
      if (hedef) {
        const yat = ek[0] === ad[3], y0 = T.ad === 'brk' ? 1 - dal : T.ad === 'alt' ? 1 - 2 * dal : ad[4] * dal, hx = cx + (yat ? y0 * yol : 0), hy = cy - (yat ? 0 : (T.ad === 'brk' ? -y0 : y0) * yol);
        c.beginPath(); c.arc(hx, hy, R * 0.3, 0, 7); c.lineWidth = 3.5 * k; c.strokeStyle = '#19d3c5'; c.stroke();
        c.fillStyle = 'rgba(25,211,197,0.18)'; c.fill();
      }
      const vx = deger(ek[0]), vy = deger(ek[1]);
      c.beginPath(); c.arc(cx + vx * yol, cy - vy * yol, R * 0.2, 0, 7); c.fillStyle = '#e9f5f3'; c.fill();
      c.beginPath(); c.arc(cx + vx * yol, cy - vy * yol, R * 0.09, 0, 7); c.fillStyle = '#0b1114'; c.fill();
    });
  }

  let ayE = null;
  function ayarYaz() { if (ayE) ayE.textContent = I.kol ? kisaAd(I.kol.id) : 'Takılı değil'; }

  UG.kumanda = { get ad() { return I && I.kol ? kisaAd(I.kol.id) : ''; }, get tur() { return I && I.kol ? I.kol.tur : null; }, tanit, titret };

  UG.css([
    '#app.gercek-kol:not(.is-menu) #pads:not(.goster) .stick, #app.gercek-kol:not(.is-menu) #pads:not(.goster) .zl { opacity: 0; transition: opacity .3s; }',
    '.km-odak { outline: 3px solid var(--turq) !important; outline-offset: 2px; } ol .km-odak { outline-offset: -3px; }',
    '#kmDuyuru { position: absolute; left: 50%; top: max(12px, var(--st)); transform: translateX(-50%); z-index: 30; display: flex; align-items: center; gap: 12px; max-width: min(92%, 520px); padding: 10px 14px; border-radius: 12px; background: var(--panel); border: 1px solid var(--line); box-shadow: 0 8px 28px rgba(0,0,0,.5); font-weight: 600; font-size: 15px; }',
    '#kmDuyuru[hidden] { display: none; } #kmDuyuru .btn { flex: none; width: auto; min-height: 44px; padding: 0 18px; }',
    '#kmTanit .box { max-width: 620px; } #kmBt { margin-top: 6px; }',
    '#kmCub { display: block; width: 100%; height: clamp(120px, 34vh, 190px); }',
    '#kmYaz { text-align: center; min-height: 92px; } #kmYaz b { display: block; font-family: var(--display); font-weight: 800; font-size: 28px; line-height: 1.1; } #kmYaz p { margin: 6px auto 0; max-width: 44ch; color: #c4d6d6; }',
    '#kmNok { display: flex; justify-content: center; gap: 7px; margin: 10px 0 4px; min-height: 8px; } #kmNok i { width: 22px; height: 5px; border-radius: 3px; background: var(--line); } #kmNok i.ol { background: var(--turq); } #kmNok i.su { background: var(--ink); }',
    '#kmTus { display: grid; grid-template-columns: repeat(auto-fill, minmax(158px, 1fr)); gap: 8px; margin: 12px 0; } #kmTus[hidden] { display: none; }',
    '#kmTus button { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px; border-radius: 10px; background: var(--panel-2); border: 1px solid var(--line); color: var(--ink); font: inherit; } #kmTus button b { color: var(--turq); font-weight: 600; } #kmTus button[aria-pressed=true] { border-color: var(--turq); }',
    '#app.is-menu #kmDuyuru { left: auto; right: max(16px, var(--sr)); transform: none; }',
    '@media (orientation: portrait) { #app.is-menu #kmDuyuru { left: 16px; right: 16px; max-width: none; } #kmBt { grid-template-columns: 1fr 1fr; grid-auto-flow: row; } #kmBit { grid-column: 1 / -1; order: -1; } }',
    '@media (orientation: landscape) and (max-height: 520px) {',                                                                 // yatay telefonda çubuklar solda, yönerge sağda
    '  #kmTanit .govde { display: grid; grid-template-columns: 1.05fr 1fr; column-gap: 14px; align-items: center; } #kmTus, #kmBt, #kmAd { grid-column: 1 / -1; }',
    '  #kmCub { height: min(150px, 38vh); } #kmYaz { text-align: left; min-height: 120px; display: flex; flex-direction: column; justify-content: center; } #kmYaz b { font-size: 25px; } #kmYaz p { margin: 5px 0 0; } #kmNok { justify-content: flex-start; margin: 0 0 8px; } #kmNok i { width: 18px; }',
    '}',
    '.km-ay { display: flex; align-items: center; gap: 12px; } .km-ay span { flex: 1; min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .km-ay .btn { flex: none; width: auto; min-height: 44px; padding: 0 16px; }',
  ].join('\n'));

  UG.ekle({
    ad: 'kumanda',
    kur(oyun) {
      g = oyun; I = g.input; app = $('app');
      const ui = UG.ui;
      I.kaynakDegisti = kaynak;
      ui.ayarSec({ ad: 'Akro dönüş hızı', anahtar: 'akroHiz', sec: [['sakin', 'Sakin'], ['orta', 'Orta'], ['hizli', 'Hızlı']] });
      ui.ayarSec({ ad: 'Çubuk yumuşaklığı', anahtar: 'yumusak', sec: [['az', 'Az'], ['orta', 'Orta'], ['cok', 'Çok']] });
      const d = document.createElement('div');
      d.className = 'set';
      d.innerHTML = '<span class="lb">Gerçek kumanda</span><div class="km-ay"><span></span><button class="btn" id="btnTanit">Kumandanı tanıt</button></div>';
      ayE = d.querySelector('.km-ay span');
      $('setGrid').appendChild(d);
      P = ui.pencere({ id: 'kmTanit', baslik: 'Kumandanı tanıt', acilinca: basla, kapaninca() { T.bekle = ''; odakla(null); } });
      P.govde.innerHTML = '<canvas id="kmCub"></canvas><div id="kmYaz"><div id="kmNok"></div><b id="kmBas"></b><p id="kmAc"></p></div><div id="kmTus"></div><div class="btns" id="kmBt"><button class="btn" id="kmBasa">Baştan tanıt</button><button class="btn" id="kmVar">Varsayılana dön</button><button class="btn" id="kmBit"></button></div><small class="keys" id="kmAd"></small>';
      kv = $('kmCub'); kc = kv.getContext('2d');
      for (const a in EYLEM) {
        const b = document.createElement('button');
        b.dataset.a = a; b.innerHTML = '<span></span><b></b>'; b.firstChild.textContent = EYLEM[a];
        b.addEventListener('click', () => { T.bekle = T.bekle === a ? '' : a; tusYaz(); });
        $('kmTus').appendChild(b);
      }
      $('btnTanit').addEventListener('click', tanit);
      $('kmBasa').addEventListener('click', basla);
      $('kmBit').addEventListener('click', () => P.kapat());
      $('kmVar').addEventListener('click', () => { const p = I._pad(); if (!p) return; delete depo()[p.id]; U.store.save(); I.kolTak(Object.assign({ sira: p.index, id: p.id }, varsayilan(p))); T.kol = I.kol.tur === 'kol'; T.bekle = ''; ilerle('son'); });
      window.addEventListener('gamepadconnected', (e) => { const p = e.gamepad; if (p && p.axes.length >= 4 && !(I.kol && I.kol.sira === p.index && I.kol.id === p.id)) takildi(p); });
      window.addEventListener('gamepaddisconnected', ara);
      window.addEventListener('pointerdown', () => { gezer = false; if (odak) odakla(null); }, true);
      ayarYaz(); ara();
    },
    baslat() { I.yeniUcus(); if (dy) dy.hidden = true; },
    carpma() { titret(0.9, 260); },
    hud() { if (I.gazBekle && UG.osd && !UG.osd.acik && g.hud.toastT < 0.2) g.hud.toast(I.gazBekle === 'ÖNCE GAZI İNDİR' ? 'Önce gazı indir' : 'Gazı ortaya getir', false, 1); },
  });
})();
