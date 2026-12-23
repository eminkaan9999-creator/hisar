// sinama/akis/isaret.mjs — haritadaki işaretler (110: ışık, radar, karakol, yolda bildirilenler) ve yola oturan araç (026) (v253):
//   harita   güvenli modda, uygulamanın kendi dosyasıyla (harita-tr/isaret-….json.gz): büyük şehirde ışık, radar ve karakollar çizilir;
//            dokununca kart; uzaklaşınca ışıklar kalkar; hiçbir sunucu isteği yok
//   radar    güzergahtaki radar bir kez söylenir (uzaklık, sınır), panelde görünür; geçilince kalkar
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
  pencereKapat,
  satirCoz,
  yolParcasi,
  konumYurut,
  bekle,
  dogrula,
  mesafe,
  KISILER
} from '../dunya.mjs';
import { saatliTelefon, ilerlet, surus, cizgi } from './cekirdek-yardimci.mjs';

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
const bildirimler = (t, kalip) => t.page.evaluate(k => [...new Set(window.__bil.filter(x => new RegExp(k).test(x)))], kalip.source);
const isaretSay = t =>
  t.page.evaluate(() =>
    Object.fromEntries(['isik', 'radar', 'polis', 'bild'].map(x => [x, document.querySelectorAll('#map .isr-' + x).length]))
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
      L = [...document.querySelectorAll('#map .isr-radar')].map(yeri);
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
    dogrula(u.radar >= 1 && u.radar + u.polis <= 220, 'uzak görünüm: ' + JSON.stringify(u));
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
      /^Önünüzde 2 radar var, ilki 1,\d kilometre ileride, hız sınırı 90\.$/.test(soz[0]) &&
        soz[1] === 'Önünüzde bildirilmiş kaza yok.' &&
        /^En yakın radar \d,\d kilometre uzakta, hız sınırı 90\.$/.test(soz[2]) &&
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
