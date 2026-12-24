// sinama/akis/isaret.mjs — haritadaki işaretler (110: ışık, kamera, gişe, karakol, yolda bildirilenler) ve yola oturan araç (026) (v253):
//   harita   güvenli modda, uygulamanın kendi dosyasıyla (harita-tr/isaret-….json.gz): büyük şehirde ışık, radar ve karakollar çizilir;
//            dokununca kart; uzaklaşınca ışıklar kalkar; hiçbir sunucu isteği yok
//   radar    güzergahtaki radar bir kez söylenir (uzaklık, sınır), panelde görünür; geçilince kalkar
//   ayrinti  ayrıntılar açıkken yolda hiçbir satır yerinden oynamaz (v264): radar, öneri ve hız uyarısı gelir gider, noktaya yaklaşılır; kapalıyken
//            düğmeler harita çubuğuna bitişiktir, radar onların üstündedir
//   tur      her kameranın türü (v261): radar, hız koridoru, kırmızı ışık, gezici radar, HGS, gişe kendi adıyla yazılır ve söylenir; karşı yönün
//            kamerası söylenmez; sınır aracın sınıfınadır; koridorda ortalama hız ölçülür
//   yalniz   intikal kendi yolunda yürürken yalnız o yolun işaretleri çizilir; durdurulunca hepsi
//   yan      başka yolda giderken (güzergah o yola uyarlanırken de, 393): önümüzdeki yolun radarı söylenir, yan yoldaki ve geçilen söylenmez
//   bildir   bir telefonda "Yolda bildir" → öbür telefonun haritasında görünür, yaklaşınca söylenir; bildirene söylenmez; süresi dolan
//            (kaza: 3 saat) çizilmez, dolmayan (yol çalışması: 24 saat) çizilir
//   yol      GPS 12 m oynarken: araç ve geçilen yol haritadaki yolun üstünde, izleyen telefonda da; yayınlanan konum ham kalır; yakında yol
//            yoksa (arazi) araç ham konumda
// Koş: node sinama/akis/isaret.mjs [--bolum=radar,yol]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  kurulumUret,
  intikalBaslat,
  haritaAc,
  panelAc,
  pencereKapat,
  satirCoz,
  yolParcasi,
  konumYurut,
  bekle,
  dogrula,
  mesafe,
  KISILER
} from '../dunya.mjs';
import { saatliTelefon, ilerlet, surus, bekleyis, cizgi } from './cekirdek-yardimci.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const SECILEN = (arg('bolum') || '').split(',').filter(Boolean);
const CIKTI = path.join(path.dirname(fileURLToPath(import.meta.url)), '../cikti/isaret');
fs.mkdirSync(CIKTI, { recursive: true });
const tarayici = await tarayiciAc();
const uyu = ms => new Promise(r => setTimeout(r, ms));
const sonuclar = [];

/* Uydurma yol: 39,70 enleminde doğuya giden düz yol (güzergah bunun üstünde) ve 39,72'de ona koşut ikinci yol. Boylamda 0,01° ≈ 856 m */
const EN = 39.7,
  YAN = 39.72,
  B0 = 34.5,
  M = 85650, // bu enlemde bir boylam derecesi (m)
  yer = (m, en = EN, kay = 0) => [en + kay / 111320, B0 + m / M];
const NOKTALAR = [
  ['YÇN', 'YBN', 'Çınarlı', '', ...yer(0), 0],
  ['YKN-1', 'YKN-2', 'Akpınar', '', ...yer(12000), 0],
  ['YBN', 'YÇN', 'Güneşli', '', ...yer(30000), 0]
];
const karolar = async t => {
  const yollar = [EN, YAN].map(en => ({ sinif: 'trunk', ad: 'Sahte Yol', hat: [yer(-3000, en), yer(33000, en)] }));
  await t.page.route('**/harita-tr/13/**', r => {
    const [, x, y] = /13\/(\d+)\/(\d+)/.exec(r.request().url());
    return r.fulfill({ body: yolParcasi(+x, +y, yollar) });
  });
};
/* Telefonları açar; saat: sahte saatle (sürüş hızlandırılır). Yol parçası yakalaması kurulana dek konum verilmez */
async function kur(telefonlar, sec = {}) {
  const dunya = await dunyaKur({ kurulum: kurulumUret({ noktalar: NOKTALAR }) });
  const T = [];
  for (const [ad, x] of Object.entries(telefonlar)) {
    const t = await (sec.saat ? saatliTelefon : telefonAc)(tarayici, dunya.sunucu, {
      url: dunya.url,
      ad,
      kurulum: dunya.kurulum,
      kurulumYolu: 'yerel',
      ...sec,
      ...x,
      konum: null,
      depo: { it_ycn: { k: 'sec', p: yer(0) }, ...(x.depo || {}) }, // çıkış bilerek seçilmiş: yerinden oynamaz (392)
      hesap: hazirHesap(dunya.sunucu, dunya.kurulum, { profil: x.profil || KISILER.kurucu, kurucu: !x.profil })
    });
    await karolar(t);
    // kısa süreli bildirimler kaçmasın
    await t.page.evaluate(() => {
      window.__bil = [];
      const e = document.getElementById('toast');
      new MutationObserver(() => window.__bil.push(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true });
    });
    await t.konumAyarla(...x.konum, { hiz: 0, dogruluk: 8 });
    if (sec.saat) await ilerlet(t, 6000); // işaretler açılıştan 5 sn sonra okunur
    T.push(t);
  }
  return { ...dunya, T };
}
// Ana ekranın kartında bütün güzergah uzaktan durur: harita açılır, telefonun bulunduğu yere yaklaşılır
const yerime = async t => {
  await haritaAc(t);
  await t.page.click('#fOrtala');
};
const bildirimler = (t, kalip) => t.page.evaluate(k => [...new Set(window.__bil.filter(x => new RegExp(k).test(x)))], kalip.source);
const isaretSay = t =>
  t.page.evaluate(() =>
    Object.fromEntries(['isik', 'kam', 'polis', 'bild'].map(x => [x, document.querySelectorAll('#map .isr-' + x).length]))
  );
