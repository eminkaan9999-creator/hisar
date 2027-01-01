// sinama/akis/cikis.mjs — çıkış noktası (YÇN) bulunulan yerdir (v247; 392 cikis-noktasi, 050 noktaYeri, 300 benimKonum):
//   yakin     hazır güzergahın çıkışına 1,8 km uzakta "Yola çık": sorulmadan YÇN bulunulan yere taşınır, öbür telefona ulaşır,
//             hareket YÇN'den yazılır
//   kisla     yol servisi çıkışı ≈700 m ötedeki yola oturtur: iğne yine noktanın kendisinde
//   varis     varış noktasında "Yola çık": dönüş yönü açılır, YÇN bulunulan yer
//   uzak      güzergahın ortasında, 5 km'den uzakta: sorulur. "Hayır" plandaki çıkışı korur; "Evet" YÇN'yi taşır, arkada kalan nokta çıkar
//   gec       araç güzergahta giderken basılan "Yola çık": çıkış değişmez, geçiş saati yazılır
//   yarim     dün yarım kalmış intikalin üstüne "Yola çık": sorulur; "Yeni intikal" ilerlemeyi siler, YÇN bulunulan yer olur;
//             "Öncekini sürdür" ilerlemeyi ve çıkışı korur
//   konumsuz  konumsuz başlayan intikalde ilk iyi konumda YÇN taşınır
//   devral    başka telefon yürütüyorsa çıkışa dokunulmaz; güzergahı düzenleyemeyen kullanıcıda da
//   not       bilgi notunda "YÇN burası olsun"; görselde haritanın kaynağı ve yabancı yazılı karo yok
//   duzen     "Güzergahı düzenle" → "YÇN bulunduğum yer olsun"; yeni planda "Bulunduğum yerden başla"
//   guncel    uygulama açılır açılmaz "Yola çık": sunucudaki yeni güzergah (başka telefonda taşınmış çıkış) önce alınır; yola çıktıktan
//             sonra gelirse de YÇN yine bulunulan yer olur
//   eski      telefonun saatler önceki konumu hızlı konvoyda çıkış sayılmaz
//   oto       yola çıkmadan, düğmeye basmadan (v249): telefon yerinde duruyorken YÇN oraya gelir, harita yerinden oynamaz; telefon 5 km
//             içinde başka yere giderse not açılınca yine gelir, ilk yerine dönünce adı ve açıklaması da döner
//   otosoru   çıkış uzaktaysa bir kez sorulur; "Hayır" denince notta ve "Yola çık"ta yeniden sorulmaz, "Evet" YÇN'yi taşır
//   donusoto  varış noktasındayken (yola çıkmadan): dönüş yönü bir kez sorularak açılır, YÇN bulunulan yer; yön elle değiştirilince sorulmaz
//   dokunma   kurucu olmayan telefon, bilerek seçilen çıkış, başka telefonun koyduğu çıkış, yeni duran araç ve biten intikal: dokunulmaz
//             (başka telefonun intikali 12 saatten eskiyse yeniden bulunulan yer)
//   durdu     "Yola çık" denip yola çıkılmadan durduruldu (kayıtsız eski sürümde de): başka yerde açılınca YÇN yine telefonla gelir
//   ince      yola çıkmadan: kaba konumla konan ya da 35 m yanda kalmış YÇN kesin konumda tam yerine oturur; elle konan iğne oynamaz
//   kaba      "Yola çık"ta ilk konum kabaysa kesin konum gelince YÇN düzelir; araç kalktıktan sonra düzelmez
// Koş: node sinama/akis/cikis.mjs [--bolum=yakin,not]
import { createCipheriv, randomBytes } from 'node:crypto';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  anaEkran,
  menuSec,
  intikalBaslat,
  intikalDurdur,
  konumYurut,
  satirCoz,
  bekle,
  dogrula,
  mesafe,
  KISILER,
  MENU,
  yerSec,
  hizliYollar
} from '../dunya.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const SECILEN = (arg('bolum') || '').split(',').filter(Boolean);
const tarayici = await tarayiciAc();
const sonuclar = [];
const kopya = o => JSON.parse(JSON.stringify(o));
const uyu = ms => new Promise(r => setTimeout(r, ms));
const yer = p => [+p[4], +p[5]];
// sunucuya başka telefonun yazdığı satır (ek: 'g' güzergah, '' konvoyun yayını)
const satirYaz = (d, ek, o, t = Date.now()) => {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', Buffer.from(d.kurulum.cfg.c.k, 'base64'), iv),
    kanal = d.kurulum.kimlik.kanal + ek,
    veri = Buffer.concat([iv, c.update(JSON.stringify(o), 'utf8'), c.final(), c.getAuthTag()]).toString('base64');
  d.sunucu.tablo.konum.set(kanal, { kanal, veri, t: new Date(t).toISOString(), sil_h: null });
};
const guzergahYaz = (d, pts) => {
  const n0 = d.kurulum.cfg.n || {},
    pv = Date.now() + 1000;
  satirYaz(d, 'g', { pv, pts, n: { ...n0, iid: n0.iid || 0, nv: pv } });
  return pv;
};
const nokta = async (t, i = 0) => {
  const P = (await t.depoOku('it_cfg')).p;
  return P.at(i);
};
const sapma = async (t, ll, i = 0) => Math.round(mesafe(ll, yer(await nokta(t, i))));

/** Yeni dünya (her bölüm kendi güzergahıyla): kurucunun telefonu verilen yerde, haritanın GPS kipi konumu almış */
async function kur({ konum, profil = KISILER.kurucu, kurucu = true, osrm, depo, yetkili } = {}) {
  const dunya = await dunyaKur();
  if (osrm) dunya.sunucu.dis.ayar.osrm = osrm;
  const ac = (ad, sec = {}) =>
    telefonAc(tarayici, dunya.sunucu, {
      url: dunya.url,
      ad,
      kurulum: dunya.kurulum,
      kurulumYolu: 'yerel',
      konum: sec.konum === undefined ? konum : sec.konum,
      depo: sec.depo || depo || {},
      hesap: hazirHesap(dunya.sunucu, dunya.kurulum, {
        profil: sec.profil || profil,
        kurucu: sec.kurucu == null ? kurucu : sec.kurucu,
        yetkili: sec.yetkili == null ? !!yetkili : sec.yetkili
      })
    });
  return { ...dunya, ac, P: dunya.kurulum.cfg.p };
}
/** Haritanın GPS kipinin konumu almasını bekler */
const gpsBekle = t => t.page.waitForSelector('.hrt-gps:not(.hrt-eski)', { state: 'attached' });
/** Bildirimleri toplar (kısa süreli olanlar kaçmasın) */
const bildirimler = t =>
  t.page.evaluate(() => {
    if (window.__bil) return;
    window.__bil = [];
    new MutationObserver(() => window.__bil.push(document.getElementById('toast').textContent)).observe(document.getElementById('toast'), {
      childList: true,
      characterData: true,
      subtree: true
    });
  });
