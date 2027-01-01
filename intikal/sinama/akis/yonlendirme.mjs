// sinama/akis/yonlendirme.mjs — yolda dönüş dönüş yönlendirme (v261; js/512): intikali yürüten telefonda sıradaki dönüş, uzaklığı, yolu ve sesi
//   gidis      kışladan varışa bütün dönüşler: bant, haritadaki ok, sözler doğru yerde ve bir kez
//   donus      dönüş yönünün kendi yolu istenir (gidişin tersi değildir), dönüşleri ona göredir
//   kacan      bağlantı yolu kaçırılıyor: eski tarif susar, buradan yeni yol istenir, sonra güzergah da uyarlanır
//   saklanan   yol bir kez alındıysa servis kapalıyken ve uygulama yeniden açılınca da tarif sürer
//   mola       molada ve park hâlinde tarif yok; kalkınca kaldığı yerden. "Mola ver"e giderken basılınca araç durana dek tarif sürer
//   tarif      "Yol tarifi" (510): intikal yokken başka bir yere giderken de aynı tarif, aynı sözler; harita gidiş yönüne döner, yalnız o yolun
//              radarı söylenir, varınca kapanır
//   tarifkacan yol tarifinde sapak kaçırılınca buradan, gidiş yönüyle yeni yol; o arada eski dönüşler yazılmaz, söylenmez
//   baska      başka bir yere yol tarifi yürürken intikalin oku, sözü ve yaklaşması yoktur; tarif kapanınca kaldığı yerden sürer
//   izleyen    izleyen telefonda dönüş yazmaz, söylenmez: orada konvoyun sıradaki noktası durur. İzlerken "Yol tarifi" ile kendi yoluna çıkanda
//              hız kendisinindir, önündeki radar söylenir (v264)
//   arac       konvoya araç olarak katılmış telefonda dönüşler ve radar öndeki konvoya değil kendi aracının yerine göre yazılır ve söylenir;
//              yoldan ayrılınca kalkar
//   sarj       kararan ekranda büyük ok; dönüşe yaklaşınca harita kendiliğinden gelir, dönüşten sonra yine kararır
//   ekran      küçük ekran, yatay, iPhone: satırlar kesilmez, düğmelerin üstüne binmez
//   guvenli    güvenli mod, gerçek şehir yolları: dönüşler telefondaki yol ağından (515); kaçırılan dönüşten sonraki yol da telefonda
//              hesaplanır, yol servisine istek gitmez
//   kalkis     kalkan araçta hız göstergesi hemen açılır, giderken basılan "Yola çık"ta 0'a düşmez (js/000 hizKalkis, hizSurdur)
//   servissiz  normal modda dış yol servisi yanıt vermiyor: yol ağı telefondaysa güzergahın yolu, dönüşleri, kaçırılan dönüşten sonraki yol ve
//              "Yol tarifi" ondan hesaplanır; servis her bacakta yeniden beklenmez
//   birim      yol tarifi yanıtlarından dönüş listesi (U dönüşü, art arda dönüş, göbek, ayrım, kendi üstünden geçen yol); hıza göre yakınlık
// Yol ağı uydurmadır (yonlendirme-yardimci.mjs). Koş: node sinama/akis/yonlendirme.mjs [--bolum=gidis,kacan]
import fs from 'node:fs';
import {
  dunyaKur,
  tarayiciAc,
  hazirHesap,
  kurulumUret,
  intikalBaslat,
  intikalDurdur,
  panelAc,
  sarjdanCik,
  bekle,
  dogrula,
  mesafe,
  KISILER
} from '../dunya.mjs';
import { saatliTelefon, ilerlet, sayfaSaati, bekleyis, yolNoktasi } from './cekirdek-yardimci.mjs';
import {
  KISLA,
  VARIS,
  NOKTALAR,
  CADDE,
  ANAYOL,
  OTOYOL,
  yolServisi,
  surusYolu,
  sozTut,
  bantOku,
  tarifOku,
  gez
} from './yonlendirme-yardimci.mjs';

const SECILEN = (process.argv.find(x => x.startsWith('--bolum=')) || '').slice(8).split(',').filter(Boolean);
const tarayici = await tarayiciAc();
const sonuclar = [];

/** Yeni dünya: yol servisi uydurma ağdan dönüşlü yanıt verir; istekler listeye yazılır */
async function kur({ noktalar = NOKTALAR, guvenliMod = false } = {}) {
  const kurulum = kurulumUret({ noktalar }),
    dunya = await dunyaKur({ kurulum }),
    istek = [],
    hesaplar = {};
  dunya.sunucu.dis.ayar.osrm = yolServisi(istek);
  // sunucunun saati sürücünün sahte saatini izler
  const an0 = dunya.sunucu._an.bind(dunya.sunucu);
  let ileri = 0;
  dunya.sunucu._an = () => an0() + ileri;
  const saatEsle = async t => (ileri = Math.max(ileri, (await sayfaSaati(t)) - Date.now()));
  const ac = async (ad, sec = {}) => {
    const p = sec.profil || KISILER.kurucu;
    hesaplar[p.soyadi] =
      hesaplar[p.soyadi] || hazirHesap(dunya.sunucu, kurulum, { profil: p, kurucu: !sec.profil, yetkili: !!sec.yetkili });
    const t = await saatliTelefon(tarayici, dunya.sunucu, {
      url: dunya.url,
      ad,
      kurulum,
      kurulumYolu: 'yerel',
      konum: sec.konum || [noktalar[0][4], noktalar[0][5]],
      hesap: hesaplar[p.soyadi],
      depo: { it_izle: 0, it_sesTur: 'telefon', it_ses: 1, ...(sec.depo || {}) },
      guvenliMod,
      saat: sec.saat,
      onceBetik: sozTut,
      ...(sec.telefon || {})
    });
    await bekle(
      async () => {
        await ilerlet(t, 3000);
        return t.page.evaluate(() => sapmaYolVar());
      },
      { zamanAsimi: 40000, aciklama: ad + ': güzergahın yol verisi gelmedi' }
    );
    return t;
  };
  return { ...dunya, kurulum, istek, ac, saatEsle };
}
const hatasiz = t => {
  const h = t.hatalar().filter(x => !/reading '_fadeAnimated'/.test(x));
  dogrula(!h.length, t.ad + ' sayfa hatası: ' + h.join(' | ').slice(0, 400));
};
async function bolum(ad, is, ozet) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const bas = Date.now();
  let d = null;
  try {
    await is(async s => (d = await kur(s)));
    sonuclar.push(ad);
    console.log('✓ ' + ad + ': ' + ozet + ' (' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    console.log('BAŞARISIZ ' + ad + ': ' + (e && e.stack));
    process.exitCode = 1;
  } finally {
    for (const c of tarayici.contexts()) await c.close().catch(() => {});
    if (d) await d.kapat().catch(() => {});
  }
}

/** Sürerken bandı ve sözleri yazan defter: B: banttaki dönüşler ve göründükleri metre, S: sözler ve söylendikleri metre, bos: dönüşsüz konum */
function defter() {
  const D = { B: [], S: [], bos: [], n: 0 };
  D.her = (m, b) => {
    for (; D.n < b.sozler.length; D.n++) if (!/hız sınırı|^dikkat/i.test(b.sozler[D.n])) D.S.push({ m, s: b.sozler[D.n] });
    if (!b.var) return void D.bos.push(m);
    const k = [b.ok, b.tarif, b.yol].join(' | '),
      o = D.B[D.B.length - 1];
    if (!o || o.k !== k) D.B.push({ k, m, son: m, don: [] });
    D.B[D.B.length - 1].son = m;
    D.B[D.B.length - 1].don.push([m, b.don]);
  };
  return D;
}
const metre = s => (s === 'Şimdi' ? 0 : parseFloat(s.replace(',', '.')) * (/km/.test(s) ? 1000 : 1));
/** Defterdeki bant, beklenen dönüşlerle [bant, dönüşün metresi] aynı sırada mı; her dönüş geçilince sıradaki yazılmış, uzaklık doğru mu */
function bantDenetle(D, OLMALI) {
  dogrula(
    D.B.map(b => b.k).join('\n') === OLMALI.map(o => o[0]).join('\n'),
    'banttaki dönüşler:\n' + D.B.map(b => Math.round(b.m) + ' m: ' + b.k).join('\n') + '\nolmalı:\n' + OLMALI.map(o => o[0]).join('\n')
  );
  D.B.forEach((b, i) => {
    const [, yer] = OLMALI[i];
    dogrula(b.son < yer + 70, '"' + b.k + '" dönüş geçildikten sonra ' + Math.round(b.son - yer) + ' m daha yazdı');
    for (const [m, s] of b.don) {
      const g = yer - m;
      dogrula(Math.abs(metre(s) - Math.max(0, g)) < Math.max(60, g * 0.06), b.k + ': ' + Math.round(g) + ' m kala "' + s + '" yazıyor');
    }
  });
}
/** Sözler beklenen sırada mı ve dönüşe beklenen uzaklıkta mı: [ifade, dönüşün metresi, en yakın, en uzak] */
function sozDenetle(D, OLMALI) {
  const L = D.S.map(x => x.s);
  dogrula(
    L.length === OLMALI.length && L.every((s, i) => OLMALI[i][0].test(s)),
    'sözler:\n' + D.S.map(x => Math.round(x.m) + ' m: ' + x.s).join('\n') + '\nolmalı:\n' + OLMALI.map(o => o[0]).join('\n')
  );
  D.S.forEach((x, i) => {
    const [r, yer, a, b] = OLMALI[i];
    if (yer != null)
      dogrula(yer - x.m >= a && yer - x.m <= b, r + ' dönüşe ' + Math.round(yer - x.m) + ' m kala söylendi (' + a + '–' + b + ')');
  });
}
// Son sorudan beri haritada dönüş oku çizildi mi
const okCizildi = t =>
  t.page.evaluate(() => {
    const n = window.__ok;
    window.__ok = 0;
    return n > 0;
  });

const GIDIS = surusYolu(KISLA, VARIS),
  DONUS = surusYolu(VARIS, KISLA),
  yer = (c, tur, n = 0) => c.A.filter(a => a.tur === tur)[n].m;