const ANA = cizgi(NOKTALAR), // güzergah
  KOSUT = { ...ANA, L: ANA.L.map(([, b]) => [YAN, b]) }; // öbür yol, aynı boylamlar
/* Aracın çizildiği yerin yola uzaklığı (m). Yolun üstüne 400 m arayla konmuş radar işaretleri cetveldir: harita dönse, yakınlaşsa da işaretler
   yolla birlikte gider */
const yoldanSapma = t =>
  t.page.evaluate(() => {
    const yeri = e => {
        const r = e.closest('.leaflet-marker-icon').getBoundingClientRect();
        return [r.left, r.top];
      },
      A = document.querySelector('#map .hrt-arac'),
      L = [...document.querySelectorAll('#map .isr-kam')].map(yeri);
    if (!A || L.length < 2) return null;
    // yan yana iki işaret (en yakın çift) 400 m'dir
    let px = Infinity,
      uc = null,
      uz = 0;
    L.forEach((a, i) =>
      L.slice(i + 1).forEach(b => {
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        px = Math.min(px, d);
        if (d > uz) [uz, uc] = [d, [a, b]];
      })
    );
    const [a, b] = uc,
      c = yeri(A);
    return (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / uz / px) * 400;
  });

async function bolum(ad, is, ozet) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const bas = Date.now();
  try {
    await is();
    sonuclar.push(ad);
    console.log('✓ ' + ad + ': ' + ozet + ' (' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    console.log('BAŞARISIZ ' + ad + ': ' + (e && e.stack));
    process.exitCode = 1;
  }
}

await bolum(
  'harita',
  async () => {
    const d = await kur({ A: { konum: [41.044, 28.99] } }, { isaret: 'gercek', guvenliMod: true });
    const [A] = d.T,
      p = A.page;
    await yerime(A);
    const n = await bekle(
      async () => {
        const s = await isaretSay(A);
        return s.isik > 10 && s.polis >= 1 ? s : null;
      },
      { zamanAsimi: 25000, aciklama: 'büyük şehirde ışıklar ve karakollar çizilmedi' }
    );
    if (await p.locator('#ovOnay.open').count()) await p.click('#ovOnay .dugme:not(.ana)');
    dogrula(!(await p.$('#bRadarYenile')), '"Işık ve radarları yenile" satırı kaldırılmış olmalı');
    dogrula(!d.sunucu.istekBul({ telefon: 'A', ad: 'osm' }).some(k => k.islem !== 'poi'), 'ışık ve radar için sunucuya istek gitti');
    // karakola dokununca kart
    await p.locator('#map .isr-polis').first().dispatchEvent('click');
    await p.waitForSelector('#ovPoi.open');
    dogrula(/karakol|polis|jandarma|emniyet/i.test(await p.textContent('#ovPoi')), 'karakol kartı: ' + (await p.textContent('#ovPoi')));
    await pencereKapat(A, 'ovPoi');
    await A.ekranGoruntusu(path.join(CIKTI, 'harita.png'));
    // uzaklaşınca ışıklar kalkar, radarlar durur; işaret sayısı sınırlı kalır (harita ağırlaşmasın)
    const orta = await p.evaluate(() => {
      const r = document.getElementById('map').getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 3];
    });
    await p.mouse.move(...orta);
    await bekle(
      async () => {
        if ((await isaretSay(A)).isik === 0) return true;
        await p.mouse.wheel(0, 240);
        await uyu(600);
      },
      { zamanAsimi: 40000, aciklama: 'uzaklaşınca ışıklar kalkmadı' }
    );
    const u = await isaretSay(A);
    dogrula(u.kam >= 1 && u.kam + u.polis <= 220, 'uzak görünüm: ' + JSON.stringify(u));
    dogrula(!A.hatalar().length, 'hata: ' + A.hatalar());
    console.log('  yakın ' + JSON.stringify(n) + ' · uzak ' + JSON.stringify(u));
  },
  'güvenli modda ışık, radar ve karakollar telefondaki listeden çizildi, kart açıldı'
);

