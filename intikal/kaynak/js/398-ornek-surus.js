// ===== Örnek sürüş (v278): aracı yürüten ve üstteki şerit =====
/* "Tümü" → "Örnek sürüş": uygulama, gerçek kayıtlara dokunmadan (002) yeniden açılır. "Yola çık"a basılınca örnek araç güzergahın yolunda
   ilerler; "Yol tarifi" başlatılırsa onun yolunda. Gerisini uygulama yoldaki gibi kendisi yapar: dönüşler, sesli tarif, hız ve sınır, geçiş
   saatleri, bilgi notu, varış, rapor.
   Hız: uygulamanın varış saatini hesapladığı hız, en çok yolun sınırının biraz altı; virajda, dönüşte ve durmadan önce düşer. Molada ve gece kalınacak işaretli noktada araç durur.
   "İlerlet" saati ve aracı birlikte hızla ileri alır: sıradaki noktaya 1 km kala olağan hıza döner; molada on beş dakika, konaklamada kalkış
   saati geçer ve araç kalkar. O sırada sesli uyarı okunmaz. Varıştan sonra intikalin kapanması için beklenen iki dakika da böyle geçer.
   Arkasından konvoyun öbür araçları gelir (399).
   Gösterimden sonra açık unutulan örnek gerçek intikal sanılmasın: arkada ya da (yola çıkılmamışken) dokunulmadan 10 dakika kalınca kendiliğinden
   kapanır. Şerit örnek boyunca durur. Bilgi notunda ve raporda "ÖRNEK" yazar (590, 070, 201, 220). */
const ORS = {
  G: null, // yürünen çizgi, başından uzaklıkları (C) ve 20 m'de bir en yüksek hızı (V; m/s)
  C: null,
  V: null,
  m: 0, // çizgide gidilen yol (m), hız (m/s)
  v: 0,
  t: 0, // son adım ve sıradakinin beklendiği an (performance.now): geç gelirse aradaki süre çizime gitmiştir
  sirT: 0,
  zt: 0,
  basT: 0, // "Yola çık"a basılan an
  varT: 0, // varış görüleli (performance.now)
  hed: 0, // ilerletme nerede biter: noktanın sırası (0: yolun sonu), oraya kaç metre kala; araç dururken saat kaçta (bit)
  pay: 0,
  bit: 0,
  gec: 0, // ilerletmeyle geçilen mola: araç kalkar
  dokT: 0, // son dokunuş (performance.now)
  yazT: 0, // it_ornek'in son yazıldığı an (performance.now) ve gerçek saati
  canli: 0
};
const ORS_ADIM = 20,
  ORN_ARA = 10 * 60000;
// Yürünen çizgide d metredeki yer
function ornekYer(d) {
  const { G, C } = ORS;
  let a = 0,
    b = C.length - 1;
  if (d >= C[b]) return G[b].slice();
  while (b - a > 1) {
    const o = (a + b) >> 1;
    if (C[o] <= d) a = o;
    else b = o;
  }
  const t = Math.max(0, d - C[a]) / (C[b] - C[a] || 1);
  return [G[a][0] + (G[b][0] - G[a][0]) * t, G[a][1] + (G[b][1] - G[a][1]) * t];
}
/* Çizginin uzaklıkları ve hızları: her yerde virajın izin verdiği hız (yana ivme 1,6 m/s²), sonra sondan başa doğru frene yetecek kadar
   düşürülür */
function ornekCizgi(G) {
  const C = [0];
  for (let i = 1; i < G.length; i++) C.push(C[i - 1] + hav(G[i - 1], G[i]));
  Object.assign(ORS, { G, C });
  const top = C[C.length - 1],
    n = Math.max(2, Math.ceil(top / ORS_ADIM) + 1),
    V = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const d = i * ORS_ADIM,
      o = ornekYer(d),
      a = ornekYer(Math.max(0, d - 40)),
      b = ornekYer(d + 40),
      f = d < 40 || d > top - 40 ? 0 : Math.abs(((rotaAcisi(o, b) - rotaAcisi(a, o) + 540) % 360) - 180);
    V[i] = Math.max(4, Math.min(33, Math.sqrt(1.6 / Math.max(0.0005, (f * Math.PI) / 180 / 40))));
  }
  V[n - 1] = 0;
  for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] * V[i + 1] + 2 * 1.1 * ORS_ADIM));
  ORS.V = V;
}
/* Gidilecek çizgi: süren yol tarifininki, yoksa süren intikalinki. Değiştiyse (yol bulundu, yol tarifi başladı) araç bulunduğu yerden
   yenisinde sürer. Hiçbiri sürmüyorsa araç durduğu yerde bekler; ilk açılışta güzergahın başındadır */