await bolum(
  'gidis',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      c = GIDIS,
      D = defter();
    dogrula(
      d.istek.length === 1 && d.istek[0].q.steps === 'true' && d.istek[0].q.overview === 'full',
      'yol, hızları ve dönüşleriyle bir kez istenmeli: ' + JSON.stringify(d.istek.map(i => i.q))
    );
    await intikalBaslat(t, { panelKucuk: true });
    let ok1 = null,
      ok2 = null;
    await gez(t, c, {
      saatEsle: d.saatEsle,
      her: async (m, b) => {
        D.her(m, b);
        const kala = yer(c, 'turn') - m,
          ok = await okCizildi(t);
        if (kala > 60 && kala < 200) ok1 = ok1 || ok;
        if (m > 4000 && m < 5500) ok2 = ok2 || ok;
      }
    });
    bantDenetle(D, [
      ['yn-sol | Yola çıkınca sola dönün | Kocapınar Caddesi', yer(c, 'depart')],
      ['yn-sag | Sağa dönün | Dereköy Yolu', yer(c, 'turn')],
      ['yn-gobek-sol | Göbekte 3. çıkıştan çıkın | D400', yer(c, 'roundabout')],
      ['yn-hsag | Sağdan bağlantı yoluna girin | Tepeören, Karataş yönü', yer(c, 'on ramp')],
      ['yn-katil-sol | Ana yola katılın | O-5 · Karataş Otoyolu', yer(c, 'merge')],
      ['yn-cikis-sag | 12 numaralı çıkıştan çıkın | Tepeören yönü', yer(c, 'off ramp')],
      ['yn-sol | Yolun sonunda sola dönün | Ilıca Yolu', yer(c, 'end of road')],
      ['yn-sag | Sağa dönün | Tepeören Sokağı', yer(c, 'turn', 1)],
      ['damali-bayrak | Varış noktası sağda | ', c.top]
    ]);
    const T1 = yer(c, 'turn'),
      G = yer(c, 'roundabout'),
      B = yer(c, 'on ramp'),
      K = yer(c, 'merge'),
      C = yer(c, 'off ramp'),
      Y = yer(c, 'end of road'),
      T2 = yer(c, 'turn', 1);
    sozDenetle(D, [
      [/^Yola çıkınca sola dönün\. Kocapınar Caddesi$/, yer(c, 'depart'), 0, 60],
      [/metre sonra sağa dönün\. Dereköy Yolu$/, T1, 500, 1000],
      [/metre sonra sağa dönün\. Dereköy Yolu$/, T1, 250, 420],
      [/^Sağa dönün$/, T1, 15, 110],
      [/sonra göbekte üçüncü çıkıştan çıkın\. de dört yüz$/, G, 650, 1010],
      [/sonra göbekte üçüncü çıkıştan çıkın\. de dört yüz$/, G, 250, 420],
      [/^Göbekte üçüncü çıkıştan çıkın$/, G, 15, 110],
      [/devam edin$/, B, 5000, 6100],
      [/^iki kilometre sonra sağdan bağlantı yoluna girin\. Tepeören ve Karataş yönü$/, B, 1700, 2010],
      [/metre sonra sağdan bağlantı yoluna girin\. Tepeören ve Karataş yönü$/, B, 500, 820],
      [/^Sağdan bağlantı yoluna girin$/, B, 15, 150],
      [/^Ana yola katılın\. o beş, Karataş Otoyolu$/, K, 15, 110],
      [/^o beş üzerinde on (iki|üç) kilometre devam edin$/, C, 11500, 12800],
      [/^iki kilometre sonra on iki numaralı çıkıştan çıkın\. Tepeören yönü$/, C, 1600, 2010],
      [/metre sonra on iki numaralı çıkıştan çıkın\. Tepeören yönü$/, C, 500, 820],
      [/^on iki numaralı çıkıştan çıkın$/, C, 40, 200],
      [/metre sonra yolun sonunda sola dönün\. Ilıca Yolu$/, Y, 500, 1000],
      [/^Varışa dört kilometre kaldı$/, null], // dönüşün sözüyle aynı anda değil, ardından
      [/metre sonra yolun sonunda sola dönün\. Ilıca Yolu$/, Y, 250, 420],
      [/^Yolun sonunda sola dönün$/, Y, 15, 110],
      [/sonra sağa dönün\. Tepeören Sokağı$/, T2, 650, 1010],
      [/sonra sağa dönün\. Tepeören Sokağı$/, T2, 250, 420],
      [/^Sağa dönün$/, T2, 15, 110],
      [/^Varışa bir kilometre kaldı$/, c.top, 750, 1210], // geç kalırsa söylenmez
      [/sonra varış noktası sağda$/, c.top, 150, 460],
      [/^Varış noktasına ulaştınız$/, c.top, -5, 40]
    ]);
    dogrula(ok1 && ok2 === false, 'haritadaki ok dönüşe yaklaşınca görünmeli, uzaktayken görünmemeli: ' + [ok1, ok2]);
    hatasiz(t);
  },
  'dokuz dönüş bantta, haritada ve seste doğru yerde'
);

await bolum(
  'donus',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu', { konum: VARIS, depo: { it_yon: 'D' } }),
      c = DONUS,
      D = defter(),
      ilk = d.istek.find(i => mesafe(i.yol[0], VARIS) < 50);
    dogrula(ilk && mesafe(ilk.yol[1], KISLA) < 50, 'dönüşün yolu varıştan çıkışa istenmeli: ' + JSON.stringify(d.istek.map(i => i.yol)));
    await intikalBaslat(t, { panelKucuk: true });
    await gez(t, c, { saatEsle: d.saatEsle, her: D.her });
    bantDenetle(D, [
      ['yn-sol | Yola çıkınca sola dönün | Tepeören Sokağı', yer(c, 'depart')],
      ['yn-sol | Yolun sonunda sola dönün | Ilıca Yolu', yer(c, 'end of road')],
      ['yn-sag | Sağdan bağlantı yoluna girin | Kocapınar yönü', yer(c, 'on ramp')],
      ['yn-katil-sag | Ana yola katılın | O-5 · Karataş Otoyolu', yer(c, 'merge')],
      ['yn-cikis-sag | 9 numaralı çıkıştan çıkın | Kocapınar yönü', yer(c, 'off ramp')],
      ['yn-katil-sol | Ana yola katılın | D400', yer(c, 'merge', 1)],
      ['yn-gobek-sag | Göbekte 1. çıkıştan çıkın | Dereköy Yolu', yer(c, 'roundabout')],
      ['yn-sol | Yolun sonunda sola dönün | Kocapınar Caddesi', yer(c, 'end of road', 1)],
      ['damali-bayrak | Varış noktası sağda | ', c.top]
    ]);
    hatasiz(t);
  },
  'dönüşte kendi yolunun dönüşleri'
);

await bolum(
  'kacan',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      sapak = yer(GIDIS, 'on ramp'),
      i = GIDIS.D.findIndex(m => m > sapak - 1),
      // bağlantı yoluna girmeyip D400'den düz gidiyor
      L = [...GIDIS.L.slice(0, i + 1), ...Array.from({ length: 60 }, (_, k) => [ANAYOL, 34.42 - 0.001 * (k + 1)])],
      U = [0];
    for (let k = 1; k < L.length; k++) U.push(U[k - 1] + mesafe(L[k - 1], L[k]));
    const c = { L, D: U, top: U[U.length - 1], A: GIDIS.A.filter(a => a.m <= sapak + 1) },
      D = defter();
    await intikalBaslat(t, { panelKucuk: true });
    const n0 = d.istek.length;
    await gez(t, c, { dan: 6500, a: sapak + 3600, hiz: () => 21, saatEsle: d.saatEsle, her: D.her });
    const yeni = d.istek.slice(n0).find(x => x.yol.length === 2 && mesafe(x.yol[0], [ANAYOL, 34.42]) < 900 && x.yol[0][1] < 34.419);
    dogrula(
      yeni && /^27\d,/.test(yeni.q.bearings || ''),
      'dönüş kaçınca buradan, gidiş yönüyle yol istenmeli: ' + JSON.stringify(d.istek.slice(n0))
    );
    const B = D.B.at(-1),
      ilk = D.B.find(b => /Yolun sonunda sola dönün \| Ilıca Yolu/.test(b.k));
    dogrula(
      ilk && B === ilk && ilk.m - sapak < 700,
      'yeni yolun dönüşü yazılmalı: ' + D.B.map(b => Math.round(b.m - sapak) + ' m ' + b.k).join(' ; ')
    );
    dogrula(D.bos.filter(m => m > ilk.m).length <= 1, 'yeni tarif bir daha kaybolmamalı: ' + D.bos.map(m => Math.round(m - sapak)));
    dogrula(
      !D.S.some(x => x.m > sapak + 60 && /katılın|bağlantı/.test(x.s)),
      'kaçırılan yolun tarifi söylenmemeli: ' + JSON.stringify(D.S)
    );
    dogrula(
      D.S.some(x => x.m > sapak && /^de dört yüz üzerinde .* devam edin$/.test(x.s)),
      'yeni yol söylenmeli: ' + JSON.stringify(D.S)
    );
    // araç 2 km sonra başka yolda sayılır, güzergah gidilen yola uyarlanır (393); tarif sürer
    const P = await t.depoOku('it_gyB');
    if (P) dogrula(Array.isArray(P.M) && P.M.some(h => h[7] === 'Ilıca Yolu'), 'uyarlanan güzergahın dönüşleri saklanmalı');
    hatasiz(t);
  },
  'kaçırılan sapaktan sonra buradan yeni tarif'
);

await bolum(
  'saklanan',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      c = GIDIS;
    await intikalBaslat(t, { panelKucuk: true });
    await gez(t, c, { a: 300, saatEsle: d.saatEsle });
    d.sunucu.dis.ayar.osrm = 'kes';
    await t.page.reload();
    await bekle(
      async () => {
        await ilerlet(t, 1500);
        const n = yolNoktasi(c, 400);
        await t.konumAyarla(n.ll[0], n.ll[1], { hiz: 13, yon: n.yon, dogruluk: 6 });
        return (await bantOku(t)).var;
      },
      { zamanAsimi: 30000, aciklama: 'yeniden açılınca tarif gelmedi' }
    );
    const D = defter();
    await gez(t, c, { dan: 450, a: 2600, saatEsle: d.saatEsle, her: D.her });
    dogrula(
      D.B.map(b => b.k.split(' | ')[1]).join() === 'Sağa dönün,Göbekte 3. çıkıştan çıkın,Sağdan bağlantı yoluna girin',
      'servis yokken saklanan dönüşler: ' + D.B.map(b => b.k).join(' ; ')
    );
    dogrula(
      D.S.some(x => /^Göbekte üçüncü çıkıştan çıkın$/.test(x.s)),
      'servis yokken de söylenmeli: ' + JSON.stringify(D.S)
    );
    hatasiz(t);
  },
  'servis kapalı, uygulama yeniden açılmış'
);

