// sinama/akis/cizelge.mjs — yola çıkmadan önceki intikal çizelgesi ve raporun yeni kâğıdı (v267; 202 not-cizelge, 201 not-belge, 200 not-rapor):
//   kagit     ana ekrandaki "Çizelge": tek A4 sayfa; noktalar, ara ve toplam uzaklık, sürüş, mola, gece, araçlar, personel; sayfaya dokununca büyür,
//             tek PDF (A4) olarak paylaşılır, kâğıda tek sayfa çıkar
//   saat      kalkış bilinmiyorsa hiçbir saat uydurulmaz (boş kutu); biliniyorsa her noktanın saati, geceden sonra sabahki kalkıştan; geçmiş saat yazılmaz
//   degisen   uygulama açılır açılmaz basılsa da çıkış bulunulan yerdir; başka telefonda değişen güzergahın son hâli yazılır, çizelge açıkken
//             değişirse yenisi yerine konur; değişen yoksa sayfa durduk yere yenilenmez
//   kalkmadan "Yola çık"a basılıp araç daha kalkmadıysa (duran telefonun konumu birkaç metre oynar) ve durdurulunca yine çizelgedir
//   yolda     hareketten sonra aynı düğme raporu açar: kalan yol, varınca varış saati; adı "Tümü"nde ve ana ekranda da değişir
//   komutan   konvoy yoldayken uygulamayı açıp hemen basan komutana çizelge değil raporu açılır
//   arac      komutan satırı boş, notta hiç araç yok, konvoya katılan aracın kendi telefonu; bağımsız görevdeki araç rapora girmez
//   donus     gidişin planlanan gecesi dönüş çizelgesine geçmez; yön değişince kutunun adı da değişir
//   yolsuz    yol hesaplanamadıysa çizelgede de raporda da kuş uçuşu uzaklık ve süre yazılmaz, neden boş olduğu yazar
//   uzun      çok noktalı, çok araçlı, uzun adlı intikal birden çok sayfadır: her satır bir kez, tablo başlığı her sayfada, taşan yazı yok
//   gercek    uygulamanın gerçek haritası, yol ağı ve yer verisiyle (Balıkesir → Bursa): yoldaki hastane, akaryakıt, dinlenme yeri; gerçek harita;
//             büyütülen sayfa harita gelince yenilenir; telefonun çizim belleği dolarsa haritasız sayfa kalır, yine paylaşılır
// Sayfada yazanlar tuvale yazılanlardan okunur (yazi, x, y). Koş: node sinama/akis/cizelge.mjs [--bolum=kagit,saat]
import { createCipheriv, randomBytes } from 'node:crypto';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  kurulumUret,
  intikalBaslat,
  intikalDurdur,
  aracOlarakKatil,
  konvoydaAracBekle,
  bekle,
  dogrula,
  dokun,
  anaEkran,
  menuSec,
  pencereKapat,
  KISILER
} from '../dunya.mjs';
import { saatliTelefon, ilerlet, surus, cizgi, kayit, KISA_NOKTALAR } from './cekirdek-yardimci.mjs';

const SECILEN = (process.argv.find(x => x.startsWith('--bolum=')) || '').slice(8).split(',').filter(Boolean);
const tarayici = await tarayiciAc();
const sonuclar = [];

const nokta = (L, bicim = {}) =>
  L.map(([ad, a, b, m = 0], i) => {
    const s = L.length - 1;
    return [i ? (i === s ? 'YBN' : 'YKN-' + i) : 'YÇN', i ? (i === s ? 'YÇN' : 'YKN-' + (s - i)) : 'YBN', ad, bicim[ad] || '', a, b, m];
  });
// 0 olağan, 1 mola, 2 gece kalınacak
const YOL = nokta([
  ['Çınarlı', 39.7079, 34.4588],
  ['Akpınar', 39.6452, 34.1576, 1],
  ['Karataş', 39.574, 33.8497, 2],
  ['Yeşiltepe', 39.72, 33.35],
  ['Güneşli', 39.9004, 32.8322]
]);
const ARAC = [
  { tip: 'Transit', plaka: '000 001', kom: 'Tğm. Can Kaya', tel: '0500 000 00 01' },
  { tip: 'Kamyonet', plaka: '000 002', kom: 'Asb. Ali Demir', tel: '0500 000 00 02' },
  { tip: 'Otobüs', plaka: '000 003', kom: 'Uzm. Çvş. Mert Ak', tel: '' }
];
// oto: 2 → yeni biçimdeki not kaydı (060 nbGoc)
const NOT = ek => ({ oto: 2, nv: Date.now(), konu: '', per: { sb: '1', asb: '3', uzm: '4', er: '18' }, arac: ARAC, ...ek });
const uyu = ms => new Promise(r => setTimeout(r, ms));
/** Güzergah satırını başka bir telefon değiştirmiş gibi yazar */
const guzergahYaz = (d, pts, n) => {
  const pv = Date.now() + 1000,
    iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', Buffer.from(d.kurulum.cfg.c.k, 'base64'), iv),
    kanal = d.kurulum.kimlik.kanal + 'g',
    o = JSON.stringify({ pv, el: pv, pts, n: { ...n, nv: pv } }),
    veri = Buffer.concat([iv, c.update(o, 'utf8'), c.final(), c.getAuthTag()]).toString('base64');
  d.sunucu.tablo.konum.set(kanal, { kanal, veri, t: new Date().toISOString(), sil_h: null });
};

