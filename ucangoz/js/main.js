/* HİSAR UÇAN GÖZ — açılış ve ana döngü */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const $ = (id) => document.getElementById(id);
  const RATIO = { dusuk: 1.0, orta: 1.75, yuksek: 2.25 };
  const TIERS = ['dusuk', 'orta', 'yuksek'];

  function fail(msg) {
    const p = $('bootMsg');
    p.textContent = msg;
    p.className = 'err';
  }
  function say(msg) {
    const p = $('bootMsg');
    if (p.className !== 'err') p.textContent = msg;
  }

  function boot() {
    const app = $('app'), canvas = $('view');
    const st = U.store.load();
    const settings = Object.assign({ mode: 'kolay', cam: 'fpv', stick: 2, sens: 100, sound: 1, gfx: 'orta', float: 1, frame: 1 }, UG.ayarVarsayilan, st.settings || {});
    if (!UG.MODES[settings.mode]) settings.mode = 'kolay';
    if (!RATIO[settings.gfx]) settings.gfx = 'orta';

    // kamera görüntüsü (geniş aralıklı ara bellek) bu cihazda çalışıyorsa kenar yumuşatma orada yapılır
    const canPost = !/[?&]post=0/.test(location.search) && UG.Post.probe();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !canPost && settings.gfx !== 'dusuk', powerPreference: 'high-performance', alpha: false, stencil: false });
    } catch (e) {
      fail('3B görüntü açılamadı. Sayfayı yenileyip tekrar dene.');
      return;
    }
    // gerçekçi görüntü: doğrusal ışık hesabı, film eğrisi, yumuşak gölge
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    let ratio = Math.min(window.devicePixelRatio || 1, RATIO[settings.gfx]);
    renderer.setPixelRatio(ratio);

    say('Dokular yükleniyor…');
    UG.tex.load(renderer).then(() => {
      say('Arazi hazırlanıyor…');
      setTimeout(() => {
        try { start(); } catch (e) { fail('Oyun açılırken hata oluştu: ' + (e && e.message ? e.message : e)); if (window.console) console.error(e); }
      }, 30);
    });

    function start() {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(70, 1, 0.08, 3200);
      const world = new UG.World(scene, renderer, settings.gfx);
      world.build(UG.keepOuts);
      const drone = new UG.Drone(scene);
      const input = new UG.Input($('zoneL'), $('zoneR'));
      const sound = new UG.Sound();
      const game = new UG.Game({ renderer, scene, camera, world, drone, input, sound, app, settings });
      UG.game = game; UG.world = UG.anaDunya = world; UG.settings = settings; UG.renderer = renderer;
      game.applySettings();
      world.mapCanvas();
      const sahneler = [scene];                                   // kurulan bütün dünyaların sahneleri
      const post = new UG.Post(renderer);
      UG.post = post;
      const syncPost = () => {
        const w = game.world;
        post.set(canPost && w.quality !== 'dusuk', w.quality === 'yuksek', sahneler.concat(UG.models.sharedList));
        app.classList.toggle('post', post.on);
        game.post = post.on;
        if (w.post !== post.on) w.setPost(post.on);
      };
      game.onSaha = (w) => {
        if (sahneler.indexOf(w.scene) < 0) sahneler.push(w.scene);
        for (let i = sahneler.length - 1; i > 0; i--) if (sahneler[i].userData.bitti) sahneler.splice(i, 1);   // boşaltılan haritalar
        if (w.quality !== world.quality) w.setQuality(world.quality);
        syncPost();
      };
      const present = (dt) => {
        const w = game.world, fx = game.fx;
        if (post.on) {
          post.render(game.scene, camera, dt, { atmo: w.atmo, thermal: w.thermal, cam: fx.cam, glitch: fx.glitch, cut: fx.cut, fx });
          fx.cut = false;
          if (!post.on) syncPost();
        } else renderer.render(game.scene, camera);
        UG.cagir('cizildi', dt);
      };
      syncPost();

      const size = () => {
        const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);   // kumanda görünümünde ekran, sayfadan dardır
        if (w !== game.W || h !== game.H || renderer.getPixelRatio() !== game.pr) {
          game.pr = renderer.getPixelRatio();
          game.resize(w, h);
          if (game.state !== 'pause') present(0);   // boyut değişince tuval silinir: boş kare görünmesin
        }
      };
      UG.applyGfx = () => {
        ratio = Math.min(window.devicePixelRatio || 1, RATIO[settings.gfx]);
        renderer.setPixelRatio(ratio);
        world.setQuality(settings.gfx);
        if (game.world !== world) game.world.setQuality(settings.gfx);
        syncPost();
        size();
      };
      size();
      window.addEventListener('resize', size);
      window.addEventListener('orientationchange', () => setTimeout(size, 250));
      if (window.ResizeObserver) { const ro = new ResizeObserver(size); ro.observe(app); ro.observe(canvas); }

      UG.ui = new UG.UI(game, settings);
      UG.cagir('kur', game);

      // uçarken ekran kararmasın (telefon destekliyorsa); menüde bırakılır
      let uyanik = null, isteniyor = false;
      const ekranAcik = (on) => {
        if (!navigator.wakeLock) return;
        if (on && !uyanik && !isteniyor) {
          isteniyor = true;
          navigator.wakeLock.request('screen').then((k) => { isteniyor = false; uyanik = k; k.addEventListener('release', () => { uyanik = null; }); }, () => { isteniyor = false; });
        } else if (!on && uyanik) { uyanik.release().catch(() => {}); uyanik = null; }
      };
      UG.ekle({
        ad: 'ekran',
        baslat() { ekranAcik(true); }, surdur() { ekranAcik(true); }, menu() { ekranAcik(false); }, duraklat() { ekranAcik(false); },
      });

      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('boot').classList.remove('out'); fail('Görüntü bağlantısı koptu. Sayfayı yenile.'); });
      // çift dokunuşla yakınlaşmayı ve sayfa kaymasını engelle
      document.addEventListener('gesturestart', (e) => e.preventDefault());
      document.addEventListener('dblclick', (e) => e.preventDefault());

      let last = performance.now(), frames = 0, tAcc = 0, slow = 0, warm = 6, lastState = '', probe = null, locked = false;
      const near30 = (f) => f > 27 && f < 32;
      // telefon zorlanıyorsa önce çözünürlüğü, yetmezse gölge ve çimeni azalt.
      // Ekran 30 kareye sabitse (düşük güç modu) düşürmek işe yaramaz: bir kez dener, fark yoksa geri alır.
      function adapt(fps) {
        if (probe) {
          if (near30(fps) && near30(probe.fps)) { ratio = probe.ratio; renderer.setPixelRatio(ratio); size(); locked = true; }
          probe = null; slow = 0;
          return;
        }
        if (fps < 25 || (fps < 45 && !(locked && near30(fps)))) slow++; else slow = 0;
        if (slow < 2) return;
        slow = 0;
        if (ratio > 1.05) { probe = { ratio, fps }; ratio = Math.max(1, ratio - 0.25); renderer.setPixelRatio(ratio); size(); }
        else if (!near30(fps)) {
          const w = game.world, i = TIERS.indexOf(w.quality);
          if (i > 0) { w.setQuality(TIERS[i - 1]); if (w !== world) world.setQuality(TIERS[i - 1]); syncPost(); }
        }
      }
      function frame(now) {
        requestAnimationFrame(frame);
        const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, raw);
        last = now;
        if (UG.manual) return; // denemelerde döngü dışarıdan sürülür
        game.update(dt);
        if (game.state === 'pause') return; // duraklatılınca pil harcama
        present(dt);
        if (game.state !== lastState) { lastState = game.state; warm = Math.max(warm, 4); frames = 0; tAcc = 0; }   // geçişlerdeki derleme takılmalarını sayma
        frames++; tAcc += raw;
        if (tAcc >= 2) {
          const fps = frames / tAcc;
          frames = 0; tAcc = 0;
          if (warm > 0) warm -= 2; else adapt(fps);
        }
      }
      requestAnimationFrame(frame);
      UG.step = (dt, render) => { game.update(dt); if (render) present(dt); };
      UG.present = present;
      requestAnimationFrame(() => $('boot').classList.add('out'));
      UG.ready = true;
    }
  }

  if (!window.THREE) fail('Oyun dosyaları yüklenemedi. Bağlantını kontrol edip sayfayı yenile.');
  else {
    try { boot(); } catch (e) { fail('Oyun açılırken hata oluştu: ' + (e && e.message ? e.message : e)); if (window.console) console.error(e); }
  }
})();
