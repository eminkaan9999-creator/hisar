// sinama/akis/gidilen-yol.mjs — güzergah, aracın gerçekten gittiği yola göre kendiliğinden şekillenir (v254; 393 cekirdek-gidilen-yol):
//   oto       plan eski yolda, araç otoyoldan gidiyor: hareket ve geçiş saatleri kendiliğinden, YKN'ler otoyola gelir, kalan yol yol
//             servisininki, fark notta ve raporda, konvoya bir haber, "ROTA DIŞI" iletisi yok
//   donus     aynı güzergahın dönüşü
//   kilit     telefon yolda kilitli: iz yalnız arka plan konumlarından gelir; açılınca saatler ve güzergah doğru
//   kilitli-donus  kilitliyken otoyola girilip eski yola dönülmüş: açılınca araç güzergahta görünür, gidilen yol yine işlenir
//   kilitli-az     aynısı, eski yola döndükten hemen (1 km) sonra açılmış: yol iki kez sayılmaz
//   kilitli-durus  "Yola çık"tan önce yakıta gidip gelinmiş, YKN'nin 310 m önünde 10 dk durulmuş, iz seyrek: saatler yine doğru
//   yanlis-ilk  duran araçta kilitli telefon açılınca gelen ilk konum 9 km ötede: hareket, geçiş yazılmaz, bildirim gitmez
//   kilitli-varis  bütün yol kilitli, uygulama park ettikten 45 dk sonra açılıyor: varış saati park edilen an, yol ve fark yine işlenir
//   elle      elle düzeltilen saat, iz sonradan gelince değişmez; tahmini yazılmış öbür saatler düzelir
//   eski-saat eski sürümün planlanan çizgideki ilerlemeden "kesin" yazdığı yanlış geçiş saatleri izden düzelir (yolda güncellenen telefon)
//   cekimsiz  sunucuya ulaşılamazken: konvoya haber çekim gelince bir kez gider, komutanın bu arada eklediği durak ezilmez
//   yakit     yoldan 1,5 km içerideki tesise girip dönmek: güzergaha, nota dokunulmaz
//   geri      iki kavşak arasında otoyol, sonra eski yol: yalnız aradaki nokta otoyolda kalır, sonraki asıl yerine döner
//   servis    yol servisi yanıt vermiyor: "ROTA DIŞI" uyarısı eskisi gibi; servis gelince güzergah uyarlanır
//   izleyen   konvoyu izleyen telefon yeni güzergahı, notu ve raporu görür
//   bicim     iki noktalı güzergah (hızlı konvoy), araç yol servisinin önermediği yoldan gidip dönüyor: izleyen telefon da o yolu çizer
//   bilerek   çıkmaz sapağın ucundaki durak (birlik, tesis) başka yoldan gidilince de yerinde kalır
//   konak     gece kalınacak yer (v260) otoyola sapınca da yerinde kalır: kalan yol oradan geçer, varınca konaklama saatiyle başlar
//   acilis    uygulama yolda kapanıp açılır: gidilen yol ve saatler durur; sonraki intikal eski yoldan gidince noktalar asıl yerine döner
//   mola      molada uygulama kapanıp açılır ya da telefon kilitlenir: araç kalkınca mola kendiliğinden biter, sonraki geçişler yazılır
//   guvenli   güvenli mod, gerçek yollar: yol servisine istek gitmez, güzergah telefondaki yol ağıyla uyarlanır; ilçe merkezlerinden geçen
//             plan otoyoldan giden araca fazla kilometre yazdırmaz
// Öbür bölümlerin yol ağı uydurmadır (gidilen-yol-yardimci.mjs). Koş: node sinama/akis/gidilen-yol.mjs [--bolum=oto,kilit]
import {
  dunyaKur,
  tarayiciAc,
  hazirHesap,
  kurulumUret,
  intikalBaslat,
  intikalDurdur,
  satirCoz,
  bekle,
  dogrula,
  mesafe,
  KISILER
} from '../dunya.mjs';
import { createCipheriv, randomBytes } from 'node:crypto';
import { saatliTelefon, surus, bekleyis, ilerlet, sayfaSaati, kayit, yolNoktasi } from './cekirdek-yardimci.mjs';
import {
  ESKI_YOL,
  ESKI_ENLEM,
  OTO_ENLEM,
  SAPAK_UCU,
  GERCEK_YOL,
  GERCEK_OTO,
  agOsrm,
  agYolu,
  surusCizgisi,
  cizgideYer
} from './gidilen-yol-yardimci.mjs';

const SECILEN = (process.argv.find(x => x.startsWith('--bolum=')) || '').slice(8).split(',').filter(Boolean);
const tarayici = await tarayiciAc();
const sonuclar = [];
const uyu = ms => new Promise(r => setTimeout(r, ms));
const hm = t =>
  new Date(t).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const DOGU = [ESKI_ENLEM, 34.5],
  BATI = [ESKI_ENLEM, 33.3];
const kmOku = s => parseFloat(String(s).replace(',', '.'));

