/* HİSAR UÇAN GÖZ — gözlük görünümü: telefon gözlük kutusuna takılınca görüntü iki göze ayrı ayrı çizilir.
   Pilot gözlükleri de iki göze aynı kamera görüntüsünü verir; burada da öyledir. Dokunmatik çubuklar kutunun içinde
   kalacağından yalnız oyun kolu ya da kumanda takılıyken açılır; ekrana dokununca oyun duraklar. */
(function () {
  'use strict';
  const UG = window.UG;
  UG.ayarVarsayilan.gozluk = 0;
  let G = null, tuval = null, c = null, acik = false, sayac = 0, kol = false, uyari = false;

  const kolVar = () => {
    try {
      const P = navigator.getGamepads ? navigator.getGamepads() : [];
      for (let i = 0; i < P.length; i++) if (P[i] && P[i].connected && P[i].axes.length >= 4) return true;
    } catch (e) { /* izin yok */ }
    return false;
  };
  const kur = () => {
    UG.css([
      '#gozluk { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 8; background: #000; touch-action: none; }',
      '#app#app.gozluk #view, #app#app.gozluk #osd { left: 0; top: 0; right: auto; bottom: auto; width: var(--gzw); height: var(--gzh); border-radius: 0; }',
    ].join('\n'));
    tuval = document.createElement('canvas');
    tuval.id = 'gozluk'; tuval.hidden = true;
    tuval.setAttribute('aria-label', 'Gözlük görünümü: duraklatmak için dokun');
    tuval.addEventListener('pointerdown', (e) => { e.preventDefault(); UG.ui.pause(); });
    c = tuval.getContext('2d', { alpha: false });
    document.getElementById('app').appendChild(tuval);
  };
  // göz görüntüsü: mercek ekseni kutunun mercek aralığına (≈ 63 mm) otursun diye iki görüntü ortaya yakın durur
  const olcu = () => {
    const A = document.getElementById('app'), w = A.clientWidth, h = A.clientHeight, g = Math.round(Math.min(w * 0.425, h * 1.16)), y = Math.round(Math.min(h * 0.9, g / 1.25));
    return { w, h, g, y, sol: Math.round(w / 2 - 4 - g), sag: Math.round(w / 2 + 4), ust: Math.round((h - y) / 2) };
  };
  const sec = (on) => {
    if (on === acik) return;
    acik = on;
    const A = document.getElementById('app');
    if (on && !tuval) kur();
    if (on) { const o = olcu(); A.style.setProperty('--gzw', o.g + 'px'); A.style.setProperty('--gzh', o.y + 'px'); }
    A.classList.toggle('gozluk', on);
    tuval.hidden = !on;
    window.dispatchEvent(new Event('resize'));
  };
  const yazi = (metin, x, y, boy, renk) => {
    c.font = '700 ' + boy + 'px "Barlow Semi Condensed", "Barlow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = boy * 0.22; c.strokeStyle = 'rgba(5,9,11,0.85)'; c.strokeText(metin, x, y);
    c.fillStyle = renk || '#e9f5f3'; c.fillText(metin, x, y);
  };
  const _v = new THREE.Vector3();
  // sıradaki yerin yönü: ekran dışındaysa kenarda ok
  const ok = (x, y, w, h) => {
    const o = G.seq[G.cur];
    if (!o || !o.c || o.t === 'tag') return;
    _v.copy(o.c).applyMatrix4(G.camera.matrixWorldInverse);
    const arka = _v.z > -0.1, ax = _v.x, ay = _v.y;
    _v.copy(o.c).project(G.camera);
    if (!arka && Math.abs(_v.x) < 0.8 && Math.abs(_v.y) < 0.75) return;
    const a = Math.atan2(ax, ay), k = 1 / Math.max(Math.abs(Math.sin(a)) / (w * 0.4), Math.abs(Math.cos(a)) / (h * 0.36));
    c.save();
    c.translate(x + w / 2 + Math.sin(a) * k, y + h / 2 - Math.cos(a) * k); c.rotate(a);
    c.fillStyle = '#19d3c5'; c.strokeStyle = 'rgba(5,9,11,0.85)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke();
    c.restore();
  };

  UG.ekle({
    ad: 'gozluk',
    kur(game) {
      G = game;
      if (!('ontouchstart' in window) && !navigator.maxTouchPoints) return;          // bilgisayarda gözlük zaten ayrı ekrandır
      UG.ui.ayarSec({
        ad: 'Gözlük görünümü', anahtar: 'gozluk', sec: [[0, 'Kapalı'], [1, 'Açık']],
        yardim: 'Telefonu gözlük kutusuna takıp oyun koluyla uçmak için görüntüyü iki göze böler. Dokununca oyun duraklar.',
      });
    },
    baslat() { uyari = false; },
    kare() {
      if (!UG.settings.gozluk && !acik) return;
      if (sayac-- <= 0) { sayac = 20; kol = kolVar(); }
      const s = G.state, ucus = s === 'count' || s === 'fly' || s === 'crash' || s === 'done';
      const A = document.getElementById('app');
      if (ucus && UG.settings.gozluk && !kol && !uyari) { uyari = true; G.hud.toast('Gözlük görünümü için oyun kolu ya da kumanda bağla', false, 4); }
      sec(!!(ucus && UG.settings.gozluk && kol && A.clientWidth > A.clientHeight));
    },
    menu() { if (acik) sec(false); },
    duraklat() { if (acik) sec(false); },
    cizildi() {
      if (!acik) return;
      const o = olcu(), d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(o.w * d), H = Math.round(o.h * d), h = G.hud, osd = document.getElementById('osd');
      if (tuval.width !== W || tuval.height !== H) { tuval.width = W; tuval.height = H; }
      c.setTransform(d, 0, 0, d, 0, 0);
      c.fillStyle = '#000'; c.fillRect(0, 0, o.w, o.h);
      for (let i = 0; i < 2; i++) {
        const x = i ? o.sag : o.sol, y = o.ust, w = o.g, k = o.y;
        c.save();
        c.beginPath(); c.moveTo(x + 14, y); c.arcTo(x + w, y, x + w, y + k, 14); c.arcTo(x + w, y + k, x, y + k, 14); c.arcTo(x, y + k, x, y, 14); c.arcTo(x, y, x + w, y, 14); c.clip();
        c.drawImage(G.renderer.domElement, x, y, w, k);
        if (osd && !osd.hidden && osd.width > 1) c.drawImage(osd, x, y, w, k);
        ok(x, y, w, k);
        const say = h.countEl.textContent, m = x + w / 2;
        if (say) yazi(say, m, y + k * 0.36, 44, '#19d3c5');
        if (h.toastEl.classList.contains('on')) yazi(h.toastEl.textContent, m, y + k * 0.22, Math.min(15, (w * 1.7) / Math.max(12, h.toastEl.textContent.length)));
        if (h.warnEl.textContent) yazi(h.warnEl.textContent, m, y + k * 0.78, 15, '#ffb547');
        if (G.nGates) yazi(Math.min(G.cur, G.nGates) + '/' + G.nGates, m, y + 13, 13);
        c.restore();
      }
    },
  });
  UG.gozluk = { get acik() { return acik; } };
})();