await bolum(
  'radar',
  async () => {
    const isaret = {
      // 5 km'deki karşı yakanındır (bölünmüş yolda solda, 20 m ötede), 7 km'deki bizim yakanın geniş banketindedir (sağda 24 m)
      radar: [
        [...yer(3000, EN, 9), 90],
        [...yer(3015, EN, -9), 90],
        yer(4000, YAN),
        [...yer(5000, EN, 20), 70],
        [...yer(7000, EN, -24), 110]
      ],
      isik: [yer(3600), yer(3610, EN, 14), yer(9000)]
    };
    const d = await kur({ A: { konum: yer(0), isaret } }, { saat: Date.now() });
    const [A] = d.T,
      p = A.page;
    await intikalBaslat(A);
    await surus(A, ANA, { dan: 0, a: 1300, hiz: 22, adimSn: 5 });
    // sesli yardımcı "ileride radar var mı", "kaza var mı" (770 asYolCevap)
    const soz = await p.evaluate(() => [asYolCevap(18), asYolCevap(10), asYolCevap(18, [39.7, 34.51]), asYolCevap(18, [41, 40])]);
    dogrula(
      /^Önünüzde 2 hız kamerası var, ilki 1,\d kilometre ileride radar, hız sınırı 90\.$/.test(soz[0]) &&
        soz[1] === 'Önünüzde bildirilmiş kaza yok.' &&
        /^En yakını \d,\d kilometre uzakta radar, hız sınırı 90\.$/.test(soz[2]) &&
        soz[3] === 'Yakında bilinen sabit radar yok.',
      'sesli yardımcının cevapları: ' + JSON.stringify(soz)
    );
    await p.waitForFunction(() => /Radar/.test(document.getElementById('yolBilgi').textContent), null, { timeout: 15000 });
    const once = await p.textContent('#yolBilgi');
    dogrula(/sınır 90/.test(once), 'panelde radarın sınırı yok: ' + once);
    dogrula(/1 ışık/.test(once), 'aynı kavşağın iki ışığı bir sayılmalı: ' + once);
    dogrula(!(await bildirimler(A, /Radar/)).length, 'radar uzaktayken söylendi');
    await surus(A, ANA, { dan: 1410, a: 3400, hiz: 22, adimSn: 5 });
    const B = await bildirimler(A, /Radar/);
    dogrula(B.length === 1 && /^Radar \d+0 m ileride · hız sınırı 90$/.test(B[0]), 'radar uyarısı bir kez olmalı: ' + JSON.stringify(B));
    const m = +/(\d+) m/.exec(B[0])[1];
    dogrula(m >= 350 && m <= 600, 'uyarı uzaklığı: ' + m);
    await bekle(async () => !/hız sınırı 90|sınır 90/.test(await p.textContent('#yolBilgi')), { aciklama: 'geçilen radar panelde kaldı' });
    // karşı yakanın radarı söylenmez (v259)
    await surus(A, ANA, { dan: 3510, a: 7100, hiz: 22, adimSn: 5 });
    const S = (await bildirimler(A, /Radar/)).slice(1);
    dogrula(S.length === 1 && /hız sınırı 110$/.test(S[0]), 'yalnız bizim yakanın radarı söylenmeli: ' + JSON.stringify(S));
    dogrula(!A.hatalar().length, 'hata: ' + A.hatalar());
  },
  'güzergahtaki radar bir kez söylendi, geçilince kalktı; karşı yakanınki söylenmedi'
);