/** Yeni dünya: kurucunun telefonu güzergahın başında; yol servisi uydurma ağdan yanıt verir */
async function kur({ noktalar = ESKI_YOL, konum = DOGU, depo, guvenliMod, n } = {}) {
  const kurulum = kurulumUret({ noktalar, iletisim: n }),
    dunya = await dunyaKur({ kurulum }),
    istek = [];
  dunya.sunucu.dis.ayar.osrm = agOsrm(istek);
  const hesaplar = {};
  // sunucunun saati öndeki telefonun sahte saatini izler: izleyen telefon yayını "bir saat önce" sanmasın
  const an0 = dunya.sunucu._an.bind(dunya.sunucu);
  let ileri = null;
  dunya.sunucu._an = () => an0() + (ileri || 0);
  const ilerlesin = f => (ileri = ileri === null ? f : Math.max(ileri, f)), // sabit günlü denemenin günü geçmişte de olabilir
    saatEsle = async t => ilerlesin((await sayfaSaati(t)) - Date.now());
  const ac = async (ad, sec = {}) => {
    ilerlesin((sec.saat || Date.now()) - Date.now());
    const p = sec.profil || KISILER.kurucu;
    hesaplar[p.soyadi] =
      hesaplar[p.soyadi] || hazirHesap(dunya.sunucu, kurulum, { profil: p, kurucu: !sec.profil, yetkili: !!sec.yetkili });
    const t = await saatliTelefon(tarayici, dunya.sunucu, {
      url: dunya.url,
      ad,
      kurulum,
      kurulumYolu: 'yerel',
      konum: sec.konum === undefined ? konum : sec.konum,
      hesap: hesaplar[p.soyadi],
      depo: { it_izle: 0, ...(depo || {}), ...(sec.depo || {}) },
      guvenliMod: !!guvenliMod,
      saat: sec.saat
    });
    t.hesapKodu = hesaplar[p.soyadi].c;
    // güzergahın yol verisi gelsin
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
const noktalar = async t => (await t.depoOku('it_cfg')).p;
const yer = p => [+p[4], +p[5]];
const olaylar = async t => (await kayit(t)).s.e || [];
const olay = async (t, k, tur = 'gec') => (await olaylar(t)).find(e => e.k === k && e.t === tur) || null;
/** Konvoya giden iletiler */
const iletiler = (d, re) => {
  const L = [];
  for (const s of d.sunucu.satirlar(d.kurulum.kimlik.kanal, 'c'))
    try {
      const o = satirCoz(d.kurulum, s.veri);
      if (re.test(o.txt || '')) L.push(o.txt);
    } catch (_) {}
  return L;
};
const notMetni = t => t.page.evaluate(() => window.notMetni());
const rapor = t => t.page.evaluate(() => syRapor().map(r => r.join(': ')));
const kalanKm = t => t.page.evaluate(() => (document.getElementById('neKm') || {}).textContent || '').then(kmOku);
const otoyolda = p => Math.abs(+p[4] - OTO_ENLEM) < 0.003;
const eskide = (p, i) => mesafe(yer(p), yer(ESKI_YOL[i])) < 1;
/** Sürüşte aracın bir yerin hizasından geçtiği an */
const hizaAni = (c, iz, ll) => {
  const m = cizgideYer(c, ll).m,
    i = iz.findIndex(x => x.m >= m);
  if (i <= 0) return iz[0].t;
  const a = iz[i - 1],
    b = iz[i];
  return a.t + ((b.t - a.t) * (m - a.m)) / Math.max(1, b.m - a.m);
};
const yakinSaat = (e, t, sn, ne) =>
  dogrula(e && Math.abs(e.ts - t) <= sn * 1000, ne + ' saati ' + (e ? hm(e.ts) : 'yazılmadı') + ', gerçekte ' + hm(t));
/** Uyarlanma: güzergahın noktaları koşula uyana dek (sürerken `kadar` içinde kullanılır) */
const uyarlandi = t => t.page.evaluate(() => !!syYon());
/** Arka plana alınmış sayfa (ekran kilidi) */
const gizli = (t, g) =>
  t.page.evaluate(g => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, g);
// karo hatasında Leaflet haritasız kalan karoyu işler (cekirdek.mjs BILINEN_HATA): başarısızlık sayılmaz
/** Kişinin arka plan konumu (Traccar) kimliği */
const arkaKimlik = (d, t) => 'hisar-' + d.kurulum.kimlik.jeton.slice(0, 24) + '-' + t.hesapKodu;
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

const OTO_YOL = surusCizgisi(agYolu(DOGU, BATI).g), // uçtan uca otoyol
  DONUS_YOL = surusCizgisi(agYolu(BATI, DOGU).g);
const ESKI_BOY = Math.round(mesafe(DOGU, BATI) / 1000);

/** Baştan sona sürüş ve ortak denetim: çıkış, geçiş ve varış saatleri; noktalar otoyolda; not, rapor, konvoya haber */
async function otoyolSurusu(d, t, c, sira) {
  await intikalBaslat(t);
  await ilerlet(t, 20000);
  let kalanBakildi = 0;
  const r = await surus(t, c, {
    dan: 0,
    a: c.top,
    hiz: 33,
    adimSn: 15,
    kadar: async m => {
      if (m > 50000 && !kalanBakildi) {
        // kalan yol, yol servisinin buradan varışa verdiği yoldur (kontrol noktalarına girip çıkan yol değil)
        const gercek = (c.top - m) / 1000,
          goster = await kalanKm(t);
        dogrula(Math.abs(goster - gercek) < 2, 'kalan yol ' + goster + ' km gösteriliyor, gerçekte ' + gercek.toFixed(1) + ' km');
        // varış saati de gidilen yolun ve aracın hızındandır (planlanan yolunki değil)
        const dk = ((await t.page.evaluate(() => eta(4))) - (await sayfaSaati(t))) / 60000,
          gercekDk = (gercek * 1000) / 33 / 60;
        dogrula(
          Math.abs(dk / gercekDk - 1) < 0.25,
          'varışa ' + dk.toFixed(0) + ' dk gösteriliyor, bu hızla ' + gercekDk.toFixed(0) + ' dk'
        );
        console.log('   · ' + goster + ' km kala varışa ' + dk.toFixed(0) + ' dk (aracın hızıyla ' + gercekDk.toFixed(0) + ' dk)');
        kalanBakildi = 1;
      }
      return false;
    }
  });
  await bekleyis(t, c.L[c.L.length - 1], { dk: 4, adimSn: 15 });
  await bekle(() => olay(t, 4, 'var'), { aciklama: 'varış yazılmadı' });
  const P = await noktalar(t),
    n = P.length - 1;
  dogrula(eskide(P[0], 0) && eskide(P[n], n), 'uçlar yerinden oynadı: ' + JSON.stringify([P[0], P[n]]));
  for (let i = 1; i < n; i++) {
    dogrula(otoyolda(P[i]) && Math.abs(+P[i][5] - ESKI_YOL[i][5]) < 0.01, P[i][2] + ' otoyola gelmedi: ' + yer(P[i]));
    dogrula(P[i][2] === ESKI_YOL[i][2] && P[i][6] === ESKI_YOL[i][6], 'noktanın adı ya da molası değişti: ' + JSON.stringify(P[i]));
  }
  yakinSaat(await olay(t, 0), r.iz[0].t, 60, 'hareket');
  for (let k = 1; k < n; k++) yakinSaat(await olay(t, k), hizaAni(c, r.iz, yer(P[sira[k]])), 45, 'YKN-' + k);
  yakinSaat(await olay(t, 4, 'var'), r.iz[r.iz.length - 1].t, 90, 'varış');
  dogrula(!(await olaylar(t)).some(e => e.yk), 'saatler tahmini yazılmış: ' + JSON.stringify(await olaylar(t)));
  const m = await notMetni(t),
    yeni = Math.round(c.top / 1000);
  dogrula(
    new RegExp(
      'planlanan güzergah dışındaki yoldan başlanmıştır\\. Planlanan yol ' +
        ESKI_BOY +
        ' km, yeni güzergah ' +
        yeni +
        ' km \\(\\d+ km uzun\\)'
    ).test(m),
    'notta yol farkı yok: ' + m
  );
  const rp = await rapor(t);
  dogrula(
    rp[0] === 'Planlanan yol: ' + ESKI_BOY + ' km' && new RegExp('^Yeni güzergah: ' + yeni + ' km · \\d+ km uzun$').test(rp[1]),
    'rapor: ' + rp
  );
  dogrula(iletiler(d, /GÜZERGAH DEĞİŞTİ/).length === 1, 'konvoya haber bir kez gitmeli: ' + JSON.stringify(iletiler(d, /./)));
  dogrula(!iletiler(d, /ROTA DIŞI/).length, '"ROTA DIŞI" iletisi gitti');
  hatasiz(t);
  return r;
}

await bolum(
  'oto',
  async kur => {
    const d = await kur(),
      t = await d.ac('oto');
    await otoyolSurusu(d, t, OTO_YOL, [0, 1, 2, 3, 4]);
  },
  'plan eski yolda, araç otoyolda: saatler, YKN yerleri, kalan yol, not, rapor ve haber'
);

await bolum(
  'donus',
  async kur => {
    const d = await kur({ konum: BATI, depo: { it_yon: 'D' } }),
      t = await d.ac('donus');
    await otoyolSurusu(d, t, DONUS_YOL, [4, 3, 2, 1, 0]);
    dogrula((await kayit(t)).yon === 'D', 'yön değişti');
  },
  'dönüş yönünde de noktalar otoyola gelir, saatler yazılır'
);

/** Telefon cepte kilitliyken yolculuk: "Yola çık"tan 10 dk sonra hareket edilir, konumu yalnız arka plan uygulaması gönderir (her `adim`
 * metrede); `son` metrede telefon açılır ve son geçiş (sec.gecis) yazılana dek sürülür. sec.izsiz: arka plan uygulaması yok · sec.once:
 * "Yola çık"tan önce gidip gelinen yer · sec.durus: { m, dk } yolda duruş · sec.park: `son` metrede park edilir, telefon bu kadar dakika
 * sonra açılır. Dönen: { t0: hareket anı, an(m): m metresinden geçilen an } */
async function kilitliSurus(d, t, c, son, sec) {
  const { izsiz, once, durus, park = 0, adim = 180 } = sec,
    hiz = 30,
    izYaz = (q, h, zaman) => d.sunucu.izciKonumYaz(arkaKimlik(d, t), { lat: q[0], lon: q[1], hiz: h, dogruluk: 10, zaman });
  if (once) {
    const g = surusCizgisi([c.L[0], once, c.L[0]]),
      b = (await sayfaSaati(t)) - 25 * 60000;
    for (let m = 0; m <= g.top; m += adim) izYaz(yolNoktasi(g, m).ll, 15, b + (m / 15) * 1000);
  }
  await intikalBaslat(t);
  await ilerlet(t, 20000);
  await gizli(t, true);
  const t0 = (await sayfaSaati(t)) + 10 * 60000,
    an = m => t0 + (m / hiz) * 1000 + (durus && m > durus.m ? durus.dk * 60000 : 0);
  if (!izsiz) {
    for (let dk = 0; dk < 10; dk++) izYaz(c.L[0], 0, t0 - (10 - dk) * 60000);
    const M = durus ? [durus.m] : [];
    for (let m = 0; m < son; m += adim) M.push(m);
    for (const m of M.concat(son).sort((a, b) => a - b)) izYaz(yolNoktasi(c, m).ll, m === son && park ? 0 : hiz, an(m));
  }
  await t.konumHatasi(3); // kilitli telefonun kendi konumu gelmez
  await ilerlet(t, an(son) + park * 60000 - (await sayfaSaati(t)), 20 * 60000);
  await t.konumHatasi(null);
  // açılınca gelen ilk konum yanlış yerdendir: 60 km geride, "25 m doğru" (daha kabasını konum süzgeci bekletir: yanlis-ilk)
  const q = yolNoktasi(c, son - 60000);
  await t.konumAyarla(q.ll[0], q.ll[1], { hiz: null, yon: null, dogruluk: 25 });
  await gizli(t, false);
  await ilerlet(t, 3000);
  await uyu(500);
  await bekle(
    async () => {
      await ilerlet(t, 3000);
      const x = yolNoktasi(c, park ? son : son + hiz * (((await sayfaSaati(t)) - an(son)) / 1000));
      await t.konumAyarla(x.ll[0], x.ll[1], { hiz: park ? 0 : hiz, yon: park ? null : x.yon });
      return (await uyarlandi(t)) && (park ? await olay(t, 4, 'var') : await olay(t, sec.gecis));
    },
    { zamanAsimi: 40000, aciklama: 'kilitliyken gidilen yol işlenmedi' }
  );
  const boy = await t.page.evaluate(() => syYon().y);
  dogrula(Math.abs(boy - c.top) < 2500, 'yeni güzergah ' + Math.round(boy / 1000) + ' km yazıldı, gerçekte ' + Math.round(c.top / 1000));
  return { t0, an };
}

await bolum(
  'kilit',
  async kur => {
    const d = await kur(),
      t = await d.ac('kilit'),
      c = OTO_YOL,
      { t0, an } = await kilitliSurus(d, t, c, 70000, { gecis: 2 }),
      P = await noktalar(t);
    for (let i = 1; i < 4; i++) dogrula(otoyolda(P[i]), P[i][2] + ' otoyola gelmedi: ' + yer(P[i]));
    yakinSaat(await olay(t, 0), t0, 60, 'hareket');
    for (const k of [1, 2]) yakinSaat(await olay(t, k), an(cizgideYer(c, yer(P[k])).m), 45, 'YKN-' + k);
    dogrula(!(await olaylar(t)).some(e => e.yk), 'saatler tahmini yazılmış: ' + JSON.stringify(await olaylar(t)));
    dogrula(!iletiler(d, /ROTA DIŞI/).length, '"ROTA DIŞI" iletisi gitti');
    dogrula(/planlanan güzergah dışındaki yoldan/.test(await notMetni(t)), 'notta yol farkı yok');
    hatasiz(t);
  },
  'telefon kilitliyken gidilen yolun saatleri ve güzergahı arka plan izinden'
);

await bolum(
  'yanlis-ilk',
  async kur => {
    for (const [ne, dur, dogruluk] of [
      ['çıkışta', 0, 65],
      ['çıkışta, kesin görünen konum', 0, 20],
      ['yolda', 27000, 65]
    ]) {
      const d = await kur(),
        t = await d.ac(ne),
        c = OTO_YOL,
        q = yolNoktasi(c, dur).ll,
        yanlis = yolNoktasi(c, dur + 9000).ll,
        iz = ([lat, lon], hiz, zaman) => d.sunucu.izciKonumYaz(arkaKimlik(d, t), { lat, lon, hiz, dogruluk: 10, zaman });
      await intikalBaslat(t);
      if (dur)
        await surus(t, c, {
          dan: 0,
          a: dur,
          hiz: 30,
          adimSn: 20,
          kadar: async m => (await d.saatEsle(t), iz(yolNoktasi(c, m).ll, 30, await sayfaSaati(t)), false)
        });
      await bekleyis(t, q, { dk: 1 });
      // uzun duruş kendiliğinden mola yazılır: hareket ve geçişlere bakılır
      const gecisler = async () => JSON.stringify((await olaylar(t)).filter(e => e.t !== 'mx')),
        once = await gecisler(),
        n0 = d.sunucu.bildirimler.length,
        t0 = await sayfaSaati(t);
      for (let i = 0; i < 6; i++) iz(q, 0, t0 + i * 20000);
      await gizli(t, true);
      await t.konumHatasi(3);
      await t.page.clock.fastForward(14 * 60000);
      await d.saatEsle(t);
      await t.konumHatasi(null);
      await t.konumAyarla(yanlis[0], yanlis[1], { hiz: null, yon: null, dogruluk });
      await gizli(t, false);
      await ilerlet(t, 3000);
      await uyu(500); // arka plan izi gelsin
      for (let i = 0; i < 25; i++) {
        await t.konumAyarla(q[0], q[1], { hiz: 0, yon: null });
        await ilerlet(t, 3000);
      }
      const p = await t.page.evaluate(() => durumYuku(true).p);
      dogrula(
        (await gecisler()) === once && Math.abs(p - dur) < 500,
        ne + ' duran araçta: ' + JSON.stringify(await olaylar(t)) + ', yol ' + p + ' m'
      );
      const yeni = d.sunucu.bildirimler
        .slice(n0)
        .map(b => b.metin)
        .filter(x => !/mola|duraklama/.test(x));
      dogrula(!yeni.length, ne + ' duran araçtan bildirim gitti: ' + JSON.stringify(yeni));
      if (!dur) {
        const kalkis = await sayfaSaati(t);
        await surus(t, c, { dan: 0, a: 4000, hiz: 20, adimSn: 10 });
        yakinSaat(await olay(t, 0), kalkis, 60, ne + ', gerçekten kalkınca hareket');
      }
      hatasiz(t);
      await d.kapat();
    }
    // hep kaba konum veren telefonda gerçek yer en çok 12 sn bekletilir
    const d = await kur(),
      t = await d.ac('kaba'),
      c = OTO_YOL;
    await intikalBaslat(t);
    await surus(t, c, { dan: 0, a: 6000, hiz: 30, adimSn: 20 });
    await gizli(t, true);
    await t.konumHatasi(3);
    await t.page.clock.fastForward(10 * 60000);
    await d.saatEsle(t);
    await t.konumHatasi(null);
    let q;
    for (let i = 0; i < 6; i++) {
      q = yolNoktasi(c, 24000 + i * 90);
      await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 30, yon: q.yon, dogruluk: 65 });
      if (!i) await gizli(t, false);
      await ilerlet(t, 3000);
    }
    const uz = Math.round(mesafe(await t.page.evaluate(() => durumYuku(true).ll), q.ll));
    dogrula(uz < 100, 'hep kaba konum veren telefonda araç ' + uz + ' m geride kaldı');
    hatasiz(t);
  },
  'duran araçta açılan telefonun yanlış ilk konumu ne hareket ne geçiş yazdırır, bildirim göndermez'
);