const bildirimBekle = (t, kalip) =>
  bekle(() => t.page.evaluate(k => (window.__bil || []).find(m => new RegExp(k).test(m)) || null, kalip.source), {
    aciklama: t.ad + ': bildirim gelmedi: ' + kalip
  });
/** YÇN iğnesi ile bulunulan yerin (mavi nokta ya da araç) ekrandaki uzaklığı (px) */
const pinFarki = t =>
  t.page.evaluate(() => {
    const orta = s => {
      const e = document.querySelector(s),
        k = e && e.closest('.leaflet-marker-icon');
      if (!k) return null;
      const r = k.getBoundingClientRect();
      return [r.left, r.top];
    };
    const y = [...document.querySelectorAll('.isaret.mk')].find(e => /YÇN/.test(e.textContent));
    const a = y && y.closest('.leaflet-marker-icon').getBoundingClientRect(),
      b = orta('.hrt-gps') || orta('#map .leaflet-marker-icon .dn') || orta('#map .hrt-arac');
    return a && b ? Math.hypot(a.left - b[0], a.top - b[1]) : null;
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
  'yakin',
  async () => {
    const d = await kur({}),
      BEN = [yer(d.P[0])[0] - 0.0162, yer(d.P[0])[1] + 0.004]; // ≈1,8 km güneyde
    const A = await d.ac('A', { konum: BEN }),
      B = await d.ac('B', { konum: null, profil: KISILER.surucu, kurucu: false });
    await anaEkran(A);
    await gpsBekle(A);
    await bildirimler(A);
    dogrula((await sapma(A, BEN)) > 1700, 'başta YÇN plandaki yerde olmalı');
    await intikalBaslat(A);
    await bildirimBekle(A, /YÇN bulunduğunuz yer yapıldı/);
    dogrula((await sapma(A, BEN)) < 5, 'YÇN bulunulan yere taşınmadı: ' + (await sapma(A, BEN)) + ' m');
    const p0 = await nokta(A);
    dogrula(p0[0] === 'YÇN' && p0[2] && !/^Konum/.test(p0[2]), 'YÇN adı: ' + JSON.stringify(p0));
    dogrula((await A.depoOku('it_cfg')).p.length === d.P.length, 'ara noktalar değişmemeli');
    dogrula(!(await A.page.$('#ovOnay.open')), 'yakında soru sorulmamalı');
    // sunucuya ve öbür telefona ulaşır
    await bekle(
      () => {
        const s = d.sunucu.satir(d.kurulum.kimlik.kanal, 'g'),
          o = s && satirCoz(d.kurulum, s.veri);
        return o && mesafe(BEN, yer(o.pts[0])) < 5;
      },
      { aciklama: 'yeni çıkış sunucuya gitmedi' }
    );
    await B.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await bekle(async () => (await sapma(B, BEN)) < 5, { aciklama: 'öbür telefon yeni çıkışı almadı', zamanAsimi: 40000 });
    // hareket: YÇN geçişi yazılır (yanlış çıkış nedeniyle "geçildi" yazılıp taşıma bozulmaz)
    const y = await konumYurut(A, {
      dan: BEN,
      a: yer(d.P[1]),
      hiz: 60,
      adim: 700,
      sure: 60000,
      kadar: async () => ((await A.depoOku('it_s_G')) || { g: [] }).g.includes(0)
    });
    dogrula(y.kosul, 'YÇN geçişi yazılmadı');
    const e = (await A.depoOku('it_s_G')).e.filter(x => x.k === 0);
    dogrula(e.length === 1 && !e[0].yk, 'YÇN geçiş saati ölçülmüş olmalı: ' + JSON.stringify(e));
    await intikalDurdur(A);
    await A.context.close();
    await B.context.close();
  },
  '1,8 km ötede "Yola çık" → YÇN bulunulan yer, öbür telefona gider, hareket yazılır'
);

await bolum(
  'guncel',
  async () => {
    // gec: güzergah satırı ancak yola çıkıldıktan sonra okunabilir (zayıf çekim)
    for (const gec of [false, true]) {
      const d = await kur({}),
        BEN = yer(d.P[0]),
        pts = kopya(d.P);
      pts[0][4] = +(BEN[0] - 0.018).toFixed(5); // başka telefon çıkışı ≈2 km öteye taşımış
      pts[0][2] = 'Başka Kışla';
      const pv = guzergahYaz(d, pts);
      const A = await d.ac('A', { konum: BEN }),
        okuma = /\/intikal\/api\/konum\?select=veri&kanal=eq\.[0-9a-f]{24}g$/,
        kes = r => r.abort();
      if (gec) await A.page.route(okuma, kes);
      await bildirimler(A);
      await intikalBaslat(A); // güzergahın açılıştaki okuması (3 sn) beklenmez
      if (gec) {
        await A.page.unroute(okuma, kes);
        await A.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await bildirimBekle(A, /yeni hâli yüklendi/);
        await A.konumAyarla(BEN[0], BEN[1], { hiz: 0 });
      }
      await bekle(async () => (await sapma(A, BEN)) < 5, {
        aciklama:
          (gec ? 'yola çıktıktan sonra' : 'yola çıkarken') +
          ' gelen güzergahta YÇN bulunulan yere alınmadı: ' +
          JSON.stringify(await nokta(A))
      });
      const C = await A.depoOku('it_cfg'),
        takip = await A.depoOku('it_takip');
      dogrula(takip === 1 && C.pv >= pv, 'yeni güzergahla yolda olmalı: ' + JSON.stringify({ takip, pv: C.pv, yeni: pv }));
      await intikalDurdur(A);
      await A.context.close();
    }
  },
  'açılır açılmaz "Yola çık": sunucudaki yeni güzergah alınır, YÇN bulunulan yer; yolda gelen güzergahta da'
);

// yol servisi: başlangıcı en yakın yola (≈700 m kuzeye) oturtur
const osrmKisla = url => {
  const m = /\/route\/v1\/[a-z]+\/([^/?]+)/.exec(url.pathname);
  const N = decodeURIComponent(m[1])
    .split(';')
    .map(x => x.split(',').map(Number))
    .map(([lon, lat]) => [lat, lon]);
  const a = [N[0][0] + 0.0063, N[0][1]],
    b = N[N.length - 1],
    g = [];
  for (let k = 0; k <= 40; k++) g.push([a[1] + ((b[1] - a[1]) * k) / 40, a[0] + ((b[0] - a[0]) * k) / 40 + (k % 2 ? 0.0008 : 0)]);
  let u = 0;
  for (let k = 1; k < g.length; k++) u += mesafe([g[k - 1][1], g[k - 1][0]], [g[k][1], g[k][0]]);
  const yol = {
    distance: u,
    duration: u / 18,
    geometry: { type: 'LineString', coordinates: g },
    legs: [{ steps: [], distance: u, duration: u / 18 }]
  };
  return { durum: 200, tur: 'application/json', govde: JSON.stringify({ code: 'Ok', routes: [yol] }) };
};
await bolum(
  'kisla',
  async () => {
    const d = await kur({ osrm: osrmKisla });
    const A = await d.ac('A', { konum: yer(d.P[0]) });
    await anaEkran(A);
    await gpsBekle(A);
    await A.page.waitForFunction(() => /karayolu güzergahı/.test(document.getElementById('rInfo').textContent), null, { timeout: 30000 });
    await bekle(async () => (await pinFarki(A)) != null, { aciklama: 'YÇN iğnesi ya da mavi nokta yok' });
    const f = await pinFarki(A);
    dogrula(f < 3, 'YÇN iğnesi noktanın kendisinde değil: ' + f + ' px');
    await A.context.close();
  },
  'yol 700 m ötede başlasa da YÇN iğnesi noktanın kendisinde'
);

await bolum(
  'varis',
  async () => {
    const d = await kur({}),
      SON = yer(d.P.at(-1)),
      BEN = [SON[0] + 0.004, SON[1] - 0.003]; // varışın ≈500 m yanında
    const A = await d.ac('A', { konum: BEN });
    await anaEkran(A);
    await gpsBekle(A);
    await bildirimler(A);
    await intikalBaslat(A);
    await bildirimBekle(A, /Dönüş yönü açıldı/);
    dogrula((await A.depoOku('it_yon')) === 'D', 'dönüş yönü açılmadı');
    await bekle(async () => (await sapma(A, BEN, -1)) < 5, { aciklama: 'dönüşün çıkışı bulunulan yere taşınmadı' });
    dogrula((await sapma(A, yer(d.P[0]))) < 5, 'dönüşün varışı değişmemeli');
    dogrula((await nokta(A, -1))[1] === 'YÇN', 'dönüşte son nokta YÇN olmalı');
    await A.context.close();
  },
  'varış noktasında "Yola çık" → dönüş yönü, YÇN bulunulan yer'
);

await bolum(
  'uzak',
  async () => {
    const d = await kur({}),
      a = yer(d.P[1]),
      b = yer(d.P[2]),
      BEN = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; // YKN-1 ile YKN-2 arasında, duruyor
    const A = await d.ac('A', { konum: BEN });
    await anaEkran(A);
    await gpsBekle(A);
    await A.page.click('#anaYol');
    await A.page.waitForSelector('#ovOnay.open');
    const m = await A.page.textContent('#ovOnay .sheet');
    dogrula(/Buradan mı çıkıyorsunuz/.test(m) && /arkada kalan 1 nokta/.test(m) && /Çınarlı/.test(m), 'soru metni: ' + m);
    await A.page.click('#onH');
    await A.page.waitForFunction(() => localStorage.getItem('it_takip') === '1');
    dogrula((await sapma(A, yer(d.P[0]))) < 5, '"Hayır" plandaki çıkışı korumalı');
    await intikalDurdur(A);
    await A.page.evaluate(() => {
      ['it_s_G', 'it_iz_G', 'it_son_G'].forEach(k => localStorage.removeItem(k));
    });
    await A.yenile();
    await anaEkran(A);
    await gpsBekle(A);
    await A.page.click('#anaYol');
    await A.page.waitForSelector('#ovOnay.open');
    await A.page.click('#onE');
    await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: '"Evet" YÇN\'yi taşımadı' });
    const P = (await A.depoOku('it_cfg')).p;
    dogrula(
      P.length === d.P.length - 1 && P[1][2] === d.P[2][2],
      'arkada kalan nokta çıkmalı: ' + P.map(x => x[0] + ' ' + x[2]).join(' → ')
    );
    dogrula(P[0][0] === 'YÇN' && P[1][0] === 'YKN-1' && P.at(-1)[0] === 'YBN', 'kodlar yenilenmeli: ' + P.map(x => x[0]).join());
    await A.page.waitForFunction(() => localStorage.getItem('it_takip') === '1');
    await A.context.close();
  },
  '5 km\'den uzakta bir kez sorulur; "Hayır" ve "Evet"'
);