await bolum(
  'ayrinti',
  async () => {
    const yola = async isaret => {
      const { T } = await kur({ A: { konum: yer(0), isaret } }, { saat: Date.now() });
      await intikalBaslat(T[0]);
      return T[0];
    };
    // 4,2 km'de radar, 6,5 km'de ışık (geçilince satır gider); hız sınırı 5,5 km'ye dek aşılır; 10 km'de noktaya 2 km kalır
    const A = await yola({ radar: [[...yer(4200, EN, -9), 110]], isik: [yer(6500)] }),
      G = { radar: new Set(), oneri: new Set(), yakin: new Set(), asim: new Set() }, // görülen hâller
      Y = new Map(); // satırların yeri → ilk görüldüğü an
    const olc = async an => {
      const x = await A.page.evaluate(() => {
        const q = s => document.querySelector(s),
          kutu = s => {
            const r = q(s).getBoundingClientRect();
            return [r.left, r.top, r.width, r.height].map(Math.round).join(',');
          },
          gorunur = s => !!q(s) && q(s).getBoundingClientRect().height > 0;
        return {
          yer: ['#panel', '#bNokta', '#bMolaVer', '#anaCip', '#noktaList', '#hizTab', '#hrtCubuk'].map(s => s + ' ' + kutu(s)).join(' | '),
          radar: gorunur('#yolBilgi .cip'),
          oneri: gorunur('#izTeklif'),
          yakin: q('#bNokta').classList.contains('yakin'),
          asim: gorunur('#hizTab .hiz-asim')
        };
      });
      for (const k in G) G[k].add(x[k]);
      if (!Y.has(x.yer)) Y.set(x.yer, an);
    };
    await panelAc(A);
    await A.page.waitForSelector('#izTeklif', { state: 'visible' });
    const kadar = m => olc(m + ' m'); // her adımda ölçülür
    await surus(A, ANA, { dan: 0, a: 100, hiz: 20, adimSn: 5 }); // hız satırı listenin sonuna ilk hareketle gelir
    await surus(A, ANA, { dan: 200, a: 1500, hiz: 20, adimSn: 5, kadar });
    await surus(A, ANA, { dan: 1655, a: 3000, hiz: 31, adimSn: 5, kadar });
    // en küçük telefonda da radar ile ışık tek sırada durur, düğmelerin üstünü kapatmaz
    const boy = A.page.viewportSize();
    await A.page.setViewportSize({ width: 320, height: 568 });
    await uyu(300);
    const dar = await A.page.evaluate(() => ({
      cip: [...document.querySelectorAll('#yolBilgi .cip')].map(c => Math.round(c.getBoundingClientRect().top)),
      ortulen: ['bNokta', 'bMolaVer'].filter(i => {
        const e = document.getElementById(i),
          r = e.getBoundingClientRect();
        return !e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.75));
      })
    }));
    dogrula(dar.cip.length === 2 && dar.cip[0] === dar.cip[1] && !dar.ortulen.length, '320 px ekranda ayrıntılar: ' + JSON.stringify(dar));
    await A.page.setViewportSize(boy);
    await uyu(300);
    await surus(A, ANA, { dan: 3155, a: 5500, hiz: 31, adimSn: 5, kadar });
    await surus(A, ANA, { dan: 5600, a: 10500, hiz: 20, adimSn: 5, kadar });
    for (const k in G) dogrula(G[k].size === 2, 'deneme eksik, "' + k + '" hep aynı: ' + [...G[k]]);
    dogrula(Y.size === 1, 'ayrıntılarda satırlar oynadı: ' + [...Y].map(([y, an]) => an + ' → ' + y).join('  ⇒  '));
    // kapalıyken: noktaya yaklaşınca iki düğme çubuğa bitişik, yaklaşan radar üstlerinde; radar geçilince düğmeler yerinde
    const B = await yola({ radar: [[...yer(11200, EN, -9), 110]] }),
      kapali = () =>
        B.page.evaluate(() => {
          const [n, m, c, y] = ['bNokta', 'bMolaVer', 'hrtCubuk', 'yolBilgi'].map(i => document.getElementById(i).getBoundingClientRect());
          return {
            dugme: [n.left, n.top, n.width, m.left, m.top, m.width].map(Math.round),
            aralik: Math.round(c.top - n.bottom),
            radar: y.height ? Math.round(n.top - y.bottom) : null
          };
        });
    await surus(B, ANA, { dan: 0, a: 10600, hiz: 27, adimSn: 10 });
    const k1 = await kapali();
    dogrula(
      k1.aralik >= 8 && k1.aralik <= 14 && k1.dugme[1] === k1.dugme[4] && k1.dugme[2] === k1.dugme[5] && k1.dugme[2] > 100,
      'kapalıyken düğmeler çubuğa bitişik, yan yana ve eşit değil: ' + JSON.stringify(k1)
    );
    dogrula(k1.radar != null && k1.radar >= 0, 'yaklaşan radar düğmelerin üstünde değil: ' + JSON.stringify(k1));
    await surus(B, ANA, { dan: 10700, a: 11500, hiz: 20, adimSn: 5 });
    const k2 = await kapali();
    dogrula(k2.radar == null && String(k2.dugme) === String(k1.dugme), 'radar geçilince düğmeler oynadı: ' + JSON.stringify([k1, k2]));
    dogrula(!A.hatalar().length && !B.hatalar().length, 'hata: ' + A.hatalar() + B.hatalar());
  },
  'radar, öneri, hız uyarısı ve yaklaşılan nokta ayrıntıların hiçbir satırını oynatmadı; kapalıyken düğmeler çubuğa bitişik kaldı'
);

/* Kameraların türü. Yol doğuya gider (90°), araç otobüs. Metreler: 2000 karşı yönün radarı (y: 270), 3000 kırmızı ışık kamerası, 5000-11000 hız
   koridoru (90: bölünmemiş yolun otomobil sınırı, otobüse 80), 8500 koridorun içinde sınırı yüksek yazılmış radar, 13000 gezici radar, 15500 HGS geçişi, 18000 adı olan gişe, 20000 sınıf sınırları
   yazılı radar (otobüs 70) */
const TURLER = {
  kamera: [
    { ll: yer(2000, EN, 8), tur: 0, m: 50, y: 270 },
    { ll: yer(3000, EN, -8), tur: 4, y: 90 },
    { ll: yer(8500, EN, -8), tur: 0, m: [110, 90, 90, 90, 90], y: 90 },
    { ll: yer(13000, EN, -8), tur: 5 },
    { ll: yer(15500, EN, 4), tur: 6, y: 90 },
    { ll: yer(16800, EN, -20), tur: 7, ad: 'Rampa Gişeleri', y: 90, pay: 12 }, // yandaki bağlantı yolunun gişesi: söylenmez
    { ll: yer(18000, EN, 30), tur: 7, ad: 'Ilıca Gişeleri', yol: 'O-5' },
    { ll: yer(20000, EN, -8), tur: 0, m: [110, 70, 85, 95, 100], y: 90, yol: 'D400' }
  ],
  koridor: [[{ ll: yer(5000, EN, -6), m: 90, y: 90, yol: 'D400' }, { ll: yer(11000, EN, -6), m: 90, y: 90 }, 6000]]
};
const sozTut = () => {
  window.__sozler = [];
  const bos = () => {};
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      speak(u) {
        if (u.text.trim()) window.__sozler.push(u.text);
        setTimeout(() => u.onend && u.onend({}), 50);
      },
      cancel: bos,
      resume: bos,
      pause: bos,
      addEventListener: bos,
      removeEventListener: bos,
      getVoices: () => [{ lang: 'tr-TR', name: 'Türkçe', default: true, localService: true }]
    }
  });
};