// iki kavşak arasında otoyol, öncesi ve sonrası eski yol; eski yola dönülen yer (m)
const ARA_OTO = surusCizgisi([DOGU, [ESKI_ENLEM, 34.1], [OTO_ENLEM, 34.1], [OTO_ENLEM, 33.7], [ESKI_ENLEM, 33.7], BATI]),
  ARA_DONUS = ARA_OTO.D[4];
for (const [ad, son, gecilen, ozet] of [
  ['kilitli-donus', 95000, [1, 2, 3], 'telefon kilitliyken otoyola girip eski yola dönülmüş: açılınca güzergah gidilen yoldur'],
  ['kilitli-az', ARA_DONUS + 1000, [1, 2], 'eski yola döndükten hemen sonra açılınca da güzergah gidilen yoldur, yol iki kez sayılmaz']
])
  await bolum(
    ad,
    async kur => {
      const d = await kur(),
        t = await d.ac(ad),
        c = ARA_OTO,
        { t0, an } = await kilitliSurus(d, t, c, son, { gecis: gecilen[gecilen.length - 1] }),
        P = await noktalar(t);
      dogrula(
        [0, 1, 3, 4].every(i => eskide(P[i], i)),
        'eski yolda geçilen noktalar yerinden oynadı: ' + P.map(yer).join(' | ')
      );
      dogrula(otoyolda(P[2]), 'YKN-2 otoyola gelmedi: ' + yer(P[2]));
      yakinSaat(await olay(t, 0), t0, 60, 'hareket');
      for (const k of gecilen) yakinSaat(await olay(t, k), an(cizgideYer(c, yer(P[k])).m), 45, 'YKN-' + k);
      dogrula(!(await olaylar(t)).some(e => e.yk), 'saatler tahmini yazılmış: ' + JSON.stringify(await olaylar(t)));
      hatasiz(t);
    },
    ozet
  );

