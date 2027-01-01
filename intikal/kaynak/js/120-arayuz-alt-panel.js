// ---- Ayrıntılar: çubuktaki "Ayrıntı" düğmesi açar, kapatır ----
// Harita ekranında (31) iki hâli vardır: kapalı (gövdede panel-kucuk: yalnız o an gereken satır) ve açık. Çubuğun üstünde yerinde açılır; çubuk,
// düğme ve alttaki parçalar yerinden oynamaz, hiçbir şey kaymaz, parmağı izlemez (v264, kullanıcının isteği). Güzergah satırına (560) ve
// yolda kalan süreye dokunmak ya da onları yukarı/aşağı çekmek de aynı işi görür. Son hâli hatırlanır (it_kucuk). Sütunlu düzende (yatay
// telefon, büyük ekran: 005 SUTUN) ayrıntılar hep açıktır.
const PANEL = { kucult: () => {}, degis: () => {} }; // kucult: yola çıkınca harita öne gelsin (390 startStop); degis: 560 anaGuzTikla
(() => {
  const P = $('panel'),
    T = $('tutamak'),
    D = P.querySelector('.panel-durum');
  let acik = store.get('it_kucuk') === 0; // açılışta harita görünsün: kapalı (kullanıcı açık bıraktıysa öyle kalır)
  const yaz = () => {
    sinifYaz(document.body, 'panel-kucuk', !acik && !SUTUN.matches);
    T.setAttribute('aria-expanded', String(acik));
    T.setAttribute('aria-label', acik ? 'Ayrıntıları kapat' : 'Ayrıntıları aç');
  };
  const icYaz = () => {
    try {
      noktaListYaz(); // kapalıyken yazılmaz (100, 470)
      yolYerYaz();
    } catch (_) {}
  };
  const kur = a => {
    if (a === acik) return;
    acik = a;
    yaz();
    store.set('it_kucuk', a ? 0 : 1);
    if (a) icYaz();
    else P.querySelector('.panel-icerik').scrollTop = 0;
  };
  PANEL.degis = () => kur(!acik);
  PANEL.kucult = () => kur(false);
  // yukarı çekince açılır, aşağı çekince kapanır; çekişin ardından gelen dokunuş düğmenin kendi işini başlatmaz
  let iz = null,
    yut = 0;
  [T, D, $('anaGuz'), $('navEta')].forEach(el => {
    el.addEventListener('pointerdown', e => {
      iz = SUTUN.matches || document.body.classList.contains('ev') ? null : { id: e.pointerId, y: e.clientY };
    });
    el.addEventListener('pointerup', e => {
      const dy = iz && iz.id === e.pointerId ? e.clientY - iz.y : 0;
      iz = null;
      if (Math.abs(dy) < 30) return;
      yut = Date.now();
      kur(dy < 0);
    });
    el.addEventListener('pointercancel', () => (iz = null));
    el.addEventListener(
      'click',
      e => {
        if (Date.now() - yut > 400) return;
        e.stopPropagation();
        e.preventDefault();
      },
      true
    );
  });
  T.addEventListener('click', PANEL.degis);
  $('navEta').addEventListener('click', PANEL.degis);
  T.addEventListener('keydown', e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    kur(e.key === 'ArrowUp');
  });
  D.addEventListener('click', e => {
    if (!acik && !e.target.closest('button,a,.gpsDur')) kur(true);
  });
  yaz();
  try {
    olcuDegisince(SUTUN, () => {
      yaz();
      if (SUTUN.matches) icYaz();
    });
  } catch (_) {}
})();
