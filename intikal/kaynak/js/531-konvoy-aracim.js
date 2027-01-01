// ===== Aracım (v252): intikali yürüten telefon konvoyun hangi aracında =====
/* Haritadaki, üst hattaki ve bilgi notu görselindeki araç, intikali yürüten telefonun içinde bulunduğu araçtır. v251'e dek hep notun ilk
   aracı (konvoy komutanının aracı) ya da telefonun eskiden katıldığı araç çiziliyordu: öbür araçta giden kullanıcı kendini yanlış araçta
   görüyordu.
   Sıra (aracim): konvoya katıldığı araç → bu telefonda seçilen araç (it_aracim) → öbür araçların hepsinde telefon varsa kalan araç →
   komutanı bu hesabın sahibi olan araç → ilk araç. Birden çok araç varken seçim yapılmadıysa yola çıkınca (süren intikalde uygulama
   açılınca) bir kez sorulur; haritada aracın resmine ya da Konvoy durumunda kendi satırındaki kaleme dokununca her zaman değişir. Araç ana
   satırla da gider (av: { p: plaka, t: tip }): izleyen telefonlar aynı aracı görür. */
// Notta yazılı araçlar [{ i, plaka, tip, kom }]; boş satırlar atlanır
function aracimNot() {
  return (Array.isArray(N().arac) ? N().arac : [])
    .map((a, i) => ({ i, plaka: nbS(a && a.plaka), tip: nbS(a && a.tip), kom: nbS(a && a.kom) }))
    .filter(a => a.plaka || a.tip || a.kom);
}
// Aday araçlar: notta yazılılar ve bu telefonun daha önce katıldığı araç (notta yoksa; i = -2)
function aracimAday() {
  const A = aracimNot(),
    e = store.get('it_arac') || {},
    p = nbPk(e.plaka),
    t = nbS(e.tip);
  if (p ? !A.some(a => nbPk(a.plaka) === p) : t && !A.some(a => a.tip === t))
    A.push({ i: -2, plaka: nbS(e.plaka), tip: t, kom: nbS(e.kom) });
  return A;
}
// Araç listesinin imzası: liste değişmedikçe seçim geçerlidir, soru yinelenmez
const aracimImza = A => A.map(a => nbPk(a.plaka) || a.tip + '|' + a.kom).join('~');
// Bu telefonda seçilen araç; seçim yapılmadıysa ya da o araç artık listede yoksa null. i = -1: listede olmayan araç (yalnız tipi)
function aracimSecili(A) {
  const s = store.get('it_aracim');
  if (!s || typeof s !== 'object') return null;
  const ayni = s.im === aracimImza(A),
    a = s.p ? A.find(x => nbPk(x.plaka) === s.p) : ayni ? A.find(x => x.i === s.i) : null;
  if (a) return Object.assign({}, a, { tip: a.tip || nbS(s.t) });
  return s.i === -1 && ayni ? { i: -1, plaka: '', tip: nbS(s.t), kom: '' } : null;
}
/* Konvoya araç olarak katılmış telefon, takibi yolda alınca da katıldığı araçtadır (v271): takibi alan 000 222 arızalanınca haber herkese
   notun ilk aracının plakasıyla gidiyordu. Uygulaması yeniden açılan telefonda katılım kaydından bilinir (480 aracKart onu seçilen araç
   yapar). Katıldıktan sonra başka araç seçildiyse (an) seçilen geçerlidir */
function aracimKatilan(A) {
  const e = ((AR.w != null || (aracRol() && store.get('it_aracAktif'))) && store.get('it_arac')) || {},
    s = store.get('it_aracim') || {};
  if (e.tur === 'kisi' || !nbPk(e.plaka) || s.an > (store.get('it_aracBas') || 0)) return null;
  return A.find(a => nbPk(a.plaka) === nbPk(e.plaka)) || null;
}
// Adın kelimeleri; rütbe kısaltmaları (nokta ile biten) atılır
const aracimAd = s =>
  adDuzelt(s)
    .replace(/[^\s.]+\./g, ' ')
    .toLocaleLowerCase('tr')
    .split(/\s+/)
    .filter(Boolean);