await bolum(
  'kilitli-durus',
  async kur => {
    const d = await kur(),
      t = await d.ac('kilitli-durus'),
      c = OTO_YOL,
      m1 = cizgideYer(c, [OTO_ENLEM, ESKI_YOL[1][5]]).m,
      { t0, an } = await kilitliSurus(d, t, c, 70000, {
        gecis: 2,
        adim: 1500,
        once: [ESKI_ENLEM, 34.46],
        durus: { m: m1 - 310, dk: 10 }
      }),
      P = await noktalar(t);
    dogrula(otoyolda(P[1]) && otoyolda(P[2]), 'noktalar otoyola gelmedi: ' + P.map(yer).join(' | '));
    yakinSaat(await olay(t, 0), t0, 60, 'hareket');
    for (const k of [1, 2]) yakinSaat(await olay(t, k), an(cizgideYer(c, yer(P[k])).m), 60, 'YKN-' + k);
    hatasiz(t);
  },
  'önce yakıta gidip gelen, noktanın az önünde duran, izi seyrek araçta da saatler doğru'
);

await bolum(
  'kilitli-varis',
  async kur => {
    const d = await kur(),
      t = await d.ac('kilitli-varis'),
      c = OTO_YOL,
      son = c.top - 350,
      { t0, an } = await kilitliSurus(d, t, c, son, { park: 45 }),
      P = await noktalar(t);
    for (let i = 1; i < 4; i++) dogrula(otoyolda(P[i]), P[i][2] + ' otoyola gelmedi: ' + yer(P[i]));
    yakinSaat(await olay(t, 0), t0, 60, 'hareket');
    for (const k of [1, 2, 3]) yakinSaat(await olay(t, k), an(cizgideYer(c, yer(P[k])).m), 45, 'YKN-' + k);
    yakinSaat(await olay(t, 4, 'var'), an(son), 60, 'varış');
    dogrula(!(await olaylar(t)).some(e => e.yk), 'saatler tahmini yazılmış: ' + JSON.stringify(await olaylar(t)));
    const rp = await rapor(t);
    dogrula(rp.length === 2 && new RegExp('^Yeni güzergah: ' + Math.round(c.top / 1000) + ' km').test(rp[1]), 'rapor: ' + rp);
    dogrula(/planlanan güzergah dışındaki yoldan/.test(await notMetni(t)), 'notta yol farkı yok');
    dogrula(!iletiler(d, /GÜZERGAH DEĞİŞTİ|ROTA DIŞI/).length, 'varmış araçtan konvoya güzergah haberi gitti');
    // takip kendiliğinden kapanır, saatler kalır
    await bekle(
      async () => {
        await ilerlet(t, 30000);
        const x = yolNoktasi(c, son).ll;
        await t.konumAyarla(x[0], x[1], { hiz: 0, yon: null });
        return t.page.evaluate(() => localStorage.getItem('it_takip') !== '1');
      },
      { zamanAsimi: 30000, aciklama: 'varıştan sonra takip kapanmadı' }
    );
    yakinSaat(await olay(t, 4, 'var'), an(son), 60, 'takip kapanınca varış');
    hatasiz(t);
  },
  'uygulama park ettikten 45 dk sonra açılınca: varış saati park edilen an, gidilen yol ve fark yine yazılır'
);

await bolum(
  'elle',
  async kur => {
    const d = await kur(),
      t = await d.ac('elle'),
      c = OTO_YOL,
      { t0, an } = await kilitliSurus(d, t, c, 70000, { gecis: 2, izsiz: 1 }),
      e1 = await olay(t, 1);
    dogrula(e1 && e1.yk, 'iz yokken YKN-1 saati tahmini olmalı: ' + JSON.stringify(await olaylar(t)));
    // kullanıcı YKN-1'in saatini düzeltir (gerçek geçişten 3 dk sonrasını yazar)
    const hedef = an(cizgideYer(c, yer((await noktalar(t))[1])).m) + 3 * 60000,
      saat = new Date(hedef).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });
    await t.page.evaluate(([ts, v]) => maddeSaatDegis({ id: 'a1gec', key: '1gec', ts }, v), [e1.ts, saat]);
    const elle = (await olay(t, 1)).ts;
    dogrula(Math.abs(elle - hedef) < 60000, 'elle düzeltme yazılmadı: ' + hm(elle) + ', yazılan ' + saat);
    // arka plan uygulamasının izi sonradan gelir
    for (let m = 0; m <= 70000; m += 180) {
      const q = yolNoktasi(c, m).ll;
      d.sunucu.izciKonumYaz(arkaKimlik(d, t), { lat: q[0], lon: q[1], hiz: 30, dogruluk: 10, zaman: an(m) });
    }
    // hiç konumu olmayan kişinin izi en çok 3 dakikada bir sorulur (230 izciSira)
    await ilerlet(t, 200000);
    const q = yolNoktasi(c, 70000 + (30 * ((await sayfaSaati(t)) - an(70000))) / 1000);
    await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 30, yon: q.yon });
    await t.page.evaluate(() => syIzOku());
    await uyu(1500);
    dogrula(!(await olaylar(t)).some(e => e.yk), 'tahmini saatler izden düzelmedi: ' + JSON.stringify(await olaylar(t)));
    const P = await noktalar(t);
    yakinSaat(await olay(t, 0), t0, 60, 'hareket');
    yakinSaat(await olay(t, 2), an(cizgideYer(c, yer(P[2])).m), 45, 'YKN-2');
    dogrula((await olay(t, 1)).ts === elle, 'elle yazılan saat izden değiştirildi: ' + hm((await olay(t, 1)).ts) + ', yazılan ' + hm(elle));
    hatasiz(t);
  },
  'iz sonradan gelince tahmini saatler düzelir, elle yazılan saat değişmez'
);

await bolum(
  'kilitli-izsiz',
  async kur => {
    const d = await kur(),
      t = await d.ac('kilitli-izsiz'),
      c = OTO_YOL,
      { an } = await kilitliSurus(d, t, c, 70000, { gecis: 2, izsiz: 1 }),
      P = await noktalar(t);
    for (let i = 1; i < 4; i++) dogrula(otoyolda(P[i]), P[i][2] + ' otoyola gelmedi: ' + yer(P[i]));
    dogrula(
      (await olaylar(t)).filter(e => e.yk).length > 1,
      'bilinmeyen saatler tahmini diye işaretlenmemiş: ' + JSON.stringify(await olaylar(t))
    );
    const gercek = (c.top - 70000 - 30 * (((await sayfaSaati(t)) - an(70000)) / 1000)) / 1000;
    await bekle(async () => Math.abs((await kalanKm(t)) - gercek) < 2.5, {
      aciklama: 'kalan yol ' + (await kalanKm(t)) + ' km gösteriliyor, gerçekte ' + gercek.toFixed(1) + ' km'
    });
    hatasiz(t);
  },
  'telefon kilitliydi, arka plan izi de yok: güzergah yine gidilen yola geçer, saatler tahmini yazılır'
);