await bolum(
  'gec',
  async () => {
    const d = await kur({}),
      a = yer(d.P[0]),
      b = yer(d.P[1]),
      o = 0.3, // çıkıştan ≈8 km sonra, güzergahın üstünde
      BEN = [a[0] + (b[0] - a[0]) * o, a[1] + (b[1] - a[1]) * o];
    const A = await d.ac('A', { konum: BEN });
    await anaEkran(A);
    await gpsBekle(A);
    const yuru = konumYurut(A, { dan: BEN, a: b, hiz: 22, adim: 500, sure: 22000 });
    await A.page.waitForFunction(() => +document.getElementById('nhV').textContent > 40, null, { timeout: 15000 });
    await A.page.click('#anaYol');
    await A.page.waitForFunction(() => localStorage.getItem('it_takip') === '1');
    dogrula(!(await A.page.$('#ovOnay.open')), 'giderken soru sorulmamalı');
    await bekle(async () => ((await A.depoOku('it_s_G')) || { g: [] }).g.includes(0), { aciklama: 'geçilen YÇN yazılmadı' });
    await yuru;
    dogrula((await sapma(A, a)) < 5, 'geç basılan "Yola çık"ta plandaki çıkış kalmalı');
    await A.context.close();
    // uygulama giderken açılıp hemen basılırsa: doğrulanmış hız daha 0'dır, telefonun bildirdiği hıza bakılır
    const YAKIN = [a[0] + (b[0] - a[0]) * 0.1, a[1] + (b[1] - a[1]) * 0.1]; // çıkıştan ≈2,7 km sonra
    const d2 = await kur({}),
      H = await d2.ac('H', { konum: YAKIN });
    await anaEkran(H);
    const yuru2 = konumYurut(H, { dan: YAKIN, a: b, hiz: 22, adim: 400, sure: 6000 });
    await gpsBekle(H);
    await uyu(900);
    dogrula(+(await H.page.textContent('#nhV')) < 4, 'bu denemede doğrulanmış hız daha 0 olmalı');
    await H.page.click('#anaYol');
    await H.page.waitForFunction(() => localStorage.getItem('it_takip') === '1');
    await yuru2;
    dogrula((await sapma(H, a)) < 5, 'giderken açılıp hemen basılınca YÇN yola taşınmamalı: ' + (await sapma(H, a)) + ' m');
    await H.context.close();
  },
  'yolda giderken basılınca çıkış değişmez, YÇN geçişi yazılır'
);