// İki ad aynı kişinin mi: kısa olanın bütün kelimeleri (en az ikisi) öbüründe geçiyor
function aracimAyniKisi(a, b) {
  const [k, u] = [aracimAd(a), aracimAd(b)].sort((x, y) => x.length - y.length);
  return k.length > 1 && k.every(w => u.includes(w));
}
// Tipi yazılmamış ilk araç yerine: tipi yazılı araçların hepsi aynı tipteyse o tip
function aracimIlk(A) {
  const a = A[0] || { i: 0, plaka: '', tip: '', kom: '' },
    T = [...new Set(A.map(x => x.tip).filter(t => t && t !== 'Diğer'))];
  return a.tip && a.tip !== 'Diğer' ? a : Object.assign({}, a, { tip: T.length === 1 ? T[0] : '' });
}
// Telefonu konvoya katılmamış tek araç kaldıysa o (öbür telefonların satırları son 6 saatten); yoksa null
function aracimKalan(A) {
  const D = (AR.L || []).filter(o => o && o.tur !== 'kisi' && !o.ayril && Date.now() - o.t < 6 * 3600e3).map(o => nbPk(o.plaka)),
    K = A.filter(a => !nbPk(a.plaka) || !D.includes(nbPk(a.plaka)));
  return K.length === 1 && A.length > 1 ? K[0] : null;
}
// Bu telefonun bilinen aracı; bilinmiyorsa null. Notta tek araç varsa ve başka telefon onunla katılmamışsa odur
function aracimBilinen(A) {
  const ad_ = (kimBilgi() || {}).ad || '',
    s = aracimKatilan(A) || aracimSecili(A) || aracimKalan(A) || A.find(a => a.kom && aracimAyniKisi(a.kom, ad_));
  return s || (A.length === 1 && !(AR.L || []).some(o => o.tur !== 'kisi' && nbPk(o.plaka) === nbPk(A[0].plaka)) ? A[0] : null);
}
// Bu telefonun aracı { i, plaka, tip, kom }: hep bir değer döner (bilinmiyorsa notun ilk aracı, o da yoksa alanları boş)
function aracim() {
  try {
    const A = aracimAday();
    return aracimBilinen(A) || aracimIlk(A);
  } catch (_) {
    return { i: 0, plaka: '', tip: '', kom: '' }; // açılışta not ve araç alanları henüz kurulmadı
  }
}
// Bu telefonun kesin bilinen plakası; bilinmiyorsa '' (v259: aracı yazılmamış telefonda kontrol formu konvoy komutanının plakasıyla açılıyordu)
function benimPlaka() {
  const a = store.get('it_arac') || {},
    s = a.plaka ? a : watchId != null ? aracim() : aracimSecili(aracimAday());
  return (s && s.plaka) || '';
}
/* Bu telefonun kendi hareketi { ll, sp, t, taze }: intikali yürütüyorsa takibin, konvoyda araçsa aracın konumu; ikisi de değilse ll null.
   Hız 30 saniyeden eski konumdan okunmaz (0): konum gelmezken son hızla "izinsiz hareket", "araç hareket hâlinde" yazılıyordu. İzleyen
   telefonda speed ve lastFix ana konvoyundur, bu telefonun değil (v259) */
function benimHareket() {
  const tk = watchId != null,
    ar = !tk && AR.w != null,
    t = (tk ? lastFixT : ar ? AR.ft : 0) || 0,
    taze = !!t && Date.now() - t < 30000;
  return { ll: tk ? lastFix : ar ? AR.ll : null, sp: taze ? (tk ? speed : AR.sp) || 0 : 0, t, taze };
}
/* Ana konvoyun aracı { plaka, tip }: yürüten telefonda kendi aracı; izleyen ve konvoya araç olarak katılan telefonda ana satırla gelen,
   yürüten telefon eski sürümse notun ilk aracı */
function anaArac() {
  if (watchId != null) return aracim();
  try {
    return (!CS.izle && aracimSecili(aracimAday())) || CS.anaArac || aracimIlk(aracimNot());
  } catch (_) {
    return { plaka: '', tip: '' };
  }
}
// Ana satıra yazılan araç (080 durumYuku) ve satırdan okunması (090 uzakIsle). k: bilinen araç; yoksa notun ilk aracı sanılıyordur
function aracimYayin() {
  const a = aracim();
  return a.plaka || a.tip ? { p: a.plaka.slice(0, 24), t: a.tip.slice(0, 60), k: aracimBilinen(aracimAday()) ? 1 : 0 } : undefined;
}
function anaAracOku(v) {
  CS.anaArac =
    v && typeof v === 'object' && (v.p || v.t) ? { plaka: nbS(v.p).slice(0, 24), tip: nbS(v.t).slice(0, 60), k: +v.k || 0 } : null;
}