await bolum(
  'yakit',
  async kur => {
    const d = await kur({ konum: [ESKI_ENLEM, 34.5] }),
      t = await d.ac('yakit'),
      sap = 34.1,
      tesis = [ESKI_ENLEM + 0.0135, sap];
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    const c1 = surusCizgisi([DOGU, [ESKI_ENLEM, sap], tesis]);
    await surus(t, c1, { dan: 0, a: c1.top, hiz: 25, adimSn: 15 });
    await bekleyis(t, tesis, { dk: 12, adimSn: 20 });
    const c2 = surusCizgisi([tesis, [ESKI_ENLEM, sap], [ESKI_ENLEM, 33.9]]);
    await surus(t, c2, { dan: 0, a: c2.top, hiz: 25, adimSn: 15 });
    const P = await noktalar(t);
    for (let i = 0; i < P.length; i++) dogrula(eskide(P[i], i), P[i][2] + ' yerinden oynadı: ' + yer(P[i]));
    dogrula(!(await uyarlandi(t)) && !(await rapor(t)).length, 'tesise girip çıkmak yol değişikliği sayıldı');
    dogrula(!iletiler(d, /GÜZERGAH DEĞİŞTİ|ROTA DIŞI/).length, 'konvoya gereksiz ileti gitti');
    dogrula((await olay(t, 1)) && (await olay(t, 2)), 'geçişler yazılmadı');
    hatasiz(t);
  },
  'tesise girip dönmek güzergahı değiştirmez, ileti göndermez'
);

await bolum(
  'geri',
  async kur => {
    const d = await kur(),
      t = await d.ac('geri'),
      c = ARA_OTO;
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    const r = await surus(t, c, { dan: 0, a: c.top, hiz: 30, adimSn: 15 });
    await bekleyis(t, BATI, { dk: 4, adimSn: 15 });
    await bekle(() => olay(t, 4, 'var'), { aciklama: 'varış yazılmadı' });
    const P = await noktalar(t);
    dogrula(
      [0, 1, 3, 4].every(i => eskide(P[i], i)),
      'eski yolda geçilen noktalar yerinde değil: ' + P.map(yer).join(' | ')
    );
    dogrula(otoyolda(P[2]), 'YKN-2 otoyola gelmedi: ' + yer(P[2]));
    for (let k = 1; k < 4; k++) yakinSaat(await olay(t, k), hizaAni(c, r.iz, yer(P[k])), 45, 'YKN-' + k);
    const rp = await rapor(t);
    dogrula(
      rp[0] === 'Planlanan yol: ' + ESKI_BOY + ' km' && new RegExp('^Yeni güzergah: ' + Math.round(c.top / 1000) + ' km').test(rp[1]),
      'rapor: ' + rp + ' (gidilen ' + (c.top / 1000).toFixed(1) + ' km)'
    );
    dogrula(
      /Saat \d\d\.\d\d’d?[ae]? ?planlanan güzergahtan ayrılınmış|planlanan güzergahtan ayrılınmış/.test(await notMetni(t)),
      'notta ayrılış yok'
    );
    hatasiz(t);
  },
  'iki kavşak arası otoyol: yalnız aradaki nokta otoyolda, sonrası eski yolda'
);

await bolum(
  'eski-saat',
  async kur => {
    const d = await kur(),
      t = await d.ac('eski-saat'),
      c = OTO_YOL;
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    const r = await surus(t, c, { dan: 0, a: 64000, hiz: 33, adimSn: 15 }),
      P = await noktalar(t),
      gercek = k => hizaAni(c, r.iz, yer(P[k]));
    for (const k of [1, 2]) yakinSaat(await olay(t, k), gercek(k), 45, 'YKN-' + k);
    // YKN-2'nin yanlış saati YKN-1'in gerçek saatinden de önce
    const adres = t.page.url(),
      t0 = r.iz[0].t;
    dogrula(gercek(1) - t0 > 600000, 'YKN-1 çıkışa çok yakın');
    await t.page.goto(new URL('version.json', adres).href);
    await t.page.evaluate(t0 => {
      const o = JSON.parse(localStorage.getItem('it_s_G'));
      o.e.forEach(e => (e.ts = e.k ? t0 + 200123 + e.k * 90000 : e.ts));
      localStorage.setItem('it_s_G', JSON.stringify(o));
    }, t0);
    await t.page.goto(adres);
    await bekle(() => t.page.evaluate(() => localStorage.getItem('it_takip') === '1' && sapmaYolVar()), {
      aciklama: 'açılışta takip sürmedi'
    });
    await surus(t, c, { dan: 64495, a: 68000, hiz: 33, adimSn: 15 });
    for (const k of [1, 2]) yakinSaat(await olay(t, k), gercek(k), 45, 'düzeltilen YKN-' + k);
    dogrula(!(await olaylar(t)).some(e => e.yk), 'saatler tahmini yazılmış: ' + JSON.stringify(await olaylar(t)));
    hatasiz(t);
  },
  'eski sürümün yanlış yazdığı geçiş saatleri izden düzelir'
);

await bolum(
  'cekimsiz',
  async kur => {
    const d = await kur(),
      c = OTO_YOL,
      K = d.kurulum,
      kanal = K.kimlik.kanal + 'g',
      pv0 = Date.now() - 3600e3,
      satir = () => satirCoz(K, d.sunucu.satir(K.kimlik.kanal, 'g').veri),
      // güzergahın sunucudaki kaydı, başka telefondan yazılmış gibi
      gYaz = o => {
        const iv = randomBytes(12),
          s = createCipheriv('aes-256-gcm', Buffer.from(K.cfg.c.k, 'base64'), iv),
          veri = Buffer.concat([iv, s.update(JSON.stringify(o), 'utf8'), s.final(), s.getAuthTag()]).toString('base64');
        d.sunucu.tablo.konum.set(kanal, { kanal, veri, t: new Date().toISOString(), sil_h: null });
      };
    gYaz({ pv: pv0, pts: K.cfg.p, n: K.cfg.n || null });
    const t = await d.ac('cekimsiz'),
      yolda = async (dan, a) => {
        for (let m = dan; m < a; m += 495) {
          const q = yolNoktasi(c, m);
          await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 33, yon: q.yon });
          await ilerlet(t, 15000);
        }
      };
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    dogrula((await t.depoOku('it_cfg')).pv === pv0, 'güzergahın sunucudaki kaydı alınmadı');
    // yalnız uygulamanın sunucusu; yol servisi yanıt veriyor
    const SB_ADRES = /^https:\/\/[a-z0-9-]+\.supabase\.co\//i,
      kes = r => r.abort('connectionfailed');
    await t.context.route(SB_ADRES, kes);
    await yolda(0, 32000);
    dogrula(await uyarlandi(t), 'yol servisi varken güzergah uyarlanmadı');
    dogrula((await noktalar(t)).slice(1, 4).every(otoyolda), 'noktalar otoyola gelmedi');
    dogrula(!iletiler(d, /./).length, 'sunucuya ulaşılamazken ileti gitti');
    // komutan bu arada durak ekledi (araçtaki değişikliği görmeden)
    dogrula((await t.depoOku('it_cfg')).pv > pv0 + 1000, 'araçtaki değişiklik komutanınkinden yeni olmalı');
    gYaz({
      pv: pv0 + 1000,
      pts: ESKI_YOL.slice(0, 4).concat([['YKN-4', 'YKN-1', 'Komutanın durağı', '', ESKI_ENLEM, 33.45, 0]], ESKI_YOL.slice(4)),
      n: K.cfg.n || null
    });
    await t.context.unroute(SB_ADRES, kes);
    await yolda(32000, 47000);
    const P = await noktalar(t);
    dogrula(P.length === 6 && P[4][2] === 'Komutanın durağı', 'komutanın durağı kayboldu: ' + P.map(p => p[2]));
    dogrula(P.slice(1, 5).every(otoyolda), 'noktalar yeniden otoyola gelmedi: ' + P.map(yer).join(' | '));
    await bekle(() => satir().pts.length === 6 && satir().pts.slice(1, 5).every(otoyolda), {
      aciklama: 'sunucuda komutanın durağı ve gidilen yol birlikte olmalı: ' + JSON.stringify(satir().pts.map(p => [p[2], p[4], p[5]]))
    });
    const e = await olaylar(t);
    dogrula(
      e
        .filter(x => x.t === 'gec')
        .map(x => x.k)
        .join() === '0,1',
      'geçişler bozuldu: ' + JSON.stringify(e)
    );
    dogrula(iletiler(d, /GÜZERGAH DEĞİŞTİ/).length === 1, 'haber çekim gelince bir kez gitmeli: ' + JSON.stringify(iletiler(d, /./)));
    await yolda(47000, 60000);
    dogrula(iletiler(d, /GÜZERGAH DEĞİŞTİ/).length === 1, 'haber yinelendi');
    hatasiz(t);
  },
  'sunucuya ulaşılamazken: haber sonra bir kez gider, komutanın eklediği durak ezilmez'
);