function ornekCizgiBak() {
  const y = YT.nav && YT.R[YT.sec],
    G = y ? y.g : watchId != null || !ORN.son ? R : null;
  if (!G || G.length < 2 || G === ORS.G) return;
  const ll = ORN.son && ORN.son.ll;
  ornekCizgi(G);
  ORS.m = 0;
  // hareket edilmediyse güzergahın başındadır
  if (ll && (y || gecilen.size)) {
    let en = Infinity;
    for (let i = 1; i < G.length; i++) {
      const p = syParca(ll, G[i - 1], G[i]);
      if (p.off < en) {
        en = p.off;
        ORS.m = ORS.C[i - 1] + p.t * (ORS.C[i] - ORS.C[i - 1]);
      }
    }
  }
  if (!ORK.L.length) orkKur();
}
/* Aracın uyduğu hız (m/s): yolun varış hesabındaki hızı (100 yolSuresi, 510 ytKalanSn), en çok bulunduğu ve az ilerideki yerin sınırının 2 km/sa
   altı. Yalnız sınıra bakılırken ekrandaki varış saati "İlerlet"e her basışta yarım saat oynuyordu */
function ornekSinir() {
  const T = hizTablo()[benimSinif()],
    bak = d => {
      const ll = ornekYer(d),
        y = yolBak(ll);
      yolVerisiAl(ll);
      return y && y.i >= 0 && Array.isArray(T) ? +T[y.i] : 70;
    };
  const m = ORS.m,
    y = YT.nav && YT.R[YT.sec],
    sn = y ? ytKalanSn(y, m) - ytKalanSn(y, m + 500) : ORS.G === R ? yolSuresi(m, m + 500) : 0,
    // ekranda yazan sınır (490) yoldakinden geç değişebilir: ona da uyulur, örnek araç hız ihlali yapmaz
    ust = (Math.min(bak(m), bak(m + 180), (hzAktif() && hzSinir()) || 99) - 2) / 3.6;
  return Math.max(4.2, sn > 0 ? Math.min(ust, (500 / sn) * 1.06) : ust);
}
/* Araç neyi bekliyor: 'yol' (güzergahın yolu hesaplanıyor; kuş uçuşu çizgide yürütülmez, en çok 45 sn), 'mola', 'gece' (gece kalınacak işaretli
   noktaya varıldı, konaklama on beş dakikada kendiliğinden başlar), 'varis', '' (gidiyor) ya da null (yola çıkılmadı) */
