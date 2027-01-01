// sinama/akis/gecmis.mjs — "Geçmiş intikaller" (v268; js/205): biten intikalin raporu telefonda kendiliğinden saklanır. Ne zaman yazıldığının kuralları
// tarayıcısız sınanır (surus.mjs gecmis, silmeden, gorulmeyen); burada gerçek depo, pencere ve kâğıtlar vardır:
//   kayit   hareketten önce "Tümü"nde satır yoktur; varınca kayıt kendiliğinden oluşur; saklanan rapor canlısıyla aynıdır, PDF'in adı o günün
//           tarihidir; güzergah silinse, uygulama günler sonra yeniden açılsa da durur
//   yeni    biten intikalin üstüne hemen yeni konvoy kurulursa (sayfa yenilenir) öncekinin kaydı yitmez; yoldaki intikal listede durmaz
//   sil     tek kayıt ve hepsi, sorularak; silinen, telefonda duran intikal yeniden yazılmaz; kayıt kalmayınca "Tümü"ndeki satır kalkar
//   hesap   kayıt hesabındır: başka hesap görmez, herkes kendininkini görür; çıkışta ve onay kalkınca telefonda hiçbir bilgi kalmaz (v272)
//   depo    depo açılamazsa kayıt yine durur; bağlantısı düşen depo yeniden açılır; geç uyanan depo pencereyi bekletmez; 400'den eskisi silinir
//   dokum   "Hepsinin dökümü": ay ay, eskiden yeniye, her intikal bir kez; toplamlar tutar; uzun ad iki satıra iner, kâğıttan taşan yazı yoktur
//   dar     küçük, büyük ve yatay ekranda satırlar: taşma yok, saat ve uzaklık ortasından bölünmez, düğmeler parmak boyundadır
// Koş: node sinama/akis/gecmis.mjs [--bolum=kayit,sil]
import { pbkdf2Sync } from 'node:crypto';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  kurulumUret,
  intikalBaslat,
  bekle,
  dogrula,
  dokun,
  anaEkran,
  menuSec,
  cekmeceAc,
  cekmeceKapat,
  pencereKapat,
  hizliKonvoyKur,
  girisYap,
  cikisYap,
  KISILER
} from '../dunya.mjs';
import { saatliTelefon, ilerlet, surus, cizgi, kayit, onayYanit, KISA_NOKTALAR } from './cekirdek-yardimci.mjs';
import { tuvalDinle, belgeAc, kutuda, bilgide } from './belge-yardimci.mjs';

const SECILEN = (process.argv.find(x => x.startsWith('--bolum=')) || '').slice(8).split(',').filter(Boolean);
const tarayici = await tarayiciAc();
const sonuclar = [];
const DK = 60000,
  SAAT = 60 * DK,
  GUN = 24 * SAAT,
  C = cizgi(KISA_NOKTALAR),
  SIFRE = 'gecit1234',
  ozet = (kanal, ad) => pbkdf2Sync(SIFRE, 'hisar-auth|' + kanal + '|' + ad.toLocaleLowerCase('tr'), 150000, 32, 'sha256').toString('hex');

/** Bu telefonda `once` ms önce biten intikalin kaydı (Kocapınar → Tepeören, 12 km) */
const bitmis = (kurulum, su = Date.now(), once = 10 * DK) => {
  const var_ = su - once;
  return {
    it_s_G: {
      p: C.top,
      g: [0, 1, 2, 3],
      e: [0, 1, 2, 3].map(k => ({ k, t: k === 3 ? 'var' : 'gec', ts: var_ - (3 - k) * 5 * DK }))
    },
    it_arsiv: 'G:' + (kurulum.cfg.pv || 0) + ':4:Tepeören'
  };
};
async function kur() {
  const kurulum = kurulumUret({ noktalar: KISA_NOKTALAR }),
    d = await dunyaKur({ kurulum }),
    kanal = kurulum.kimlik.kanal,
    ac = async (ad, { saat, kisi = KISILER.kurucu, ...sec } = {}) => {
      const t = await (saat ? saatliTelefon : telefonAc)(tarayici, d.sunucu, {
        url: d.url,
        ad,
        kurulum,
        kurulumYolu: 'yerel',
        konum: [KISA_NOKTALAR[0][4], KISA_NOKTALAR[0][5]],
        hesap: hazirHesap(d.sunucu, kurulum, {
          profil: kisi,
          kurucu: kisi === KISILER.kurucu,
          sifreDogrulama: ozet(kanal, kisi.adi + ' ' + kisi.soyadi)
        }),
        saat,
        ...sec
      });
      await tuvalDinle(t);
      return t;
    };
  return { ...d, kurulum, kanal, ac };
}

// ——— pencere ———
/** Penceredeki satırlar; yazılar bölünmeyen boşluk olmadan */
const satirlar = t =>
  t.page.$$eval('#ovGecmis .rhb-satir', L =>
    L.map(s => {
      const y = sec => s.querySelector(sec).textContent.replace(/\u00a0/g, ' ');
      return { gun: y('.gc-gun b') + ' ' + y('.gc-gun small'), ad: y('.satir-ad'), alt: y('.satir-alt') };
    })
  );