await bolum(
  'yarim',
  async () => {
    const dun = Date.now() - 26 * 3600e3;
    for (const yeni of [true, false]) {
      const d = await kur({}),
        BEN = [yer(d.P[0])[0] - 0.0162, yer(d.P[0])[1]];
      const A = await d.ac('A' + (yeni ? 1 : 2), {
        konum: BEN,
        depo: {
          it_basT: dun,
          it_sonFix: { ll: yer(d.P[1]), t: dun + 3600e3, sp: 0 },
          it_s_G: { p: 20000, g: [0], e: [{ k: 0, t: 'gec', ts: dun }], it: [], sil: [] }
        }
      });
      await anaEkran(A);
      await gpsBekle(A);
      // dünkü intikal ana ekrandan kalkmıştır (155): "Yola çık"ın ilk seçeneğidir (v266)
      await A.page.click('#anaYol');
      await A.page.click('#ovYolaCik.open [data-satir="eski"]');
      await A.page.waitForSelector('#ovOnay.open');
      dogrula(/Önceki intikal yarım kalmış/.test(await A.page.textContent('#onT')), 'yarım kalan intikal sorulmadı');
      await A.page.click(yeni ? '#onE' : '#onH');
      await A.page.waitForFunction(() => localStorage.getItem('it_takip') === '1');
      if (yeni) {
        dogrula((await sapma(A, BEN)) < 5, 'yeni intikalde YÇN bulunulan yer olmalı');
        dogrula(!((await A.depoOku('it_s_G')) || { g: [] }).g.length, 'önceki ilerleme silinmeliydi');
      } else {
        dogrula((await sapma(A, yer(d.P[0]))) < 5, 'sürdürülen intikalin çıkışı değişmemeli');
        dogrula(((await A.depoOku('it_s_G')) || { g: [] }).g.includes(0), 'sürdürülen intikalin ilerlemesi korunmalı');
      }
      await A.context.close();
    }
  },
  'dünkü yarım intikal sessizce sürdürülmez: yeni ya da devam sorulur'
);

await bolum(
  'konumsuz',
  async () => {
    const d = await kur({}),
      BEN = [yer(d.P[0])[0] - 0.009, yer(d.P[0])[1]]; // ≈1 km
    const A = await d.ac('A', { konum: null });
    await anaEkran(A);
    await A.page.click('#anaYol');
    await A.page.waitForFunction(() => /Konum alınıyor/.test(document.querySelector('#anaYol span').textContent));
    await A.page.click('#anaYol'); // ikinci dokunuş ikinci intikal başlatmaz, durdurmaz
    await A.page.waitForFunction(() => localStorage.getItem('it_takip') === '1', null, { timeout: 15000 });
    dogrula((await sapma(A, yer(d.P[0]))) < 5, 'konum yokken plandaki çıkışla başlanır');
    await A.konumAyarla(BEN[0], BEN[1], { hiz: 0 });
    await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: 'ilk iyi konumda YÇN taşınmadı' });
    dogrula((await nokta(A))[2] === d.P[0][2], '1,5 km içinde ad korunmalı');
    dogrula(!((await A.depoOku('it_s_G')) || { g: [] }).g.length, 'taşınırken geçiş yazılmamalı');
    await A.context.close();
  },
  'konumsuz başlangıçta ilk iyi konumda YÇN taşınır'
);

await bolum(
  'devral',
  async () => {
    const d = await kur({}),
      P0 = yer(d.P[0]),
      BEN = [P0[0] - 0.0162, P0[1]];
    // Y yürütüyor (hareketi yazılmamış, çıkışta bekliyor); A başka yerden devralır: çıkış değişmez
    const Y = await d.ac('Y', { konum: P0, profil: KISILER.astsubay || KISILER.surucu, kurucu: false, yetkili: true });
    await anaEkran(Y);
    await gpsBekle(Y);
    await intikalBaslat(Y);
    await bekle(() => d.sunucu.satir(d.kurulum.kimlik.kanal, ''), { aciklama: 'yayın yok' });
    const A = await d.ac('A', { konum: BEN, depo: { it_izleBirak: 1 } });
    await anaEkran(A);
    await uyu(1500);
    if (await A.page.locator('#bIzle.on').count()) {
      await A.page.click('#anaYol'); // komutan telefonu kendiliğinden izlemeye başladıysa bırakılır
      await A.page.waitForSelector('#bIzle:not(.on)', { state: 'attached' });
    }
    await gpsBekle(A);
    // önce "Vazgeç": yürütenin takibi sürer; sonra "Bu telefona al" (v248)
    await A.page.click('#anaYol');
    await A.page.waitForSelector('#ovOnay.open');
    dogrula(/başka telefon yürütüyor/.test(await A.page.textContent('#onT')), 'yürüyen konvoy sorulmadan alınmamalı');
    await A.page.click('#onH');
    await uyu(1200);
    dogrula((await A.depoOku('it_takip')) !== 1 && (await Y.depoOku('it_takip')) === 1, '"Vazgeç"ten sonra yürüten telefon sürmeli');
    await intikalBaslat(A);
    dogrula(/yürütüyor/.test(A.sonDevral || ''), 'ikinci basışta da sorulmalı');
    await uyu(1500);
    dogrula((await sapma(A, P0)) < 5, 'devralınan intikalin çıkışı değişmemeli');
    await A.context.close();
    await Y.context.close();
    // güzergahı düzenleyemeyen kullanıcı: çıkış değişmez
    const d2 = await kur({});
    d2.kurulum.cfg.x = 1;
    // ayar sunucudan gelir: yalnız telefona yazılırsa ilk yanıt onu siler
    const ayar = { v: 1, gor: { bDuzenle: 'yetkili' } };
    d2.sunucu.ayarYaz(d2.kurulum.kimlik.kanal, ayar);
    const S = await d2.ac('S', { konum: BEN, profil: KISILER.surucu, kurucu: false, depo: { it_ayar: ayar } });
    await anaEkran(S);
    await gpsBekle(S);
    dogrula(await S.page.evaluate(() => document.getElementById('bDuzenle').hidden), '"Güzergahı düzenle" sürücüde gizli olmalı');
    await intikalBaslat(S);
    await uyu(1200);
    dogrula((await sapma(S, P0)) < 5, 'düzenleme yetkisi olmayan telefon çıkışı değiştirmemeli');
    await S.context.close();
  },
  'başka telefon yürütürken ve yetkisiz kullanıcıda çıkışa dokunulmaz'
);

