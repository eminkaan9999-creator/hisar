// ===== Yüzer göstergeler: basılı tut → sürükle (yeri hatırlanır) =====
// Hız göstergesi ve konum şeridi haritanın üstünde istenen yere taşınabilir (harita düğmeleri ve varış bilgisi yerindedir).
// Kayma yalnız translate ile (--w-x / --w-y, .ana-tasindi); gösterge haritanın kutusu içinde tutulur: panel büyüyüp harita
// küçülünce gösterge görünür kalır, panel küçülünce kullanıcının bıraktığı yere döner (kayıtlı yer değişmez).
// it_wPos: { v: 3, <kimlik>: [x, y] }. Eski kayıtlar başka yerleşime göreydi: okunmaz.
const YUZER = { id: ['navHiz', 'gpsSerit'], P: { v: 3 } };
(() => {
  const k = store.get('it_wPos');
  if (k && k.v === 3) YUZER.P = k;
})();
// Kayıtlı yeri haritanın kutusuna sığdırarak uygular (ölçülemiyorsa, ör. gizliyken, olduğu gibi)
const yuzerUygula = (e, i) => {
  if (!e) return;
  const v = YUZER.P[i];
  if (!Array.isArray(v)) {
    e._w = null;
    e.classList.remove('ana-tasindi');
    e.style.removeProperty('--w-x');
    e.style.removeProperty('--w-y');
    return;
  }
  let [x, y] = v;
  const k = $('mapw').getBoundingClientRect();
  if (e.offsetParent && k.width && k.height) {
    const r = e.getBoundingClientRect(),
      [ax, ay] = e._w || [0, 0],
      sol = r.left - ax,
      ust = r.top - ay;
    x = Math.round(Math.max(k.left + 4 - sol, Math.min(x, k.right - 4 - sol - r.width)));
    y = Math.round(Math.max(k.top + 4 - ust, Math.min(y, k.bottom - 4 - ust - r.height)));
  }
  e._w = [x, y];
  e.style.setProperty('--w-x', x + 'px');
  e.style.setProperty('--w-y', y + 'px');
  e.classList.add('ana-tasindi');
};
(() => {
  YUZER.id.forEach(i => {
    const e = $(i);
    if (!e) return;
    let t = 0,
      sx = 0,
      sy = 0,
      b0 = null,
      aktif = false,
      yut = false,
      pid = null,
      kare = 0;
    e.addEventListener('pointerdown', ev => {
      if (ev.button > 0) return;
      sx = ev.clientX;
      sy = ev.clientY;
      b0 = (e._w || [0, 0]).slice();
      pid = ev.pointerId;
      clearTimeout(t);
      t = setTimeout(() => {
        aktif = true;
        yut = true;
        e.classList.add('ana-surukle');
        try {
          titret(15);
        } catch (_) {}
        try {
          e.setPointerCapture(pid);
        } catch (_) {}
      }, 380);
    });
    e.addEventListener('pointermove', ev => {
      if (!aktif) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) clearTimeout(t);
        return;
      }
      ev.preventDefault();
      const x = Math.round(b0[0] + ev.clientX - sx),
        y = Math.round(b0[1] + ev.clientY - sy);
      e._w = [x, y];
      if (!kare)
        kare = requestAnimationFrame(() => {
          kare = 0;
          if (!e._w) return;
          e.style.setProperty('--w-x', e._w[0] + 'px');
          e.style.setProperty('--w-y', e._w[1] + 'px');
          e.classList.add('ana-tasindi');
        });
    });
    const bit = () => {
      clearTimeout(t);
      if (!aktif) return;
      aktif = false;
      if (kare) cancelAnimationFrame(kare);
      kare = 0;
      e.classList.remove('ana-surukle');
      // bırakılan yer önce olduğu gibi uygulanır (ölçüm doğru olsun), sonra kutuya sığdırılıp kaydedilir
      const w = (e._w || [0, 0]).slice();
      e.style.setProperty('--w-x', w[0] + 'px');
      e.style.setProperty('--w-y', w[1] + 'px');
      e.classList.add('ana-tasindi');
      YUZER.P[i] = w;
      yuzerUygula(e, i);
      YUZER.P[i] = e._w.slice();
      store.set('it_wPos', YUZER.P);
      setTimeout(() => {
        yut = false;
      }, 350);
    };
    e.addEventListener('pointerup', bit);
    e.addEventListener('pointercancel', bit);
    e.addEventListener(
      'click',
      ev => {
        if (yut) {
          ev.stopPropagation();
          ev.preventDefault();
        }
      },
      true
    );
    e.addEventListener('contextmenu', ev => ev.preventDefault());
    yuzerUygula(e, i);
  });
  // harita kutusu değişince (panel boyu, ekran dönmesi) taşınmış göstergeler yeniden sığdırılır
  let rT = 0;
  const yeniden = () => {
    clearTimeout(rT);
    rT = setTimeout(() => YUZER.id.forEach(i => YUZER.P[i] && yuzerUygula($(i), i)), 120);
  };
  try {
    new ResizeObserver(yeniden).observe($('mapw'));
  } catch (_) {
    addEventListener('resize', yeniden);
  }
})();
// Açık bant (.bant.acik: bilgi notu, planlar, hızlı konvoy, yeni sürüm; konvoy uyarı yuvası .ana-uyari; ölçme şeridi, 500) haritanın üst kısmını
// örter: örtülen boy #mapw'ye --bant-ust olarak yazılır, harita üstü katmanlar (anlık konum şeridi, düğme kutusu) bandın altından başlar.
// Bant açılıp kapanınca boyu 0 ↔ h olur: gözlemci yalnız bu değişimlerde çalışır. Kayarak giriş (transform) ölçümü bozmasın
// diye offsetTop kullanılır.
let bantIzle = () => {}; // sonradan kurulan bandı da izletir
(() => {
  const mw = $('mapw'),
    B = [...document.querySelectorAll('.bant,.ana-uyari')];
  if (!mw || !B.length || typeof ResizeObserver !== 'function') return;
  const olc = () => {
    let alt = 0;
    B.forEach(b => {
      if (b.offsetHeight) alt = Math.max(alt, b.offsetTop + b.offsetHeight);
    });
    const v = alt ? Math.max(0, Math.round(alt - mw.getBoundingClientRect().top)) + 'px' : '';
    if (mw.style.getPropertyValue('--bant-ust') === v) return;
    if (v) mw.style.setProperty('--bant-ust', v);
    else mw.style.removeProperty('--bant-ust');
    navOlc();
  };
  try {
    const ro = new ResizeObserver(olc);
    B.forEach(b => ro.observe(b));
    bantIzle = b => {
      B.push(b);
      ro.observe(b);
    };
  } catch (_) {}
})();
// Haritadan yer seçilirken (varış, durak ekleme ve sürükleme, plan noktası, ölçme) harita bütün ekrandır: arama çubuğu, panel ve ana işler çekilir
// (31: body.haritaSec), yönerge üstte durur. Kipi açıp kapatanlar çağırır (350, 140, 500)
function haritaSecYaz() {
  sinifYaz(document.body, 'haritaSec', !!(HZ.hm || DZ.sec || DZ.surukle || PL.ekle || OLC.on));
}
// Göstergeleri varsayılan yerlerine alır (menü: "Gösterge yerlerini sıfırla")
function wSifirla() {
  YUZER.P = { v: 3 };
  store.set('it_wPos', YUZER.P);
  YUZER.id.forEach(i => yuzerUygula($(i), i));
  toast('Göstergeler varsayılan yerine alındı');
}
/* Hız halkası (v248): dolusu hız (tam 140 km/sa); sınıra 5 km/sa kala sarı, sınır 3 km/sa aşılınca kırmızı. Yanındaki levha geçerli
   sınırdır (490 hzSinir); sınır 0 ise (yalnız haritaya bakılıyor) levha ve renk yoktur */
function hizHalka(v, sinir) {
  const e = $('navHiz'),
    o = (Math.max(0, Math.min(140, +v || 0)) / 140).toFixed(3),
    s = Math.round(+sinir) || 0;
  if (e._hz !== o) {
    e._hz = o;
    e.style.setProperty('--hz', o);
  }
  sinifYaz(e, 'hizli', s > 0 && v > s + 3);
  sinifYaz(e, 'yakin', s > 0 && v > s - 5 && v <= s + 3);
  yaz($('nhS'), s || '');
  gizle($('nhS'), !s);
}