async function kur({ noktalar = YOL, n = NOT(), osrm } = {}) {
  const kurulum = kurulumUret({ noktalar, iletisim: n }),
    d = await dunyaKur({ kurulum });
  if (osrm) d.sunucu.dis.ayar.osrm = osrm;
  const hesap = hazirHesap(d.sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true }),
    ac = async (ad, { saat, ...sec } = {}) => {
      const t = await (saat ? saatliTelefon : telefonAc)(tarayici, d.sunucu, {
        url: d.url,
        ad,
        kurulum,
        kurulumYolu: 'yerel',
        konum: [noktalar[0][4], noktalar[0][5]],
        hesap,
        saat,
        ...sec
      });
      // 1860 piksel geniş tuvaller belge sayfalarıdır (201 belgeKur); yazılan her söz yeri ve sağ ucuyla tutulur
      await t.page.evaluate(() => {
        const P = CanvasRenderingContext2D.prototype,
          f = P.fillText;
        window.__sayfa = [];
        window.__baska = []; // sayfaya konan harita gibi başka tuvallere yazılanlar
        P.fillText = function (s, x, y, ...a) {
          const c = this.canvas;
          if (c.width === 1860) {
            if (!c.__y) {
              c.__y = [];
              window.__sayfa.push(c);
            }
            c.__y.push([String(s), Math.round(x), Math.round(y), Math.round(x + this.measureText(s).actualBoundingBoxRight)]);
          } else window.__baska.push(String(s));
          return f.call(this, s, x, y, ...a);
        };
      });
      return t;
    };
  return { ...d, kurulum, ac };
}
/** Belge penceresini açar (ana ekrandaki kutudan ya da "Tümü"nden), sayfalar ve dosya hazır olana dek bekler → önizlemedeki sayfaların yazıları */
async function belgeAc(t, { kutu = true, saatli } = {}) {
  await t.page.evaluate(() => {
    window.__sayfa = [];
    window.__baska = [];
  });
  if (kutu) {
    await anaEkran(t);
    await dokun(t, '.ev-is[data-is=rapor]');
  } else await menuSec(t, 'bRapor', { yol: 'cekmece' });
  await t.page.waitForSelector('#ovRapor.open');
  await bekle(
    async () => {
      if (saatli) await ilerlet(t, 500);
      return t.page.evaluate(() => !!document.querySelector('#raporPay:not([disabled])'));
    },
    { zamanAsimi: 60000, aralik: 150, aciklama: 'belge hazırlanmadı' }
  );
  return sayfalar(t);
}
const sayfalar = t =>
  t.page.evaluate(() => {
    // raporun arkasındaki bilgi notu sayfaları dar tuvaldedir
    const n = [...document.querySelectorAll('#raporIc .rapor-sayfa img')].filter(im => im.naturalWidth === 1860).length;
    return window.__sayfa.slice(-n).map(c => c.__y);
  });
const oku = t =>
  t.page.evaluate(() => ({
    baslik: ((document.querySelector('#ovRapor .p-baslik') || {}).textContent || '').trim(),
    sayfa: document.querySelectorAll('#raporIc .rapor-sayfa img').length,
    kutu: document.querySelector('.ev-is[data-is="rapor"] > span').textContent,
    satir: document.querySelector('#bRapor .satir-ad').textContent
  }));
/** Tablonun `kod` ile başlayan satırı: hücreler soldan sağa */
const satir = (Y, kod) => {
  const k = Y.find(p => p[0] === kod && p[1] === 74);
  return k
    ? Y.filter(p => p[2] === k[2])
        .sort((a, b) => a[1] - b[1])
        .map(p => p[0])
    : null;
};
/** Satırın altındaki küçük yazılar ("Mola", "23 Ara") */
const altinda = (Y, kod) => {
  const k = Y.find(p => p[0] === kod && p[1] === 74);
  return Y.filter(p => p[2] === k[2] + 25)
    .sort((a, b) => a[1] - b[1])
    .map(p => p[0]);
};
/** Kutudaki değer; boşsa null (elle yazılacak çizgi) */
const kutuda = (Y, ad) => {
  const k = Y.find(p => p[0] === ad && p[2] < 420),
    d = k && Y.find(p => p[1] === k[1] && p[2] === k[2] + 42);
  if (!k) throw new Error('"' + ad + '" kutusu yok: ' + Y.slice(0, 14).map(p => p[0]));
  return d ? d[0] : null;
};
/** Bilgi satırı ("Personel" …) */
const bilgide = (Y, ad) => {
  const k = Y.find(p => p[0] === ad && p[1] === 60),
    d = k && Y.find(p => p[1] === 270 && p[2] === k[2]);
  return d ? d[0] : null;
};
const sayi = s => parseFloat(String(s).replace('.', '').replace(',', '.'));
const dk = s => (/(\d+) sa/.exec(s) || [0, 0])[1] * 60 + +(/(\d+) dk/.exec(s) || [0, 0])[1];
const saatDk = s => +s.slice(0, 2) * 60 + +s.slice(3);
const hatasiz = t => {
  const h = t.hatalar().filter(x => !/reading '_fadeAnimated'/.test(x));
  dogrula(!h.length, t.ad + ' sayfa hatası: ' + h.join(' | ').slice(0, 400));
};

async function bolum(ad, is, ozet) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const bas = Date.now();
  let d = null;
  try {
    const not = await is(async s => (d = await kur(s)));
    sonuclar.push(ad);
    console.log('✓ ' + ad + ': ' + ozet + (not ? ' · ' + not : '') + ' (' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    process.exitCode = 1;
    console.log('✗ ' + ad + ': ' + e.stack);
  } finally {
    if (d) await d.kapat().catch(() => {});
    for (const b of tarayici.contexts()) await b.close().catch(() => {});
  }
}