/** "Tümü"nden açar; satır sayısı `n` olana dek bekler (0: "Kayıtlı intikal yok") */
async function gecmisAc(t, n = 1) {
  await menuSec(t, 'bSonInt', { yol: 'cekmece' });
  await t.page.waitForSelector('#ovGecmis.open');
  return satirBekle(t, n);
}
const satirBekle = (t, n) =>
  bekle(
    async () => {
      const L = await satirlar(t);
      return L.length === n && !(await t.page.$('#ovGecmis .donen')) && { L };
    },
    { aciklama: n + ' satır beklenirken' }
  ).then(
    r => r.L,
    async e => {
      throw new Error(e.message + ' görünen: ' + JSON.stringify(await satirlar(t)));
    }
  );
/** "Tümü"nde "Geçmiş intikaller" görünüyor mu */
async function tumuGorunur(t) {
  await anaEkran(t);
  await cekmeceAc(t);
  const r = await t.page.isVisible('#bSonInt');
  await cekmeceKapat(t);
  return r;
}
/** En üstteki (en yeni) kaydın raporunu açar */
const satirAc = (t, saatli) => belgeAc(t, { saatli, ac: () => ustteki(t, 'ac') });
const ustteki = (t, is) => dokun(t, t.page.locator('#ovGecmis [data-' + is + ']').first());
/** Depodaki kayıtlar: [satır sayısı, bütün kayıt sayısı, en eskinin anı] */
const depoda = t =>
  t.page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(d => d.name === 'hisar-gecmis')) return [0, 0, 0];
    const db = await new Promise((ok, red) => {
      const r = indexedDB.open('hisar-gecmis');
      r.onsuccess = () => ok(r.result);
      r.onerror = red;
    });
    const al = ad =>
      new Promise(ok => (db.transaction(ad).objectStore(ad).getAll().onsuccess = e => ok(e.target.result.sort((a, b) => a.t0 - b.t0))));
    const L = await al('liste'),
      K = await al('kayit');
    db.close();
    return [L.length, K.length, L.length ? L[0].t0 : 0];
  });
const depoBekle = (t, n, zamanAsimi = 15000) =>
  bekle(async () => (await depoda(t)).slice(0, 2).join() === n + ',' + n, { zamanAsimi, aciklama: 'depoda ' + n + ' kayıt olmalı' }).catch(
    async e => {
      throw new Error(e.message + ' olan: ' + (await depoda(t)));
    }
  );
/** Depodaki kaydın başka tarihli, başka adlı kopyaları: { gun: kaç gün önce, uc, gid (km), sa: süre, hal: 'bitti' | 'yarım' | 'görülmedi', c: başka
    hesabın } */
const ekle = (t, L) =>
  t.page.evaluate(
    async ([L, GUN]) => {
      const db = await new Promise(ok => (indexedDB.open('hisar-gecmis').onsuccess = e => ok(e.target.result))),
        al = ad => new Promise(ok => (db.transaction(ad).objectStore(ad).getAll().onsuccess = e => ok(e.target.result[0]))),
        K = await al('kayit'),
        S = await al('liste'),
        tx = db.transaction(['kayit', 'liste'], 'readwrite');
      L.forEach(({ gun, uc, gid, sa, hal, c = K.c }, i) => {
        const x = JSON.parse(JSON.stringify(K)),
          bitti = hal === 'bitti';
        x.t0 = K.t0 - gun * GUN;
        x.bit = x.t0 + Math.round(sa * 3600e3);
        Object.assign(x, {
          id: 'ek' + i,
          c,
          uc,
          bitti,
          izl: hal === 'görülmedi',
          vr: bitti ? x.bit : 0,
          gid: gid * 1000,
          sure: x.bit - x.t0
        });
        tx.objectStore('kayit').put(x);
        tx.objectStore('liste').put(Object.fromEntries(Object.keys(S).map(k => [k, x[k]])));
      });
      await new Promise((ok, red) => {
        tx.oncomplete = ok;
        tx.onerror = red;
      });
      db.close();
    },
    [L, GUN]
  );
/** İki belgenin yazıları birebir aynı mı (altındaki rapor ya da kayıt saati dışında): aynıysa '', değilse ilk ayrılık */
const farkli = (...X) => {
  const [A, B] = X.map(S => S.map(Y => Y.filter(q => !/^HİSAR – /.test(q[0]))));
  if (A.length !== B.length) return 'sayfa sayısı ' + A.length + ' / ' + B.length;
  for (let i = 0; i < A.length; i++)
    for (let k = 0; k < Math.max(A[i].length, B[i].length); k++)
      if (String(A[i][k]) !== String(B[i][k])) return i + 1 + '. sayfa: ' + A[i][k] + ' / ' + B[i][k];
  return '';
};
/** Haritaya ve bilgi notu sayfalarına yazılanlar; sayfanın saati ve sonradan yenilenen hava dışında */
const haritaVeNot = t =>
  t.page.evaluate(() =>
    [...new Set(window.__baska)]
      .filter(s => !/^(Hava Durumu;|Rapor saati|Kayıt) /.test(s))
      .sort()
      .join('|')
  );
