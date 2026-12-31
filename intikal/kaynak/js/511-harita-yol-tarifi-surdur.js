// ===== Süren yol tarifi uygulama kapansa da kaldığı yerden sürer (v269) =====
// iPhone arkada duran uygulamayı kapatır; dönünce yönlendirme (510) yitiyor, varış yeniden aranıyordu. Yönlendirme başlayınca yolu ve noktaları
// (it_yt), giderken yoldaki yer ile kalan süre (it_ytSon) telefona yazılır; uygulama açılınca aynı yol, yeniden hesaplanmadan ve internetsiz
// sürer. Bitirilince ve varılınca ikisi de silinir.

/* Yolun saklanan hâli: çizgi sıkıştırılır, adımların yalnız yönlendirmenin okuduğu alanları kalır (300 km ≈ 60 KB).
   Adım: [uzunluk, süre, tür, enlem, boylam, yolun adı, durak no, yola uzaklık] */
function ytYolYaz(s) {
  return {
    d: s.d,
    s: s.s,
    via: s.via,
    g: cizgiYaz(s.g),
    H: s.H,
    st: s.st.map(x => {
      const m = x.maneuver || {},
        l = m.location || [null, null];
      return [
        +(+x.distance || 0).toFixed(1),
        +(+x.duration || 0).toFixed(1),
        m.type || '',
        l[1],
        l[0],
        (yolNo(x.ref) + ' ' + (x.name || '')).trim().slice(0, 40),
        x._durak || 0,
        x.bag || 0
      ];
    })
  };
}
function ytYolOku(k) {
  return {
    d: k.d,
    s: k.s,
    via: k.via,
    g: cizgiCoz(k.g),
    H: k.H,
    st: k.st.map(([distance, duration, type, la, lo, ref, dur, bag]) =>
      Object.assign(
        { distance, duration, ref, maneuver: { type, location: la == null ? null : [lo, la] } },
        dur ? { _durak: dur } : {},
        bag ? { bag } : {}
      )
    )
  };
}
// Yönlendirme başladı ya da yeni yola geçildi: yolun tamamı yalnız burada yazılır
function ytSakla() {
  store.set('it_yt', {
    v: 1,
    n: YT.n.map(x => ({ ad: x.ad, ll: x.ll, ben: x.ben ? 1 : 0 })),
    y: ytYolYaz(YT.R[YT.sec]),
    tu: YT.tut ? 1 : 0
  });
  ytYerSakla(1);
}
/* Yoldaki yer (yer, bi), başladığı an (bas), son konum ve yön, varılan duraklar (b), kalan süre (sn): yarım dakikada bir; durağa varınca ve uygulama arkaya
   giderken hemen */
function ytYerSakla(hemen) {
  const s = YT.R[YT.sec];
  if (!YT.nav || !s || (!hemen && Date.now() - YT.yazT < 30000)) return;
  YT.yazT = Date.now();
  store.set('it_ytSon', {
    t: YT.yazT,
    bas: YT.basT,
    ll: YT.yonLL,
    yon: YT.yon,
    yer: YT.yer,
    bi: YT.bi,
    sn: YT.sn,
    b: ytListe(s)
      .filter(x => x.dur && x.soylendi)
      .map(x => x.dur)
  });
}
function ytUnut() {
  store.del('it_yt');
  store.del('it_ytSon');
}
window.addEventListener('pagehide', () => ytYerSakla(1));
document.addEventListener('visibilitychange', () => document.hidden && ytYerSakla(1));
/* Uygulama açıldı (730 basla). Kalan sürenin bir buçuk katı ve yarım saat geçtiyse yol çoktan bitmiştir. Kalan süre dolduysa bu arada varılmış
   olabilir: önce bulunulan yere bakılır, varışın yanındaysa sürdürülmez. Açık pencerenin, menünün ve haritayı kullanan işin üstüne açılmaz,
   kapanması beklenir */
async function ytSurdur() {
  const K = store.get('it_yt'),
    S = store.get('it_ytSon'),
    gecti = Date.now() - ((S && S.t) || 0);
  if (!K && !S) return;
  if (YT.acik || !K || K.v !== 1 || !S || !(gecti < 30 * 60000 + 1500 * S.sn)) return YT.nav || ytUnut();
  const B = document.body.classList,
    mesgul = () => pencereUst() || $('cekmece').classList.contains('acik') || OLC.on || EV_OZEL.some(x => x !== 'ytAcik' && B.contains(x));
  if (gecti > S.sn * 1000 && !mesgul()) {
    const b = await ytBenKonum();
    if (b && !b.eski && hav(b.ll, K.n[K.n.length - 1].ll) < 500) return ytUnut();
    if (YT.acik) return YT.nav || ytUnut();
  }
  if (mesgul()) return setTimeout(ytSurdur, 3000);
  ytUnut(); // açılamayan bir kayıt uygulamayı her açılışta bozmasın; açılınca yeniden yazılır (ytNavBasla)
  try {
    ytAc({ n: K.n.map(x => (x.ben ? x : { ad: x.ad, ll: x.ll })), yol: ytYolOku(K.y), son: S, tut: K.tu });
    surerYaz('Yol tarifi', 'Yol tarifi kaldığı yerden sürüyor'); // 164
  } catch (_) {
    ytKapat();
  }
}