await bolum(
  'kagit',
  async kur => {
    const d = await kur({ n: NOT({ ks: '06.30' }) }),
      t = await d.ac('kagit'),
      p = t.page;
    await anaEkran(t);
    const S = await belgeAc(t),
      Y = S[0],
      e = await oku(t);
    dogrula(e.baslik === 'İntikal çizelgesi' && e.kutu === 'Çizelge' && e.satir === 'İntikal çizelgesi', 'adlar: ' + JSON.stringify(e));
    dogrula(e.sayfa === 1 && S.length === 1, 'çizelge tek sayfa olmalı: ' + e.sayfa);
    dogrula(Y.some(q => q[0] === 'İNTİKAL ÇİZELGESİ') && Y.some(q => q[0] === 'Çınarlı → Güneşli'), 'başlık: ' + Y.slice(0, 4));
    // noktalar: kod, yer, MGRS, ara ve toplam km, sürüş, saat
    const R = ['YÇN', 'YKN-1', 'YKN-2', 'YKN-3', 'YBN'].map(k => satir(Y, k));
    dogrula(
      R.every(r => r && r.length === 7),
      'nokta satırları: ' + JSON.stringify(R)
    );
    dogrula(R.map(r => r[1]).join() === YOL.map(q => q[2]).join(), 'yerler: ' + R.map(r => r[1]));
    dogrula(
      R.every(r => /^36S [A-Z]{2} \d{4} \d{4}$/.test(r[2])),
      'MGRS: ' + R.map(r => r[2])
    );
    const ara = R.map(r => sayi(r[3] || '0')),
      top = R.map(r => sayi(r[4]));
    dogrula(
      top[0] === 0 && ara.every((a, i) => !i || (a > 5 && Math.abs(top[i] - top[i - 1] - a) < 0.001)),
      'ara uzaklıklar toplama eşit olmalı: ' + ara + ' / ' + top
    );
    const yol = kutuda(Y, 'Uzaklık');
    dogrula(Math.abs(sayi(yol) - top[4]) <= 0.5, 'kutudaki uzaklık: ' + yol + ' / ' + top[4]);
    dogrula(kutuda(Y, 'Sürüş süresi') === R[4][5] && dk(R[4][5]) > dk(R[1][5]), 'sürüş: ' + R.map(r => r[5]));
    dogrula(
      altinda(Y, 'YKN-1').join() === 'Mola' && altinda(Y, 'YKN-2').join() === 'Gece burada kalınır, kalkış 06.30',
      'mola ve gece satırları'
    );
    dogrula(bilgide(Y, 'Gece') === 'Karataş, kalkış 06.30', 'gece: ' + bilgide(Y, 'Gece'));
    dogrula(bilgide(Y, 'Konvoy komutanı') === 'Tğm. Can Kaya · 0500 000 00 01', 'komutan: ' + bilgide(Y, 'Konvoy komutanı'));
    dogrula(bilgide(Y, 'Personel') === '1 subay, 3 astsubay, 4 uzman çavuş, 18 er · toplam 26', 'personel: ' + bilgide(Y, 'Personel'));
    ARAC.forEach((a, i) => {
      const r = satir(Y, i + 1 + '.');
      dogrula(r && r.slice(1).join('|') === [a.tip, a.plaka, a.kom, a.tel].join('|'), i + 1 + '. araç: ' + JSON.stringify(r));
    });
    // sayfaya dokununca büyür; telefonun geri tuşu çizelgeye döndürür
    await dokun(t, '#raporIc .rapor-sayfa img');
    await p.waitForSelector('#fotoBak.open');
    dogrula(/^Çizelge/.test(await p.textContent('#fbBaslik')), 'büyütülen sayfanın adı: ' + (await p.textContent('#fbBaslik')));
    await p.goBack();
    await p.waitForSelector('#fotoBak:not(.open)', { state: 'attached' });
    dogrula(await p.evaluate(() => document.getElementById('ovRapor').classList.contains('open')), 'geri tuşu çizelgeyi kapatmamalı');
    // paylaşım: tek A4 PDF
    await p.evaluate(() => {
      const f = navigator.share;
      navigator.share = async v => {
        window.__dosya = v.files;
        return f.call(navigator, v);
      };
    });
    await p.click('#raporPay');
    const L = await bekle(async () => (await t.paylasilanlar()).slice(-1)[0], { aciklama: 'çizelge paylaşılmadı' });
    dogrula(
      L.baslik === 'İntikal Çizelgesi' &&
        L.dosyalar.length === 1 &&
        /^Intikal Cizelgesi [\d-]+\.pdf · application\/pdf$/.test(L.dosyalar[0]),
      'paylaşılan: ' + JSON.stringify(L)
    );
    const pdf = await p.evaluate(async () => new TextDecoder('latin1').decode(await window.__dosya[0].arrayBuffer())),
      kagit = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map(m => Math.round(+m[1]) + '×' + Math.round(+m[2]));
    dogrula(kagit.join() === '595×842', 'PDF kâğıdı A4 olmalı: ' + kagit);
    // yazdırma: kâğıda tek sayfa
    await p.evaluate(() => (window.print = () => (window.__baski = document.querySelectorAll('#raporBaski img').length)));
    await p.click('#raporYaz');
    await p.waitForFunction(() => window.__baski);
    await p.emulateMedia({ media: 'print' });
    const cikti = (await p.pdf({ format: 'A4', printBackground: true })).toString('latin1').match(/\/Type\s*\/Page[^s]/g).length;
    await p.emulateMedia({ media: 'screen' });
    await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    dogrula(cikti === 1 && (await p.evaluate(() => window.__baski)) === 1, 'kâğıda ' + cikti + ' sayfa çıktı');
    await pencereKapat(t, 'ovRapor');
    // "Tümü"nde arayan da bulur
    dogrula((await belgeAc(t, { kutu: false })).length === 1, '"Tümü"nden de açılmalı');
    hatasiz(t);
    return yol + ', ' + pdf.length.toLocaleString('tr-TR') + ' bayt PDF';
  },
  'yola çıkmadan önce tek sayfalık intikal çizelgesi açılır, büyür, paylaşılır, yazdırılır'
);