await bolum(
  'mola',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      c = GIDIS,
      dur = 3000;
    await intikalBaslat(t);
    await gez(t, c, { a: dur, saatEsle: d.saatEsle });
    dogrula((await bantOku(t)).var, 'giderken dönüş yazmalı');
    await t.konumAyarla(...yolNoktasi(c, dur).ll, { hiz: 0, yon: null, dogruluk: 6 });
    await ilerlet(t, 20000);
    await panelAc(t);
    await t.page.click('#bMolaVer');
    await t.page.waitForSelector('#ovMola.open');
    await t.page.click('#molaBasla');
    await bekleyis(t, yolNoktasi(c, dur).ll, { dk: 3 });
    dogrula(!(await bantOku(t)).var, 'molada dönüş yazmamalı');
    const n0 = (await bantOku(t)).sozler.length;
    await bekleyis(t, yolNoktasi(c, dur).ll, { dk: 8 });
    dogrula(!(await bantOku(t)).sozler.slice(n0).some(s => /dönün|girin|devam edin/.test(s)), 'molada tarif söylenmemeli');
    const D = defter();
    D.n = (await bantOku(t)).sozler.length;
    await gez(t, c, { dan: dur, a: yer(c, 'on ramp') + 300, saatEsle: d.saatEsle, her: D.her });
    dogrula(
      D.B.some(b => /bağlantı yoluna girin/.test(b.k)),
      'moladan kalkınca tarif gelmeli: ' + JSON.stringify(D.B.map(b => b.k))
    );
    dogrula(
      D.S.some(x => x.s === 'Sağdan bağlantı yoluna girin'),
      'kalkınca söylenmeli: ' + JSON.stringify(D.S)
    );
    // "Mola ver"e giderken basıldı: mola yerine de bu yoldan gidiliyor, araç durana dek tarif sürer
    const katil = yer(c, 'merge'),
      E = defter();
    await gez(t, c, { dan: katil - 1500, a: katil - 1300, saatEsle: d.saatEsle });
    await sarjdanCik(t); // molada uzun süre dokunulmadı, ekran kararmıştı (795)
    await panelAc(t);
    await t.page.click('#bMolaVer');
    await t.page.waitForSelector('#ovMola.open');
    await t.page.click('#molaBasla');
    E.n = (await bantOku(t)).sozler.length;
    await gez(t, c, { dan: katil - 1200, a: katil + 400, saatEsle: d.saatEsle, her: E.her });
    dogrula(
      E.B.some(b => /Ana yola katılın/.test(b.k)) && E.B.length > 1 && !E.bos.length,
      'mola yerine giderken dönüş yazmalı: ' + JSON.stringify([E.B.map(b => b.k), E.bos])
    );
    dogrula(
      E.S.some(x => /ana yola katılın/i.test(x.s)),
      'mola yerine giderken dönüş söylenmeli: ' + JSON.stringify(E.S)
    );
    await bekleyis(t, yolNoktasi(c, katil + 400).ll, { dk: 3 });
    dogrula(!(await bantOku(t)).var, 'durunca mola başlamalı, dönüş yazmamalı');
    hatasiz(t);
  },
  'molada susar, kalkınca sürer; giderken basılınca durana dek sürer'
);

/** "Yol tarifi"ni açar, yolu bekler, yönlendirmeyi başlatır (intikal yokken; telefon çıkıştadır) */
async function tarifBasla(t, ll) {
  await t.page.evaluate(ll => ytAc({ ad: 'Tepeören Tesisi', ll }), ll);
  await bekle(
    async () => {
      await ilerlet(t, 1000);
      return t.page.evaluate(() => !!document.querySelector('#ytOzet .yt-sure'));
    },
    { zamanAsimi: 20000, aciklama: 'yol tarifi hesaplanmadı' }
  );
  await t.page.evaluate(() => ytNavBasla());
}

await bolum(
  'tarif',
  async dunya => {
    const d = await dunya(),
      c = GIDIS,
      radar = [ANAYOL, 34.455],
      // ikincisi, dönülmeden geçilecek caddenin ilerisinde: yolumuzda değil
      t = await d.ac('surucu', {
        telefon: {
          isaret: {
            radar: [
              [...radar, 80],
              [CADDE, 34.4845, 50]
            ]
          }
        }
      }),
      D = defter();
    await tarifBasla(t, VARIS);
    let ok = false,
      cip = '',
      K = null,
      A = [];
    await gez(t, c, {
      saatEsle: d.saatEsle,
      oku: tarifOku,
      her: async (m, b) => {
        D.her(m, b);
        const kala = yer(c, 'turn') - m,
          g = yolNoktasi(c, m).yon;
        if (kala > 60 && kala < 200) ok = (await okCizildi(t)) || ok;
        if (m > 9000 && !K) K = { ...b, m: c.top - m };
        if (mesafe(yolNoktasi(c, m).ll, radar) < 700 && b.cip) cip = cip || b.cip;
        // düz giderken harita gidiş yönüne dönüktür
        if (b.var && Math.abs(yolNoktasi(c, m - 150).yon - g) < 5 && m > 300) A.push(Math.abs(((b.aci - g + 540) % 360) - 180));
      }
    });
    bantDenetle(D, [
      ['yn-sol | Yola çıkınca sola dönün | Kocapınar Caddesi', yer(c, 'depart')],
      ['yn-sag | Sağa dönün | Dereköy Yolu', yer(c, 'turn')],
      ['yn-gobek-sol | Göbekte 3. çıkıştan çıkın | D400', yer(c, 'roundabout')],
      ['yn-hsag | Sağdan bağlantı yoluna girin | Tepeören, Karataş yönü', yer(c, 'on ramp')],
      ['yn-katil-sol | Ana yola katılın | O-5 · Karataş Otoyolu', yer(c, 'merge')],
      ['yn-cikis-sag | 12 numaralı çıkıştan çıkın | Tepeören yönü', yer(c, 'off ramp')],
      ['yn-sol | Yolun sonunda sola dönün | Ilıca Yolu', yer(c, 'end of road')],
      ['yn-sag | Sağa dönün | Tepeören Sokağı', yer(c, 'turn', 1)],
      ['damali-bayrak | Varış noktası sağda | ', c.top]
    ]);
    const T1 = yer(c, 'turn'),
      G = yer(c, 'roundabout'),
      B = yer(c, 'on ramp'),
      C = yer(c, 'off ramp'),
      Y = yer(c, 'end of road'),
      T2 = yer(c, 'turn', 1);
    // telefonda yüklü güzergahın yolunda, "Yola çık"a basılmadan gidiliyor: o da sorulur (395), ama yaklaşan dönüşün sözünün önüne geçmez
    const soru = D.S.filter(x => /^İntikal daha başlatılmadı/.test(x.s)),
      donus = D.S.filter(x => /^(Sağa|Sola|Göbekte|Sağdan|Ana yola|on iki numaralı|Yolun sonunda)/.test(x.s));
    dogrula(soru.length >= 1 && soru.length <= 2, 'yola çıkıldığı bir iki kez sorulmalı: ' + JSON.stringify(soru));
    dogrula(
      soru.every(x => donus.every(y => y.m < x.m || y.m - x.m > 150)),
      'soru, dönüşün sözünden hemen önce söylenmemeli: ' + JSON.stringify([soru, donus])
    );
    D.S = D.S.filter(x => !soru.includes(x));
    sozDenetle(D, [
      [/^Yol tarifi başladı\. .* dakika, yirmi yedi kilometre$/, null],
      [/^Yola çıkınca sola dönün\. Kocapınar Caddesi$/, yer(c, 'depart'), 0, 60],
      [/metre sonra sağa dönün\. Dereköy Yolu$/, T1, 500, 1000],
      [/metre sonra sağa dönün\. Dereköy Yolu$/, T1, 250, 420],
      [/^Sağa dönün$/, T1, 15, 110],
      [/sonra göbekte üçüncü çıkıştan çıkın\. de dört yüz$/, G, 650, 1010],
      [/sonra göbekte üçüncü çıkıştan çıkın\. de dört yüz$/, G, 250, 420],
      [/^Göbekte üçüncü çıkıştan çıkın$/, G, 15, 110],
      [/devam edin$/, B, 5000, 6100],
      [/^iki kilometre sonra sağdan bağlantı yoluna girin\. Tepeören ve Karataş yönü$/, B, 1700, 2010],
      [/metre sonra sağdan bağlantı yoluna girin\. Tepeören ve Karataş yönü$/, B, 500, 820],
      [/^Sağdan bağlantı yoluna girin$/, B, 15, 150],
      [/^Ana yola katılın\. o beş, Karataş Otoyolu$/, yer(c, 'merge'), 15, 110],
      [/^o beş üzerinde on (iki|üç) kilometre devam edin$/, C, 11500, 12800],
      [/^iki kilometre sonra on iki numaralı çıkıştan çıkın\. Tepeören yönü$/, C, 1600, 2010],
      [/metre sonra on iki numaralı çıkıştan çıkın\. Tepeören yönü$/, C, 500, 820],
      [/^on iki numaralı çıkıştan çıkın$/, C, 40, 200],
      [/metre sonra yolun sonunda sola dönün\. Ilıca Yolu$/, Y, 500, 1000],
      [/metre sonra yolun sonunda sola dönün\. Ilıca Yolu$/, Y, 250, 420],
      [/^Yolun sonunda sola dönün$/, Y, 15, 110],
      [/sonra sağa dönün\. Tepeören Sokağı$/, T2, 650, 1010],
      [/sonra sağa dönün\. Tepeören Sokağı$/, T2, 250, 420],
      [/^Sağa dönün$/, T2, 15, 110],
      [/sonra varış noktası sağda$/, c.top, 150, 485], // yol, yerin hizasında biter: 450 + 33 m
      [/^Varış noktasına ulaştınız$/, c.top, 0, 100] // varış yerinin yoldaki hizasında (yer 33 m içeride)
    ]);
    const son = await tarifOku(t),
      R = son.sozler.filter(s => /radar/i.test(s));
    dogrula(son.sozler.at(-1) === 'Varış noktasına ulaştınız' && !son.var, 'varınca söylenip kapanmalı: ' + son.sozler.slice(-3));
    dogrula(ok, 'haritada dönüş oku çizilmeli');
    dogrula(R.length === 1 && /azami hız seksen/.test(R[0]), 'yalnız yolumuzdaki radar, bir kez söylenmeli: ' + JSON.stringify(R));
    dogrula(/^Radar \d+ m · sınır 80$/.test(cip), 'yaklaşan radar alt şeritte yazmalı: ' + cip);
    dogrula(
      K && /^\d+ dk$/.test(K.sure) && /^\d+ km·varış (yarın )?\d\d\.\d\d$/.test(K.kalan) && Math.abs(parseInt(K.kalan) * 1000 - K.m) < 900,
      'alt şeritte kalan süre, yol ve varış yazmalı: ' + JSON.stringify(K)
    );
    A.sort((x, y) => x - y);
    dogrula(A.length > 10 && A[Math.floor(A.length * 0.8)] < 12, 'harita gidiş yönüne dönmeli: ' + A.map(Math.round));
    hatasiz(t);
  },
  'intikal yokken de aynı dönüşler, aynı sözler; harita gidiş yönünde, yalnız yolun radarı'
);