await bolum(
  'not',
  async () => {
    const d = await kur({ depo: { it_altlik: 'uydu' } }),
      BEN = [yer(d.P[0])[0] - 0.0162, yer(d.P[0])[1] + 0.004];
    const A = await d.ac('A', { konum: BEN });
    const p = A.page;
    await anaEkran(A);
    await gpsBekle(A);
    // görsele yazılan bütün yazılar ve istenen karolar
    await p.evaluate(() => {
      window.__yazi = [];
      for (const k of ['fillText', 'strokeText']) {
        const as = CanvasRenderingContext2D.prototype[k];
        CanvasRenderingContext2D.prototype[k] = function (t, ...x) {
          window.__yazi.push(String(t));
          return as.call(this, t, ...x);
        };
      }
    });
    const istek = [];
    p.on('request', r => istek.push(r.url()));
    await p.click('#bNot');
    await p.waitForSelector('#ovNot.open');
    // çıkış uzakta: not açılınca bir kez sorulur; "Hayır" denince öneri notun üstünde kalır
    await p.waitForSelector('#ovOnay.open');
    dogrula(/Buradan mı çıkıyorsunuz/.test(await p.textContent('#onT')), 'not açılınca çıkış sorulmadı');
    await p.click('#onH');
    await p.waitForSelector('#notYcn:not([hidden])');
    dogrula(
      /1[.,]8 km uzakta \(Çınarlı\)/.test(await p.textContent('#notYcnYazi')),
      'öneri metni: ' + (await p.textContent('#notYcnYazi'))
    );
    const ilk = await p.evaluate(() => document.getElementById('notImg').src);
    await p.click('#notYcnB');
    await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: "nottaki düğme YÇN'yi taşımadı" });
    await p.waitForSelector('#notYcn', { state: 'hidden' });
    await p.waitForFunction(s => document.getElementById('notImg').src && document.getElementById('notImg').src !== s, ilk, {
      timeout: 30000
    });
    await uyu(2500);
    const Y = await p.evaluate(() => window.__yazi);
    dogrula(Y.some(t => /YÇN/.test(t)) && Y.some(t => /HİSAR İNTİKAL/.test(t)), 'görsel çizilmedi');
    const kaynak = Y.filter(t => /©|esri|openstreetmap|openmaptiles|openfreemap|katkıcı/i.test(t));
    dogrula(!kaynak.length, 'görselde haritanın kaynağı yazıyor: ' + kaynak.join(' | '));
    dogrula(
      istek.some(u => /World_Imagery/.test(u)),
      'uydu karosu istenmedi'
    );
    dogrula(
      Y.some(t => ['Kırıkkale', 'Kırşehir', 'Ankara', 'Yozgat'].includes(t)),
      'uydu görselinde il adları (Türkçe) yazmalı: ' + [...new Set(Y)].slice(0, 60).join(', ')
    );
    // yola çıkınca öneri çıkmaz
    await anaEkran(A);
    await intikalBaslat(A);
    await p.click('#bNot');
    await p.waitForSelector('#ovNot.open');
    dogrula(await p.isHidden('#notYcn'), 'takip sürerken öneri çıkmamalı');
    await A.context.close();
  },
  'nottaki "YÇN burası olsun"; görselde kaynak yok, adlar Türkçe'
);

await bolum(
  'duzen',
  async () => {
    const d = await kur({}),
      BEN = [yer(d.P[0])[0] - 0.0162, yer(d.P[0])[1] + 0.004];
    const A = await d.ac('A', { konum: BEN });
    const p = A.page;
    await anaEkran(A);
    await menuSec(A, MENU.guzergah);
    await p.waitForSelector('#ovDz.open');
    await p.click('#dzBasB');
    await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: 'düzenleyicideki "YÇN bulunduğum yer olsun" çalışmadı' });
    dogrula((await A.depoOku('it_cfg')).p.length === d.P.length, 'nokta sayısı değişmemeli');
    await p.waitForFunction(() => !document.querySelector('#ovDz.open'));
    // yeni plan: bulunulan yer ilk nokta olur
    await menuSec(A, MENU.guzergah);
    await p.waitForSelector('#ovDz.open');
    await p.click('#dzPlanB');
    await p.waitForSelector('#ovPlan.open [data-is="plYeniB"]');
    await p.click('#ovPlan [data-is="plYeniB"]');
    await p.waitForSelector('#ovPlan [data-is="plBurada"]');
    await p.click('#ovPlan [data-is="plBurada"]');
    await p.waitForSelector('#plNok .gzr-satir');
    dogrula(/YÇN/.test(await p.textContent('#plNok .gzr-satir')), 'planın ilk noktası YÇN olmalı');
    await A.context.close();
  },
  'düzenleyicide ve yeni planda bulunulan yer YÇN olur'
);

await bolum(
  'eski',
  async () => {
    const d = await kur({}),
      ESKI = [yer(d.P[0])[0] + 0.4, yer(d.P[0])[1] + 0.3],
      BEN = [yer(d.P[0])[0] - 0.05, yer(d.P[0])[1] + 0.05];
    // telefon ilk yanıtta 2 saat önceki konumu (çok "doğru" görünen) verir, birazdan gerçeğini
    const A = await d.ac('A', { konum: null });
    const p = A.page;
    await anaEkran(A);
    await A.konumAyarla(ESKI[0], ESKI[1], { dogruluk: 5, yas: 2 * 3600e3 });
    await p.evaluate(() => document.getElementById('bHizli').click());
    await yerSec(A, 'Yeşiltepe');
    await uyu(1200);
    dogrula(/Konumunuz alınıyor/.test(await p.textContent('#ytOzet')), 'eski konum çıkış sayıldı: ' + (await p.textContent('#ytOzet')));
    await A.konumAyarla(BEN[0], BEN[1], { dogruluk: 12 });
    await hizliYollar(A);
    const istek = d.sunucu.istekBul({ telefon: 'A', tur: 'dis', ad: 'router.project-osrm.org' }).at(-1).yol;
    dogrula(istek.includes(BEN[1].toFixed(5) + ',' + BEN[0].toFixed(5) + ';'), 'yol bulunulan yerden istenmeli: ' + istek);
    await A.context.close();
  },
  'saatler önceki konum hızlı konvoyda çıkış sayılmaz'
);