await bolum(
  'tur',
  async () => {
    const d = await kur(
      {
        A: {
          konum: yer(0),
          isaret: TURLER,
          onceBetik: sozTut,
          depo: { it_sesTur: 'telefon', it_ses: 1, it_aracim: { im: '', i: -1, p: '', t: 'Otobüs' } }
        }
      },
      { saat: Date.now() }
    );
    const [A] = d.T,
      p = A.page,
      yazi = async () => (await p.textContent('#yolBilgi')).replace(/\s+/g, ' ').trim(),
      git = (dan, a, hiz = 22) => surus(A, ANA, { dan, a, hiz, adimSn: 5 }),
      Y = {};
    await intikalBaslat(A);
    await git(0, 1500);
    Y.kirmizi = await yazi();
    await git(1610, 4200);
    Y.koridorOnce = await yazi();
    await git(4310, 8000, 28); // 100 km/sa: sınır 80
    Y.koridor = await yazi();
    await git(8140, 9500, 28);
    await bekleyis(A, yer(9500), { dk: 2 }); // trafik durdu: süre işler, ortalama düşer, koridor bitmez
    Y.koridorDurus = await yazi();
    await git(9640, 12000, 28);
    Y.gezici = await yazi();
    await git(12140, 14500);
    Y.hgs = await yazi();
    await git(14610, 17000);
    Y.gise = await yazi();
    await git(17110, 19300);
    Y.sinif = await yazi();
    await git(19410, 19800);
    const B = await bildirimler(A, /m ileride/),
      S = (await p.evaluate(() => window.__sozler)).filter(x => /kamera|radar|koridor|HGS|he ge se|gişe/i.test(x));
    dogrula(/Kırmızı ışık 1,[4-6] km/.test(Y.kirmizi), 'kırmızı ışık kamerası panelde: ' + Y.kirmizi);
    dogrula(/Hız koridoru \d+ m · sınır 80/.test(Y.koridorOnce), 'koridorun başı panelde: ' + Y.koridorOnce);
    dogrula(/Hız koridoru · ortalama (9[6-9]|10[0-4]) · sınır 80 · 3,[0-2] km/.test(Y.koridor), 'koridorda ortalama hız: ' + Y.koridor);
    dogrula(
      /Hız koridoru · ortalama (4[5-9]|5\d|6\d) · sınır 80 · 1,[5-7] km/.test(Y.koridorDurus),
      'koridorda iki dakika durunca ortalama düşmeli: ' + Y.koridorDurus
    );
    dogrula(!/koridor/i.test(Y.gezici) && /Gezici radar 1,[0-1] km|Gezici radar \d+ m/.test(Y.gezici), 'koridor bitince: ' + Y.gezici);
    dogrula(/HGS 1,[0-1] km|HGS \d+ m/.test(Y.hgs), 'HGS panelde: ' + Y.hgs);
    dogrula(/Ilıca Gişeleri 1,[0-1] km|Ilıca Gişeleri \d+ m/.test(Y.gise), 'gişe adıyla: ' + Y.gise);
    dogrula(/Radar \d+ m · sınır 70/.test(Y.sinif), 'sınır aracın sınıfına göre olmalı (otobüs): ' + Y.sinif);
    const ayni = (a, b, ne) =>
      dogrula(a.length === b.length && a.every((x, i) => b[i].test(x)), ne + ':\n' + a.join('\n') + '\nolmalı:\n' + b.join('\n'));
    ayni(
      B,
      [
        /^Kırmızı ışık kamerası \d+ m ileride$/,
        /^Ortalama hız koridoru \d+ m ileride · hız sınırı 80$/,
        /^Radar \d+ m ileride · hız sınırı 80$/, // koridorun sınırı radarınkinden (90) düşük
        /^Gezici radar noktası \d+ m ileride$/,
        /^HGS geçişi \d+ m ileride$/,
        /^Ilıca Gişeleri \d+ m ileride$/,
        /^Radar \d+ m ileride · hız sınırı 70$/
      ],
      'bildirimler'
    );
    ayni(
      S,
      [
        /^Dikkat, ileride kırmızı ışık kamerası var$/,
        /^Dikkat, ileride ortalama hız koridoru başlıyor, azami hız seksen$/,
        /^Koridordaki ortalama hızınız .*, azami hız seksen$/, // sınır aşıldıkça iki dakikada bir
        /^Dikkat, radar ileride, azami hız seksen$/,
        /^Koridordaki ortalama hızınız .*, azami hız seksen$/,
        /^Hız koridoru bitti$/,
        /^Dikkat, ileride gezici radar noktası var$/,
        /^İleride he ge se geçişi var$/,
        /^İleride Ilıca Gişeleri$/,
        /^Dikkat, radar ileride, azami hız yetmiş$/
      ],
      'sözler'
    );
    // haritada kendi adıyla ve kartında
    for (const [m, ad] of [
      [18000, 'Ilıca Gişeleri'],
      [20000, 'Radar']
    ]) {
      await p.evaluate(ll => yerOdakla(ll), yer(m));
      await p
        .waitForFunction(a => [...document.querySelectorAll('#map .isr-kam > span')].some(e => e.textContent === a), ad, { timeout: 8000 })
        .catch(() => {});
      const H = await p.evaluate(() => [...document.querySelectorAll('#map .isr-kam > span')].map(e => e.textContent));
      dogrula(H.includes(ad), 'haritadaki adlar (' + ad + '): ' + JSON.stringify(H));
    }
    await p.locator('#map .isr-kam', { hasText: 'Radar' }).last().dispatchEvent('click');
    await p.waitForSelector('#ovPoi.open');
    const k = (await p.textContent('#pdBas')).trim();
    dogrula(/^RadarSabit hız kamerası · sınır 70 km\/sa · D400$/.test(k), 'kameranın kartı: ' + k);
    await pencereKapat(A, 'ovPoi');
    // sesli yardımcı: türüne göre
    const soz = await p.evaluate(() => [asYolCevap(107, [39.7, 34.72]), asYolCevap(104, [39.7, 34.55]), asYolCevap(107)]);
    dogrula(
      /^En yakını (\d,\d kilometre|\d+ metre) uzakta (HGS geçişi|Ilıca Gişeleri)\.$/.test(soz[0]) &&
        /^En yakını \d,\d kilometre uzakta kırmızı ışık kamerası\.$/.test(soz[1]) &&
        soz[2] === 'Önünüzde bilinen gişe yok.',
      'sesli yardımcı: ' + JSON.stringify(soz)
    );
    dogrula(!A.hatalar().length, 'hata: ' + A.hatalar());
  },
  'altı tür kamera kendi adıyla yazıldı ve söylendi; koridorda ortalama hız; karşı yönün kamerası söylenmedi'
);