await bolum(
  'servis',
  async kur => {
    const d = await kur(),
      t = await d.ac('servis'),
      c = OTO_YOL;
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    d.sunucu.dis.ayar.osrm = 'kes';
    await surus(t, c, {
      dan: 0,
      a: 60000,
      hiz: 33,
      adimSn: 15,
      kadar: async () => iletiler(d, /ROTA DIŞI/).length > 0
    });
    dogrula(iletiler(d, /ROTA DIŞI/).length === 1, 'yol servisi yokken "ROTA DIŞI" uyarısı gitmedi');
    dogrula(!(await uyarlandi(t)), 'yol servisi yokken güzergah değişti');
    d.sunucu.dis.ayar.osrm = agOsrm(d.istek);
    await t.page.evaluate(() => window.dispatchEvent(new Event('online')));
    const m0 = cizgideYer(c, (await t.depoOku('it_sonFix')).ll).m;
    const r = await surus(t, c, { dan: m0, a: 80000, hiz: 33, adimSn: 15, kadar: () => uyarlandi(t) });
    dogrula(await uyarlandi(t), 'servis gelince güzergah uyarlanmadı (' + Math.round((r.m - m0) / 1000) + ' km sonra)');
    const P = await noktalar(t);
    for (let i = 1; i < 4; i++) dogrula(otoyolda(P[i]), P[i][2] + ' otoyola gelmedi: ' + yer(P[i]));
    hatasiz(t);
  },
  'yol servisi yokken uyarı eskisi gibi; servis gelince güzergah uyarlanır'
);

await bolum(
  'izleyen',
  async kur => {
    const d = await kur(),
      t = await d.ac('yuruten'),
      c = OTO_YOL;
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    await surus(t, c, { dan: 0, a: 36000, hiz: 33, adimSn: 15 });
    dogrula(await uyarlandi(t), 'yürüten telefonda güzergah uyarlanmadı');
    await uyu(1500);
    await d.saatEsle(t);
    const Z = await d.ac('izleyen', { profil: KISILER.bolukKomutani, konum: null, saat: await sayfaSaati(t), depo: { it_izle: null } });
    let m = 36000;
    await bekle(
      async () => {
        await ilerlet(t, 15000);
        const q = yolNoktasi(c, (m += 495));
        await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 33, yon: q.yon });
        await d.saatEsle(t);
        await ilerlet(Z, 15000);
        const P = await noktalar(Z);
        // notun maddeleri yayına en geç dakikada bir girer
        return (
          P.slice(1, 4).every(otoyolda) &&
          (await Z.page.evaluate(() => !!syYon() && syRapor().length === 2 && st(1) === 'gec')) &&
          /planlanan güzergah dışındaki yoldan/.test(await notMetni(Z))
        );
      },
      { zamanAsimi: 60000, aciklama: 'izleyen telefona yeni güzergah gelmedi' }
    );
    dogrula(JSON.stringify(await rapor(Z)) === JSON.stringify(await rapor(t)), 'iki telefonun raporu ayrı: ' + (await rapor(Z)));
    const gercek = (c.top - m) / 1000;
    await bekle(
      async () => {
        await ilerlet(Z, 9000);
        return Math.abs((await kalanKm(Z)) - gercek) < 3;
      },
      { zamanAsimi: 20000, aciklama: 'izleyende kalan yol yanlış (gerçekte ' + gercek.toFixed(1) + ' km)' }
    );
    dogrula(iletiler(d, /GÜZERGAH DEĞİŞTİ/).length === 1, 'haber bir kez gitmeli');
    hatasiz(t);
    hatasiz(Z);
  },
  'izleyen telefonda yeni güzergah, geçişler, not, rapor ve kalan yol'
);

await bolum(
  'bicim',
  async kur => {
    const d = await kur({ noktalar: [ESKI_YOL[0], ESKI_YOL[4]] }),
      t = await d.ac('yuruten'),
      gidis = surusCizgisi([DOGU, BATI]),
      donus = surusCizgisi([BATI, DOGU]),
      // telefondaki çizginin eski yolun verilen boylamlarına uzaklığı (m) ve boyu (km)
      cizgi = (x, B) =>
        x.page.evaluate(
          ([e, B]) => ({
            off: Math.max(...B.map(b => project([e, b]).off)),
            km: parseFloat(/: ([\d.,]+) km/.exec(document.getElementById('rInfo').textContent)[1].replace(',', '.'))
          }),
          [ESKI_ENLEM, B]
        ),
      sunucuda = () => {
        const r = d.sunucu.satirlar(d.kurulum.kimlik.kanal, 'g');
        return ((satirCoz(d.kurulum, r[r.length - 1].veri).n || {}).gy || {}).Y || '';
      };
    dogrula((await cizgi(t, [34.1])).off > 5000, 'başta yol servisinin yolu (otoyol) çizilmeliydi');
    let Z = null;
    /** Aracı sürer; izleyen telefonun çizgisi B boylamlarında eski yoldan geçip yürütenle aynı boya gelene dek bekler */
    const surIzle = async (c, m0, m1, B, ne) => {
      await surus(t, c, { dan: m0, a: m1, hiz: 28, adimSn: 15 });
      dogrula(await uyarlandi(t), ne + ': yürüten telefonda güzergah uyarlanmadı');
      await uyu(1500);
      await d.saatEsle(t);
      Z = Z || (await d.ac('izleyen', { profil: KISILER.bolukKomutani, konum: null, saat: await sayfaSaati(t), depo: { it_izle: null } }));
      let m = m1,
        z = null;
      await bekle(
        async () => {
          await ilerlet(t, 10000);
          const q = yolNoktasi(c, (m += 280));
          await t.konumAyarla(q.ll[0], q.ll[1], { hiz: 28, yon: q.yon });
          await d.saatEsle(t);
          await ilerlet(Z, 10000);
          z = await cizgi(Z, B);
          return z.off < 60 && Math.abs(z.km - (await cizgi(t, B)).km) < 2;
        },
        { zamanAsimi: 60000 }
      ).catch(e => {
        throw new Error(
          ne + ': izleyen telefonun çizgisi gidilen yolda değil: ' + JSON.stringify(z) + ' · ' + sunucuda() + ' · ' + e.message
        );
      });
      return m;
    };
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    const m = await surIzle(gidis, 0, 36000, [34.4, 34.25, 34.1, 33.9], 'gidiş');
    await surIzle(gidis, m, 88000, [34.4, 34.1, 33.9, 33.6, 33.45], 'yolun sonu');
    dogrula(sunucuda().length < 1500, 'yolun biçimi çok uzun yazıldı: ' + sunucuda().length);
    // izleyen telefon yeniden açılınca da aynı yol
    await Z.yenile();
    await ilerlet(Z, 6000);
    dogrula((await cizgi(Z, [34.1, 33.6])).off < 60, 'yeniden açılan izleyen telefon başka yol çizdi');
    await surus(t, gidis, { dan: 93000, a: gidis.top, hiz: 28, adimSn: 15 });
    await bekleyis(t, BATI, { dk: 4, adimSn: 15 });
    await bekle(() => olay(t, 1, 'var'), { aciklama: 'varış yazılmadı' });
    // varıştan sonra duran aracın takibi kendiliğinden kapanır
    await bekle(
      async () => {
        await ilerlet(t, 15000);
        return t.page.evaluate(() => localStorage.getItem('it_takip') === '0');
      },
      { zamanAsimi: 30000, aciklama: 'varıştan sonra takip kapanmadı' }
    );
    // dönüş: önceki gidişin biçimi silinir, dönülen yol yeniden yazılır
    await t.page.evaluate(() => yonSec('D'));
    await intikalBaslat(t);
    await bekle(
      async () => {
        await ilerlet(t, 3000);
        return !sunucuda();
      },
      { zamanAsimi: 20000, aciklama: 'dönüşte önceki gidişin biçimi silinmedi' }
    );
    await surIzle(donus, 0, 50000, [33.4, 33.6, 33.8], 'dönüş');
    dogrula((await kayit(Z)).yon === 'D', 'izleyen telefon dönüş yönüne geçmedi');
    hatasiz(t);
    hatasiz(Z);
  },
  'iki noktalı güzergahta izleyen telefon da aracın gittiği yolu çizer; dönüşte önceki gidişin biçimi kalmaz'
);