await bolum(
  'kalkis',
  async dunya => {
    const d = await dunya();
    for (const [ad, basla] of [
      ['yol tarifi', async t => tarifBasla(t, VARIS)],
      ['intikal', async t => intikalBaslat(t, { yeni: true })]
    ]) {
      const t = await d.ac(ad, { profil: ad === 'intikal' ? null : KISILER.surucu });
      const konum = async (m, hiz) => {
        const n = yolNoktasi(GIDIS, m);
        await t.konumAyarla(n.ll[0], n.ll[1], { hiz, yon: hiz ? n.yon : null, dogruluk: 6 });
        await ilerlet(t, 1000);
      };
      for (let sn = 0; sn < 4; sn++) await konum(0, 0); // telefon açık, araç daha yerinde
      await basla(t);
      let m = 0,
        ilk = null;
      for (let sn = 0; sn < 30 && ilk == null; sn++) {
        const v = Math.min(12, 2 * sn); // basılır basılmaz kalkıp hızlanan araç, saniyede bir konum
        await konum(m, v);
        if (parseInt(await t.page.textContent('#nhV')) >= 10) ilk = m;
        m += v;
      }
      dogrula(ilk != null && ilk < 60, ad + ': hız göstergesi kalkıştan 60 m sonra açılmış olmalı: ' + ilk + ' m');
      if (ad === 'intikal') {
        // araç giderken "Durdur", sonra yeniden "Yola çık": gösterge 0'a düşmez
        const gor = [];
        await intikalDurdur(t);
        for (let sn = 0; sn < 25; sn++) await konum((m += 12), 12);
        gor.push(parseInt(await t.page.textContent('#nhV')));
        await intikalBaslat(t, { yeni: true });
        for (let sn = 0; sn < 4; sn++) {
          await konum((m += 12), 12);
          gor.push(parseInt(await t.page.textContent('#nhV')));
        }
        dogrula(
          gor.every(v => v > 35 && v < 50),
          'giderken basılan "Yola çık"ta gösterge: ' + gor.join(', ')
        );
      }
      hatasiz(t);
    }
  },
  'kalkan araçta hız göstergesi hemen açılır (yol tarifi, intikal)'
);

await bolum(
  'tarifkacan',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      sapak = yer(GIDIS, 'on ramp'),
      i = GIDIS.D.findIndex(m => m > sapak - 1),
      L = [...GIDIS.L.slice(0, i + 1), ...Array.from({ length: 60 }, (_, k) => [ANAYOL, 34.42 - 0.001 * (k + 1)])],
      U = [0];
    for (let k = 1; k < L.length; k++) U.push(U[k - 1] + mesafe(L[k - 1], L[k]));
    const c = { L, D: U, top: U[U.length - 1], A: GIDIS.A.filter(a => a.m <= sapak + 1) },
      D = defter();
    await tarifBasla(t, VARIS);
    const n0 = d.istek.length;
    await gez(t, c, { a: 1200, saatEsle: d.saatEsle, oku: tarifOku });
    await gez(t, c, { dan: 6500, a: sapak + 2400, hiz: () => 21, seyrek: 4, saatEsle: d.saatEsle, oku: tarifOku, her: D.her });
    const Y = d.istek.slice(n0).filter(x => x.yol.length === 2);
    dogrula(
      Y.length === 1 && mesafe(Y[0].yol[0], [ANAYOL, 34.42]) < 900 && Y[0].yol[0][1] < 34.42 && /^27\d,60;$/.test(Y[0].q.bearings || ''),
      'sapak kaçınca buradan, gidiş yönüyle, bir kez yol istenmeli: ' + JSON.stringify(Y)
    );
    const B = D.B.at(-1);
    dogrula(
      /Yolun sonunda sola dönün \| Ilıca Yolu/.test(B.k) && B.m - sapak < 700,
      'yeni yolun dönüşü yazılmalı: ' + D.B.map(b => Math.round(b.m - sapak) + ' m ' + b.k).join(' ; ')
    );
    const S = D.S.filter(x => x.m > sapak + 60).map(x => x.s);
    dogrula(
      /^Rotadan çıktınız, yeniden hesaplanıyor$/.test(S[0]) &&
        S.some(s => /^de dört yüz üzerinde .* devam edin$/.test(s)) &&
        !S.some(s => /katılın|bağlantı|başladı/.test(s)),
      'yoldan çıkınca yeni yol söylenmeli, eskisi söylenmemeli: ' + JSON.stringify(S)
    );
    hatasiz(t);
  },
  'kaçırılan sapaktan sonra gidiş yönünde yeni yol'
);

await bolum(
  'baska',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      c = GIDIS,
      donus = yer(c, 'turn'),
      yakinlik = () => t.page.evaluate(() => ygYakinlik());
    await intikalBaslat(t, { panelKucuk: true });
    await gez(t, c, { a: donus - 500, saatEsle: d.saatEsle });
    // dönüşün ilerisinde, dönülmeden gidilen yolun üstünde bir yer
    const p = yolNoktasi(c, donus).ll,
      q = yolNoktasi(c, donus - 300).ll;
    // yerin kartından açılır: kart açıkken harita sürüş görünümünde (dönük) bekler
    await t.page.evaluate(
      ll => poiDetay({ ll, ad: 'Kuyubaşı', tur: 'Dinlenme', yol: null }),
      [p[0] + (p[0] - q[0]) * 3, p[1] + (p[1] - q[1]) * 3]
    );
    await t.page.waitForSelector('#ovPoi.open');
    await ilerlet(t, 1500);
    await t.page.click('#pdYol');
    await t.page.waitForSelector('#ytUst:not([hidden])');
    await ilerlet(t, 6000);
    // hazırlık ekranının üst parçasının altından sürüş bandı görünmez (v269); yönlendirme başlayınca altında yeniden durur
    const altta = () =>
      t.page.evaluate(() => {
        const alt = s => Math.max(0, ...[...document.querySelectorAll(s)].map(e => e.getBoundingClientRect().bottom));
        return Math.round(alt('.yol-bant') - alt('#ytUst, #ytNav'));
      });
    const a0 = await altta();
    dogrula(a0 <= 0, 'hazırlık ekranının altından sürüş bandı görünüyor: ' + a0 + ' px');
    // yol, üstteki ve alttaki parçanın arasında kalan haritaya sığar (v270; harita dönükken kendi kutusu ölçülünce yol yana, aşağıya kaçıyor,
    // ayrıntılar açıkken ekranın dışında kalıyordu): kuzey yukarıyken yeniden sığdırınca yeri değişmez
    // yolun yanıtı ve yakınlaşma (0,25 sn) gerçek saatle gelir: iğneler yerine oturana dek beklenir
    const pinler = async () => {
        for (let i = 0, son = ''; ; i++) {
          const L = await t.page.evaluate(() =>
              [...document.querySelectorAll('.yt-pin')].map(e => {
                const r = e.getBoundingClientRect();
                return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)];
              })
            ),
            y = JSON.stringify(L);
          if ((L.length === 2 && y === son) || i > 40) return L;
          son = y;
          await t.page.waitForTimeout(200);
        }
      },
      p0 = await pinler();
    await t.page.evaluate(() => ytCiz(true));
    const p1 = await pinler();
    dogrula(
      p0.length === 2 && p0.every((x, i) => Math.hypot(x[0] - p1[i][0], x[1] - p1[i][1]) < 3),
      'sürerken açılan yol tarifi haritaya sığmadı: ' + JSON.stringify([p0, p1])
    );
    await t.page.evaluate(() => ytNavBasla());
    await t.page.waitForSelector('#ytNav:not([hidden])');
    await ilerlet(t, 2000);
    const a1 = await altta();
    dogrula(a1 > 30, 'yönlendirmenin altında intikalin sıradaki noktası durmalı: ' + a1 + ' px');
    const n0 = (await bantOku(t)).sozler.length;
    await okCizildi(t);
    let ok = false,
      z = 0;
    await gez(t, c, {
      dan: donus - 450,
      a: donus - 60,
      saatEsle: d.saatEsle,
      her: async () => {
        ok = (await okCizildi(t)) || ok;
        z = Math.max(z, await yakinlik());
      }
    });
    dogrula(!ok && !z, 'başka yere giderken intikalin oku çizilmemeli, haritası yaklaşmamalı: ' + JSON.stringify([ok, z]));
    const s1 = (await bantOku(t)).sozler.slice(n0);
    dogrula(!s1.some(s => /Dereköy|sağa dönün/i.test(s)), 'intikalin dönüşü söylenmemeli: ' + s1);
    await t.page.evaluate(() => {
      ytNavDur();
      ytKapat();
    });
    const D = defter();
    D.n = (await bantOku(t)).sozler.length;
    await gez(t, c, {
      dan: donus - 50,
      a: yer(c, 'roundabout') + 300,
      saatEsle: d.saatEsle,
      her: async (m, b) => {
        D.her(m, b);
        ok = (await okCizildi(t)) || ok;
      }
    });
    dogrula(
      ok && D.S.some(x => /göbekte üçüncü çıkıştan çıkın/i.test(x.s)),
      'tarif kapanınca intikalinki sürmeli: ' + JSON.stringify([ok, D.S, D.B.map(b => b.k)])
    );
    hatasiz(t);
  },
  'yol tarifi yürürken intikalin oku ve sözü yok'
);