await bolum(
  'saat',
  async kur => {
    const SAAT = '2026-12-22T06:00:00+03:00',
      kodlar = ['YÇN', 'YKN-1', 'YKN-2', 'YKN-3', 'YBN'],
      cek = async (ad, ek) => {
        const d = await kur({ n: NOT(ek) }),
          t = await d.ac(ad, { saat: SAAT }),
          [Y] = await belgeAc(t, { saatli: true });
        hatasiz(t);
        const r = {
          cikis: kutuda(Y, 'Çıkış'),
          varis: kutuda(Y, 'Varış (tahmini)'),
          saat: kodlar.map(k => satir(Y, k)[6]),
          sure: kodlar.map(k => dk(satir(Y, k)[5])),
          alt: kodlar.map(k => altinda(Y, k).join('|')),
          Y
        };
        await d.kapat();
        return r;
      };
    // kalkış da sabahki kalkış da bilinmiyor: hiçbir saat yok, kutular elle yazılacak
    const a = await cek('bilinmiyor', {});
    dogrula(
      a.cikis === null && a.varis === null && a.saat.join('') === '',
      'bilinmeyen saat yazıldı: ' + JSON.stringify([a.cikis, a.varis, a.saat])
    );
    dogrula(a.alt[2] === 'Gece burada kalınır', 'gece satırı: ' + a.alt[2]);
    // yalnız sabahki kalkış biliniyor: geceden sonrakiler yazılır, varış günü bilinmez
    const b = await cek('sabah', { ks: '06.30' });
    dogrula(
      b.cikis === null && b.varis === null && b.saat.slice(0, 3).join('') === '',
      'gece öncesi saatler: ' + JSON.stringify([b.cikis, b.varis, b.saat])
    );
    const fark = (S, i, bas, r) => Math.abs(saatDk(S[i]) - bas - r) <= 1;
    dogrula(
      fark(b.saat, 3, 390, b.sure[3] - b.sure[2]) && fark(b.saat, 4, 390, b.sure[4] - b.sure[2]),
      'geceden sonraki saatler 06.30’dan sayılmalı: ' + b.saat + ' / ' + b.sure
    );
    // kalkış biliniyor: bütün saatler, ertesi günün tarihi saatin altında
    const c = await cek('bilinen', { ks: '06.30', tG: '220800 C ARA 26' });
    dogrula(c.cikis === '22 Ara 08.00' && c.saat[0] === '08.00', 'çıkış: ' + c.cikis + ' / ' + c.saat[0]);
    dogrula(fark(c.saat, 1, 480, c.sure[1]) && fark(c.saat, 2, 480, c.sure[2]), 'ilk günün saatleri: ' + c.saat + ' / ' + c.sure);
    dogrula(c.varis === '23 Ara ' + c.saat[4] && c.saat[4] === b.saat[4], 'varış: ' + c.varis + ' / ' + c.saat[4]);
    dogrula(c.alt[3] === '23 Ara' && !/Ara/.test(c.alt[4] + c.alt[1]), 'günün tarihi yalnız değiştiği satırda: ' + JSON.stringify(c.alt));
    dogrula(
      c.Y.some(q => /· 22 Aralık 2026$/.test(q[0])),
      'başlıkta tarih yok'
    );
    // duraktaki molanın süresi bilinmez: saatlere eklenmediği altta yazar
    dogrula(
      [a, c].map(z => z.Y.some(q => /· Saatlere mola süresi eklenmedi$/.test(q[0]))).join() === 'false,true',
      'mola süresi notu yalnız saat yazılınca olmalı'
    );
    // geçmiş tarih (önceki intikalden kalan) yazılmaz
    const g = await cek('gecmis', { tG: '210800 C ARA 26' });
    dogrula(g.cikis === null && g.saat.join('') === '', 'geçmiş kalkış yazıldı: ' + g.cikis + ' ' + g.saat);
    return c.saat.join(' ');
  },
  'kalkış saati uydurulmaz; biliniyorsa her noktanın saati yazar'
);

await bolum(
  'degisen',
  async kur => {
    const SU = Date.now() - 3600e3,
      n = NOT({ iid: SU, nv: SU }),
      d = await kur({ n }),
      // telefon çıkıştan 1 km ötede: çıkış oraya gelir (392)
      t = await d.ac('degisen', { konum: [39.7158, 34.4642] }),
      p = t.page,
      yerler = Y =>
        Y.filter(q => q[1] === 74 && /^Y[ÇKB]N/.test(q[0]))
          .map(q => satir(Y, q[0])[1])
          .join('-'),
      resim = () => p.evaluate(() => [...document.querySelectorAll('#raporIc img')].map(im => im.src).join()),
      arka = g =>
        p.evaluate(g => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
          document.dispatchEvent(new Event('visibilitychange'));
        }, g);
    let [Y] = await belgeAc(t);
    dogrula(satir(Y, 'YÇN')[2] === '36S XJ 2550 9723', 'çıkış bulunulan yer olmalı: ' + satir(Y, 'YÇN'));
    dogrula(yerler(Y) === 'Çınarlı-Akpınar-Karataş-Yeşiltepe-Güneşli', 'ilk çizelge: ' + yerler(Y));
    // değişen yok: aynı sayfa durur
    const ilk = await resim();
    await uyu(6000); // açılışın kendi okumaları da bu sırada biter
    dogrula((await resim()) === ilk, 'çizelge durduk yere yenilendi');
    await pencereKapat(t, 'ovRapor');
    // boşta duran telefon güzergahı kendiliğinden yeniden okumaz: çizelge açılırken okunur
    const Q = YOL.slice(0, 4).concat(
      nokta([
        ['', 0, 0],
        ['Kuyubaşı', 39.8, 33.1],
        ['Taşköprü', 39.95, 32.8]
      ]).slice(1)
    );
    Q[4][0] = 'YKN-4';
    guzergahYaz(d, Q, n);
    [Y] = await belgeAc(t);
    dogrula(yerler(Y) === 'Çınarlı-Akpınar-Karataş-Yeşiltepe-Kuyubaşı-Taşköprü', 'başka telefonda değişen güzergah: ' + yerler(Y));
    // çizelge açıkken başka uygulamaya geçildi; dönünce güzergah yine değişmiş
    await arka(true);
    guzergahYaz(d, [Q[0], Q[1], Q[5]], n);
    await uyu(500);
    await arka(false);
    await p.waitForFunction(() => /çizelge yenileniyor/.test(document.getElementById('toast').textContent), null, { timeout: 15000 });
    await bekle(async () => yerler((await sayfalar(t))[0] || []) === 'Çınarlı-Akpınar-Taşköprü', {
      zamanAsimi: 20000,
      aciklama: 'açık çizelge yenilenmeli'
    });
    await p.waitForSelector('#raporPay:not([disabled])', { timeout: 30000 });
    const e = await oku(t);
    dogrula(e.baslik === 'İntikal çizelgesi' && e.sayfa === 1, 'yenilenen çizelge: ' + JSON.stringify(e));
    hatasiz(t);
  },
  'eski güzergah basılmaz: başka telefonda değişen güzergahın son hâli yazar, çizelge açıkken değişirse yenisi yerine konur'
);