function ornekBekler() {
  if (YT.nav) return '';
  if (watchId == null) return null;
  const m = yolMola();
  if (m && m.ts !== ORS.gec) return 'mola';
  if (varisVar()) return 'varis';
  if (ROUTE.src !== 'yol' && Date.now() - ORS.basT < 45000) return 'yol';
  return ORS.v < 1 && ornekGece() - ORS.m < 60 ? 'gece' : '';
}
// Önündeki, gece kalınacak işaretli noktanın metresi (252); yoksa sonsuz
function ornekGece() {
  const k = YT.nav || yolMola() ? 0 : konakPlanlari().find(k => WPD[k] > ORS.m - 60);
  return k ? WPD[k] : Infinity;
}
// Aracı sn saniye yürütür, yeni yerini uygulamaya konum olarak verir
function ornekKonumla(sn) {
  const top = ORS.C[ORS.C.length - 1],
    V = ORS.V,
    dur = Math.min(top, ornekGece()),
    gider = ornekBekler() === '',
    sinir = gider ? ornekSinir() * (0.98 + 0.02 * Math.sin(ORS.m / 620)) : 0;
  for (let s = sn; s > 0; s -= 1) {
    const dt = Math.min(1, s),
      bas = ORS.m,
      kal = dur - bas,
      yolun = Math.min(sinir, V[Math.min(V.length - 1, Math.round(bas / ORS_ADIM))]),
      hedef = gider && kal > 2 ? Math.max(1.5, Math.min(yolun, Math.sqrt(2.2 * kal))) : 0;
    ORS.v = Math.max(0, ORS.v + Math.max(-2.4 * dt, Math.min(1.1 * dt, hedef - ORS.v)));
    ORS.m = Math.min(dur, bas + ORS.v * dt);
    if (ORS.m >= dur - 2) ORS.v = 0;
    orkAdim(dt, ORS.m - bas, yolun);
  }
  AG.dokT = Date.now(); // ekrana bakılıyor: kendiliğinden kararmaz (795), seyrek işlere geçilmez
  ornekVer(ornekYer(ORS.m), ORS.v, rotaAcisi(ornekYer(Math.max(0, ORS.m - 4)), ornekYer(ORS.m + 12)));
  orkOku();
}
function ornekAdim() {
  clearTimeout(ORS.zt);
  const an = performance.now(),
    gecen = ORS.t ? Math.min(2, (an - ORS.t) / 1000) : 0;
  ORS.t = an;
  if (document.hidden) return; // dönünce sürer
  if (ornekUnutuldu(an)) return ornekBit(2);
  let ara = 1000;
  try {
    ornekCizgiBak();
    const b = ornekBekler();
    if (b !== 'varis') ORS.varT = 0;
    else if (!ORS.varT) ORS.varT = an;
    // varış 8 sn görünür, sonra intikalin kendiliğinden kapanması için beklenen süre (390 takipBitisDenetle) hızla geçer
    if (ORN.hizli || (ORS.varT && an - ORS.varT > 8000)) {
      /* konumlar yoldaki gibi 8 saniyede, dururken dakikada birdir: geçişler, gidilen yol, mola aynı hesapla bulunur. Arada ekran çizilir; yavaş
         telefonda çizim uzun sürer, o kadar süre de yol gidilir (yoksa 3 saniyelik ilerletme 20 saniyeyi geçiyordu) */
      const sure = Math.max(50, Math.min(300, an - ORS.sirT));
      ORN.ara = 1;
      do {
        const sn = ornekBekler() ? 60 : 8;
        ORN.kay += sn * 1000;
        ornekKonumla(sn);
        ornekCizgiBak();
        if (ORN.hizli && (ornekYeter() || orkHaber())) ornekIlerlet(0);
      } while ((ORN.hizli || (ORS.varT && watchId != null)) && performance.now() - an < sure);
      ORN.ara = 0;
      render(false);
      ara = 30;
    } else if (ORS.C) ornekKonumla(gecen);
    else if (ORN.son) ornekVer(ORN.son.ll, 0, null);
    ornekYaz();
  } catch (e) {
    ORN.ara = 0;
    setTimeout(() => {
      throw e;
    }, 0);
  }
  ORS.sirT = performance.now() + ara;
  ORS.zt = setTimeout(ornekAdim, ara);
}
// Şeridin yazısı ve düğmesi
function ornekYaz() {
  const b = ornekBekler(),
    saat = 'saat ' + hm(Date.now());
  sinifYaz($('ornBant'), 'acik', true);
  yaz(
    $('ornYazi'),
    b === null
      ? varisVar() || arsivMi()
        ? 'İntikal bitti: raporu ve notu hazır'
        : '“Yola çık”a basın, araç kendiliğinden ilerler'
      : b === 'varis'
        ? 'Varıldı, ' + saat
        : ORN.hizli
          ? 'İlerletiliyor, ' + saat
          : b === 'yol'
            ? 'Yol hesaplanıyor…'
            : b === 'mola'
              ? (konaklama() ? 'Konaklamada, ' : 'Molada, ') + saat
              : 'S' + saat.slice(1)
  );
  gizle($('ornIlerlet'), b === null || b === 'varis' || b === 'yol');
  yaz($('ornIlerlet'), ORN.hizli ? 'Normal hız' : 'İlerlet');
}
// İlerletme yerini buldu mu: gidilecek yere gelindi ya da, araç dururken, beklenen saat geçti (mola biter, araç kalkar)
function ornekYeter() {
  const b = ornekBekler(),
    m = yolMola();
  if (b === null || b === 'varis') return true;
  if (b === 'mola' && ORS.bekM !== m.ts) ornekBekle(m); // beklerken konaklama başladı: kalkışına dek
  if (b) {
    if (Date.now() < ORS.bit) return false;
    if (m) ORS.gec = m.ts;
    return true;
  }
  return ORS.m >= ornekHedef() - ORS.pay;
}
/* İlerletmenin gideceği yer (m). Basıldığı andaki metre saklanmaz: giderken çizgi gidilen yola uyarlanır, boyu bin metreye varan kadar
   değişir; araç noktaya 1 km kala durmuyor, varışa kadar gidiyordu */