// ---- Yola çıkmadan, düğmeye basmadan (v249) ----
/** Telefon sure ms boyunca ll'de durur (saniyede bir konum) */
const dur = async (t, ll, sure) => {
  for (const son = Date.now() + sure; Date.now() < son;) {
    await t.konumAyarla(ll[0], ll[1], { hiz: 0, dogruluk: 9 });
    await uyu(900);
  }
};
const sunucuCikisi = d => {
  const s = d.sunucu.satir(d.kurulum.kimlik.kanal, 'g'),
    o = s && satirCoz(d.kurulum, s.veri);
  return o ? yer(o.pts[0]) : null;
};
const soruVar = t => t.page.evaluate(() => !!document.querySelector('#ovOnay.open'));
await bolum(
  'oto',
  async () => {
    const d = await kur({}),
      P0 = yer(d.P[0]),
      BEN = [P0[0] - 0.0108, P0[1]], // ≈1,2 km
      OTE = [BEN[0] - 0.0234, BEN[1]]; // oradan ≈2,6 km
    d.P[0][3] = '1. Bölük';
    const A = await d.ac('A', { konum: BEN }),
      p = A.page;
    await anaEkran(A);
    await gpsBekle(A);
    const goruntu = () =>
      p.evaluate(() => {
        const e = document.querySelector('.hrt-gps').closest('.leaflet-marker-icon').getBoundingClientRect();
        return [...haritaMerkez().map(x => +x.toFixed(4)), Math.round(e.left), Math.round(e.top)].join();
      });
    await p.evaluate(ll => navOrtala(ll, 16), BEN);
    await uyu(1500);
    const once = await goruntu();
    await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: 'YÇN kendiliğinden bulunulan yere gelmedi', zamanAsimi: 15000 });
    dogrula(!(await soruVar(A)), '1,2 km için soru sorulmamalı');
    dogrula(
      (await nokta(A))[2] === d.P[0][2] && (await nokta(A))[3] === '1. Bölük',
      'ad ve açıklama korunmalı: ' + JSON.stringify(await nokta(A))
    );
    dogrula((await A.depoOku('it_cfg')).p.length === d.P.length, 'ara noktalar değişmemeli');
    await bekle(() => mesafe(BEN, sunucuCikisi(d) || P0) < 5, { aciklama: 'yeni çıkış sunucuya gitmedi' });
    await uyu(1500);
    dogrula((await goruntu()) === once, 'harita yerinden oynadı: ' + once + ' → ' + (await goruntu()));
    dogrula((await pinFarki(A)) < 14, 'YÇN iğnesi mavi noktanın üstünde değil: ' + (await pinFarki(A)) + ' px');
    // uygulama kapalıyken 2,6 km öteye gidildi: not açılınca YÇN sorulmadan orada, adı oranın adı
    await A.konumAyarla(OTE[0], OTE[1], { hiz: 0, dogruluk: 9 });
    await A.yenile();
    await anaEkran(A);
    await gpsBekle(A);
    await p.click('#bNot');
    await p.waitForSelector('#ovNot.open');
    await bekle(async () => (await sapma(A, OTE)) < 5, { aciklama: 'not açılınca YÇN gelmedi' });
    dogrula(!(await soruVar(A)), 'telefonla gelen YÇN için soru sorulmamalı');
    dogrula(!(await nokta(A))[3], 'eski yerin açıklaması kalmamalı');
    // ilk yerine döndü: adı ve açıklaması da döner
    await A.konumAyarla(BEN[0], BEN[1], { hiz: 0, dogruluk: 9 });
    await A.yenile();
    await anaEkran(A);
    await gpsBekle(A);
    await p.click('#bNot');
    await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: 'dönünce YÇN geri gelmedi' });
    dogrula((await nokta(A))[2] === d.P[0][2] && (await nokta(A))[3] === '1. Bölük', 'ilk ad dönmedi: ' + JSON.stringify(await nokta(A)));
    await A.context.close();
  },
  'düğmeye basmadan YÇN telefonun olduğu yere gelir; harita oynamaz, adı korunur'
);

await bolum(
  'otosoru',
  async () => {
    const d = await kur({}),
      P0 = yer(d.P[0]),
      BEN = [P0[0] - 0.108, P0[1]]; // ≈12 km
    const A = await d.ac('A', { konum: null }),
      p = A.page;
    await anaEkran(A);
    await A.konumAyarla(BEN[0], BEN[1], { dogruluk: 90, hiz: 0 });
    await p.waitForSelector('#ovOnay.open', { timeout: 20000 });
    dogrula(/Buradan mı çıkıyorsunuz/.test(await p.textContent('#onT')), 'soru: ' + (await p.textContent('#onT')));
    await p.click('#onH');
    await uyu(500);
    dogrula((await sapma(A, P0)) < 5, '"Hayır" plandaki çıkışı korumalı');
    await p.click('#bNot');
    await p.waitForSelector('#ovNot.open');
    await p.waitForSelector('#notYcn:not([hidden])');
    await uyu(1200);
    dogrula(!(await soruVar(A)), 'notta yeniden sorulmamalı');
    await anaEkran(A);
    await p.click('#anaYol');
    await p.waitForFunction(() => localStorage.getItem('it_takip') === '1', null, { timeout: 15000 });
    dogrula(!(await soruVar(A)) && (await sapma(A, P0)) < 5, 'az önce "Hayır" dendi: "Yola çık"ta yeniden sorulmamalı');
    await A.konumAyarla(BEN[0], BEN[1], { dogruluk: 8, hiz: 0 });
    await uyu(1500);
    dogrula(!(await soruVar(A)) && (await sapma(A, P0)) < 5, 'yolda kesin konum gelince yeniden sorulmamalı');
    await A.context.close();
    // "Evet": YÇN burası
    const d2 = await kur({}),
      E = await d2.ac('E', { konum: BEN });
    await anaEkran(E);
    await E.page.waitForSelector('#ovOnay.open', { timeout: 20000 });
    await E.page.click('#onE');
    await bekle(async () => (await sapma(E, BEN)) < 5, { aciklama: '"Evet" YÇN\'yi taşımadı' });
    dogrula(!/km uzakta/.test(await E.page.textContent('#panel')), 'panelde eski uzaklık kaldı');
    await E.context.close();
  },
  'çıkış uzaktaysa bir kez sorulur'
);