await bolum(
  'kalkmadan',
  async kur => {
    const d = await kur({ noktalar: KISA_NOKTALAR, n: NOT({ tG: '221000 C ARA 26' }) }),
      t = await d.ac('kalkmadan', { saat: '2026-12-22T08:00:00+03:00' }),
      bak = async (ne, kutu) => {
        const [Y] = await belgeAc(t, { kutu, saatli: true }),
          e = await oku(t);
        dogrula(
          e.baslik === 'İntikal çizelgesi' && e.satir === 'İntikal çizelgesi' && kutuda(Y, 'Çıkış') === '22 Ara 10.00',
          ne + ' çizelge açılmalı: ' + JSON.stringify(e)
        );
        await pencereKapat(t, 'ovRapor');
      };
    await anaEkran(t);
    await intikalBaslat(t);
    for (const [a, b] of [
      [2, 3],
      [-3, -4],
      [1, -9],
      [2, -5],
      [-1, 2]
    ]) {
      await t.konumAyarla(KISA_NOKTALAR[0][4] + a / 1e5, KISA_NOKTALAR[0][5] + b / 1e5, { hiz: 0, dogruluk: 8 });
      await ilerlet(t, 10000);
    }
    const k = await kayit(t);
    dogrula(
      k.takip && k.s.p > 0 && !k.s.g.length,
      'takip açık, araç kalkmamış, konum oynamış olmalı: ' + JSON.stringify([k.takip, k.s.p, k.s.g])
    );
    await bak('araç kalkmadan', false);
    await intikalDurdur(t);
    await ilerlet(t, 2000);
    await bak('kalkmadan durdurulunca', true);
    dogrula((await oku(t)).kutu === 'Çizelge', 'kutunun adı: ' + (await oku(t)).kutu);
    hatasiz(t);
  },
  '"Yola çık"a basılıp araç kalkmadıysa yine çizelge açılır'
);

await bolum(
  'yolda',
  async kur => {
    const d = await kur({ noktalar: KISA_NOKTALAR }),
      C = cizgi(KISA_NOKTALAR),
      t = await d.ac('yolda', { saat: '2026-12-22T08:00:00+03:00' }),
      rapor = kutu => belgeAc(t, { kutu, saatli: true });
    await belgeAc(t, { saatli: true });
    dogrula((await oku(t)).kutu === 'Çizelge', 'yola çıkmadan önce kutunun adı: ' + (await oku(t)).kutu);
    await pencereKapat(t, 'ovRapor');
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: 6000 });
    let [Y] = await rapor(false);
    let e = await oku(t);
    dogrula(e.baslik === 'İntikal raporu' && e.satir === 'İntikal raporu', 'hareketten sonraki adlar: ' + JSON.stringify(e));
    dogrula(
      Y.some(q => q[0] === 'İNTİKAL RAPORU') && Y.some(q => q[0] === 'Kocapınar → Tepeören') && kutuda(Y, 'Gidilen yol') === '6 km',
      'yoldaki rapor: ' + Y.slice(0, 14).map(q => q[0])
    );
    dogrula(
      kutuda(Y, 'Kalkış') === '08.00' && kutuda(Y, 'Kalan yol') === '6 km',
      'kutular: ' + [kutuda(Y, 'Kalkış'), kutuda(Y, 'Kalan yol')]
    );
    dogrula(/^Devam ediyor \(rapor saati 08\.\d\d\)$/.test(bilgide(Y, 'Durum')), 'durum: ' + bilgide(Y, 'Durum'));
    let S = ['YÇN', 'YKN-1', 'YKN-2', 'YBN'].map(k => satir(Y, k));
    dogrula(
      S[0][3] === '08.00' &&
        /^08\.0\d$/.test(S[1][3]) &&
        S[2][3] === '—' &&
        S[3][3] === '—' &&
        S.map(r => r[2]).join() === '0,0,4,0,8,0,12,0',
      'geçişler: ' + JSON.stringify(S)
    );
    await pencereKapat(t, 'ovRapor');
    await surus(t, C, { dan: 6000, a: C.top });
    await bekle(async () => ((await kayit(t)).s.e || []).some(x => x.t === 'var'), { aciklama: 'varış yazılmadı' });
    // biten intikalde ana ekrana dönülür: kutu artık "Rapor"dur
    await bekle(
      async () => {
        await ilerlet(t, 2000);
        return t.page.evaluate(() => document.body.classList.contains('ev') && document.body.classList.contains('arsiv'));
      },
      { zamanAsimi: 60000, aciklama: 'varıştan sonra ana ekrana dönülmedi' }
    );
    [Y] = await rapor(true);
    e = await oku(t);
    dogrula(e.kutu === 'Rapor' && e.sayfa >= 2, 'biten intikalin raporunda bilgi notu da olmalı: ' + JSON.stringify(e));
    S = ['YÇN', 'YBN'].map(k => satir(Y, k));
    dogrula(
      /^08\.\d\d$/.test(kutuda(Y, 'Varış')) && S[1][3] === kutuda(Y, 'Varış') && bilgide(Y, 'Durum') === null,
      'varış: ' + kutuda(Y, 'Varış') + ' / ' + S[1] + ' / ' + bilgide(Y, 'Durum')
    );
    hatasiz(t);
    return 'varış ' + S[1][3];
  },
  'hareketten sonra aynı düğme intikal raporunu açar'
);

await bolum(
  'komutan',
  async kur => {
    const DK = 60000,
      su = Date.now(),
      n = NOT({ iid: su - 300 * DK, nv: su - 300 * DK }),
      d = await kur({ n }),
      A = await d.ac('yuruten', {
        konum: [YOL[1][4], YOL[1][5]],
        depo: {
          it_takip: 1,
          it_basT: su - 70 * DK,
          it_s_G: {
            p: 28000,
            g: [0, 1],
            e: [
              { k: 0, t: 'gec', ts: su - 60 * DK },
              { k: 1, t: 'gec', ts: su - 12 * DK }
            ],
            it: []
          }
        }
      });
    await d.sunucu.bekle(() => d.sunucu.satir(d.kanal, ''), { zamanAsimi: 20000, aciklama: 'yürüten yayın yapmadı' });
    const K = await d.ac('komutan', {
        hesap: hazirHesap(d.sunucu, d.kurulum, { profil: KISILER.bolukKomutani }),
        konum: null,
        depo: { it_izle: null }
      }),
      [Y] = await belgeAc(K),
      e = await oku(K);
    dogrula(e.baslik === 'İntikal raporu' && e.kutu === 'Rapor', 'yoldaki konvoyun komutanına raporu açılmalı: ' + JSON.stringify(e));
    dogrula(
      /^\d\d\.\d\d$/.test(kutuda(Y, 'Kalkış')) && /^\d\d\.\d\d$/.test(satir(Y, 'YKN-1')[3]),
      'kalkış ve geçiş saati: ' + kutuda(Y, 'Kalkış') + ' / ' + satir(Y, 'YKN-1')
    );
    hatasiz(A);
    hatasiz(K);
  },
  'konvoy yoldayken uygulamayı açan komutana raporu açılır'
);