await bolum(
  'izleyen',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      c = GIDIS;
    await intikalBaslat(t, { panelKucuk: true });
    await gez(t, c, { a: 700, saatEsle: d.saatEsle });
    const k = await d.ac('komutan', {
      profil: KISILER.bolukKomutani,
      konum: KISLA,
      depo: { it_izle: 1 },
      saat: await sayfaSaati(t),
      telefon: { isaret: { radar: [[CADDE, 34.4945, 50]] } } // çıkıştan 530 m sonra
    });
    await bekle(
      async () => {
        await ilerlet(k, 3000);
        return k.page.evaluate(() => /Tepeören/.test(document.getElementById('ybAd').textContent));
      },
      { zamanAsimi: 30000, aciklama: 'komutan konvoyu izlemedi' }
    );
    await gez(t, c, { dan: 700, a: 1500, saatEsle: d.saatEsle, her: () => ilerlet(k, 4000) });
    const b = await bantOku(k);
    dogrula(!b.var, 'izleyen telefonda dönüş yazmamalı: ' + b.tarif);
    dogrula(!b.sozler.some(s => /dönün|çıkıştan|devam edin|radar/i.test(s)), 'izleyen telefonda tarif söylenmemeli: ' + b.sozler);
    // komutan izlerken kendi yoluna çıkıyor ("Yol tarifi"): hız göstergesi konvoyun değil onun hızıdır, önündeki radar ona söylenir
    await tarifBasla(k, VARIS);
    let r = null;
    const H = [];
    await gez(k, c, {
      a: 640,
      hiz: () => 8,
      saatEsle: d.saatEsle,
      oku: tarifOku,
      her: async (m, x) => {
        if (r == null && x.sozler.some(s => /radar/i.test(s))) r = m;
        if (m > 160) H.push(parseInt(await k.page.textContent('#nhV'))); // konumlar 4 sn arayla: gösterge 130 m'de açılır
      }
    });
    dogrula(H.length > 10 && H.every(v => v >= 27 && v <= 31), 'kendi yoluna giden komutanın hızı 29 olmalı: ' + H.join(' '));
    const S = (await tarifOku(k)).sozler.slice(b.sozler.length);
    dogrula(
      r != null && r < 330 && S.filter(s => /radar/i.test(s)).length === 1,
      'önündeki radar bir kez söylenmeli (' + r + ' m): ' + JSON.stringify(S)
    );
    dogrula(
      S.some(s => /sola dönün\. Kocapınar Caddesi$/.test(s)),
      'yol tarifi söylenmeli: ' + JSON.stringify(S)
    );
    /* uygulaması kapandı: açılınca kendi yol tarifi sürer, konvoyu izlemesi de birkaç saniye sonra kendiliğinden açılır (560). Açılan izleme
       haritayı konvoya götürüp kendi yolundan koparıyordu (v269) */
    const yerim = () =>
      k.page.evaluate(() => {
        const e = document.querySelector('.yt-ben'),
          x = e && e.getBoundingClientRect();
        return x ? [Math.round(x.x + x.width / 2), Math.round(x.y + x.height / 2)] : null;
      });
    await k.page.evaluate(() => localStorage.removeItem('it_izle'));
    await k.yenile();
    const Y = [];
    for (let i = 0; i < 24; i++) {
      await ilerlet(k, 1000);
      if (await k.page.evaluate(() => !document.getElementById('ytNav').hidden)) Y.push(await yerim());
    }
    dogrula(await k.page.evaluate(() => document.body.classList.contains('komutan')), 'izleme de açılmalı');
    dogrula(
      Y.length > 16 && Y.slice(2).every(x => x && x[0] > 60 && x[0] < 330 && x[1] > 200 && x[1] < 720),
      'açılınca harita kendi yolunda kalmalı: ' + JSON.stringify(Y)
    );
    // konvoy ilerledikçe aracı onun haritasında da ilerler (v268'de yönlendirme başladığı andaki yerinde kalıyordu)
    // (iki telefonun ve sunucunun saati birlikte yürür: geride kalırsa yayın eski sayılıp araç olduğundan ileride tahmin edilir)
    const yetis = async (a, b) => {
      const ms = (await sayfaSaati(b)) - (await sayfaSaati(a));
      if (ms > 0) await ilerlet(a, ms);
    };
    await yetis(t, k);
    await gez(t, c, { dan: 1500, a: 2300, saatEsle: d.saatEsle, her: () => yetis(k, t) });
    const dur = yolNoktasi(c, 2300);
    await t.konumAyarla(dur.ll[0], dur.ll[1], { hiz: 0, yon: dur.yon, dogruluk: 6 });
    for (let i = 0; i < 4; i++) {
      await ilerlet(t, 5000);
      await d.saatEsle(t);
      await yetis(k, t);
    }
    // ölçek: çıkış ile varış işaretlerinin arası (harita yakınlığını kendi değiştirir)
    const oranBul = () =>
      k.page.evaluate(() => {
        const o = e => {
            const x = e.getBoundingClientRect();
            return [x.x + x.width / 2, x.y + x.height / 2];
          },
          u = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]),
          N = [...document.querySelectorAll('#map .leaflet-marker-pane .mk')].map(o),
          [ben, arac] = ['.yt-ben', '.leaflet-marker-pane .hrt-arac'].map(q => o(document.querySelector(q)));
        return u(ben, arac) / Math.max(...N.flatMap(p => N.map(q => u(p, q))));
      });
    // harita yakınlaşırken ölçü bir an şaşar: birkaç saniye içinde yerini bulmalı
    const uzak = mesafe(yolNoktasi(c, 640).ll, yolNoktasi(c, 2300).ll),
      U = [];
    for (let i = 0; i < 8 && !(Math.abs(U[U.length - 1] - uzak) < 250); i++) {
      if (i) await ilerlet(k, 1500);
      U.push(Math.round((await oranBul()) * mesafe(KISLA, VARIS)));
    }
    dogrula(
      Math.abs(U[U.length - 1] - uzak) < 250,
      'konvoyun aracı kendi yoluna giden komutanın haritasında da ilerlemeli (' + Math.round(uzak) + ' m): ' + U
    );
    // kendi yol tarifini kapatınca harita, sıradaki yayını beklemeden konvoya döner
    await k.page.evaluate(() => ytKapat());
    await ilerlet(k, 700);
    const sapma = await k.page.evaluate(() => {
      const o = e => {
        const x = e.getBoundingClientRect();
        return [x.x + x.width / 2, x.y + x.height / 2];
      };
      const [a, m] = [document.querySelector('.leaflet-marker-pane .hrt-arac'), document.getElementById('map')].map(o);
      return [Math.round(a[0] - m[0]), Math.round(a[1] - m[1])];
    });
    dogrula(Math.abs(sapma[0]) < 90 && Math.abs(sapma[1]) < 200, 'kapanınca harita konvoya dönmeli, ortadan uzaklığı (px): ' + sapma);
    hatasiz(k);
  },
  'izleyen telefonda yalnız sıradaki nokta; kendi yoluna çıkınca kendi hızı, kendi radarı; uygulama kapanıp açılınca kendi yolunda kalır, tarif kapanınca konvoya döner'
);

await bolum(
  'arac',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      c = GIDIS;
    await intikalBaslat(t, { panelKucuk: true });
    await gez(t, c, { a: yer(c, 'roundabout') + 400, saatEsle: d.saatEsle });
    const an = await sayfaSaati(t),
      radar = yer(c, 'turn') + 700, // konvoy çoktan geçti, bu aracın önünde
      k = await d.ac('arac', {
        profil: KISILER.nisanci,
        saat: an,
        telefon: { isaret: { radar: [[...yolNoktasi(c, radar).ll, 50]] } },
        depo: {
          it_arac: { plaka: '34 XYZ 456', tip: 'Binek', kom: '', tel: '', gorev: 'Sürücü', tur: 'konvoy', varis: '' },
          it_rol: 'arac',
          it_aracAktif: 1,
          it_aracBas: an - 60000,
          it_aracSon: an - 60000
        }
      }),
      D = defter(),
      son = yer(c, 'roundabout') + 600;
    await bekle(
      async () => {
        await ilerlet(k, 2000);
        return k.page.evaluate(() => /Tepeören/.test(document.getElementById('ybAd').textContent));
      },
      { zamanAsimi: 30000, aciklama: 'araç konvoyu izlemedi' }
    );
    let r = null;
    await gez(k, c, {
      a: son,
      saatEsle: d.saatEsle,
      her: (m, b) => {
        D.her(m, b);
        if (r == null && b.sozler.some(s => /radar/i.test(s))) r = m;
      }
    });
    dogrula(
      r != null && radar - r > 150 && radar - r < 520 && (await bantOku(k)).sozler.filter(s => /radar/i.test(s)).length === 1,
      'aracın önündeki radar bir kez, yaklaşınca söylenmeli: ' + (r == null ? 'söylenmedi' : Math.round(radar - r) + ' m kala')
    );
    bantDenetle(D, [
      ['yn-sol | Yola çıkınca sola dönün | Kocapınar Caddesi', yer(c, 'depart')],
      ['yn-sag | Sağa dönün | Dereköy Yolu', yer(c, 'turn')],
      ['yn-gobek-sol | Göbekte 3. çıkıştan çıkın | D400', yer(c, 'roundabout')],
      ['yn-hsag | Sağdan bağlantı yoluna girin | Tepeören, Karataş yönü', yer(c, 'on ramp')]
    ]);
    dogrula(
      D.S.some(x => x.s === 'Sağa dönün' && yer(c, 'turn') - x.m < 120 && x.m < yer(c, 'turn')),
      'araçta dönüş, dönüşün dibinde söylenmeli: ' + JSON.stringify(D.S)
    );
    dogrula(
      await k.page.evaluate(() => /Tepeören/.test(document.getElementById('ybAd').textContent)),
      'altında konvoyun sıradaki noktası durmalı'
    );
    // yoldan 400 m ayrılınca güzergahın dönüşü yazmaz
    const p = yolNoktasi(c, son).ll;
    for (let i = 1; i <= 8; i++) {
      await k.konumAyarla(p[0] + (i * 50) / 111320, p[1], { hiz: 12, yon: 0 });
      await ilerlet(k, 4000);
    }
    dogrula(!(await bantOku(k)).var, 'yoldan ayrılan araçta dönüş yazmamalı');
    const hiz = await k.page.evaluate(
      () => document.getElementById('nhV').textContent + document.querySelector('#navHiz small').textContent
    );
    dogrula(/^4\dkm\/sa$/.test(hiz), 'gösterge öndeki konvoyun değil bu aracın hızı olmalı: ' + hiz);
    // güzergahın yolunda geri dönen araca, geçtiği dönüşler yeniden tarif edilmez
    const T = [];
    for (let m = yer(c, 'turn') + 500; m > yer(c, 'turn') - 400; m -= 30) {
      const a = yolNoktasi(c, m).ll,
        o = yolNoktasi(c, m + 30).ll;
      await k.konumAyarla(a[0], a[1], {
        hiz: 12,
        yon: ((Math.atan2((a[1] - o[1]) * Math.cos((a[0] * Math.PI) / 180), a[0] - o[0]) * 180) / Math.PI + 360) % 360
      });
      await ilerlet(k, 2500);
      T.push([Math.round(m - yer(c, 'turn')), await bantOku(k)]);
    }
    dogrula(
      T.every(x => !x[1].var) && T.at(-1)[1].sozler.length === T[0][1].sozler.length,
      'geri dönen araçta tarif olmamalı: ' + JSON.stringify([T.filter(x => x[1].var).slice(0, 3), T.at(-1)[1].sozler.slice(-3)])
    );
    hatasiz(k);
  },
  'konvoydaki araçta dönüşler, hız ve radar kendi yerine göre'
);