// ---- "Hangi araçtasınız?" penceresi ----
const aracimSil = tip => '<span class="arac-sil">' + aracGorsel(aracGorSinif(tip), tip, 60) + '</span>';
function aracimSatir(a, secili) {
  const alt = [a.plaka ? a.tip : '', a.kom].filter(Boolean).join(' · ');
  return (
    '<button type="button" class="satir' +
    (secili ? ' secili' : '') +
    '" data-is="sec" data-no="' +
    a.i +
    '" aria-pressed="' +
    !!secili +
    '">' +
    aracimSil(a.tip) +
    '<span class="satir-govde"><span class="satir-ad kes-2">' +
    esc(a.plaka || a.tip || a.kom) +
    '</span>' +
    (alt ? '<span class="satir-alt kes-2">' + esc(alt) + '</span>' : '') +
    '</span>' +
    (secili ? ik('onay', 'satir-ok') : '') +
    '</button>'
  );
}
// tipNo: tipi seçilecek araç (-1: listede olmayan araç); verilmezse araçlar listelenir
function aracimCiz(tipNo) {
  const ov = aracimAc.ov,
    A = aracimAday();
  if (!A.length) tipNo = -1;
  ov._tipNo = tipNo;
  const tipten = tipNo != null,
    s = tipten ? null : aracim();
  yaz(ov.querySelector('.p-baslik'), tipten ? 'Aracınızın tipi' : 'Hangi araçtasınız?');
  htmlYaz(
    ov.querySelector('.p-govde'),
    tipten
      ? '<div class="liste">' +
          TIPLER.filter(t => t !== 'Diğer')
            .map(
              t =>
                '<button type="button" class="satir sikisik" data-tip="' +
                esc(t) +
                '">' +
                aracimSil(t) +
                '<span class="satir-govde"><span class="satir-ad">' +
                esc(t) +
                '</span></span></button>'
            )
            .join('') +
          '</div><div class="eylemler ub-3">' +
          (A.length ? '<button type="button" class="dugme" data-is="geri">Geri</button>' : '') +
          '<button type="button" class="dugme" data-is="hepsi">Bütün araç tipleri</button></div>'
      : '<p class="aciklama">Haritada, bilgi notunda ve sizi izleyen telefonlarda bu araç görünür.</p><div class="liste ub-3">' +
          A.map(a => aracimSatir(a, s && s.i === a.i)).join('') +
          '<button type="button" class="satir" data-is="baska"><span class="satir-ik">' +
          ik('arti') +
          '</span><span class="satir-govde"><span class="satir-ad">Başka bir araç</span></span>' +
          ik('ileri', 'satir-ok') +
          '</button></div>'
  );
}
function aracimAc() {
  const ov = pencereKur('ovAracim', { tur: 'alt', baslik: 'Hangi araçtasınız?', govde: '' });
  if (!aracimAc.ov) {
    aracimAc.ov = ov;
    ov.addEventListener('click', aracimTik);
    // yanıtlanmadan kapatılan soru aynı araçlar için yinelenmez
    ov.addEventListener('pencere:kapandi', () => store.set('it_aracimSor', aracimImza(aracimAday())));
  }
  aracimCiz();
  pencereAc('ovAracim');
}
function aracimTik(e) {
  const b = e.target.closest('[data-is],[data-tip]');
  if (!b) return;
  const is = b.dataset.is,
    ov = aracimAc.ov;
  if (is === 'sec') {
    const a = aracimAday().find(x => x.i === +b.dataset.no);
    if (!a) aracimCiz();
    else if (a.tip) aracimSec(a);
    else aracimCiz(a.i); // tipi yazılmamış araç: resmi için tipi sorulur
  } else if (is === 'baska') aracimCiz(-1);
  else if (is === 'geri') aracimCiz();
  else if (is === 'hepsi') htmlYaz(ov.querySelector('.p-govde'), tipTamListe());
  else if (b.dataset.tip) {
    const a = aracimAday().find(x => x.i === ov._tipNo) || { i: -1, plaka: '' };
    aracimSec({ i: a.i, plaka: a.plaka, tip: b.dataset.tip });
  }
}
// Seçilen aracı saklar; harita, hat ve izleyen telefonlar hemen değişir
const aracimYaz = a => store.set('it_aracim', { im: aracimImza(aracimAday()), i: a.i, p: nbPk(a.plaka), t: a.tip, an: Date.now() });
function aracimSec(a) {
  aracimYaz(a);
  pencereKapat('ovAracim');
  render(false);
  try {
    kdCiz();
  } catch (_) {}
  if (watchId != null) yayinla(true);
  toast('Aracınız: ' + [a.plaka, a.tip].filter(Boolean).join(' · '));
}
/* Birden çok araç varken bu telefonun hangisinde olduğu seçilmediyse bir kez sorulur (390 startStop). Açık pencerenin kapanması, uygulamanın
   öne gelmesi beklenir; öbür araçların hepsinde telefon varsa sorulmaz */
function aracimSor() {
  let n = 0;
  const dene = () => {
    if (watchId == null || varisVar() || store.get('it_aracimSor') === '*') return;
    const A = aracimAday();
    if (A.length < 2 || aracimKatilan(A) || aracimSecili(A) || aracimKalan(A) || store.get('it_aracimSor') === aracimImza(A)) return;
    if (PENCERE.yigin.length || document.hidden || document.body.classList.contains('sarjda')) {
      if (++n < 60) aracimSor.z = setTimeout(dene, 2000);
      return;
    }
    aracimAc();
  };
  clearTimeout(aracimSor.z);
  aracimSor.z = setTimeout(dene, 2500);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && watchId != null) aracimSor();
});
// Kendi aracının resmine dokununca
bus.on('click', () => {
  if (!haritaSecimi(bus) && watchId != null) aracimAc();
});