await bolum(
  'bilerek',
  async kur => {
    const N = ESKI_YOL.map(p => p.slice());
    N[2][4] = SAPAK_UCU[0];
    N[2][5] = SAPAK_UCU[1];
    const d = await kur({ noktalar: N }),
      t = await d.ac('bilerek'),
      // otoyolla gidip 34.1 kavşağından eski yola iner, sapağın ucundaki yere uğrar
      a = agYolu(DOGU, [OTO_ENLEM, 34.1]).g,
      c = surusCizgisi(a.concat([[ESKI_ENLEM, 34.1], [ESKI_ENLEM, SAPAK_UCU[1]], SAPAK_UCU]));
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    let bakildi = 0;
    const r = await surus(t, c, {
      dan: 0,
      a: c.top,
      hiz: 28,
      adimSn: 15,
      kadar: async m => {
        if (m > 25000 && !bakildi && (await uyarlandi(t))) {
          const P = await noktalar(t);
          dogrula(otoyolda(P[1]), 'YKN-1 otoyola gelmedi: ' + yer(P[1]));
          dogrula(mesafe(yer(P[2]), SAPAK_UCU) < 1, 'sapağın ucundaki durak yerinden oynadı: ' + yer(P[2]));
          bakildi = 1;
        }
        return false;
      }
    });
    dogrula(bakildi, 'güzergah uyarlanmadı');
    await bekleyis(t, SAPAK_UCU, { dk: 6, adimSn: 20 });
    dogrula(mesafe(yer((await noktalar(t))[2]), SAPAK_UCU) < 1, 'durağa varınca yeri değişti');
    dogrula((await t.page.evaluate(() => st(2))) === 'bur' || (await olay(t, 2, 'var')) || (await olay(t, 2)), 'durağa varış görülmedi');
    dogrula(r.m > 0, '');
    hatasiz(t);
  },
  'çıkmaz sapağın ucundaki durak yerinde kalır, kalan yol ondan geçer'
);

await bolum(
  'konak',
  async kur => {
    const N = ESKI_YOL.map(p => p.slice()),
      KONAK = [ESKI_ENLEM, N[3][5]];
    N[3][6] = 2;
    const d = await kur({ noktalar: N, n: { kk: 'Konvoy Komutanı', ks: '06.30' } }),
      t = await d.ac('konak', { saat: Date.parse('2026-12-22T15:00:00+03:00') }),
      // otoyolla gidip 33.7 kavşağından gece kalınacak ilçeye iner
      c = surusCizgisi(agYolu(DOGU, [OTO_ENLEM, 33.7]).g.concat([[ESKI_ENLEM, 33.7], KONAK])),
      sonra = mesafe(KONAK, BATI) / 1000;
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    let bakildi = 0;
    await surus(t, c, {
      dan: 0,
      a: c.top,
      hiz: 28,
      adimSn: 15,
      kadar: async m => {
        if (m > 25000 && !bakildi && (await uyarlandi(t))) {
          const P = await noktalar(t);
          dogrula(otoyolda(P[1]) && otoyolda(P[2]), 'geçilecek noktalar otoyola gelmedi: ' + yer(P[1]) + ' · ' + yer(P[2]));
          dogrula(
            mesafe(yer(P[3]), KONAK) < 1 && P[3][2] === N[3][2] && +P[3][6] === 2,
            'gece kalınacak yer yerinden oynadı: ' + JSON.stringify(P[3])
          );
          const gercek = (c.top - m) / 1000 + sonra,
            goster = await kalanKm(t);
          dogrula(
            Math.abs(goster - gercek) < 2,
            'kalan yol ' + goster + ' km gösteriliyor, gece kalınacak yerden geçen yol ' + gercek.toFixed(1) + ' km'
          );
          bakildi = 1;
        }
        return false;
      }
    });
    dogrula(bakildi, 'güzergah uyarlanmadı');
    await bekleyis(t, KONAK, { dk: 18, adimSn: 60 });
    const M = (await olaylar(t)).filter(e => e.t === 'mx');
    dogrula(
      M.length === 1 && M[0].kon === 1 && /Karataş/.test(M[0].yer) && hm(M[0].kalk) === '06:30:00',
      'gece kalınacak yerde konaklama başlamalı: ' + JSON.stringify(M)
    );
    hatasiz(t);
  },
  'gece kalınacak yer otoyoldan gidilince de yerinde kalır, kalan yol oradan geçer, varınca konaklama başlar'
);

await bolum(
  'acilis',
  async kur => {
    const d = await kur(),
      t = await d.ac('acilis'),
      c = OTO_YOL;
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    await surus(t, c, { dan: 0, a: 45000, hiz: 33, adimSn: 15 });
    dogrula((await uyarlandi(t)) && (await olay(t, 1)), 'güzergah uyarlanmadı ya da YKN-1 yazılmadı');
    const once = { P: await noktalar(t), e: await olaylar(t) },
      say0 = d.istek.length;
    await t.yenile();
    await ilerlet(t, 6000);
    await bekle(() => t.page.evaluate(() => localStorage.getItem('it_takip') === '1' && sapmaYolVar()), {
      aciklama: 'açılışta takip sürmedi'
    });
    await surus(t, c, { dan: 45495, a: 62000, hiz: 33, adimSn: 15 });
    const P = await noktalar(t);
    dogrula(JSON.stringify(P) === JSON.stringify(once.P), 'açılıştan sonra noktalar değişti: ' + P.map(yer).join(' | '));
    dogrula((await olaylar(t))[0].ts === once.e[0].ts && (await olay(t, 2)), 'açılıştan sonra saatler bozuldu');
    dogrula(d.istek.length - say0 < 25, 'açılıştan sonra yol servisine çok istek: ' + (d.istek.length - say0));
    hatasiz(t);
    // yeni intikal, bu kez eski yoldan: noktalar asıl yerlerine döner
    await intikalDurdur(t);
    await t.page.evaluate(() => intikalSifirla(['G', 'D']));
    await t.page.evaluate(() => localStorage.setItem('it_ycn', JSON.stringify({ k: 'sec', p: [39.7, 34.5] })));
    await t.konumAyarla(DOGU[0], DOGU[1], { hiz: 0 });
    await ilerlet(t, 30 * 60000);
    await t.yenile();
    await ilerlet(t, 6000);
    dogrula(!(await uyarlandi(t)) && !(await rapor(t)).length, 'yeni intikalde önceki farkın kaydı kaldı');
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    const e = surusCizgisi([DOGU, BATI]);
    await surus(t, e, { dan: 0, a: 45000, hiz: 22, adimSn: 20 });
    const P2 = await noktalar(t);
    dogrula(
      P2.every((p, i) => eskide(p, i) && p[2] === ESKI_YOL[i][2]),
      'noktalar asıl yerlerine dönmedi: ' + P2.map(yer).join(' | ')
    );
    dogrula(await olay(t, 1), 'eski yolda YKN-1 yazılmadı');
    hatasiz(t);
  },
  'uygulama yolda kapanıp açılınca güzergah ve saatler durur; sonraki intikalde noktalar asıl yerine döner'
);