await bolum(
  'yalniz',
  async () => {
    const isaret = {
      radar: [yer(1500), yer(1200, YAN), yer(2000, EN + 0.01)],
      isik: [yer(700), yer(300, EN + 0.004)],
      karakol: [
        [...yer(1000, EN, 300), 'Yoldaki Karakol'],
        [...yer(600, YAN), 'Uzak Karakol']
      ]
    };
    const d = await kur({ A: { konum: yer(0), isaret } }, { saat: Date.now() });
    const [A] = d.T,
      say = () =>
        A.page.evaluate(() => {
          const g = { kam: [], polis: [], isik: [] };
          for (const t in g) g[t] = document.querySelectorAll('#map .isr-' + t).length;
          return [g.kam, g.polis, g.isik].join();
        }),
      // harita araçtan ayrılıp oraya gider; yakınlığı hep 14'tür (sürüşte harita hıza göre daha yakın olabilir)
      yakin = () =>
        A.page.evaluate(() => {
          yerOdakla([39.708, 34.512]);
          navOrtala([39.708, 34.512], 14, true);
        });
    await yakin();
    await ilerlet(A, 2000);
    dogrula((await say()) === '3,2,2', 'yola çıkmadan hepsi çizilmeli (kamera, karakol, ışık): ' + (await say()));
    /* harita yakınlaşırken (0,25 sn; sürüşte hıza göre kendiliğinden de olur) gösterilen yer ekrana gelir: önceden yeni görünüm yok sayılıyor,
       harita eski yerinde kalıyordu */
    const orta = await A.page.evaluate(async () => {
      navOrtala([39.708, 34.512], 12);
      await new Promise(t => setTimeout(t, 80));
      const surerken = !!document.querySelector('.leaflet-zoom-anim');
      yerOdakla([39.75, 34.56]);
      await new Promise(t => setTimeout(t, 1200));
      const o = poiAlan().b.getCenter();
      return { surerken, ll: [o.lat, o.lng] };
    });
    dogrula(orta.surerken, 'deneme yakınlaşma sürerken yapılmalı');
    dogrula(mesafe(orta.ll, [39.75, 34.56]) < 1500, 'yakınlaşma sürerken gösterilen yer ekranda olmalı: ' + JSON.stringify(orta));
    await intikalBaslat(A);
    await surus(A, ANA, { dan: 0, a: 600, hiz: 20, adimSn: 5 });
    await yakin();
    await ilerlet(A, 4000); // sürüş kamerası çekildikten sonra işaretler 1,5 sn'de yenilenir (110 isrCizSonra)
    dogrula((await say()) === '1,1,1', 'intikalde yalnız kendi yolundakiler çizilmeli: ' + (await say()));
    dogrula(!A.hatalar().length, 'hata: ' + A.hatalar());
  },
  'intikalde yalnız gidilen yolun ışığı, kamerası ve karakolu çizildi'
);

