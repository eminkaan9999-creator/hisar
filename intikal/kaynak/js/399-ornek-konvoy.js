// ===== Örnek sürüşte konvoyun öbür araçları (v279) =====
/* Gösterimde konvoy ekranları boş durmasın: ana aracın arkasından dört araç gider. Uygulama onları yoldaki araçların satırı gibi okur (480
   araclarOku); haritadaki yerleri, "Konvoy durumu", Harekât Merkezi, sesli yanıtlar ve geride kalma haberi olağan hesaptır.
   Her araç önündekinin geçtiği yoldan (ORK.iz) gelir, arasını hızına göre korur. Sonuncusu yolda bir kez durur (arıza, lastik…): geride kaldığını,
   sonra yetiştiğini uygulama kendisi anlar, söyler (632). Hızlı ilerletme bu haberden hemen önce olağan hıza döner, haber duyulsun.
   Adları "Örnek 2 … Örnek 5"tir, plaka yazılmaz; bilgi notuna ve rapora girmezler (060 nbKatilan). */
const ORK = {
  L: [], // araçlar: x: gidilen yoldaki yeri (m; ana araç d'de), v: hızı (m/sn), dur0: durduğu an
  d: 0,
  iz: [], // ana aracın geçtiği yerler: [gidilen yol (m), enlem, boylam, o yerde uyulan hız (m/sn)]
  okT: 0, // son okuma: performance.now ve uygulamanın saati
  okS: 0,
  durT: 0, // sonuncunun yolda durduğu an (-1: durup kalktı) ve o sırada ana aracın gittiği yol; haberi için ilerletme kesildi mi
  durD: 0,
  haber: 0
};
const ORK_TIP = ['Otobüs', 'Kamyon', 'Transit', 'Kamyonet'],
  ORK_ARA = 14; // dururken iki araç arası (m)
// Gidilen yolun x. metresindeki yer ve yön: [enlem, boylam, uyulan hız, yön]
function orkYer(x) {
  const I = ORK.iz;
  let a = 0,
    b = I.length - 1;
  while (b - a > 1) {
    const o = (a + b) >> 1;
    if (I[o][0] <= x) a = o;
    else b = o;
  }
  const t = Math.max(0, Math.min(1, (x - I[a][0]) / (I[b][0] - I[a][0] || 1)));
  return [I[a][1] + (I[b][1] - I[a][1]) * t, I[a][2] + (I[b][2] - I[a][2]) * t, I[b][3], rotaAcisi([I[a][1], I[a][2]], [I[b][1], I[b][2]])];
}
/* Konvoyu ana aracın arkasına dizer: geldiği yolda, güzergahın başındaysa ilk yönünün gerisinde. Araçlar duruyorsa 14'er, gidiyorsa hızlarının
   gerektirdiği aralıkla */
function orkKur() {
  const geri = (ORS.v > 1 ? 4 : 0) * 120 + 400,
    bas = ornekYer(0),
    ilk = ornekYer(30),
    ara = ORK_ARA + 5 * ORS.v;
  ORK.iz = [];
  for (let d = -geri; d <= 0; d += 10) {
    const m = ORS.m + d,
      p = m >= 0 ? ornekYer(m) : [0, 1].map(i => bas[i] + ((ilk[i] - bas[i]) * m) / 30);
    ORK.iz.push([d, p[0], p[1], 25]);
  }
  ORK.d = 0;
  ORK.L = ORK_TIP.map((tip, i) => ({
    c: 'ornek' + (i + 2),
    plaka: 'Örnek ' + (i + 2),
    tip,
    x: -ara * (i + 1),
    v: ORS.v,
    dur0: Date.now()
  }));
  ORK.durT = ORK.haber = 0;
}
/* Sonuncunun duracağı yer: ikinci noktanın 4 km ilerisi, iki noktalı güzergahta yolun üçte biri. Bundan sonra 12 km yol yoksa durmaz: haberi
   verilemeden varılırdı */