await bolum(
  'mola',
  async kur => {
    const d = await kur(),
      t = await d.ac('mola'),
      c = surusCizgisi([DOGU, BATI]),
      hiz = 25,
      molalar = async () => (await olaylar(t)).filter(e => e.t === 'mx');
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    await surus(t, c, { dan: 0, a: 36000, hiz, adimSn: 20 });
    await bekleyis(t, yolNoktasi(c, 36000).ll, { dk: 18, adimSn: 60 });
    dogrula((await molalar()).length === 1, 'duraklama yazılmadı');
    // molada uygulama kapanıp açılır
    await t.yenile();
    await ilerlet(t, 6000);
    await bekle(() => t.page.evaluate(() => localStorage.getItem('it_takip') === '1' && sapmaYolVar()), {
      aciklama: 'açılışta takip sürmedi'
    });
    await bekleyis(t, yolNoktasi(c, 36000).ll, { dk: 4, adimSn: 60 });
    const kalkis = await sayfaSaati(t),
      r = await surus(t, c, { dan: 36000, a: 60000, hiz, adimSn: 10 }), // 20 sn'den seyrek konumda kalkış anlaşılmaz (000 hizDogrula)
      m1 = (await molalar())[0];
    dogrula(m1.bit, 'molada açılan uygulamada mola bitmedi: ilerleme durdu');
    dogrula(Math.abs(m1.bit - kalkis) < 60000, 'mola bitişi ' + hm(m1.bit) + ', gerçekte ' + hm(kalkis));
    yakinSaat(await olay(t, 2), hizaAni(c, r.iz, yer(ESKI_YOL[2])), 45, 'moladan sonra YKN-2');
    // ikinci molada telefon cebe konur (kilitli): kalkışı ve geçişi yalnız arka plan izi gösterir
    await bekleyis(t, yolNoktasi(c, 60000).ll, { dk: 18, adimSn: 60 });
    dogrula((await molalar()).length === 2, 'ikinci duraklama yazılmadı');
    await gizli(t, true);
    const t0 = (await sayfaSaati(t)) + 10 * 60000,
      an = m => t0 + ((m - 60000) / hiz) * 1000,
      son = 84000;
    for (let m = 60000; m <= son; m += 150) {
      const q = yolNoktasi(c, m).ll;
      d.sunucu.izciKonumYaz(arkaKimlik(d, t), { lat: q[0], lon: q[1], hiz, dogruluk: 10, zaman: an(m) });
    }
    await t.konumHatasi(3);
    await ilerlet(t, an(son) - (await sayfaSaati(t)), 20 * 60000);
    await t.konumHatasi(null);
    const q = yolNoktasi(c, son);
    await t.konumAyarla(q.ll[0], q.ll[1], { hiz, yon: q.yon });
    await gizli(t, false);
    await bekle(
      async () => {
        await ilerlet(t, 3000);
        const x = yolNoktasi(c, son + (hiz * ((await sayfaSaati(t)) - an(son))) / 1000);
        await t.konumAyarla(x.ll[0], x.ll[1], { hiz, yon: x.yon });
        return olay(t, 3);
      },
      { zamanAsimi: 40000, aciklama: 'kilitliyken biten moladan sonra YKN-3 yazılmadı' }
    );
    const m2 = (await molalar())[1];
    dogrula(m2.bit && Math.abs(m2.bit - t0) < 60000, 'ikinci molanın bitişi ' + (m2.bit ? hm(m2.bit) : 'yok') + ', gerçekte ' + hm(t0));
    yakinSaat(await olay(t, 3), an(cizgideYer(c, yer(ESKI_YOL[3])).m), 45, 'YKN-3');
    dogrula(!(await uyarlandi(t)), 'plan yolundan giden araçta güzergah değişti');
    hatasiz(t);
  },
  'molada uygulama kapansa da telefon kilitlense de mola kalkınca biter, sonraki geçişler yazılır'
);

await bolum(
  'guvenli',
  async kur => {
    const c = surusCizgisi(GERCEK_OTO.cizgi),
      d = await kur({ noktalar: GERCEK_YOL, konum: c.L[0], guvenliMod: true }),
      t = await d.ac('guvenli');
    await intikalBaslat(t);
    await ilerlet(t, 20000);
    const plan = await kalanKm(t);
    dogrula(plan > 115 && plan < 128, 'planlanan yol 121 km olmalı: ' + plan);
    let bakilan = 0;
    const r = await surus(t, c, {
      dan: 0,
      a: 51000,
      hiz: 30,
      adimSn: 10,
      kadar: async m => {
        // yol gerçek zamanda hesaplanır, saat sahte: araç bu sırada çok yol almasın
        if (m > 21000 && !(await uyarlandi(t))) await uyu(150);
        if (m < 30000 || bakilan) return false;
        bakilan = 1;
        const goster = await kalanKm(t),
          gercek = (GERCEK_OTO.boy - m) / 1000;
        dogrula(Math.abs(goster - gercek) < 2.5, 'kalan yol ' + goster + ' km gösteriliyor, gerçekte ' + gercek.toFixed(1) + ' km');
        return false;
      }
    });
    const P = await noktalar(t),
      gitti = i => mesafe(yer(P[i]), yer(GERCEK_YOL[i]));
    dogrula(gitti(0) < 1 && gitti(5) < 1, 'uçlar yerinden oynadı');
    dogrula(
      cizgideYer(c, yer(P[1])).off < 60 && gitti(1) > 2000,
      'YKN-1 otoyola gelmedi: ' + yer(P[1]) + ' (' + Math.round(gitti(1)) + ' m)'
    );
    dogrula(gitti(2) > 8000 && gitti(3) > 3000 && gitti(4) > 400, 'önümüzdeki noktalar otoyola gelmedi: ' + P.map(yer).join(' | '));
    yakinSaat(await olay(t, 0), r.iz[0].t, 60, 'hareket');
    yakinSaat(await olay(t, 1), hizaAni(c, r.iz, yer(P[1])), 60, 'YKN-1');
    const rp = await rapor(t);
    dogrula(/^Yeni güzergah: 10[0-3] km · (1[89]|2[01]) km kısa$/.test(rp[1]), 'rapor: ' + rp);
    dogrula(!d.istek.length, 'güvenli modda yol servisine istek gitti: ' + d.istek.length);
    hatasiz(t);
  },
  'güvenli modda, gerçek yollarda: güzergah telefondaki yol ağıyla uyarlanır, dışarı istek gitmez'
);

await tarayici.close();
console.log((process.exitCode ? '✗ ' : '✓ ') + 'gidilen-yol: ' + sonuclar.length + ' bölüm geçti: ' + sonuclar.join(', '));