await bolum(
  'yan',
  async () => {
    /* plan 39,70'te; araç 2,2 km kuzeydeki koşut yolda, 2 km sonra güzergah o yola geçer. Radarlar: aracın yolunda önde (uyarlamadan önce
       ve sonra), planın yolunda, aracın arkasında */
    const isaret = { radar: [[...yer(2600, YAN), 90], [...yer(5600, YAN), 110], yer(3000), yer(6000), yer(300, YAN)] };
    const d = await kur({ A: { konum: yer(0), isaret } }, { saat: Date.now() });
    const [A] = d.T;
    /* yol servisi verilen yönde yol bulamıyor (400): kalan yol, yönsüz istekle yine gelir. Koşut yoldan başlayan yol 29 km o yolda sürer,
       sonra güzergahın yoluna iner */
    const Q = [],
      { dis } = d.sunucu;
    dis.ayar.osrm = url => {
      const yonlu = url.searchParams.has('bearings');
      Q.push(yonlu);
      if (yonlu) return { durum: 400, tur: 'application/json', govde: '{"code":"NoSegment"}' };
      const u = new URL(url),
        [, bas, ilk, son] = /^(.*\/)([^/;]+)(;.*)$/.exec(decodeURIComponent(u.pathname)),
        [b, e] = ilk.split(',').map(Number),
        kosut = Math.abs(e - YAN) < 0.002 && b < yer(28000)[1];
      if (kosut) u.pathname = bas + ilk + ';' + yer(29000, YAN).reverse().join() + son;
      const y = dis._osrm(u);
      if (kosut) {
        const [p, q] = y.routes[0].legs.splice(0, 2);
        y.routes[0].legs.unshift({ ...p, distance: p.distance + q.distance, duration: p.duration + q.duration });
        y.waypoints.splice(1, 1);
      }
      return { durum: 200, tur: 'application/json', govde: JSON.stringify(y) };
    };
    await intikalBaslat(A);
    await surus(A, KOSUT, { dan: 1200, a: 5900, hiz: 22, adimSn: 5 });
    dogrula(Q.includes(true) && Q[Q.lastIndexOf(true) + 1] === false, 'yönlü kalan yol isteği 400 alınca yönsüz yinelenmeli: ' + Q);
    dogrula((await bildirimler(A, /Güzergah gittiğiniz yola göre/)).length === 1, 'güzergah gidilen yola geçmeli');
    const B = await bildirimler(A, /Radar/);
    dogrula(
      B.length === 2 && /hız sınırı 90/.test(B[0]) && /hız sınırı 110/.test(B[1]),
      'yalnız önümüzdeki yolun radarı söylenmeli: ' + JSON.stringify(B) + ' · ' + (await A.page.textContent('#yolBilgi'))
    );
    dogrula(!A.hatalar().length, 'hata: ' + A.hatalar());
  },
  'başka yolda yalnız önümüzdeki yolun radarı söylendi, güzergah o yola geçince de'
);

await bolum(
  'bildir',
  async () => {
    // B'nin sırada bekleyen eski bildirimleri: kazanın süresi (3 saat) dolmuş, yol çalışmasınınki dolmamış
    const eski = (i, met, sa, m) => {
      const t = new Date(Date.now() - sa * 3600e3),
        [a, b] = yer(m).map(x => x.toFixed(4));
      return {
        met:
          met +
          ' · saat ' +
          t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).replace(':', '.') +
          ' · konum ' +
          a +
          ', ' +
          b,
        t: t.getTime(),
        id: '1a2b3c4d' + i + 'f'
      };
    };
    const d = await kur({
      A: { konum: yer(0) },
      B: {
        konum: yer(1000),
        profil: KISILER.surucu,
        depo: { it_bdQ: [eski(1, '💥 KAZA VAR', 4, 5000), eski(2, '🚧 YOL ÇALIŞMASI', 4, 600)] }
      }
    });
    const [A, B] = d.T;
    await yerime(A);
    await bekle(() => B.page.evaluate(() => window.yoldaBildir('Kaza var')), {
      zamanAsimi: 30000,
      aralik: 2000,
      aciklama: 'bildirim gitmedi'
    });
    await B.page.evaluate(() => window.dispatchEvent(new Event('online')));
    await bekle(async () => (await isaretSay(A)).bild === 2, { zamanAsimi: 50000, aciklama: 'bildirilen kaza ve yol çalışması görünmedi' });
    const Y = await A.page.locator('#map .isr-bild').allTextContents();
    dogrula(Y.some(x => /az önce|1 dk/.test(x)) && Y.some(x => /4 sa önce/.test(x)), 'bildirimlerin yaşı: ' + JSON.stringify(Y));
    await intikalBaslat(A);
    await konumYurut(A, { dan: yer(0), a: yer(1200), hiz: 45, adim: 500, sure: 40000 });
    const L = await bildirimler(A, /Kaza \d/);
    dogrula(L.length === 1 && /m ileride · .*bildirildi/.test(L[0]), 'bildirilen kaza bir kez söylenmeli: ' + JSON.stringify(L));
    dogrula((await bildirimler(A, /Yol çalışması \d/)).length === 1, 'yol çalışması bir kez söylenmeli');
    await A.page.locator('#map .isr-bild').first().dispatchEvent('click');
    await A.page.waitForSelector('#ovPoi.open');
    dogrula(/önce/.test(await A.page.textContent('#ovPoi')), 'bildirimin kartı: ' + (await A.page.textContent('#ovPoi')));
    await pencereKapat(A, 'ovPoi');
    // bildiren telefon, hemen yanından geçerken kendi bildirdiğini duymaz
    await konumYurut(B, { dan: yer(760), a: yer(1000), hiz: 40, adim: 500, sure: 8000 });
    dogrula(!(await bildirimler(B, /Kaza \d/)).length, 'bildiren telefona kendi bildirdiği söylendi');
    dogrula(!A.hatalar().length && !B.hatalar().length, 'hata: ' + A.hatalar() + B.hatalar());
  },
  'yolda bildirilen kaza öbür telefonun haritasında göründü ve bir kez söylendi; süresi dolan çizilmedi'
);