await bolum(
  'sarj',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('surucu'),
      c = GIDIS,
      cikis = yer(c, 'off ramp'),
      karanlik = () => t.page.evaluate(() => document.body.classList.contains('sarjda')),
      L = [];
    await intikalBaslat(t, { panelKucuk: true });
    await gez(t, c, {
      dan: 10500,
      a: yer(c, 'end of road') + 900,
      seyrek: 15,
      saatEsle: d.saatEsle,
      her: async m => {
        const k = await karanlik();
        L.push([m, k]);
        if (k && !L.yazi)
          L.yazi = await t.page.evaluate(() =>
            ['sarjDon', 'sarjTarif', 'sarjYol'].map(x => document.getElementById(x).textContent).join(' | ')
          );
      }
    });
    dogrula(/^\d+(,\d)? km \| 12 numaralı çıkıştan çıkın \| Tepeören yönü$/.test(L.yazi || ''), 'kararan ekranda dönüş yazmalı: ' + L.yazi);
    const ara = (a, b) => L.filter(([m]) => m > cikis - a && m < cikis - b);
    dogrula(
      ara(700, -40).length > 3 && ara(700, -40).every(x => !x[1]),
      'dönüşe yaklaşınca harita görünmeli: ' + JSON.stringify(ara(1500, -40))
    );
    dogrula(
      L.some(([m, k]) => m > yer(c, 'end of road') + 300 && k),
      'dönüşler bitince ekran yine kararmalı: ' + JSON.stringify(L.slice(-14))
    );
    // siyah ekranda da her şeyin yeri sabittir: bir satır gelip gidince ya da yazısı iki satır olunca öbürleri oynamaz; hız küçük yazar
    const srj = await t.page.evaluate(() => {
      const e = x => document.getElementById(x),
        P = {
          dönüş: 'sarjYon',
          nokta: 'sarjSira',
          radar: 'sarjKam',
          not: 'sarjNot',
          saat: 'sarjSaat',
          varış: 'sarjVaris',
          kalan: 'sarjKalan'
        },
        K = Object.entries({ ...P, hız: 'sarjHiz', düğme: 'sarjAc' }).map(([ad, id]) => [
          ad,
          e(id),
          e(id).closest('#sarjSon > *') || e(id)
        ]),
        eski = K.map(([, , k]) => k.hidden),
        yazi = ['sarjTarif', 'sarjKam', 'sarjNot'].map(x => [e(x), e(x).textContent]),
        yer = () => K.map(([, x]) => (x.offsetParent || x.id === 'sarjAc' ? Math.round(x.getBoundingClientRect().top) : null)),
        oynayan = new Set(),
        bak = (ne, atla = []) => {
          const y = yer();
          K.forEach(([ad], i) => y[i] != null && !atla.includes(ad) && Math.abs(y[i] - tam[i]) > 1 && oynayan.add(ne + ' → ' + ad));
        };
      K.forEach(([, , k]) => (k.hidden = false));
      yazi.forEach(([x]) => (x.textContent = 'Kısa'));
      const tam = yer();
      for (const [ad, , k] of K.slice(0, 8)) {
        k.hidden = true;
        bak(ad + ' yok');
        k.hidden = false;
      }
      for (const [x] of yazi) {
        x.textContent = 'Dönel kavşaktan üçüncü çıkıştan çıkıp bağlantı yoluna girin';
        bak(x.id + ' uzun', ['radar', 'not', 'nokta']);
        x.textContent = 'Kısa';
      }
      yazi.forEach(([x, y]) => (x.textContent = y));
      K.forEach(([, , k], i) => (k.hidden = eski[i]));
      return { oynayan: [...oynayan], boy: parseFloat(getComputedStyle(e('sarjHiz')).fontSize) };
    });
    dogrula(!srj.oynayan.length && srj.boy <= 32, 'siyah ekranda satırlar oynamamalı, hız küçük olmalı: ' + JSON.stringify(srj));
    // telefon 8 dakika kilitli kalıp açılınca kullanıcı ekrana bakıyordur: harita durur, 5 dakika sonra kararır
    const kilit = g =>
      t.page.evaluate(g => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
        document.dispatchEvent(new Event('visibilitychange'));
      }, g);
    dogrula(await karanlik(), 'kilitlenirken ekran karanlık olmalı (deneme düzeni)');
    await kilit(true);
    await ilerlet(t, 8 * 60000);
    await kilit(false);
    for (let i = 0; i < 6; i++) {
      dogrula(!(await karanlik()), 'kilit açıldıktan ' + i * 10 + ' sn sonra harita kararmamalı');
      await ilerlet(t, 10000);
    }
    await ilerlet(t, 5 * 60000);
    dogrula(await karanlik(), 'dokunulmayan ekran yine kararmalı');
    hatasiz(t);
  },
  'büyük ok, dönüşte harita'
);

await bolum(
  'ekran',
  async dunya => {
    const d = await dunya(),
      c = GIDIS;
    for (const [ad, en, boy, css] of [
      ['320', 320, 568, ''],
      ['360', 360, 640, ''],
      ['iphone', 393, 852, 'body{position:relative;height:calc(100% - 59px)!important}:root{--ga-ust:59px;--ga-alt:34px}'],
      ['yatay', 844, 390, '']
    ]) {
      const t = await d.ac(ad, { telefon: { ekran: { width: en, height: boy } } });
      await t.page.setViewportSize({ width: en, height: boy });
      if (css) await t.page.addStyleTag({ content: css });
      await intikalBaslat(t, { panelKucuk: true });
      for (const m of [30, 1500, 7600]) {
        const n = yolNoktasi(c, m);
        for (let k = 0; k < 3; k++) {
          const q = yolNoktasi(c, m + k * 20);
          await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 10, yon: n.yon, dogruluk: 6 });
          await ilerlet(t, 1900);
        }
        const o = await t.page.evaluate(() => {
          const g = id => document.getElementById(id),
            r = id => {
              const x = g(id).getBoundingClientRect();
              return [x.left, x.top, x.right, x.bottom].map(Math.round);
            },
            kesik = id => g(id).scrollWidth > g(id).clientWidth + 1 || g(id).scrollHeight > g(id).clientHeight + 2;
          return {
            var: g('yolBant').classList.contains('yonlu'),
            kesik: ['ybDon', 'ybTarif', 'ybAd'].filter(kesik),
            bant: r('yolBant'),
            yon: r('ybYon'),
            fab: r('navFab'),
            en: innerWidth,
            tarif: g('ybTarif').textContent
          };
        });
        const yer_ = ad + ' ' + m + ' m: ' + JSON.stringify(o);
        dogrula(o.var, 'dönüş yazmıyor · ' + yer_);
        dogrula(!o.kesik.length, 'yazı sığmıyor · ' + yer_);
        dogrula(o.yon[0] >= o.bant[0] && o.yon[2] <= o.bant[2] + 1 && o.bant[2] <= o.en, 'satır bandın dışına taşıyor · ' + yer_);
        dogrula(o.fab[1] >= o.bant[3] - 1 || o.fab[0] >= o.bant[2] - 1, 'düğme kutusu bandın altında kalıyor · ' + yer_);
      }
      // bandın boyu tarife göre değişmez (v264): kısa, uzun, yolu yazmayan, ardından dönüş gelen, dönüşü bilinmeyen; tarif tek satırda sığar
      const B = await t.page.evaluate(() => {
        const g = id => document.getElementById(id),
          kap = g('ybYon'),
          L = {},
          boy = ad => {
            const alt = id => Math.round(g(id).getBoundingClientRect().bottom),
              r = e => e.getBoundingClientRect(),
              s = kap.querySelector('.yb-sonra');
            L[ad] = {
              boy: [alt('yolBant'), kap.hidden ? '' : alt('ybYon'), kap.hidden ? '' : Math.round(r(g('ybTarif')).top)].join('/'),
              kesik: !kap.hidden && (g('ybTarif').scrollWidth > g('ybTarif').clientWidth + 1 || g('ybTarif').clientHeight > 24),
              biner: !kap.hidden && !s.hidden && r(s).bottom > r(g('ybTarif')).top
            };
          };
        for (const [ad, m, s] of [
          ['kısa', { ik: 'yn-sag', e: 'Sağa dönün', yol: 'Okul Caddesi', d: 0 }],
          ['yolsuz', { ik: 'yn-gobek-sag', e: 'Göbekte 2. çıkıştan çıkın', yol: '', d: 0 }],
          [
            'uzun',
            { ik: 'yn-hsag', e: 'Yolun sonunda hafif sağa dönün', yol: 'Okul Caddesi', yer: 'Dereköy', d: 0 },
            { d: 90, ik: 'yn-sol' }
          ],
          [
            'çıkış',
            { ik: 'yn-cikis-sag', e: 'K141 numaralı çıkıştan çıkın', yol: 'Sahte Çevre Otoyolu', yer: 'Dereköy, Ilıca', d: 0 },
            { d: 200, ik: 'yn-sag' }
          ],
          ['kalkış', { ik: 'yn-hsag', e: 'Yola çıkınca hafif sağa dönün', yol: 'D999', d: 0 }, { d: 90, ik: 'yn-sol' }]
        ]) {
          ygYaz(kap, { u: 350, v: 10, m, s });
          boy(ad);
        }
        g('yolBant').classList.remove('yonlu');
        kap.hidden = true;
        boy('bilinmiyor');
        g('yolBant').classList.add('yonlu');
        kap.hidden = false;
        return L;
      });
      const alt = x => x.boy.split('/')[0];
      dogrula(
        Object.values(B).every(x => alt(x) === alt(B['kısa']) && (x.boy === B['kısa'].boy || x === B.bilinmiyor) && !x.kesik && !x.biner),
        ad + ': bandın boyu tarifle değişiyor ya da tarif sığmıyor · ' + JSON.stringify(B)
      );
      hatasiz(t);
      await t.context.close();
    }
  },
  'dört ekranda satırlar tam'
);

// Gerçek bir şehrin caddeleri (adları uydurma iki nokta): 6,7 km'de dokuz dönüş, dördü göbek
const SEHIR = [
    ['YÇN', 'YBN', 'Çınarlı', '', 36.7867, 31.4431, 0],
    ['YBN', 'YÇN', 'Güneşli', '', 36.767, 31.39, 0]
  ],
  // ikinci dönüş kaçırılınca gidilen yol: caddenin devamı, göbek, devlet yolu
  SEHIR_KACAN = [
    [36.79266, 31.41623], [36.79271, 31.41587], [36.79292, 31.41484], [36.79337, 31.41361], [36.79372, 31.41284], [36.79425, 31.41204],
    [36.79446, 31.41192], [36.79465, 31.41144], [36.79483, 31.41125], [36.79595, 31.41003], [36.79714, 31.40829], [36.79801, 31.40707],
    [36.79861, 31.40604], [36.80365, 31.39488]
  ]; // prettier-ignore