function orkDurak() {
  const top = ORS.C[ORS.C.length - 1],
    d = [WPD.length > 2 ? WPD[1] + 4000 : 0, top * 0.3].find(x => x > 3000 && x < top - 12000);
  return d || Infinity;
}
// Ana araç dt saniyede yol metre gitti: arkasındakiler de ilerler. hiz: o yerde uyulan hız (m/sn)
function orkAdim(dt, yol, hiz) {
  // kendi başına "Yol tarifi"yle giden konvoyu götürmez
  if (!ORK.L.length || (YT.nav && watchId == null)) return;
  ORK.d += yol;
  if (yol > 0) {
    const p = ornekYer(ORS.m);
    ORK.iz.push([ORK.d, p[0], p[1], Math.max(hiz, 3)]);
  }
  const son = ORK.L[ORK.L.length - 1];
  let on = ORK.d,
    onV = ORS.v;
  for (const a of ORK.L) {
    const ara = on - a.x - ORK_ARA,
      durur = a === son && orkBekler(a),
      uzak = ara > 400,
      // önündekine 5 saniyelik aralık; uzakta kalan sınıra kadar hızlanıp yetişir
      en = Math.min(orkYer(a.x)[2] + (uzak ? 1.9 : 0.6), Math.max(0, ara) / 5),
      ivme = durur ? -2.2 : Math.max(-2.6, Math.min(1.1, uzak ? (en - a.v) / dt : (en - a.v) * 0.6 + (onV - a.v) * 0.3));
    a.v = Math.max(0, Math.min(durur ? a.v : en, a.v + ivme * dt));
    if (a.v < 0.3 && (durur || ara < 4)) a.v = 0;
    a.x = Math.min(a.x + a.v * dt, on - 5);
    a.dur0 = a.v > 1 ? 0 : a.dur0 || Date.now();
    on = a.x;
    onV = a.v;
  }
  // en arkadakinden 100 m gerisi artık gerekmez
  if (ORK.iz.length > 200 && ORK.iz[150][0] < son.x - 100) ORK.iz.splice(0, 150);
}
/* Sonuncu yolda duruyor mu: yerine gelince durur, geride kaldığı söylendikten bir dakika sonra (söylenmediyse altı dakikada) kalkar */
function orkBekler(a) {
  const an = Date.now();
  if (!ORK.durT) {
    if (!gecilen.has(0) || YT.nav || yolMola() || ORS.m - (ORK.d - a.x) < orkDurak()) return false;
    ORK.durT = an;
    ORK.durD = ORK.d;
  }
  if (ORK.durT < 0) return false;
  const g = gkVar(a, 'g') ? KD.uy[gkAnah(a, 'g')] : 0;
  if (an - ORK.durT < (g ? Math.max(150000, g - ORK.durT + 60000) : 360000)) return true;
  ORK.durT = -1;
  return false;
}
// İlerletirken: duran aracın haberi bu hızda geçmesin, birkaç saniye sonra olağan hızda verilir
function orkHaber() {
  if (ORK.haber || !(ORK.durT > 0) || ORK.d - ORK.durD < GK_UZAK - 150) return false;
  ORK.haber = 1;
  return true;
}
// Sunucudan okunacak araç satırları (480), bu an için
function orkSatirlar() {
  const t = Date.now();
  return ORK.L.map(({ c, plaka, tip, x, v, dur0 }) => {
    const p = orkYer(x);
    return {
      ...{ c, plaka, tip, ad: 'Örnek sürücü', kom: 'Örnek araç komutanı', tur: 'konvoy' },
      ...{ ll: [p[0], p[1]], sp: v, hd: p[3], acc: 6, t, kt: t, yt: t, dur0: dur0 || undefined }
    };
  });
}
// Satırların okunma zamanı geldi mi: olağan hızda 5 saniyede, ilerletirken 24 saniyelik yolda bir
function orkOku() {
  const an = performance.now();
  if (Date.now() - ORK.okS < 24000 && an - ORK.okT < 5000) return;
  ORK.okT = an;
  ORK.okS = Date.now();
  araclarOku();
}