await bolum(
  'yol',
  async () => {
    const isaret = { radar: Array.from({ length: 14 }, (_, i) => [...yer(i * 400), 90]) };
    const d = await kur(
      { A: { konum: yer(0), isaret }, B: { konum: yer(20000), isaret, profil: KISILER.bolukKomutani, depo: { it_izle: 1 } } },
      { saat: Date.now() }
    );
    const [A, B] = d.T;
    await intikalBaslat(A);
    // aracı sür: GPS yolun bir yanına, bir öbür yanına kayık (m). Adım 2 sn'den uzun: saat, kareler tek tek çizilmeden atlar (dakikalar sürerdi)
    const git = async (a, b, kay, her) => {
      for (let m = a, n = 0; m <= b; m += 48) {
        await A.konumAyarla(...yer(m, EN, kay(n++)), { hiz: 22, yon: 90, dogruluk: 8 });
        await ilerlet(A, 2200);
        if (her) await her(m);
      }
    };
    const S = [];
    await git(
      0,
      2400,
      n => (n % 2 ? 12 : -12),
      async m => {
        const x = m > 600 && (await yoldanSapma(A));
        if (x != null && x !== false) S.push(x);
      }
    );
    const en = Math.max(...S);
    dogrula(S.length > 20 && en < 3, 'araç yoldan çıktı: en çok ' + en.toFixed(1) + ' m (' + S.length + ' ölçüm)');
    // geçilen yol da yolun üstünde (ilk noktalar: araç hızı görülmeden önce ham olabilir)
    const iz = (await A.depoOku('it_iz_G')).slice(3).map(q => Math.abs(q[0] - EN) * 111320);
    dogrula(
      iz.length > 4 && Math.max(...iz) < 2.5,
      'geçilen yol çizgisi yoldan çıktı: ' + Math.max(...iz).toFixed(1) + ' m (' + iz.length + ' nokta)'
    );
    // yayınlanan konum telefonun verdiği yer (oturtma yalnız görüntüdür)
    const o = await bekle(
      () => {
        const s = d.sunucu.satir(d.kurulum.kimlik.kanal);
        return s && satirCoz(d.kurulum, s.veri);
      },
      { aciklama: 'yayın gelmedi' }
    );
    const ham = Math.abs(o.ll[0] - EN) * 111320;
    dogrula(ham > 11 && ham < 13, 'yayınlanan konum değiştirilmemeli: ' + ham.toFixed(1) + ' m');
    // izleyen telefonda da araç yolda
    const sB = await bekle(
      async () => {
        await ilerlet(B, 2200);
        const x = await yoldanSapma(B);
        return x == null ? null : { x };
      },
      { zamanAsimi: 40000, aciklama: 'izleyen telefonda araç ya da işaretler çizilmedi' }
    );
    dogrula(sB.x < 3, 'izleyen telefonda araç yoldan ' + sB.x.toFixed(1) + ' m uzakta');
    // yakında yol yoksa (300 m kuzeyde, arazide) araç olduğu yerde çizilir
    await git(2450, 2900, () => 300);
    let arazi = 0;
    await bekle(
      async () => {
        const x = await yoldanSapma(A);
        return x === arazi || ((arazi = x), false); // harita araca kayarken ölçülmez
      },
      { aralik: 400, aciklama: 'harita durulmadı' }
    );
    dogrula(arazi > 290 && arazi < 310, 'arazide araç yola çekilmemeli: ' + arazi);
    dogrula(!A.hatalar().length && !B.hatalar().length, 'hata: ' + A.hatalar() + B.hatalar());
    console.log('  en çok sapma ' + en.toFixed(1) + ' m, izleyende ' + sB.x.toFixed(1) + ' m, iz ' + Math.max(...iz).toFixed(1) + ' m');
  },
  'GPS 12 m oynarken araç ve geçilen yol haritadaki yolun üstünde (izleyende de), yayın ham, arazide ham konum'
);

await tarayici.close();
console.log('işaret sınaması ' + (process.exitCode ? 'BAŞARISIZ' : 'tamam') + ' · ' + sonuclar.join(', '));
process.exit(process.exitCode || 0);