await bolum(
  'guvenli',
  async dunya => {
    const d = await dunya({ noktalar: SEHIR, guvenliMod: true }),
      t = await d.ac('surucu'),
      // telefonun kendi hesapladığı yol, 5 m'de bir
      L = await t.page.evaluate(() => {
        const L = [],
          ayni = (p, q) => p && Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 1e-9;
        for (let m = 0, p; !ayni(L[L.length - 1], (p = pointAt(m))); m += 5) L.push(p);
        return L;
      }),
      // [bandın yazısı, dönüşün yeri, sürüş hızı burada düşer]
      OLMALI = [
        ['yn-sol | Yolun sonunda sola dönün | Antalya Caddesi', 36.78705, 31.44114],
        ['yn-sol | Sola dönün | ', 36.79266, 31.41623],
        ['yn-ayrim-sag | Yol ayrımında sağda kalın | Kemer Bulvarı', 36.78943, 31.41318],
        ['yn-gobek-sol | Göbekte 2. çıkıştan çıkın | Yavuz Sultan Selim Bulvarı', 36.78859, 31.4086],
        ['yn-gobek-sag | Göbekte 1. çıkıştan çıkın | Kazım Karabekir Caddesi', 36.78245, 31.40722],
        ['yn-gobek-sol | Göbekte 3. çıkıştan çıkın | Kazım Karabekir Caddesi', 36.77931, 31.39936],
        ['yn-gobek-duz | Göbekte 2. çıkıştan çıkın | Side Caddesi', 36.77688, 31.39759],
        ['yn-hsag | Hafif sağa dönün | Side Caddesi', 36.77112, 31.39441],
        ['yn-sol | Yolun sonunda sola dönün | Side Caddesi', 36.76873, 31.39016],
        ['yn-ayrim-sag | Yol ayrımında sağda kalın | Side Caddesi', 36.7679, 31.38976]
      ],
      cizgi = (P, YER) => {
        const U = [0];
        for (let i = 1; i < P.length; i++) U.push(U[i - 1] + mesafe(P[i - 1], P[i]));
        const yeri = ll => U[P.reduce((b, p, i) => (mesafe(p, ll) < mesafe(P[b], ll) ? i : b), 0)];
        return { L: P, D: U, top: U[U.length - 1], A: YER.map(o => ({ tur: 'turn', ad: '', m: yeri(o.slice(1)) })) };
      },
      c = cizgi(L, OLMALI),
      D = defter();
    await intikalBaslat(t, { panelKucuk: true });
    await gez(t, c, { yakin: 330, saatEsle: d.saatEsle, her: D.her });
    // çıkış yolun 27 m kenarında; varış saati bitişe 300 m kala yazılır, son iki dönüş ondan sonradır
    bantDenetle(D, [
      ['yn-sol | Yola çıkınca sola dönün | Antalya Caddesi', 0],
      ...OLMALI.map((o, i) => [o[0], c.A[i].m]),
      ['damali-bayrak | Varış noktası solda | ', c.top]
    ]);
    dogrula(
      D.S.filter(x => x.s === 'Varış noktasına ulaştınız').length === 1,
      'bitişte bir kez "ulaştınız" denmeli: ' + JSON.stringify(D.S.slice(-4))
    );
    // her dönüş, dibinde bir kez söylenir
    for (const [i, soz] of [
      [0, 'Yolun sonunda sola dönün'],
      [1, 'Sola dönün'],
      [2, 'Yol ayrımında sağda kalın'],
      [3, 'Göbekte ikinci çıkıştan çıkın'],
      [5, 'Göbekte üçüncü çıkıştan çıkın']
    ]) {
      // (yolun adı uzaktan söylenmediyse burada eklenir: çıkışın hemen ardındaki dönüşte ikisi de olur)
      const n = D.S.filter(x => (x.s + '. ').startsWith(soz + '. ') && x.m < c.A[i].m + 5 && x.m > c.A[i].m - 130).length;
      dogrula(n === 1, '"' + soz + '" dönüşün dibinde ' + n + ' kez söylendi: ' + JSON.stringify(D.S));
    }
    hatasiz(t);

    // ikinci dönüşü kaçırıp düz gidiyor
    const k = await d.ac('kacan', { profil: KISILER.nisanci }),
      i1 = c.D.findIndex(m => m >= c.A[1].m),
      s = cizgi([...L.slice(0, i1), ...SEHIR_KACAN], [OLMALI[0], ['', 36.79425, 31.41204]]),
      B = defter(),
      sapak = c.A[1].m;
    await intikalBaslat(k, { panelKucuk: true });
    await gez(k, s, { yakin: 330, saatEsle: d.saatEsle, her: B.her, a: sapak + 2300 });
    const ilk = B.B.find(b => b.m > sapak + 20 && !/^yn-sol \| Sola dönün \| $/.test(b.k));
    dogrula(
      ilk && ilk.m - sapak < 400,
      'kaçırılan dönüşten sonra yeni tarif gelmeli: ' + B.B.map(b => Math.round(b.m - sapak) + ' m ' + b.k).join(' ; ')
    );
    dogrula(/U dönüşü yapın/.test(B.B.at(-1).k), 'devlet yoluna çıkınca geri dönüş yeri yazmalı: ' + B.B.map(b => b.k).join(' ; '));
    dogrula(!d.istek.length, 'güvenli modda yol servisine istek gitti: ' + d.istek.length);
    hatasiz(k);
  },
  'güvenli modda gerçek şehir yolunda: dönüşler telefonun kendi yol ağından, dışarı istek gitmez'
);

/* v261'e kadar servis yanıt vermeyince güzergah düz çizgi kalıyor, tarif hiç çıkmıyordu; "Yol tarifi" de "Yol hesaplanamadı" diyordu */
await bolum(
  'servissiz',
  async dunya => {
    const d = await dunya({ noktalar: [SEHIR[0], ['YKN-1', 'YKN-1', 'Ilıca', '', 36.77688, 31.39759, 0], SEHIR[1]] }),
      ag = fs.readdirSync(new URL('../../harita-tr/yol/', import.meta.url)).find(a => a.startsWith('ag')),
      // yol ağı daha önce inmiş (460 yolAgiIndir): dosyayı sınamanın sunucusu verir, burada yalnız indiği bilinir
      inmis = async ad => {
        const c = await caches.open('hisar-tr-sabit');
        await c.put(new URL('harita-tr/yol/' + ad, location.href).href, new Response('ağ'));
      };
    let istek = 0;
    d.sunucu.dis.ayar.osrm = () => {
      istek++;
      return new Promise(r => setTimeout(() => r(null), 60000));
    };
    const t = await d.ac('surucu', {
        depo: { it_yolAg: 'yol/' + ag },
        telefon: { onceBetik: { content: '(' + sozTut + ')();(' + inmis + ')(' + JSON.stringify(ag) + ').catch(() => {});' } }
      }),
      A = await t.page.evaluate(() =>
        ygRota()
          .filter(x => !x.sus)
          .map(x => [Math.round(x.d), x.e, x.yol])
      );
    dogrula(istek === 1, 'yanıt vermeyen servis her bacakta yeniden beklenmemeli: ' + istek + ' istek');
    dogrula(
      ['Yola çıkınca sola dönün · Antalya Caddesi', 'Yolun sonunda sola dönün · Antalya Caddesi', 'Sola dönün · '].every(
        (x, i) => A[i] && A[i][1] + ' · ' + A[i][2] === x
      ) && /^Varış noktası/.test(A.at(-1)[1]),
      'dönüşler telefonun kendi yol ağından gelmeli: ' + JSON.stringify(A)
    );
    // ikinci dönüş kaçırılınca yeni yol da oradan
    const L = await t.page.evaluate(m => {
        const L = [];
        for (let i = 0; i <= m; i += 5) L.push(pointAt(i));
        return L;
      }, A[2][0]),
      P = [...L, ...SEHIR_KACAN],
      U = P.reduce((U, p, i) => (U.push(i ? U[i - 1] + mesafe(P[i - 1], p) : 0), U), []),
      c = {
        L: P,
        D: U,
        top: U.at(-1),
        A: [
          { tur: 'turn', ad: '', m: A[1][0] },
          { tur: 'turn', ad: '', m: A[2][0] }
        ]
      },
      B = defter();
    await intikalBaslat(t, { panelKucuk: true });
    await gez(t, c, { yakin: 330, saatEsle: d.saatEsle, her: B.her, a: A[2][0] + 1200 });
    bantDenetle({ ...B, B: B.B.filter(b => b.m < A[2][0]) }, [
      ['yn-sol | Yola çıkınca sola dönün | Antalya Caddesi', 0],
      ['yn-sol | Yolun sonunda sola dönün | Antalya Caddesi', A[1][0]],
      ['yn-sol | Sola dönün | ', A[2][0]]
    ]);
    const ilk = B.B.find(b => b.m > A[2][0] + 20 && !/^yn-sol \| Sola dönün \| $/.test(b.k));
    dogrula(
      ilk && ilk.m - A[2][0] < 400,
      'kaçırılan dönüşten sonra yeni tarif gelmeli: ' + B.B.map(b => Math.round(b.m - A[2][0]) + ' m ' + b.k).join(' ; ')
    );
    hatasiz(t);
    await t.kapat();

    // "Yol tarifi": aynı durumda
    const y = await d.ac('tarif', {
      profil: KISILER.nisanci,
      telefon: { onceBetik: { content: '(' + sozTut + ')();(' + inmis + ')(' + JSON.stringify(ag) + ').catch(() => {});' } }
    });
    istek = 0;
    await tarifBasla(y, SEHIR[1].slice(4, 6));
    const T = await tarifOku(y);
    dogrula(
      T.var && /dönün/.test(T.tarif) && /^6,\d/.test(T.kalan),
      'yol tarifi telefonda hesaplanmalı: ' + JSON.stringify({ tarif: T.tarif, yol: T.yol, kalan: T.kalan })
    );
    dogrula(!istek, 'susan servis "Yol tarifi"nde yeniden beklenmemeli: ' + istek + ' istek');
    hatasiz(y);
  },
  'normal modda yol servisi susunca yol, dönüşler ve "Yol tarifi" telefonun kendi yol ağından; servis yeniden yeniden beklenmez'
);

/* Bölünmüş yolda haritadan seçilen nokta karşı yakaya düşerse: yol servisi oraya sonraki çıkıştan dönüp geliyordu */
await bolum(
  'yaka',
  async dunya => {
    const K = [OTOYOL - 0.0001, 34.33], // batıya giden yakanın 29 m güneyi, doğuya giden yakanın 7 m kuzeyi
      kur_ = im => [NOKTALAR[0], ['YKN-1', 'YKN-1', 'Akpınar', '', ...K, im], NOKTALAR[1]],
      d = await dunya({ noktalar: kur_(0) }),
      t = await d.ac('surucu'),
      liste = () =>
        t.page.evaluate(() =>
          ygRota()
            .filter(x => !x.sus)
            .map(x => [Math.round(x.d), x.e, x.yol])
        ),
      U = L => L.filter(x => /U dönüşü/.test(x[1])).length,
      A = await liste();
    dogrula(
      Math.abs(A.at(-1)[0] - GIDIS.top) < 60 &&
        A.map(x => x[1]).join(' · ') ===
          'Yola çıkınca sola dönün · Sağa dönün · Göbekte 3. çıkıştan çıkın · Sağdan bağlantı yoluna girin · Ana yola katılın · ' +
            '12 numaralı çıkıştan çıkın · Yolun sonunda sola dönün · Sağa dönün · Varış noktası sağda',
      'gidiş doğrudan yol kadar olmalı (' + Math.round(GIDIS.top) + ' m): ' + JSON.stringify(A)
    );
    const n = d.istek.length;
    dogrula(n <= 5, 'iki bacak bir kez yeniden istenmeli: ' + n);
    // dönüşte öbür yaka doğrudur: aynı kayıttan
    await t.page.evaluate(() => setYon('D'));
    await bekle(
      async () => {
        await ilerlet(t, 3000);
        return (await liste()).length > 3;
      },
      { zamanAsimi: 30000, aciklama: 'dönüşün yolu gelmedi' }
    );
    const B = await liste();
    dogrula(Math.abs(B.at(-1)[0] - DONUS.top) < 60 && !U(B), 'dönüş de (' + Math.round(DONUS.top) + ' m): ' + JSON.stringify(B));
    await t.page.evaluate(() => setYon('G'));
    await t.page.reload();
    await ilerlet(t, 20000);
    dogrula(Math.abs((await liste()).at(-1)[0] - GIDIS.top) < 60, 'yeniden açılınca da');
    hatasiz(t);
    // durulacak nokta seçilen yakada kalır
    const d2 = await dunya({ noktalar: kur_(1) }),
      t2 = await d2.ac('surucu'),
      C = await t2.page.evaluate(() => ygRota().at(-1).d);
    dogrula(C > GIDIS.top + 10000, 'mola yerine kendi yakasından gidilmeli: ' + Math.round(C));
    await d2.kapat();
  },
  'karşı yakaya düşen kontrol noktası yolu uzatmaz'
);