await bolum(
  'arac',
  async kur => {
    const N = [YOL[0], YOL[1], nokta([YOL[0], YOL[4]].map(q => [q[2], q[4], q[5]]))[1]],
      bos = { tip: '', plaka: '', kom: '', tel: '' },
      yanda = [YOL[0][4] + 0.0002, YOL[0][5]],
      katil = async (d, t, tur) => {
        await aracOlarakKatil(t, { plaka: '000 009', tip: 'Transit', komutan: 'Asb. Ece Kurt', tel: '0500 000 00 09', tur });
      },
      araclar = Y => ['1.', '2.', '3.'].map(k => satir(Y, k)).filter(Boolean),
      KATILAN = ['Transit', '000 009', 'Asb. Ece Kurt', '0500 000 00 09'].join();
    await Promise.all([
      // konvoy komutanının satırı boş bırakılmış: ikinci aracınki komutan yazılmaz, boş satır basılmaz
      (async () => {
        const d = await kur({ noktalar: N, n: NOT({ arac: [bos, ARAC[1]] }) }),
          t = await d.ac('boş satır'),
          [Y] = await belgeAc(t),
          L = araclar(Y);
        dogrula(bilgide(Y, 'Konvoy komutanı') === null, 'komutan yazılmamışken: ' + bilgide(Y, 'Konvoy komutanı'));
        dogrula(
          L.length === 1 && L[0].slice(1).join() === [ARAC[1].tip, ARAC[1].plaka, ARAC[1].kom, ARAC[1].tel].join(),
          'araçlar: ' + L.join(' | ')
        );
        hatasiz(t);
        await d.kapat();
      })(),
      // notta araç yok, konvoya bir araç katılmış: o araç konvoy komutanının sayılmaz
      (async () => {
        const d = await kur({ noktalar: N, n: NOT({ arac: [] }) }),
          A = await d.ac('kuran'),
          B = await d.ac('katılan', { hesap: hazirHesap(d.sunucu, d.kurulum, { profil: KISILER.surucu }), konum: yanda });
        await katil(d, B);
        await konvoydaAracBekle(A, '000 009');
        const [Y] = await belgeAc(A),
          L = araclar(Y);
        dogrula(bilgide(Y, 'Konvoy komutanı') === null, 'katılan araç konvoy komutanı yazıldı: ' + bilgide(Y, 'Konvoy komutanı'));
        dogrula(L.length === 1 && L[0].slice(1).join() === KATILAN, 'katılan araç: ' + L.join(' | '));
        hatasiz(A);
        await d.kapat();
      })(),
      // katılan aracın kendi telefonu: listede kendisi de vardır, sayfa durduk yere yenilenmez
      (async () => {
        const d = await kur({ noktalar: N, n: NOT({ arac: [ARAC[0]] }) }),
          B = await d.ac('aracın telefonu', { hesap: hazirHesap(d.sunucu, d.kurulum, { profil: KISILER.surucu }), konum: yanda });
        await katil(d, B);
        const [Y] = await belgeAc(B, { kutu: false }),
          L = araclar(Y),
          resim = () => B.page.evaluate(() => document.querySelector('#raporIc img').src);
        dogrula(L.length === 2 && L[0][2] === ARAC[0].plaka && L[1].slice(1).join() === KATILAN, 'araçlar: ' + L.join(' | '));
        const ilk = await resim();
        await uyu(5000);
        dogrula((await resim()) === ilk, 'aracın telefonunda çizelge durduk yere yenilendi');
        hatasiz(B);
        await d.kapat();
      })(),
      // biten intikal: bağımsız görevdeki araç konvoyda değildir, raporun tablosuna da haritasına da yazılmaz
      (async () => {
        const d = await kur({ noktalar: N, n: NOT({ arac: [] }) }),
          son = Date.now(),
          A = await d.ac('biten', {
            konum: [N[2][4], N[2][5]],
            depo: {
              it_yon: 'G',
              it_s_G: {
                p: 1e7,
                g: [0, 1, 2],
                e: [0, 1, 2].map(k => ({ k, t: k === 2 ? 'var' : 'gec', ts: son - (5 - k) * 3600e3 })),
                it: []
              }
            }
          }),
          B = await d.ac('görevdeki', {
            hesap: hazirHesap(d.sunucu, d.kurulum, { profil: KISILER.surucu }),
            konum: [N[1][4], N[1][5]]
          });
        await katil(d, B, 'bagimsiz');
        await konvoydaAracBekle(A, '000 009');
        const S = await belgeAc(A);
        dogrula((await oku(A)).baslik === 'İntikal raporu', 'biten intikalde rapor açılmalı');
        dogrula(
          !S.flat().some(q => q[0].includes('000 009')) && !(await A.page.evaluate(() => window.__baska.some(x => x.includes('000 009')))),
          'bağımsız görevdeki araç rapora ya da haritasına yazıldı'
        );
        hatasiz(A);
        await d.kapat();
      })()
    ]);
  },
  'araçlar: boş komutan satırı, konvoya katılan araç, aracın kendi telefonu, bağımsız görevdeki araç'
);