await bolum(
  'donusoto',
  async () => {
    const kurB = async (ad, depo) => {
      const d = await kur({}),
        P0 = yer(d.P[0]),
        PB = yer(d.P.at(-1)),
        BEN = [PB[0] + 0.0108, PB[1]]; // varıştan ≈1,2 km
      const t = await d.ac(ad, { konum: BEN, depo: depo ? depo(P0) : {} });
      await anaEkran(t);
      return { d, P0, PB, BEN, t };
    };
    const evet = async () => {
      const { d, P0, BEN, t } = await kurB('E');
      await t.page.waitForSelector('#ovOnay.open', { timeout: 20000 });
      // 500 m'den uzakta "varış noktasındasınız" denmez, uzaklık yazılır (v259)
      const s = await t.page.textContent('#ovOnay');
      dogrula(/Varış noktasına \(Güneşli\) 1,2 km uzaktasınız\./.test(s), 'soru: ' + s);
      await t.page.click('#onE');
      await bekle(async () => (await sapma(t, BEN, -1)) < 5, { aciklama: '"Evet" YÇN\'yi buraya almadı' });
      dogrula((await t.depoOku('it_yon')) === 'D', 'dönüş yönü açılmadı');
      dogrula((await sapma(t, P0)) < 5, 'gidişin çıkışı değişmemeli');
      dogrula((await nokta(t, -1))[2] === d.P.at(-1)[2], '1,5 km içinde ad korunmalı');
      dogrula(!/km uzakta/.test(await t.page.textContent('#panel')), 'panelde eski uzaklık kaldı');
      await t.context.close();
    };
    const hayir = async () => {
      const { P0, PB, t } = await kurB('H');
      await t.page.waitForSelector('#ovOnay.open', { timeout: 20000 });
      await t.page.click('#onH');
      await uyu(500);
      await t.page.click('#anaYol');
      await t.page.waitForFunction(() => localStorage.getItem('it_takip') === '1', null, { timeout: 15000 });
      dogrula(!(await soruVar(t)), 'az önce "Hayır" dendi: yeniden sorulmamalı');
      dogrula((await t.depoOku('it_yon')) !== 'D', '"Hayır" denince yön değişmemeli');
      dogrula((await sapma(t, P0)) < 5 && (await sapma(t, PB, -1)) < 5, '"Hayır" güzergahı korumalı');
      await t.context.close();
    };
    // çıkış bilerek seçilmişti (soru yok); "Yönü değiştir"ince dönüşün çıkışı sorulmadan bulunulan yere gelir
    const elle = async () => {
      const { PB, BEN, t } = await kurB('Y', P0 => ({ it_ycn: { k: 'sec', p: P0 } }));
      await gpsBekle(t);
      await dur(t, BEN, 8000);
      dogrula(!(await soruVar(t)) && (await sapma(t, PB, -1)) < 5, 'bilerek seçilen çıkışta sorulmamalı');
      await t.page.evaluate(() => yonSec('D'));
      for (const son = Date.now() + 15000; Date.now() < son && (await sapma(t, BEN, -1)) > 5;) await dur(t, BEN, 900);
      dogrula((await sapma(t, BEN, -1)) < 5 && !(await soruVar(t)), 'yön değişince YÇN gelmedi: ' + (await sapma(t, BEN, -1)) + ' m');
      await t.context.close();
    };
    await Promise.all([evet(), hayir(), elle()]);
  },
  'varış noktasında dönüş yönü sorularak açılır, YÇN bulunulan yer'
);

await bolum(
  'dokunma',
  async () => {
    const dene = async (ad, sec, hazirla) => {
      const d = await kur({}),
        P0 = yer(d.P[0]),
        BEN = [P0[0] - 0.0108, P0[1]];
      const A = await d.ac(ad, { konum: BEN, ...(typeof sec === 'function' ? sec(P0, d) : sec) });
      if (hazirla) await hazirla(A, d, BEN);
      await anaEkran(A);
      await gpsBekle(A);
      if (ad !== 'araç') await dur(A, BEN, 11000);
      else await dur(A, BEN, 9000);
      dogrula(!(await soruVar(A)) && (await sapma(A, P0)) < 5, ad + ': YÇN kendiliğinden değişmemeli (' + (await sapma(A, P0)) + ' m)');
      await A.context.close();
    };
    // bu güzergahla bitirilmiş intikal (yayını başka telefondan): notundaki YÇN değişmesin; 12 saat geçince yeniden bulunulan yer
    const biten = (d, saat) => {
      const t = Date.now() - saat * 3600e3;
      d.kurulum.cfg.pv = t - 5 * 3600e3;
      satirYaz(d, '', { v: 1, cid: 'baskatelefon', sc: 'b', sad: 'Y', t, y: 'G', p: 9000, g: [0, 1], ev: [], son: 1 }, t);
      return {};
    };
    await Promise.all([
      dene('biten', (_, d) => biten(d, 1)),
      (async () => {
        const d = await kur({}),
          P0 = yer(d.P[0]),
          BEN = [P0[0] - 0.0108, P0[1]];
        biten(d, 13); // çıkışı da o telefon koymuştu
        const A = await d.ac('eski', { konum: BEN, depo: { it_ycn: { k: 'uzak', p: P0 } } });
        await anaEkran(A);
        await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: 'dünkü intikalden sonra YÇN gelmedi', zamanAsimi: 20000 });
        await A.context.close();
      })(),
      dene('sürücü', { profil: KISILER.surucu, kurucu: false }),
      dene('seçilen', P0 => ({ depo: { it_ycn: { k: 'sec', p: P0 } } })),
      dene('başkasının', (P0, d) => {
        d.kurulum.cfg.pv = Date.now() - 3600e3;
        return { depo: { it_ycn: { k: 'uzak', p: P0 } } };
      })
    ]);
    // araçla gelindi, yeni durdu (ışık): beklenir
    await dene('araç', {}, async (A, d, BEN) => {
      const P0 = yer(d.P[0]);
      await gpsBekle(A);
      await konumYurut(A, { dan: P0, a: BEN, hiz: 60, adim: 400, sure: 5000 });
    });
    // seçilen yerin türü: yerleşim merkezi (içindeyken) bulunulan yer sayılır, haritadan seçilen yer sayılmaz
    const d = await kur({}),
      P0 = yer(d.P[0]),
      BEN = [P0[0] - 0.0108, P0[1]],
      A = await d.ac('A', {
        konum: BEN,
        depo: { it_sonAra: [{ ll: P0, ad: 'Çınarlı', alt: 'Köy · Örnek' }], it_ycn: { k: 'uzak', p: P0 } }
      });
    await anaEkran(A);
    await gpsBekle(A);
    const tur = async (ll, eski) => {
      await A.page.evaluate(([x, e]) => ycnKoy(x, '', e), [ll, !!eski]);
      return (await A.depoOku('it_ycn')) || {};
    };
    dogrula(
      (await tur(P0)).k === 'ben' && (await tur(P0)).m[2] === 5000,
      'içinde bulunulan yerleşim adıyla seçilmişse YÇN telefonla gelmeli'
    );
    dogrula((await tur([P0[0] + 0.004, P0[1] + 0.004], true)).k === 'ben', 'eski planın yakındaki çıkışı telefonla gelmeli');
    dogrula(!(await tur([P0[0] + 0.4, P0[1]], true)).k, 'eski planın uzak çıkışı bilerek seçilmiş sayılmamalı');
    dogrula((await tur([P0[0] + 0.004, P0[1] + 0.004])).k === 'sec', 'haritadan seçilen yere dokunulmamalı');
    dogrula((await tur([BEN[0] + 0.0003, BEN[1]])).k === 'ben', 'bulunulan yerden seçilen çıkış telefonla gelmeli');
    dogrula((await tur([BEN[0] + 0.0008, BEN[1]])).k === 'sec', '≈90 m öteye konan iğneye dokunulmamalı');
    await A.context.close();
  },
  'kurucu olmayan telefon, bilerek seçilen ya da başkasının koyduğu çıkış, yeni duran araç: dokunulmaz'
);