const ornekHedef = () => WPD[ORS.hed] || ORS.C[ORS.C.length - 1];
// Araç dururken ilerletmenin sonu: konaklamada kalkış saati, molada on beş dakika; gece kalınacak noktada konaklamanın başlayıp bitmesi
function ornekBekle(m) {
  ORS.bekM = m ? m.ts : 0;
  ORS.bit = Date.now() + (m ? 15 : 30) * 60000;
  if (m && m.kon) ORS.bit = Math.max(Date.now(), konakKalkis(m)) + 60000;
}
// "İlerlet": sıradaki noktaya 1 km kalana dek; noktaya zaten yakınsa bir sonrakine. 0: olağan hıza döner
function ornekIlerlet(ac) {
  ORN.hizli = ac && ORS.C ? 1 : 0;
  if (ORN.hizli) {
    ORS.hed = YT.nav
      ? 0
      : Math.max(
          0,
          WPD.findIndex((d, k) => k && d - ORS.m > 1500)
        );
    ORS.pay = ornekHedef() - ORS.m > 1000 ? 1000 : 0;
    ornekBekle(yolMola());
    sesKes();
  } else {
    render(false); // geçen saatle değişen sözler ("kalkış yarın")
    oneriTazele();
  }
  ornekYaz();
}
// "Yola çık" (390 startStop): yeni intikalde araç güzergahın başındadır
function ornekCikis() {
  ORS.basT = Date.now();
  ORS.gec = ORS.v = 0;
  if (gecilen.size) return;
  ORS.G = ORN.son = null;
  ORK.L = [];
  ornekCizgiBak();
  if (ORS.C) ornekVer(ornekYer(0), 0, null);
}

// ---- açma, bitirme ----
// Yola çıkılmamışken 10 dakika dokunulmadı mı (yolda gösterim sürüyordur). Çalıştığı an 20 saniyede bir yazılır: sayfa yeniden açılırsa sürer
function ornekUnutuldu(an) {
  if (ornekBekler() !== null) ORS.dokT = an;
  if (an - ORS.yazT > 20000) ornekYasiyor();
  return an - ORS.dokT > ORN_ARA;
}
function ornekYasiyor() {
  if (ORN.bitti) return; // kapanan sayfa da arkaya geçmiş sayılır: biten örnek geri gelmesin
  ORS.yazT = performance.now();
  ORS.canli = Date.now() - ORN.kay;
  try {
    sessionStorage.setItem('it_ornek', JSON.stringify({ t: ORS.canli, h: ORNEK.h }));
  } catch (_) {}
}
async function ornekAc() {
  if (surenIs() || YT.nav) return toast('İntikal ya da yol tarifi sürerken örnek sürüş açılmaz');
  if (
    !(await onay(
      'Örnek sürüş',
      'Araç yola çıkmadan uygulamayı yoldaymış gibi gösterir: dönüşler, sesli tarif, konvoydaki araçlar, geçiş saatleri, bilgi notu ve rapor.\n\n' +
        'Başka telefonlara bir şey gitmez. “Bitir”e basınca uygulama kayıtlarınızla, bıraktığınız gibi açılır.',
      { evet: 'Başlat' }
    ))
  )
    return;
  try {
    sessionStorage.removeItem('it_ornekDepo');
    sessionStorage.setItem('it_ornek', JSON.stringify({ t: Date.now(), h: location.hash }));
  } catch (_) {
    return toast('Bu telefonda örnek sürüş açılamıyor');
  }
  ornekGit('');
}
// neden 2: kendiliğinden kapandı, yeniden açılınca söylenir
async function ornekBit(neden) {
  if (ORN.bitti) return;
  ORN.bitti = 1;
  clearTimeout(ORS.zt);
  sesKes();
  sessionStorage.removeItem('it_ornek');
  sessionStorage.removeItem('it_ornekDepo');
  sessionStorage.setItem('it_ornekBitti', neden === 2 ? '2' : '1');
  ornekGit(ORNEK.h || '');
}
// Uygulamayı yeniden açar (?s=: telefondaki sürüm, ağ beklenmez; 730 yenile)
async function ornekGit(ek) {
  await geriBitti();
  location.replace(location.pathname + '?v=' + Date.now() + '&s=' + SURUM + (/^#[ka]=/.test(ek) ? ek : ''));
}
$('bOrnek').onclick = ornekAc;
if (ORNEK) {
  $('ornBitir').onclick = ornekBit;
  $('ornIlerlet').onclick = () => ornekIlerlet(!ORN.hizli);
  addEventListener('pointerdown', () => (ORS.dokT = performance.now()), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    ORS.t = 0;
    if (document.hidden) return ornekYasiyor();
    if (Date.now() - ORN.kay - ORS.canli > ORN_ARA) return ornekBit(2);
    ORS.dokT = performance.now();
    ornekAdim();
  });
  setTimeout(ornekAdim, 0);
} else
  try {
    if (ORN.bitti === 2) setTimeout(() => toast('Örnek sürüş kapandı', 5000), 1500);
    if (sessionStorage.getItem('it_ornekYok')) {
      sessionStorage.removeItem('it_ornekYok');
      setTimeout(() => toast('Bu telefonda örnek sürüş açılamıyor', 5000), 1500);
    }
  } catch (_) {}