await bolum(
  'donus',
  async kur => {
    const s = x => new Date(x + '+03:00').getTime(),
      kz = s('2026-12-21T10:00:00'),
      gece = [
        { k: 0, t: 'gec', ts: s('2026-12-22T08:00:00') },
        { k: 1, t: 'gec', ts: s('2026-12-22T09:00:00') },
        { k: 2, t: 'gec', ts: s('2026-12-22T10:00:00') },
        { k: 2, t: 'mx', ts: s('2026-12-22T10:00:00'), bit: s('2026-12-23T06:30:00'), kon: 1, ll: [YOL[2][4], YOL[2][5]] },
        { k: 3, t: 'gec', ts: s('2026-12-23T07:30:00') },
        { k: 4, t: 'var', ts: s('2026-12-23T08:30:00') }
      ],
      son = YOL[4],
      d = await kur({ n: NOT({ ks: '06.30', kz, iid: kz, tD: '241000 C ARA 26' }) }),
      ac = it_yon =>
        d.ac('dönüş ' + it_yon, {
          saat: '2026-12-24T07:00:00+03:00',
          konum: [son[4], son[5]],
          depo: { it_yon, it_ycn: { k: 'sec', p: [son[4], son[5]] }, it_s_G: { p: 1e7, g: [0, 1, 2, 3, 4], e: gece, it: [] } }
        }),
      t = await ac('G');
    await anaEkran(t);
    dogrula((await oku(t)).kutu === 'Rapor', 'biten gidişte kutunun adı: ' + (await oku(t)).kutu);
    await menuSec(t, 'bYonDegis', { yol: 'cekmece' });
    await bekle(
      async () => {
        await ilerlet(t, 500);
        const e = await oku(t);
        return e.kutu === 'Çizelge' && e.satir === 'İntikal çizelgesi';
      },
      { aciklama: 'dönüş seçilince kutunun adı "Çizelge" olmalı' }
    );
    hatasiz(t);
    // gidişi bitirip dönüşte açılan telefon
    const D = await ac('D'),
      [Y] = await belgeAc(D, { saatli: true }),
      R = ['YÇN', 'YKN-1', 'YKN-2', 'YKN-3', 'YBN'].map(k => satir(Y, k));
    dogrula(Y.some(q => q[0] === 'Güneşli → Çınarlı') && R[0][6] === '10.00', 'dönüş çizelgesi: ' + JSON.stringify(R));
    // gece gidişte geçirildi: dönüşte Karataş yalnız bir noktadır (mola da değil), saatler çıkıştan sayılır
    dogrula(
      bilgide(Y, 'Gece') === null && altinda(Y, 'YKN-2').join() === '' && altinda(Y, 'YKN-3').join() === 'Mola',
      'gidişin gecesi dönüşe yazıldı: ' + [bilgide(Y, 'Gece'), altinda(Y, 'YKN-2'), altinda(Y, 'YKN-3')].join(' | ')
    );
    dogrula(Math.abs(saatDk(R[4][6]) - 600 - dk(R[4][5])) <= 1, 'varış saati çıkıştan sayılmalı: ' + R[4]);
    hatasiz(D);
    return 'varış ' + R[4][6];
  },
  'gidişin gecesi dönüş çizelgesine geçmez; yön değişince kutunun adı da değişir'
);

await bolum(
  'yolsuz',
  async kur => {
    const d = await kur({ osrm: 'kes' }),
      t = await d.ac('yolsuz'),
      [Y] = await belgeAc(t),
      R = ['YÇN', 'YKN-1', 'YBN'].map(k => satir(Y, k));
    dogrula(
      Y.some(q => q[0] === 'Yol hesaplanamadı: uzaklık ve süreler yazılmadı.'),
      'neden boş olduğu yazmıyor'
    );
    dogrula(kutuda(Y, 'Uzaklık') === null && kutuda(Y, 'Sürüş süresi') === null, 'kuş uçuşu uzaklık yazıldı');
    dogrula(
      R.every(r => /^36S /.test(r[2]) && r.slice(3).join('') === ''),
      'noktaların uzaklığı: ' + JSON.stringify(R)
    );
    hatasiz(t);
    await d.kapat();
    // yoldaki intikalin raporu da böyledir
    const d2 = await kur({ osrm: 'kes' }),
      once = dk => Date.now() - dk * 60000,
      t2 = await d2.ac('yolsuz rapor', {
        konum: [YOL[1][4], YOL[1][5]],
        depo: { it_yon: 'G', it_s_G: { p: 28000, g: [0, 1], e: [0, 1].map(k => ({ k, t: 'gec', ts: once(60 - k * 40) })), it: [] } }
      }),
      [Z] = await belgeAc(t2),
      Q = ['YÇN', 'YKN-1', 'YBN'].map(k => satir(Z, k));
    dogrula((await oku(t2)).baslik === 'İntikal raporu', 'yoldaki intikalde rapor açılmalı');
    dogrula(
      Z.some(q => q[0] === 'Yol hesaplanamadı: noktaların uzaklığı yazılmadı.') &&
        Q.every(r => r[2] === '') &&
        kutuda(Z, 'Kalan yol') === '–',
      'raporda kuş uçuşu uzaklık: ' + JSON.stringify(Q) + ' / ' + kutuda(Z, 'Kalan yol')
    );
    dogrula(/^\d\d\.\d\d$/.test(Q[0][3]) && /^\d\d\.\d\d$/.test(Q[1][3]), 'geçiş saatleri yazmalı: ' + JSON.stringify(Q));
    hatasiz(t2);
  },
  'yol hesaplanamadıysa çizelgede de raporda da kuş uçuşu uzaklık ve süre yazılmaz'
);

await bolum(
  'uzun',
  async kur => {
    const ADLAR = ['Çınarlı', 'Akpınar', 'Karataş', 'Yeşiltepe', 'Kocapınar', 'Dereköy', 'Ilıca', 'Tepeören', 'Kuyubaşı', 'Taşköprü'],
      noktalar = nokta(
        Array.from({ length: 26 }, (_, i) => [
          { 0: 'Kızılcaören Eğitim ve Araştırma Hastanesi Ek Binası', 25: 'Yeşiltepe Dinlenme Tesisi ve Akaryakıt İstasyonu' }[i] ||
            ADLAR[i % 10] + (i > 9 ? ' ' + (i + 1) : ''),
          39.7 - (i % 3) * 0.03,
          34.5 - i * 0.07
        ])
      ),
      arac = Array.from({ length: 16 }, (_, i) => ({
        tip: 'Kamyon',
        plaka: '000 1' + String(i).padStart(2, '0'),
        kom: 'Asb. Ali Demir',
        tel: ''
      })),
      d = await kur({ noktalar, n: NOT({ arac }) }),
      t = await d.ac('uzun'),
      S = await belgeAc(t),
      hepsi = S.flat();
    dogrula(S.length >= 2 && S.length <= 3, 'sayfa sayısı: ' + S.length);
    for (const q of noktalar) {
      const n = hepsi.filter(x => x[0] === q[0] && x[1] === 74).length;
      dogrula(n === 1, q[0] + ' ' + n + ' kez yazıldı');
    }
    arac.forEach(a => dogrula(hepsi.filter(x => x[0] === a.plaka).length === 1, a.plaka + ' bir kez yazmalı'));
    // satır taşmaz: her yazı kâğıdın içinde; bölünen tablonun başlığı yeni sayfada da yazar
    dogrula(
      hepsi.every(x => x[1] >= 0 && x[3] <= 1190 && x[2] <= 1754),
      'kâğıttan taşan yazı: ' + JSON.stringify(hepsi.filter(x => x[3] > 1190 || x[2] > 1754))
    );
    S.forEach((Y, i) => {
      const kod = Y.some(x => x[1] === 74 && /^Y[ÇKB]N/.test(x[0]));
      dogrula(!kod || Y.some(x => x[0] === 'Toplam km'), i + 1 + '. sayfada tablo başlığı yok');
      dogrula(
        Y.some(x => x[0] === 'Sayfa ' + (i + 1) + '/' + S.length),
        i + 1 + '. sayfada sayfa numarası yok'
      );
    });
    hatasiz(t);
    return S.length + ' sayfa';
  },
  '26 noktalı, 16 araçlı intikal: satırların hepsi bir kez, sayfa numaralı'
);