await bolum(
  'durdu',
  async () => {
    // kayıt: v249'un kaydı var; yoksa v248 gibi yalnız güzergahta kalmış (it_ycn yok)
    const dene = async kayit => {
      const d = await kur({}),
        P0 = yer(d.P[0]),
        BEN = [P0[0] - 0.0162, P0[1]], // ≈1,8 km
        OTE = [BEN[0] - 0.0108, BEN[1]]; // oradan ≈1,2 km
      const A = await d.ac(kayit ? 'K' : 'E', { konum: BEN });
      await anaEkran(A);
      await gpsBekle(A);
      await intikalBaslat(A);
      await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: '"Yola çık" YÇN\'yi taşımadı' });
      await dur(A, BEN, 3000);
      await intikalDurdur(A);
      if (!kayit) await A.page.evaluate(() => localStorage.removeItem('it_ycn'));
      await A.konumAyarla(OTE[0], OTE[1], { hiz: 0, dogruluk: 9 });
      await A.yenile();
      await anaEkran(A);
      await gpsBekle(A);
      for (const son = Date.now() + 15000; Date.now() < son && (await sapma(A, OTE)) > 5;) await dur(A, OTE, 900);
      dogrula(!(await soruVar(A)) && (await sapma(A, OTE)) < 5, A.ad + ': YÇN gelmedi: ' + (await sapma(A, OTE)) + ' m');
      dogrula((await pinFarki(A)) < 14, A.ad + ': YÇN iğnesi mavi noktanın üstünde değil: ' + (await pinFarki(A)) + ' px');
      await A.context.close();
    };
    await Promise.all([dene(true), dene(false)]);
  },
  'yola çıkılmadan durdurulan intikalden sonra YÇN yine telefonla gelir'
);

await bolum(
  'ince',
  async () => {
    const YAN = 0.000315; // ≈35 m
    const bekleYer = async (t, ll, ms) => {
      for (const son = Date.now() + ms; Date.now() < son && (await sapma(t, ll)) > 3;) await dur(t, ll, 900);
      return sapma(t, ll);
    };
    const dene = async (ad, hazirla) => {
      const d = await kur({}),
        P0 = yer(d.P[0]);
      const { konum, depo, son } = hazirla(P0, d);
      const t = await d.ac(ad, { konum, depo: depo || {} });
      await anaEkran(t);
      if (konum) await gpsBekle(t);
      await son(t, P0);
      dogrula(!(await soruVar(t)), ad + ': soru sorulmamalı');
      await t.context.close();
    };
    await Promise.all([
      // bina içi: ilk konum ±65 m ve 35 m yanda; kesin konum gelince iğne mavi noktanın üstüne gelir
      dene('kaba', P0 => {
        const BEN = [P0[0] - 0.009, P0[1]],
          KABA = [BEN[0] + YAN, BEN[1]];
        return {
          konum: null,
          son: async t => {
            await t.konumAyarla(KABA[0], KABA[1], { dogruluk: 65, hiz: 0 });
            await bekle(async () => (await sapma(t, KABA)) < 3, { aciklama: 'kaba konumla YÇN gelmedi', zamanAsimi: 20000 });
            const s = await bekleYer(t, BEN, 30000);
            dogrula(s <= 3, 'kesin konumda YÇN yerine oturmadı: ' + s + ' m');
            dogrula((await pinFarki(t)) < 3, 'YÇN iğnesi mavi noktanın üstünde değil: ' + (await pinFarki(t)) + ' px');
          }
        };
      }),
      // eski sürümün bıraktığı çıkış (kayıtsız) 35 m yanda
      dene('eski', P0 => {
        const BEN = [P0[0] - YAN, P0[1]];
        return {
          konum: BEN,
          son: async t => {
            const s = await bekleYer(t, BEN, 25000);
            dogrula(s <= 3, 'kayıtsız YÇN yerine oturmadı: ' + s + ' m');
          }
        };
      }),
      // iğneyi kullanıcı 35 m öteye koydu
      dene('elle', P0 => {
        const BEN = [P0[0] - YAN, P0[1]];
        return {
          konum: BEN,
          depo: { it_ycn: { k: 'ben', p: P0, dog: 0 } },
          son: async t => {
            await dur(t, BEN, 14000);
            dogrula((await sapma(t, P0)) < 3, 'elle konan iğne oynadı: ' + (await sapma(t, P0)) + ' m');
          }
        };
      })
    ]);
  },
  'YÇN iğnesi mavi noktanın yanında değil tam üstünde durur'
);

await bolum(
  'kaba',
  async () => {
    const dene = async kalkti => {
      const d = await kur({}),
        P0 = yer(d.P[0]),
        BEN = [P0[0] - 0.009, P0[1]], // ≈1 km
        KABA = [BEN[0] + 0.0012, BEN[1]]; // ≈130 m sapmalı
      const A = await d.ac('A' + +kalkti, { konum: null });
      await anaEkran(A);
      await A.konumAyarla(KABA[0], KABA[1], { dogruluk: 150, hiz: 0 });
      await gpsBekle(A);
      await intikalBaslat(A);
      await bekle(async () => (await sapma(A, KABA)) < 5, { aciklama: 'kaba konumla başlanmadı' });
      if (kalkti) await A.konumAyarla(BEN[0] - 0.002, BEN[1], { dogruluk: 8, hiz: 14 });
      else await A.konumAyarla(BEN[0], BEN[1], { dogruluk: 8, hiz: 0 });
      await uyu(kalkti ? 2500 : 0);
      if (kalkti) dogrula((await sapma(A, KABA)) < 5, 'araç kalktıktan sonra YÇN yola taşınmamalı');
      else await bekle(async () => (await sapma(A, BEN)) < 5, { aciklama: 'kesin konum gelince YÇN düzelmedi' });
      await A.context.close();
    };
    await Promise.all([dene(false), dene(true)]);
  },
  'ilk konum kabaysa kesin konum gelince YÇN düzelir'
);

await tarayici.close();
const beklenen = SECILEN.length || 19;
console.log(
  process.exitCode ? '✗ çıkış noktası sınaması kaldı' : '✓ çıkış noktası sınaması geçti (' + sonuclar.length + '/' + beklenen + ')'
);
process.exit(process.exitCode || 0);