await bolum(
  'birim',
  async dunya => {
    const d = await dunya(),
      t = await d.ac('birim'),
      // uydurma yanıt: köşeler arası düz çizgi, dönüşler [köşe no, tür, yön, ek]
      liste = (P, A, sec = {}) =>
        t.page.evaluate(
          ([P, C, A, sec]) => {
            const aci = (a, b) => (rotaAcisi(a, b) + 360) % 360,
              steps = A.map(([i, type, modifier, ek = {}]) => ({
                name: ek.ad || '',
                ref: ek.no || '',
                destinations: ek.yer,
                exits: ek.cikis,
                maneuver: {
                  type,
                  modifier,
                  exit: ek.exit,
                  location: [P[i][1], P[i][0]],
                  bearing_before: i ? aci(P[i - 1], P[i]) : 0,
                  bearing_after: ek.son != null ? ek.son : P[i + 1] ? aci(P[i], P[i + 1]) : 0
                }
              }));
            return ygListe(P, C, [{ H: ygOku({ legs: [{ steps }] }) }], sec.bag, sec.dur).map(x => [
              Math.round(x.d),
              x.ik,
              x.e,
              x.yol,
              x.sus
            ]);
          },
          [P, P.reduce((C, p, i) => (C.push(i ? C[i - 1] + mesafe(P[i - 1], p) : 0), C), []), A, sec]
        ),
      e = (x, y) => [39.5 + y / 111320, 34 + x / (111320 * Math.cos((39.5 * Math.PI) / 180))],
      // sayılar ±15 m, gerisi birebir
      es = (a, b) =>
        typeof a === 'number'
          ? Math.abs(a - b) <= 15
          : Array.isArray(a)
            ? a.length === b.length && a.every((x, i) => es(x, b[i]))
            : a === b,
      ayni = (a, b, ne) => dogrula(es(a, b), ne + ':\n' + JSON.stringify(a) + '\nolmalı:\n' + JSON.stringify(b));
    // art arda iki dönüş, yol ayrımı, numarasız çıkış, ad değişimi
    ayni(
      await liste(
        [e(0, 0), e(0, 1000), e(100, 1000), e(100, 2000), e(300, 2900), e(600, 3500), e(600, 4500)],
        [
          [0, 'depart', undefined],
          [1, 'turn', 'right', { ad: 'Çarşı Caddesi' }],
          [2, 'turn', 'left', { no: 'D 795;D785', ad: 'Ilıca Yolu' }],
          [3, 'fork', 'slight right', { yer: 'D715: Kocapınar, Dereköy; Ilıca' }],
          [4, 'off ramp', 'slight right'],
          [5, 'new name', 'straight', { ad: 'Yeni Yol' }],
          [6, 'arrive', undefined]
        ]
      ),
      [
        [0, 'yn-duz', 'Düz devam edin', '', true],
        [1000, 'yn-sag', 'Sağa dönün', 'Çarşı Caddesi', false],
        [1100, 'yn-sol', 'Sola dönün', 'D795 · Ilıca Yolu', false],
        [2100, 'yn-ayrim-sag', 'Yol ayrımında sağda kalın', '', false],
        [3022, 'yn-cikis-sag', 'Sağdaki çıkıştan çıkın', '', false],
        [3693, 'yn-duz', 'Düz devam edin', 'Yeni Yol', true],
        [4693, 'damali-bayrak', 'Varış noktası', '', false]
      ],
      'dönüş listesi'
    );
    // U dönüşü aynı yoldan geri gelir: ikinci geçişte ilk yönün dönüşü sayılmaz
    ayni(
      (
        await liste(
          [e(0, 0), e(0, 1000), e(0, 2000), e(0, 1000), e(500, 1000)],
          [
            [0, 'depart', undefined],
            [2, 'continue', 'uturn'],
            [3, 'turn', 'left', { ad: 'Dereköy Yolu' }],
            [4, 'arrive', 'left']
          ]
        )
      ).filter(x => !x[4]),
      [
        [2000, 'yn-u', 'U dönüşü yapın', '', false],
        [3000, 'yn-sol', 'Sola dönün', 'Dereköy Yolu', false],
        [3500, 'damali-bayrak', 'Varış noktası solda', '', false]
      ],
      'U dönüşü'
    );
    // kontrol noktası kavşakta: yanıtta dönüş yazmaz, yeni bacağın yönünden okunur; aynı yolun virajı dönüş değildir
    for (const [yolu, sus] of [
      ['Dereköy Yolu', false],
      ['Ilıca Yolu', true]
    ])
      ayni(
        await liste(
          [e(0, 0), e(0, 1000), e(500, 1000)],
          [
            [0, 'depart', undefined, { ad: 'Ilıca Yolu' }],
            [1, 'arrive', undefined],
            [1, 'depart', undefined, { ad: yolu }],
            [2, 'arrive', undefined]
          ]
        ),
        [
          [0, 'yn-duz', 'Düz devam edin', 'Ilıca Yolu', true],
          [1000, 'yn-sag', 'Sağa dönün', yolu, sus],
          [1500, 'damali-bayrak', 'Varış noktası', '', false]
        ],
        'kavşaktaki nokta, ' + yolu
      );
    // nokta kavşağın 60 m ötesinde: gidip dönülmez, kavşaktan dönülür; orada durulacaksa gidilir
    for (const [dur, olmali] of [
      [[], [[1000, 'yn-sag', 'Sağa dönün', 'Dereköy Yolu', false]]],
      [
        [1060],
        [
          [1060, 'yn-u', 'U dönüşü yapın', '', false],
          [1120, 'yn-sol', 'Sola dönün', 'Dereköy Yolu', false]
        ]
      ]
    ])
      ayni(
        (
          await liste(
            [e(0, 0), e(0, 1060), e(0, 1000), e(500, 1000)],
            [
              [0, 'depart', undefined],
              [1, 'arrive', undefined],
              [1, 'depart', undefined],
              [2, 'turn', 'left', { ad: 'Dereköy Yolu' }],
              [3, 'arrive', undefined]
            ],
            { dur }
          )
        ).filter(x => !x[4]),
        [...olmali, [1620, 'damali-bayrak', 'Varış noktası', '', false]],
        'kavşağın ötesindeki nokta, durulacak: ' + dur
      );
    // nokta yan sokağın 60 m içinde, yol düz geçiyor: dönüş yok
    ayni(
      (
        await liste(
          [e(0, 0), e(0, 1000), e(60, 1000), e(0, 1000), e(0, 2000)],
          [
            [0, 'depart', undefined, { no: 'D400' }],
            [1, 'turn', 'right'],
            [2, 'arrive', undefined],
            [2, 'depart', undefined],
            [3, 'turn', 'right', { no: 'D400' }],
            [4, 'arrive', undefined]
          ]
        )
      ).filter(x => !x[4]),
      [[2120, 'damali-bayrak', 'Varış noktası', '', false]],
      'yan sokaktaki nokta'
    );
    // göbekte çıkış sayısı bilinmiyorsa yönü söylenir; çıkış numarası sayı değilse de yazılır; yoldan uzak başlangıç
    ayni(
      (
        await liste(
          [e(0, 0), e(0, 1000), e(20, 1010), e(40, 1000), e(1000, 1000), e(2000, 1000)],
          [
            [0, 'depart', undefined, { ad: 'Kışla Yolu' }],
            [1, 'rotary', 'right'],
            [3, 'exit rotary', 'right', { ad: 'Kuyubaşı Caddesi' }],
            [4, 'off ramp', 'right', { cikis: 'K7', son: 90 }],
            [5, 'arrive', 'right']
          ],
          { bag: 90 }
        )
      ).filter(x => !x[4]),
      [
        [0, 'yn-sol', 'Yola çıkınca sola dönün', 'Kışla Yolu', false],
        [1000, 'yn-gobek-sag', 'Göbekte sağa dönün', 'Kuyubaşı Caddesi', false],
        [2005, 'yn-cikis-sag', 'K7 numaralı çıkıştan çıkın', '', false],
        [3005, 'damali-bayrak', 'Varış noktası sağda', '', false]
      ],
      'göbek ve yoldan uzak başlangıç'
    );
    // sürerken haritanın yakınlık kademesi (040 navKademe; 0 kent içi, 1 yol, 2 hızlı yol): hız oynayınca, araç durunca değişmez
    const kademe = await t.page.evaluate(
      L => L.map(H => H.reduce((K, h) => [...K, navKademe(h, K.length ? K[K.length - 1] : null)], []).join('')),
      [
        [0, 30, 55, 12, 0, 62, 48, 5],
        [45, 70, 66, 50, 41, 3, 0, 45, 30],
        [120, 96, 81, 78, 99, 101, 84, 0, 92, 35]
      ]
    );
    dogrula(kademe.join() === '00000000,011111110,2221122220', 'hıza göre yakınlık kademeleri: ' + kademe);
    // sözlerin okunuşu
    const soz = await t.page.evaluate(() => [380, 95, 720, 1200, 2400, 14300].map(u => konusmaMetni(ygMesafeSoz(u) + ' sonra sağa dönün')));
    ayni(
      soz,
      [
        'dört yüz metre sonra sağa dönün',
        'yüz metre sonra sağa dönün',
        'yedi yüz metre sonra sağa dönün',
        'bir kilometre sonra sağa dönün',
        'iki buçuk kilometre sonra sağa dönün',
        'on dört kilometre sonra sağa dönün'
      ],
      'uzaklığın okunuşu'
    );
    // araç hızlanınca uyarı yeri öne gelir: az önce söylenen tarif yinelenmez; "K141" cümlenin içinde de "ke yüz kırk bir" okunur
    const m = { no: 'deneme', t: 'c', e: 'K141 numaralı çıkıştan çıkın', yer: 'Dereköy' },
      once = await t.page.evaluate(() => window.__sozler.length);
    for (const [u, v, sn] of [
      [650, 15, 1],
      [500, 24, 7],
      [300, 24, 8],
      [140, 24, 7]
    ]) {
      await ilerlet(t, sn * 1000);
      await t.page.evaluate(g => ygSes(g, (window.__D = window.__D || { S: {} })), { u, v, m, s: null, once: 200, yol: '' });
    }
    await ilerlet(t, 3000);
    ayni(
      (await t.page.evaluate(() => window.__sozler)).slice(once),
      ['altı yüz elli metre sonra ke yüz kırk bir numaralı çıkıştan çıkın. Dereköy yönü', 'ke yüz kırk bir numaralı çıkıştan çıkın'],
      'hızlanan aracın duydukları'
    );
    hatasiz(t);
  },
  'yanıtlardan dönüş listesi'
);

await tarayici.close();
console.log(process.exitCode ? 'BAŞARISIZ' : 'TAMAM: ' + sonuclar.join(', '));
process.exit(process.exitCode || 0);