const hatasiz = t => {
  const h = t.hatalar().filter(x => !/reading '_fadeAnimated'/.test(x));
  dogrula(!h.length, t.ad + ' sayfa hatası: ' + h.join(' | ').slice(0, 400));
};

async function bolum(ad, is, ozet) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const bas = Date.now(),
    D = [];
  try {
    const not = await is(async () => (D.push(await kur()), D[D.length - 1]));
    sonuclar.push(ad);
    console.log('✓ ' + ad + ': ' + ozet + (not ? ' · ' + not : '') + ' (' + ((Date.now() - bas) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    process.exitCode = 1;
    console.log('✗ ' + ad + ': ' + e.stack);
  } finally {
    for (const d of D) await d.kapat().catch(() => {});
    for (const b of tarayici.contexts()) await b.close().catch(() => {});
  }
}

await bolum(
  'kayit',
  async kur => {
    const d = await kur(),
      t = await d.ac('kayit', { saat: '2026-12-22T08:00:00+03:00' }),
      p = t.page;
    dogrula(!(await tumuGorunur(t)), 'kayıt yokken "Tümü"nde satır olmamalı');
    await intikalBaslat(t);
    await surus(t, C, { dan: 0, a: C.top });
    await bekle(async () => ((await kayit(t)).s.e || []).some(x => x.t === 'var'), { aciklama: 'varış yazılmadı' });
    await bekle(
      async () => {
        await ilerlet(t, 2000);
        return p.evaluate(() => document.body.classList.contains('ev') && document.body.classList.contains('arsiv'));
      },
      { zamanAsimi: 60000, aciklama: 'varıştan sonra ana ekrana dönülmedi' }
    );
    // hiçbir düğmeye basılmadan kayıt oluşur
    await ilerlet(t, 30000, 10000);
    await depoBekle(t, 1);
    dogrula(await tumuGorunur(t), 'kayıt olunca "Tümü"nde satır çıkmalı');
    const canli = await belgeAc(t, { saatli: true }),
      canliBaska = await haritaVeNot(t);
    await pencereKapat(t, 'ovRapor');
    const [s] = await gecmisAc(t);
    dogrula(
      s.gun === '22 Sal' && s.ad === 'Kocapınar → Tepeören' && /^12 km · 08\.00 – 08\.\d\d$/.test(s.alt),
      'satır: ' + JSON.stringify(s)
    );
    const varis = s.alt.slice(-5);
    dogrula(kutuda(canli[0], 'Varış') === varis, 'satırdaki varış saati rapordakiyle aynı olmalı: ' + varis);
    // saklanan rapor canlısıyla birebir aynıdır (haritadaki adlar ve notun sayfaları dahil)
    const saklanan = await satirAc(t, true);
    dogrula(!farkli(saklanan, canli), 'saklanan rapor canlısından ayrı: ' + farkli(saklanan, canli));
    dogrula(
      saklanan[0].some(q => /^HİSAR – .* · Kayıt 22 Ara 08\.\d\d$/.test(q[0])),
      'saklanan raporun altında kaydın günü yazmalı: ' + saklanan[0].slice(-2)
    );
    const baska = await haritaVeNot(t);
    dogrula(baska === canliBaska && /Tepeören/.test(baska), 'harita ve notun yazıları ayrı:\n' + baska + '\n' + canliBaska);
    await pencereKapat(t, 'ovRapor');
    // güzergahı silen soru raporun kalacağını söyler
    await anaEkran(t);
    await dokun(t, '#gzAnaSil');
    await p.waitForSelector('#ovOnay.open');
    const soru = await p.textContent('#ovOnay');
    dogrula(
      /kalkar\. Raporu ve bilgi notu Geçmiş intikaller’de kalır\./.test(soru) && !/notu da silinir/.test(soru),
      'silme sorusu: ' + soru
    );
    await onayYanit(t);
    await bekle(() => p.evaluate(() => document.body.classList.contains('ev') && !document.querySelector('#gzAnaSil').offsetParent), {
      aciklama: 'güzergah silinmedi'
    });
    // beş gün sonra, uygulama yeniden açılınca: kayıt, raporu ve o günün tarihi yerinde
    await ilerlet(t, 5 * GUN, GUN);
    await t.yenile();
    await tuvalDinle(t);
    dogrula((await gecmisAc(t))[0].ad === s.ad, 'güzergah silinince kayıt kalmalı');
    const sonra = await satirAc(t, true);
    dogrula(!farkli(sonra, canli), 'beş gün sonra açılan rapor değişmiş: ' + farkli(sonra, canli));
    await p.click('#raporPay');
    const L = await bekle(async () => (await t.paylasilanlar()).slice(-1)[0], { aciklama: 'rapor paylaşılmadı' });
    dogrula(L.dosyalar.join() === 'Intikal Raporu 22-12-2026.pdf · application/pdf', 'dosya adı intikalin günü olmalı: ' + L.dosyalar);
    hatasiz(t);
    return s.alt;
  },
  'biten intikal kendiliğinden saklanır; güzergah silinse de aynı rapor günler sonra açılır'
);

await bolum(
  'yeni',
  async kur => {
    const d = await kur(),
      t = await d.ac('yeni', { depo: bitmis(d.kurulum) });
    await hizliKonvoyKur(t, { linkPaylas: false }); // sayfayı kendisi yeniler
    await tuvalDinle(t);
    await pencereKapat(t);
    await depoBekle(t, 1);
    await bekle(async () => (await t.depoOku('it_gcBek')) === null, { aciklama: 'bekleyen kayıt depoya geçince silinmeli' });
    await menuSec(t, 'bSonInt');
    const [s] = await satirBekle(t, 1);
    dogrula(s.ad === 'Kocapınar → Tepeören', 'yalnız biten intikal listede olmalı: ' + JSON.stringify(s));
    const [Y] = await satirAc(t);
    dogrula(kutuda(Y, 'Gidilen yol') === '12 km' && kutuda(Y, 'Varış') && !bilgide(Y, 'Durum'), 'öncekinin raporu: ' + Y.slice(0, 20));
    // sesli yardımcı da açar (yazarak denenir)
    const p = t.page;
    await pencereKapat(t, 'ovRapor');
    await pencereKapat(t, 'ovGecmis');
    await menuSec(t, 'bAsistan');
    await p.fill('#asGirdi', 'önceki intikalin raporunu aç');
    await p.press('#asGirdi', 'Enter');
    await p.waitForSelector('#ovGecmis.open');
    dogrula((await satirBekle(t, 1))[0].ad === s.ad && !(await p.$('#asPanel.open')), 'asistan listeyi açıp çekilmeli');
    dogrula(/^1 intikal kayıtlı/.test(await p.$eval('#asAkis .balon:last-child .as-metin', e => e.textContent)), 'asistanın yanıtı');
    hatasiz(t);
  },
  'biten intikalin üstüne yeni konvoy kurulunca öncekinin raporu durur'
);

await bolum(
  'sil',
  async kur => {
    const d = await kur(),
      SU = Date.parse('2026-12-22T15:00:00+03:00'),
      t = await d.ac('sil', { saat: SU, depo: bitmis(d.kurulum, SU) }),
      p = t.page;
    await ilerlet(t, 30000, 10000);
    await depoBekle(t, 1);
    await ekle(t, [
      { gun: 3, uc: 'Çınarlı → Akpınar', gid: 80, sa: 1.5, hal: 'bitti' },
      { gun: 40, uc: 'Karataş → Güneşli', gid: 31, sa: 1, hal: 'yarım' }
    ]);
    const L = await gecmisAc(t, 3);
    dogrula(
      L.map(s => s.ad + ' ' + s.alt.split(' · ')[0]).join('|') ===
        'Kocapınar → Tepeören 12 km|Çınarlı → Akpınar 80 km|Karataş → Güneşli Yarım kaldı',
      'liste yeniden eskiye: ' + JSON.stringify(L)
    );
    // vazgeçince durur; soruda hangi intikal olduğu yazar
    await ustteki(t, 'sil');
    await p.waitForSelector('#ovOnay.open');
    const soru = await p.textContent('#ovOnay');
    dogrula(/22 Aralık/.test(soru) && /Kocapınar → Tepeören/.test(soru) && /geri gelmez/.test(soru), 'soru: ' + soru);
    await onayYanit(t, false);
    dogrula((await satirlar(t)).length === 3, 'vazgeçince kayıt durmalı');
    await ustteki(t, 'sil');
    await onayYanit(t);
    dogrula((await satirBekle(t, 2))[0].ad === 'Çınarlı → Akpınar', 'silinen satır kalkmalı');
    dogrula(/2 intikal · 111 km/.test((await p.textContent('#ovGecmis .bolum-bas h3')).replace(/\u00a0/g, ' ')), 'toplam yenilenmeli');
    // intikal hâlâ telefonda (raporu açılabilir), kaydı yeniden yazılmaz; uygulama yeniden açılınca da
    await ilerlet(t, 90000, 10000);
    await t.yenile();
    await ilerlet(t, 90000, 10000);
    await gecmisAc(t, 2);
    await depoBekle(t, 2);
    await dokun(t, '#ovGecmis [data-hepsi]');
    dogrula(/2 intikalin kaydı silinsin mi/.test(await onayYanit(t)), 'hepsini silerken sayısı sorulmalı');
    await satirBekle(t, 0);
    dogrula(
      /Kayıtlı intikal yok/.test(await p.textContent('#gcIc')) && !(await p.isVisible('#gcDok')),
      'boş pencere: ' + (await p.textContent('#ovGecmis'))
    );
    await depoBekle(t, 0);
    await pencereKapat(t, 'ovGecmis');
    dogrula(!(await tumuGorunur(t)), 'kayıt kalmayınca "Tümü"ndeki satır kalkmalı');
    hatasiz(t);
  },
  'kayıt sorularak silinir, silinen geri gelmez'
);

await bolum(
  'hesap',
  async kur => {
    const d = await kur(),
      iki = KISILER.surucu,
      t = await d.ac('hesap', { depo: bitmis(d.kurulum) }),
      ad = k => k.adi + ' ' + k.soyadi;
    hazirHesap(d.sunucu, d.kurulum, { profil: iki, sifreDogrulama: ozet(d.kanal, ad(iki)) });
    await depoBekle(t, 1, 30000); // bitmiş intikalle açılan telefon da kaydı kendisi yazar (20 sn'de bir bakar)
    await gecmisAc(t, 1);
    await pencereKapat(t, 'ovGecmis');
    // oturumu düşmüş telefonda başka biri girer (çıkış yapılmadan): kayıtlar telefonda durur, herkes kendininkini görür
    const gec = async kisi => {
      await t.page.evaluate(() => {
        localStorage.removeItem('it_oturum');
        hesapYenidenGiris();
      });
      const r = await girisYap(t, { ad: ad(kisi), sifre: SIFRE });
      dogrula(r.durum === 'acildi', ad(kisi) + ' giremedi: ' + JSON.stringify(r));
      await pencereKapat(t);
    };
    await gec(iki);
    dogrula(!(await tumuGorunur(t)), 'başka hesapta "Tümü"nde satır olmamalı');
    dogrula((await t.page.evaluate(() => gcGorunen().length)) === 0, 'başka hesap öncekinin intikallerini görmemeli');
    dogrula((await depoda(t))[0] === 1, 'telefonda duran intikal ikinci hesaba da yazılmamalı: ' + (await depoda(t)));
    // ikisinin de kaydı varsa ikisi de yalnız kendininkini, girer girmez görür
    await ekle(t, [{ gun: 2, uc: 'Karataş → Güneşli', gid: 31, sa: 1, hal: 'bitti', c: (await t.hesap()).c }]);
    await t.yenile();
    await bekle(() => tumuGorunur(t), { aciklama: 'ikinci hesabın kaydı "Tümü"nde görünmeli' });
    dogrula((await gecmisAc(t, 1))[0].ad === 'Karataş → Güneşli', 'ikinci hesap yalnız kendi kaydını görmeli');
    await pencereKapat(t, 'ovGecmis');
    await gec(KISILER.kurucu);
    dogrula((await gecmisAc(t, 1))[0].ad === 'Kocapınar → Tepeören', 'ilk hesap yeniden girince kaydı yerinde olmalı');
    await pencereKapat(t, 'ovGecmis');
    // çıkış: iki hesabın kaydı da, güzergah da, grubun anahtarı da telefondan silinir; ad ve şifreyle yeniden girilir (v272, 564)
    const bosMu = async (x, ne) => {
      await bekle(async () => (await depoda(x))[0] === 0, { aciklama: ne + ': geçmiş intikaller silinmedi' });
      await bekle(() => x.page.evaluate(() => !localStorage.getItem('it_temizle')), { aciklama: ne + ': silme bitmedi' });
      const L = await x.page.evaluate(() =>
        Object.keys(localStorage).filter(k => /^it_(cfg|cfgOnceki|hesap|oturum|ecdh|s_|gc|kodham|sonFix|og)/.test(k))
      );
      dogrula(!L.length, ne + ': telefonda kalan kayıtlar: ' + L);
      dogrula(await x.page.evaluate(() => !document.querySelector('#ovHesap').hidden), ne + ': giriş ekranı açık olmalı');
    };
    await cikisYap(t);
    await bosMu(t, 'çıkış');
    const r = await girisYap(t, { ad: ad(iki), sifre: SIFRE });
    dogrula(r.durum === 'acildi', 'çıkıştan sonra ad ve şifreyle girilemedi: ' + JSON.stringify(r));
    dogrula(!!(await t.depoOku('it_cfg')), 'girişle kurulum geri gelmeli');
    // kaybolan telefon: komutan onayı kaldırınca telefon ilk bağlantısında boşalır, nedenini yazar; simgedeki eski bağlantı geri kurmaz
    const k = await d.ac('kayıp', { kisi: KISILER.nisanci, depo: bitmis(d.kurulum) }),
      link = '#a=' + d.kurulum.kisa.kod;
    await depoBekle(k, 1, 30000);
    await k.page.evaluate(i => localStorage.setItem('it_kodham', JSON.stringify(i)), d.kurulum.kisa.kod);
    d.sunucu.onayAyarla(d.kanal, KISILER.nisanci.soyadi, 'red');
    await k.yenile();
    await k.page.waitForFunction(() => (document.getElementById('hsBaslik') || {}).textContent === 'Onay kaldırıldı', null, {
      timeout: 30000
    });
    await bosMu(k, 'onay kalkınca');
    dogrula(
      /bu telefondaki bilgiler silindi/.test(await k.page.textContent('#hsBekleMetin')),
      'nedeni yazmalı: ' + (await k.page.textContent('#hsBekleMetin'))
    );
    await k.git(link);
    await k.page.waitForTimeout(1500);
    dogrula(!(await k.depoOku('it_cfg')), 'simgede duran bağlantı silinen bilgileri geri getirdi');
    hatasiz(k);
    hatasiz(t);
  },
  'kayıtlar hesabındır'
);

await bolum(
  'depo',
  async kur => {
    // sayfadan önce: 'yok' depo açılamıyor, 'gec' izin verilene dek açılmıyor, 'dusen' ilk işlemde bağlantı düşmüş
    const boz = hal => {
      const ac = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (ad, ...a) {
        if (ad !== 'hisar-gecmis' || window.__saglam) return ac.call(this, ad, ...a);
        if (hal === 'yok') throw new DOMException('kapalı', 'SecurityError');
        if (hal !== 'gec') return ac.call(this, ad, ...a);
        const r = {};
        (async () => {
          while (!window.__depoAc) await new Promise(ok => window.__bekleyen.push(ok));
          const q = ac.call(this, ad, ...a);
          q.onupgradeneeded = e => ((r.result = q.result), r.onupgradeneeded(e));
          q.onsuccess = e => ((r.result = q.result), r.onsuccess(e));
        })();
        return r;
      };
      window.__bekleyen = [];
      if (hal === 'dusen') {
        const tx = IDBDatabase.prototype.transaction;
        IDBDatabase.prototype.transaction = function (...a) {
          if (this.name === 'hisar-gecmis' && !window.__saglam && (window.__dusen = (window.__dusen || 0) + 1) % 2) {
            this.close();
            throw new DOMException('bağlantı kapandı', 'InvalidStateError');
          }
          return tx.apply(this, a);
        };
      }
    };
    const SU = Date.parse('2026-12-22T15:00:00+03:00'),
      ac = async hal => {
        const d = await kur(),
          t = await d.ac(hal, { saat: SU, depo: bitmis(d.kurulum, SU), onceBetik: '(' + boz + ')("' + hal + '")' });
        await ilerlet(t, 30000, 10000);
        return t;
      };
    // depo hiç açılamıyor: kayıt yine durur, raporu açılır
    let t = await ac('yok');
    dogrula(((await t.depoOku('it_gcBek')) || []).length === 1, 'depo yokken kayıt it_gcBek’te durmalı');
    await t.yenile();
    await tuvalDinle(t);
    await gecmisAc(t, 1);
    dogrula(kutuda((await satirAc(t, true))[0], 'Gidilen yol') === '12 km', 'depo yokken de rapor açılmalı');
    hatasiz(t);
    // bağlantısı her seferinde düşen depo yeniden açılır
    t = await ac('dusen');
    await gecmisAc(t, 1);
    dogrula((await t.page.evaluate(() => window.__dusen)) > 1, 'deneme bağlantıyı düşürmedi');
    await t.page.evaluate(() => (window.__saglam = 1));
    await depoBekle(t, 1);
    dogrula((await t.depoOku('it_gcBek')) === null, 'yeniden açılan depoya yazılmalı');
    hatasiz(t);
    // depo geç uyanıyor: pencere "Okunuyor" ile açılır, liste sonradan yazılır
    t = await ac('gec');
    const p = t.page;
    await p.evaluate(() => document.getElementById('bSonInt').click());
    dogrula(!(await p.$('#ovGecmis.open')), 'liste okunurken pencere hemen boş açılmamalı');
    await ilerlet(t, 1600);
    await p.waitForSelector('#ovGecmis.open');
    dogrula(/Okunuyor/.test(await p.textContent('#gcIc')) && !(await p.isVisible('#gcDok')), 'geç uyanan depoda "Okunuyor" yazmalı');
    const bas = await p.evaluate(() => document.querySelector('#ovGecmis .p-baslik').getBoundingClientRect().top);
    await p.evaluate(() => {
      window.__depoAc = 1;
      window.__bekleyen.forEach(f => f());
    });
    await satirBekle(t, 1);
    dogrula(
      (await p.evaluate(() => document.querySelector('#ovGecmis .p-baslik').getBoundingClientRect().top)) === bas,
      'liste gelince başlık oynamamalı'
    );
    hatasiz(t);
    // sınır: 400 kayıttan eskisi gider
    const d = await kur();
    t = await d.ac('sinir', { saat: SU, depo: bitmis(d.kurulum, SU) });
    await ilerlet(t, 30000, 10000);
    await depoBekle(t, 1);
    await ekle(
      t,
      Array.from({ length: 403 }, (_, i) => ({ gun: i + 1, uc: 'Çınarlı → Akpınar', gid: 80, sa: 1.5, hal: 'bitti' }))
    );
    const eski = (await depoda(t))[2];
    await t.yenile(); // bekleyen yazım: açılıştan 4 sn sonra sınır denetlenir
    await ilerlet(t, 10000, 5000);
    await depoBekle(t, 400);
    dogrula((await depoda(t))[2] - eski === 4 * GUN, 'en eski dört kayıt silinmeliydi');
    dogrula((await gecmisAc(t, 400))[0].ad === 'Kocapınar → Tepeören', 'en yeni kayıt başta durmalı');
    hatasiz(t);
  },
  'depo açılamasa, bağlantısı düşse, geç uyansa da kayıt durur; en çok 400 intikal saklanır'
);

const UZUN = 'Yeşiltepe Merkez Garajı → Kızılcaören Lojistik Toplanma Bölgesi';
await bolum(
  'dokum',
  async kur => {
    const d = await kur(),
      SU = Date.parse('2026-12-22T15:00:00+03:00'),
      t = await d.ac('dokum', { saat: SU, depo: bitmis(d.kurulum, SU) }),
      p = t.page;
    await ilerlet(t, 30000, 10000);
    await depoBekle(t, 1);
    const EK = Array.from({ length: 60 }, (_, i) => ({
      gun: 1 + i * 6,
      uc: i % 9 === 4 ? UZUN : i % 2 ? 'Karataş → Güneşli' : 'Güneşli → Karataş',
      gid: 1040 + i,
      sa: i % 9 === 4 ? 27.25 : 3.5,
      hal: ['bitti', 'bitti', 'bitti', 'yarım', 'görülmedi'][i % 5]
    }));
    await ekle(t, EK);
    await gecmisAc(t, 61);
    const S = await belgeAc(t, { saatli: true, ac: () => p.click('#gcDok') }),
      Y = S.flat(),
      top = 12 + EK.reduce((a, x) => a + x.gid, 0),
      km = n => n.toLocaleString('tr-TR') + ' km';
    dogrula(S.length >= 2, 'altmış bir intikal birden çok sayfadır: ' + S.length);
    dogrula(
      Y.some(q => q[0] === 'İNTİKAL DÖKÜMÜ') && Y.some(q => q[0] === '61 intikal · ' + km(top)),
      'başlık ve toplam: ' + Y.slice(0, 4).map(q => q[0]) + ' / ' + km(top)
    );
    dogrula(
      Y.some(q => q[0] === 'Sınama Taburu · 1 Ocak - 22 Aralık 2026'),
      'birlik ve tarih aralığı: ' + Y[1][0]
    );
    // satırlar: 1'den 61'e, eskiden yeniye, her biri bir kez
    const no = Y.filter(q => q[1] === 74 && /^\d+\.$/.test(q[0]));
    dogrula(no.map(q => parseInt(q[0], 10)).join() === Array.from({ length: 61 }, (_, i) => i + 1).join(), 'sıra: ' + no.map(q => q[0]));
    const satirda = (Y, q) => Y.filter(x => x[2] === q[2]).sort((a, b) => a[1] - b[1]),
      R = S.flatMap(Y => Y.filter(q => q[1] === 74 && /^\d+\.$/.test(q[0])).map(q => satirda(Y, q).map(x => x[0])));
    dogrula(
      R.every(r => r.length === 7) && R[60].join('|').startsWith('61.|Kocapınar → Tepeören|22 Ara|'),
      'son satır: ' + R[60] + ' / ' + JSON.stringify(R.find(r => r.length !== 7) || '')
    );
    dogrula(R.map(r => parseInt(r[6].replace('.', ''), 10)).reduce((a, b) => a + b) === top, 'satırların toplamı tutmalı');
    dogrula(
      R.filter(r => r[4] === 'yarım kaldı').length === 12 && R.filter(r => r[4] === 'görülmedi').length === 12,
      'yarım kalan ve varışı görülmeyen: ' + R.map(r => r[4])
    );
    dogrula(
      R.some(r => /^\d\d? Ara \d\d\.\d\d$/.test(r[4]) || /^\d\d? \S+ \d\d\.\d\d$/.test(r[4])),
      'gece yarısını geçen varışta günü de yazmalı: ' + R.map(r => r[4])
    );
    // ay başlıkları: ayın toplamı altındaki satırlarınkidir; bölünen tablonun başlığı yeni sayfada da yazar
    const ay = Y.filter(q => / · \d+ intikal · /.test(q[0]) && q[1] < 74).map(q => q[0]);
    dogrula(ay.length >= 11 && ay.reduce((a, x) => a + +/· (\d+) intikal/.exec(x)[1], 0) === 61, 'aylar: ' + ay);
    S.forEach((Y, i) =>
      dogrula(
        Y.some(q => q[0] === 'Güzergah'),
        i + 1 + '. sayfada tablo başlığı yok'
      )
    );
    // uzun ad kesilmez, ikinci satıra iner; hiçbir yazı kâğıttan ya da komşu sütuna taşmaz
    const [bir, iki] = UZUN.split(' → ');
    dogrula(
      Y.filter(q => q[0] === bir + ' →').length === 7 && Y.filter(q => q[0] === iki).length === 7,
      'uzun ad iki satırda bütün yazmalı: ' + Y.filter(q => /Merkez Garajı/.test(q[0])).map(q => q[0])
    );
    S.forEach(Y =>
      Y.forEach(q => {
        const komsu = Y.find(x => x[2] === q[2] && x[1] > q[1] && x[1] < q[3]);
        dogrula(q[1] >= 0 && q[3] <= 1190 && q[2] <= 1754 && !komsu, 'taşan yazı: ' + q + (komsu ? ' ↔ ' + komsu : ''));
      })
    );
    await p.click('#raporPay');
    const L = await bekle(async () => (await t.paylasilanlar()).slice(-1)[0], { aciklama: 'döküm paylaşılmadı' });
    dogrula(L.dosyalar.join() === 'Intikal Dokumu 22-12-2026.pdf · application/pdf', 'dosya adı: ' + L.dosyalar);
    hatasiz(t);
    return S.length + ' sayfa, ' + km(top);
  },
  'toplu dökümde her intikal ay ay bir kez yazar, toplamlar tutar'
);

await bolum(
  'dar',
  async kur => {
    const d = await kur(),
      SU = Date.parse('2026-12-22T15:00:00+03:00'),
      t = await d.ac('dar', { saat: SU, depo: bitmis(d.kurulum, SU) }),
      p = t.page;
    await ilerlet(t, 30000, 10000);
    await depoBekle(t, 1);
    await ekle(t, [
      { gun: 1, uc: UZUN, gid: 1285, sa: 27.25, hal: 'bitti' },
      { gun: 2, uc: 'Çınarlı → Akpınar → Çınarlı', gid: 152, sa: 9, hal: 'bitti' },
      { gun: 3, uc: 'Karataş → Güneşli', gid: 1061, sa: 1, hal: 'yarım' },
      { gun: 33, uc: 'Güneşli → Karataş', gid: 1131, sa: 1, hal: 'görülmedi' }
    ]);
    await gecmisAc(t, 5);
    for (const [en, boy] of [
      [320, 568],
      [360, 640],
      [390, 844],
      [430, 932],
      [568, 320],
      [844, 390]
    ]) {
      await p.setViewportSize({ width: en, height: boy });
      await ilerlet(t, 500);
      const o = await p.evaluate(() => {
        const ov = document.getElementById('ovGecmis'),
          g = ov.querySelector('.p-govde'),
          H = [],
          kutu = e => e.getBoundingClientRect(),
          satirSay = r => new Set([...r.getClientRects()].map(k => Math.round(k.top))).size;
        if (g.scrollWidth > g.clientWidth) H.push('gövde yana kayıyor: ' + g.scrollWidth + ' > ' + g.clientWidth);
        ov.querySelectorAll('.rhb-satir').forEach((s, i) => {
          const a = kutu(s.querySelector('[data-ac]')),
            c = kutu(s.querySelector('[data-sil]')),
            alt = s.querySelector('.satir-alt');
          if (a.height < 44 || c.width < 44 || c.height < 44) H.push(i + ': düğme küçük ' + [a.height, c.width, c.height]);
          if (a.right > c.left + 1 || c.right > innerWidth) H.push(i + ': düğmeler üst üste');
          s.querySelectorAll('.satir-ad, .satir-alt, .gc-gun *').forEach(e => {
            if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')
              H.push(i + ': kesilen yazı ' + e.textContent);
          });
          // alt satır en çok iki satıra iner, yalnız " · "nın ardından
          const P = [...alt.children];
          P.forEach(e => {
            if (satirSay(e) > 1) H.push(i + ': bölünen parça "' + e.textContent + '"');
            if (kutu(e).right > a.right) H.push(i + ': düğmeye taşan "' + e.textContent + '"');
          });
          if (P.length !== 2) H.push(i + ': alt satırın parçaları ' + P.length);
        });
        const alt = kutu(document.getElementById('gcDok'));
        if (alt.bottom > innerHeight || alt.top < kutu(g).bottom - 1) H.push('"Hepsinin dökümü" yerinde değil: ' + [alt.top, alt.bottom]);
        return H;
      });
      dogrula(!o.length, en + '×' + boy + ': ' + o.join(' | '));
    }
    hatasiz(t);
    return '6 ekran';
  },
  'satırlar her ekranda okunur ve basılır'
);

await tarayici.close();
console.log((process.exitCode ? '✗ ' : '✓ ') + 'gecmis: ' + sonuclar.length + ' bölüm geçti: ' + sonuclar.join(', '));