await bolum(
  'gercek',
  async kur => {
    const noktalar = nokta([
        ['Balıkesir', 39.6484, 27.8826],
        ['Susurluk', 39.9136, 28.1577],
        ['Karacabey', 40.2137, 28.3611, 1],
        ['Bursa', 40.1885, 29.061]
      ]),
      d = await kur({ noktalar }),
      t = await d.ac('gercek', { guvenliMod: true, vektorHarita: true, yer: 'gercek' }),
      p = t.page,
      renkSay = sec =>
        p.evaluate(async sec => {
          const im = document.querySelector(sec),
            c = document.createElement('canvas');
          await im.decode();
          c.width = 1860;
          c.height = 2632; // 1860×2631 belgenin kendi tuvalidir
          const g = c.getContext('2d');
          g.drawImage(im, 0, 0, 1860, 2631);
          const D = g.getImageData(100, 2100, 1660, 380).data,
            R = new Set();
          for (let i = 0; i < D.length; i += 16) R.add((D[i] << 16) | (D[i + 1] << 8) | D[i + 2]);
          return R.size;
        }, sec);
    // ilk çizim haritasızdır; haritalı çizim, sayfa büyütülene dek bekletilir. __dolu: ilk çizimden sonra tuval açılamaz (çizim belleği doldu)
    await p.evaluate(() => {
      const P = HTMLCanvasElement.prototype,
        b = P.toBlob,
        g = P.getContext;
      window.__bekleyen = [];
      window.__n = 0;
      P.toBlob = function (...a) {
        const is = () => b.apply(this, a);
        if (this.width === 1860 && window.__n++ && window.__bekleyen) window.__bekleyen.push(is);
        else is();
      };
      P.getContext = function (a, ...z) {
        return window.__dolu && window.__n && a === '2d' && this.height === 2631 ? null : g.call(this, a, ...z);
      };
    });
    await anaEkran(t);
    await dokun(t, '.ev-is[data-is=rapor]');
    await p.waitForSelector('#raporIc .rapor-sayfa img', { timeout: 60000 });
    await dokun(t, '#raporIc .rapor-sayfa img');
    await p.waitForSelector('#fotoBak.open');
    const once = await p.evaluate(() => document.getElementById('fbImg').src);
    await p.evaluate(() => {
      const L = window.__bekleyen;
      window.__bekleyen = null;
      L.forEach(f => f());
    });
    await p.waitForSelector('#raporPay:not([disabled])', { state: 'attached', timeout: 60000 });
    const buyuk = await p.evaluate(() => [document.getElementById('fbImg').src, document.querySelector('#raporIc img').src]);
    dogrula(buyuk[0] !== once && buyuk[0] === buyuk[1], 'büyütülen sayfa harita gelince yenilenmeli');
    dogrula((await renkSay('#fbImg')) > 3000, 'büyütülen sayfada harita yok');
    await p.goBack();
    await p.waitForSelector('#fotoBak:not(.open)', { state: 'attached' });
    const S = await sayfalar(t),
      Y = S[0];
    dogrula(S.length === 1, 'tek sayfa olmalı: ' + S.length);
    dogrula(/^D230 · .*D565.* O-5/.test(bilgide(Y, 'İzlenecek yol') || ''), 'izlenecek yol: ' + bilgide(Y, 'İzlenecek yol'));
    const km = sayi(kutuda(Y, 'Uzaklık'));
    dogrula(km > 145 && km < 170, 'uzaklık: ' + km);
    // yoldaki yerler: üç başlık, her birinde gidiş sırasıyla en az üç yer; hepsi yolun içinde
    const yerler = ['Hastane', 'Akaryakıt', 'Dinlenme yeri'].map(ad => {
      const k = Y.find(q => q[0] === ad),
        L = k ? Y.filter(q => q[1] === k[1] && q[2] > k[2] && q[2] < k[2] + 40 + 6 * 31) : [],
        sag = k ? Math.min(...Y.filter(q => q[0] === 'km' && q[2] === k[2] && q[1] > k[1]).map(q => q[1])) : 0;
      return { ad, L: L.map(q => [q[0], +(Y.find(z => z[1] === sag && z[2] === q[2]) || [NaN])[0]]).filter(q => !isNaN(q[1])) };
    });
    for (const y of yerler)
      dogrula(
        y.L.length >= 3 && y.L.every((q, i) => q[0].length > 1 && q[1] <= km && (!i || q[1] >= y.L[i - 1][1])),
        y.ad + ': ' + JSON.stringify(y.L)
      );
    dogrula(/hastane/i.test(yerler[0].L[0][0]), 'hastane adı: ' + yerler[0].L[0][0]);
    // altta gerçek harita: kabartmalı haritada binlerce renk vardır, düz zeminde birkaç yüz
    const renk = await renkSay('#raporIc img');
    dogrula(renk > 3000, 'altta gerçek harita olmalı: ' + renk + ' renk');
    await pencereKapat(t, 'ovRapor');
    await p.evaluate(() => {
      window.__n = 0;
      window.__dolu = 1;
    });
    const dolu = await belgeAc(t);
    dogrula(
      (await oku(t)).sayfa === 1 && satir(dolu[0], 'YBN') && !(await p.evaluate(() => document.getElementById('raporYaz').disabled)),
      'çizim belleği dolunca haritasız sayfa kalmalı, düğmeler açılmalı'
    );
    hatasiz(t);
    return km + ' km, ' + renk + ' renk';
  },
  'gerçek harita, yol ve yer verisiyle'
);

await tarayici.close();
console.log((process.exitCode ? '✗ ' : '✓ ') + 'cizelge: ' + sonuclar.length + ' bölüm geçti: ' + sonuclar.join(', '));
