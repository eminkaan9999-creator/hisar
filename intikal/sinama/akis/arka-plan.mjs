#!/usr/bin/env node
// sinama/akis/arka-plan.mjs — kilitlenen telefonun uçtan uca sınaması; sahte sunucuyla, gerçek sunucuya istek gitmez. Konum yalnız uygulama
// ekrandayken gider (v271'e dek kilitliyken Traccar'dan geliyordu): kilitliyken olanlar, telefonun kilitten önceki son ve sonraki ilk
// konumundan tamamlanır, saatleri tahmini (yk) yazılır.
//   kart     Traccar kurulmuş telefon: "Traccar artık gerekmiyor" yolda değilken bir kez söylenir, "Tamam" kayıtları siler; küçük ekranda
//            ana ekran taşmaz. Öbür telefonlarda kayıtlar açılışta sessizce silinir
//   kisi     canlı konum paylaşan kişinin telefonu kilitlenir: komutanda son konumunun yaşı, on dakika sonra "Konum yok"; ayrıntıda ve
//            notta o konumun saati; açılınca satır tazelenir
//   kilit    yürütenin telefonu yolda dört dakika kilitli: komutanda "Duruyor" yazmaz, hız uydurulmaz, geçildiği bilinmeyen nokta geçilmiş
//            görünmez; açılınca nokta bir kez, tahmini saatle yazılır
//   varis    kilitliyken varılır, uygulama bitişte açılır: geçişler ve varış tahmini saatle yazılır, geçiş haberi varıştan önce gider;
//            komutanda "Varıldı" ve aynı saatler
//   duran    araç durunca telefon kilitlenir: komutanda beş dakika "Duruyor", sonra "Konum yok"; uygulamasını o sırada açan komutanda
//            izleme kendiliğinden açılır; araç kalkıp telefon açılınca ikisinde de yürür
//   molada   mola verilip telefon kilitlenir, araç öyle yola çıkar (v260): mola boyunca "Konum yok" yazmaz; kilit açılınca mola gerçek
//            kalkış saatiyle biter, haberi bir kez gider
//   ozel     bitişte telefona birkaç saniye bakılır (varış daha yazılmadan), sonra araçla başka yere gidilir (v260): varış bitişte
//            görüldüğü saatle yazılır, takip kapanır, güzergah o yola uyarlanmaz
//   Aşağıdakiler v260 incelemesindendir:
//   yan      güzergah yan yoldaki köye girip aynı yoldan döner, köy kilitliyken geçilir: açılınca araç yerindedir, köyün saati tahmini
//            yazılır
//   olu      on bir dakika kilitli: haber bir kez gider; komutanda araç "duruyor" sanılmaz, izleyen telefon konvoyun yerini kendi yeri
//            saymaz
//   temiz    iki intikal arasında gidilen yol, yeni izlenen konvoyun geçilen yolu olmaz
//   kisa     kilitli telefona iki, altı saniye bakılır, uygulama yeniden yüklenir (konumlu, konumsuz): haber yinelenmez, "yeniden başladı"
//            gitmez, araç "Duruyor" görünmez, geri sıçramaz
//   tahmin   telefon ansızın kapanır, bir buçuk dakika sonra açılır, konumu gelmeden mola verilir: komutanda son hızıyla yürütülen araç
//            geri gitmez
//   dur      "Durdur"a basılıp başka yere gidilir: araç komutanda durdurulduğu yerde kalır, "Konum yok" değil "Durduruldu" yazar
//   uzun     üç saate yakın kilitli yürütenin konvoyu başka telefonda "Yola çık"a basılınca sorulur; o arada geçilenler tahmini saatle
//            yazılır; o telefon çeyrek saat sonra açılınca takibi bırakır, devralanın satırının üstüne yazmaz
//   saat     yürütenin saati 10 dk ileri, komutanın 10 dk geri: araç yerindedir, izleme kendiliğinden açılır
//   oncu     takibi, 15 dk önce çıkmış öncü araç alır: yazılmış hareket saati onun yol kaydına göre değişmez
//   gecbas   "Yola çık"a araç 700 m gittikten sonra basılır (v260): hareket saati basılan değil, telefonun yol kaydında çıkıştan ayrılınan
//            andır
//   "Yola çık"a basmayı unutan araç (v275; js/395 "Yola çıktınız mı?" şeridi, it_onIz ön izi):
//   unuttu       çıkıştan 1,5 km sonra sorulur, sesle de söylenir; o zamana dek hiçbir şey gönderilmez. Uygulama yolda yeniden yüklense de
//                "Evet"e YKN-1'den sonra basılınca hareketin ve YKN-1'in saati gerçektir; notta, haberde, varışta da
//   unuthayir    "Hayır"dan sonra sorulmaz, bir şey gitmez; sonradan "Yola çık"a basılınca geçilmiş noktanın saati yine gerçektir
//   unutoteki    konvoyun iki telefonunda da sorulur; birinde başlatılınca öbüründeki soru kalkar; sonradan açılan telefonda sorulmaz
//   unutyol      planlanandan başka yoldan gidene de sorulur, çıkış saati bilinir
//   unutkapali   Kapalı intikalde de sorulur, saatler doğrudur; hiçbir yere istek gitmez
//   unutdegil    çıkışta bekleyene, çıkışa gelene, başka yöne gidene sorulmaz; uygulama yolda açıldıysa 2 km sonra, saat uydurulmadan sorulur
//   unutmola     molada "Durdur"a basılmış, araç yeniden başlatılmadan yola çıkmış: "Yola devam mı?"
//   Aşağıdakiler v277'dendir (v276'nın bağımsız incelemesi):
//   topla        garajdan 3 km ötede toplanılır, 25 dakika beklenir: soru kalkar, YÇN orası olur; hareket, kalkılan andır (garajdan ayrılış değil)
//   toplakilit   telefon toplanma yerinde kilitlenir, "Yola çık"a kalktıktan sonra giderken basılır (iki dakika sonra; 10 km ötede telefon
//                açılınca): hareket saati toplanma yerinden kalkılan andır
//   unutac       molada "Durdur"dan sonra uygulama kapanıp kalkıştan az önce açılmış: "Yola devam mı?" yine sorulur; giderken bilerek durdurana
//                sorulmaz
//   unutdonus    "Hayır" denip çıkışa dönülmüş (keşif), bir saat sonra asıl çıkış: yeniden sorulur
//   unuttarif    "Yola çık" yerine "Yol tarifi"yle gidene de sorulur; şerit yönlendirme bandının altındadır, "Evet" yönlendirmeyi kesmez
//   unutdavetli  davetle gelip aracını daha seçmemiş sürücüye sorulmaz
//   yakin    yol, bitişin 280 m yanından geçip 5 km sonra oraya varır; yan geçişteki dört dakikalık duruş varış sayılmaz
//
//   node derle.mjs && node sinama/akis/arka-plan.mjs [bölüm…]   [--kapi=<n>] [--ekran=<klasör>]
// Çıkış kodu: 0 geçti · 1 en az bir denetim tutmadı ya da beklenmeyen hata.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  tarayiciAc,
  hazirHesap,
  kurulumUret,
  kurulumTanit,
  satirCoz,
  menuSec,
  MENU,
  KISILER,
  bekle,
  dogrula,
  izlemedenCik,
  intikalBaslat,
  intikalDurdur,
  anaEkran,
  panelAc,
  pencereKapat,
  dokun,
  mesafe
} from '../dunya.mjs';
import { KISA_NOKTALAR, cizgi, yolNoktasi, saatliTelefon, ilerlet, sayfaSaati, kayit } from './cekirdek-yardimci.mjs';
import { sozTut } from './yonlendirme-yardimci.mjs';
import { konvoyDurumuAc, metin } from './konvoy-yardimci.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const EKRAN = path.resolve(arg('ekran') || path.join(BURASI, '..', 'cikti', 'arka-plan'));
const KAPI = +(arg('kapi') || 0);
const DK = 60000;
const bas0 = Date.now();
const yaz = (...a) => console.log('[' + ((Date.now() - bas0) / 1000).toFixed(1).padStart(5) + ' sn]', ...a);
// Başka alanın bilinen hatası (cekirdek.mjs ile aynı): karo hatasında Leaflet haritasız kalan karoyu işler; başarısızlık sayılmaz
const BILINEN_HATA = /reading '_fadeAnimated'/;
// sayfanın saat dilimiyle (telefonlar Europe/Istanbul) "SS.DD"
const hm = t =>
  new Date(t).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).replace(':', '.');
// t'nin (verilen kaymalarla) "SS.DD" yazılışları: dakika sınırındaki saat iki türlü yazılabilir
const saatler = (t, K = [-20000, 0, 20000]) => K.map(f => hm(t + f));
// Bilgi notundaki geçiş ve varış maddeleri ile saatleri: { YKN-1: 'SS.DD', …, YBN: 'SS.DD' }
const notSaatleri = not =>
  Object.fromEntries(
    [...not.matchAll(/^\d+\. (YKN(?:-\d+)?|YBN) \(.*?saat (\d\d\.\d\d).*?(geçilmiştir|intikal tamamlanmıştır)\.$/gm)].map(m => [m[1], m[2]])
  );

/** Sunucudaki şifreli satırı çözer (yalnız doğrulama için). */
const satirIcerik = (sunucu, K, ek = '') => {
  const s = sunucu.satir(K.kimlik.kanal, ek);
  return s ? satirCoz(K, s.veri) : null;
};
/** Güzergahın yol verisi gelsin (yola ortasından başlayan telefon). */
const yolGelsin = t =>
  bekle(async () => (await ilerlet(t, 1000), t.page.evaluate(() => sapmaYolVar())), {
    aciklama: t.ad + ': güzergahın yol verisi gelmedi',
    zamanAsimi: 30000,
    aralik: 100
  });
/** Ekran kilidi / başka uygulamaya geçiş: belge gizli görünür ve görünürlük olayı gelir (cekirdek.mjs "arkaplan" ile aynı). */
const gizli = (t, g) =>
  t.page.evaluate(g => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, g);
// "Yola çıktınız mı?" şeridi (395): açıksa yazısı, değilse ''
const serit = t =>
  t.page.evaluate(() => {
    const e = document.getElementById('ucBant');
    return e && e.classList.contains('acik') ? e.innerText.replace(/\s+/g, ' ').trim() : '';
  });
/* Yolun köşeleri (kilitliYol `bacak`): güzergahın gerçek yolu ve o yoldan yanıt veren sahte yol servisi. Yoksa noktalar arası düz çizgi */
const koseler = (N, bacak) => N.slice(1).reduce((L, b, i) => L.concat(bacak(N[i], b).slice(1)), [N[0]]);
const gercekYol = (noktalar, bacak) => {
  const N = noktalar.map(p => [p[4], p[5]]);
  return (bacak ? koseler(N, bacak) : N).map(p => ['', '', '', '', ...p]);
};
const yolServisi = bacak => url => {
  const N = decodeURIComponent(/\/route\/v1\/[a-z]+\/([^/?]+)/.exec(url.pathname)[1])
      .split(';')
      .map(x => x.split(',').map(Number).reverse()),
    boy = L => L.slice(1).reduce((d, p, i) => d + mesafe(L[i], p), 0),
    yol = d => ({ distance: d, duration: d / 22 }),
    legs = N.slice(1).map((b, i) => ({ ...yol(boy(bacak(N[i], b))), steps: [], summary: '' })),
    L = koseler(N, bacak);
  return {
    durum: 200,
    tur: 'application/json',
    govde: JSON.stringify({
      code: 'Ok',
      routes: [{ ...yol(boy(L)), geometry: { type: 'LineString', coordinates: L.map(p => [p[1], p[0]]) }, legs }],
      waypoints: N.map(p => ({ location: [p[1], p[0]], name: '' }))
    })
  };
};

async function main() {
  const K = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
  const dunya = await dunyaKur({ kurulum: K, uygulama: { port: KAPI } });
  const { sunucu } = dunya;
  const tarayici = await tarayiciAc();
  const c = cizgi(KISA_NOKTALAR);
  const telefonlar = [],
    hatalar = [],
    bilgi = [];
  // sahte saatli telefon (saat kendiliğinden akar; ilerlet ileri sarar), yerel kurulum, uzaktan izleme kapalı
  const telefon = async (ad, sec) => {
    const t = await saatliTelefon(tarayici, sunucu, {
      url: dunya.url,
      ad,
      kurulum: K,
      kurulumYolu: 'yerel',
      ...sec,
      depo: { ...((sec.kurulumYolu || 'yerel') === 'link' ? {} : { it_izle: 0 }), ...(sec.depo || {}) }
    });
    telefonlar.push(t);
    return t;
  };
  /* Kilitli telefon denemelerinin ortak düzeni (v260). P: yolculuk [[sn, metre], …], aralar düz hızla; yolun sonundan ötesi intikalden
     sonra gidilen başka yoldur (kuzeye). Sunucunun saati telefonları izler; telefonların saati yolculuğunkinden geri kalmaz (kay: yanlış
     saatli telefon, ms). Başka güzergah: noktalar; bacak(a, b): iki yer arasındaki yolun köşeleri (yol servisi de öyle yanıtlar, araç da
     oradan gider); yan(m): aracın yoldan uzaklığı [kuzeye, doğuya] (m). Bölüm `kapat` ile biter */
  const kilitliYol = (no, P, { noktalar = KISA_NOKTALAR, bacak = null, yan = null } = {}) => {
    const K_ = kurulumUret({ noktalar, birlik: 'Sınama Taburu' });
    kurulumTanit(sunucu, K_);
    const S0 = Date.now() + 5000,
      an0 = sunucu._an,
      osrm0 = sunucu.dis.ayar.osrm,
      yol = cizgi(gercekYol(noktalar, bacak)),
      izleyen = [],
      araclar = [], // [telefon, (sn) => metre]: kendi yolundan giden öbür araçlar
      kaymis = new Map();
    if (bacak) sunucu.dis.ayar.osrm = yolServisi(bacak);
    let ileri = 0,
      yuruten = null,
      kilitli = '';
    sunucu._an = () => an0.call(sunucu) + ileri;
    const metre = s => {
        let i = 1;
        while (i < P.length - 1 && P[i][0] < s) i++;
        const [a, m] = P[i - 1],
          [b, n] = P[i];
        return m + (n - m) * Math.max(0, Math.min(1, (s - a) / (b - a)));
      },
      hizi = (f, s) => f(s + 0.5) - f(s - 0.5),
      yerde = m => {
        const l = yolNoktasi(yol, m).ll,
          [k, d] = yan ? yan(m) : [0, 0];
        return [l[0] + (Math.max(0, m - yol.top) + k) / 111195, l[1] + d / (111195 * Math.cos((l[0] * Math.PI) / 180))];
      },
      yer = s => yerde(metre(s)),
      kalan = async t => S0 + D.s * 1000 + (kaymis.get(t) || 0) - (await sayfaSaati(t)),
      esle = async t => {
        const kal = await kalan(t);
        if (kal > 0) await ilerlet(t, kal);
      };
    const D = {
      K: K_,
      s: 0,
      yol,
      metre,
      yer,
      an: s => S0 + s * 1000,
      hesap: (kisi, sec = {}) => hazirHesap(sunucu, K_, { profil: KISILER[kisi], ...sec }),
      // yürüten telefon (kurucu)
      async yurutenAc(kay = 0, sec = {}) {
        yuruten = await telefon('T' + no + '-yuruten', {
          kurulum: K_,
          hesap: D.hesap('kurucu', { kurucu: true }),
          konum: yer(0),
          saat: S0 + kay,
          ...sec
        });
        kaymis.set(yuruten, kay);
        return yuruten;
      },
      // takip t'ye geçti: araç konumu artık ona gelir, kilitlenip açılan odur
      yurutenDegis(t) {
        yuruten = t;
        kilitli = '';
      },
      // izleyen telefon: izle doğruysa izleme açık (link), değilse boşta (izleme kendiliğinden açılmalı)
      async izleyenAc(ad, h, izle, { kay = 0, konum = null } = {}) {
        const t = await telefon(ad + no + '-izleyen', {
          kurulum: K_,
          kurulumYolu: izle ? 'link' : 'yerel',
          hesap: h,
          konum,
          saat: S0 + D.s * 1000 + kay
        });
        kaymis.set(t, kay);
        izleyen.push(t);
        return t;
      },
      // öbür aracın telefonu; m(sn): yolun kaçıncı metresinde
      async aracAc(ad, h, m) {
        const t = await telefon(ad + no + '-arac', { kurulum: K_, hesap: h, konum: yerde(m(D.s)), saat: S0 + D.s * 1000 });
        araclar.push([t, m]);
        return t;
      },
      async git(bit, adim = 5) {
        while (D.s < bit) {
          D.s = Math.min(bit, D.s + adim);
          const L = (yuruten && !kilitli ? [[yuruten, metre]] : []).concat(araclar.filter(([t]) => t !== yuruten));
          for (const [t, m] of L) {
            const l = yerde(m(D.s));
            await t.konumAyarla(l[0], l[1], { hiz: hizi(m, D.s), dogruluk: 6 });
            await esle(t);
          }
          for (const t of izleyen.concat(kilitli === 'yasar' ? yuruten : [])) await esle(t);
          ileri = Math.max(ileri, S0 + D.s * 1000 - Date.now());
          await new Promise(r => setTimeout(r, 80));
        }
      },
      async yolaCik() {
        await D.git(D.s + 5);
        await yuruten.page.evaluate(() => document.getElementById('anaYol').click());
      },
      // ekran kapanır, konum gelmez: sayfa donar (iPhone) ya da yasar doğruysa saati işler, zamanlayıcıları çalışır (Android)
      async kilitle(yasar) {
        await gizli(yuruten, true);
        await yuruten.konumHatasi(2);
        kilitli = yasar ? 'yasar' : 'donuk';
        if (yasar) return;
        await ilerlet(yuruten, 1000);
        await yuruten.page.clock.pauseAt((await sayfaSaati(yuruten)) + 1000);
      },
      async kilitAc(t = yuruten) {
        await t.page.clock.fastForward(Math.max(0, await kalan(t)));
        await t.page.clock.resume();
        await gizli(t, false);
        if (t === yuruten) kilitli = '';
      },
      // telefon ansızın kapanır: uygulamanın gizlenme olayı işlemez, son yayın giderken gönderilendir
      async oldur() {
        await yuruten.page.evaluate(() => window.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true));
        await yuruten.page.goto('about:blank');
        kilitli = 'kapali';
      },
      // uygulama kapanmıştı (telefon arkada kalanı kapattı ya da ansızın kapandı): sayfa şimdiki saatte baştan yüklenir
      async yenidenYukle() {
        if (kilitli !== 'kapali') await yuruten.page.goto('about:blank');
        await yuruten.page.clock.fastForward(Math.max(0, await kalan(yuruten)));
        await yuruten.page.clock.resume();
        await yuruten.git();
        kilitli = '';
      },
      // izleyen telefonun ekranı: aracın gerçek yerine uzaklığı (m; s: şimdi), bant, varış, liste, not
      async ekran(t, s = D.s) {
        const x = await t.page.evaluate(() => {
          document.body.classList.remove('panel-kucuk');
          noktaListYaz();
          const y = i => document.getElementById(i).innerText.replace(/\s+/g, ' ').trim(),
            ana = kdAna();
          return {
            izliyor: document.body.classList.contains('komutan'),
            kesik: document.body.classList.contains('kesik'),
            p: durumYuku(true).p,
            ll: (ana || {}).ll,
            durum: ana ? kdAnaSatir(ana).d[1] : '',
            hiz: document.body.classList.contains('hareket') ? y('nhV') : '',
            mola: !!yolMola(),
            bant: y('ybKm') + ' ' + y('ybAd'),
            varis: y('neVar'),
            son: y('kmtSon'),
            // izleme bitince kutunun kendisi kalkar, yazısı durur
            madde: document.getElementById('kmt').offsetHeight
              ? [y('kmtMadde'), document.getElementById('kmtMadde').offsetHeight]
              : ['', 0],
            liste: [...document.querySelectorAll('#noktaList .nk')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
            not: window.notMetni()
          };
        });
        dogrula(!x.madde[0] === !x.madde[1], 'son madde satırı boşken yer kaplamamalı, doluyken görünmeli: ' + x.madde);
        return { ...x, fark: x.ll ? Math.round(mesafe(x.ll, yer(s))) : null };
      },
      // izleyen telefonun ekranı istenen hâle gelince (en çok 60 saniyelik yolculuk)
      async gorunce(t, bul, aciklama) {
        for (const son = D.s + 60; ; await D.git(D.s + 5)) {
          const x = await D.ekran(t);
          if (bul(x)) return x;
          dogrula(D.s < son, aciklama + ': ' + JSON.stringify(x));
        }
      },
      // t'nin kaydındaki olay (yazılana dek yolculuk 5'er saniye ilerler)
      olay: (t, bul, aciklama) =>
        bekle(async () => (await D.git(D.s + 5), ((await kayit(t)).s.e || []).find(bul)), { aciklama, zamanAsimi: 40000, aralik: 100 }),
      kapat: () => {
        sunucu._an = an0;
        sunucu.dis.ayar.osrm = osrm0;
      }
    };
    return D;
  };
  // n0'dan sonra gruba giden haberler
  const haberler = n0 => sunucu.bildirimler.slice(n0).map(b => b.metin || '');
  const ALINDI = /uygulama arka plana alındı/;
  const bolumler = {
    async kart() {
      const h = hazirHesap(sunucu, K, { profil: KISILER.kurucu, kurucu: true }),
        ESKI = { it_izci: { g: { ab12: Date.now() - 86400e3 }, k: [Date.now() - 86400e3, 39.7, 34.5] }, it_izGiz: { t: 1 } },
        kart = t =>
          t.page.evaluate(() => {
            const el = document.getElementById('eskiTakip'),
              p = document.getElementById('panel');
            if (!el) return null;
            const r = el.getBoundingClientRect(),
              u = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return {
              yazi: [...el.querySelectorAll('b, p, button')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
              gorunur: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && el.contains(u),
              tasma: p.scrollHeight - p.clientHeight
            };
          }),
        kayitlar = async t => [await t.depoOku('it_izci'), await t.depoOku('it_izGiz')],
        ac = (ad, depo, sec = {}) => telefon(ad, { hesap: h, konum: yolNoktasi(c, 0).ll, depo, ...sec }),
        cikti = (t, ne) =>
          bekle(async () => (await ilerlet(t, 3000), kart(t)), {
            aciklama: t.ad + ': kart çıkmadı, ' + ne,
            zamanAsimi: 15000,
            aralik: 100
          });

      const T = await ac('T1-kurmus', ESKI),
        x = await cikti(T, 'açılışta');
      dogrula(
        JSON.stringify(x.yazi) ===
          JSON.stringify([
            'Traccar artık gerekmiyor',
            'Konumunuzu artık yalnız bu uygulama, şifreleyerek gönderir. Traccar Client kuruluysa telefonunuzdan silin.',
            'Tamam'
          ]) && x.gorunur,
        'kart: ' + JSON.stringify(x)
      );
      await T.ekranGoruntusu(path.join(EKRAN, 'kart.png'));
      // yola çıkınca kalkar, durunca döner; "Tamam" iki kaydı siler, bir daha çıkmaz
      const sur = async (m0, hiz) => {
        for (let i = 1; i <= 4; i++) {
          const l = yolNoktasi(c, m0 + i * hiz * 3).ll;
          await T.konumAyarla(l[0], l[1], { hiz, dogruluk: 6 });
          await ilerlet(T, 3000);
        }
      };
      await intikalBaslat(T);
      await sur(0, 15);
      dogrula(!(await kart(T)), 'yolda kart kalkmadı');
      dogrula((await kayitlar(T))[0], 'yola çıkınca kayıt silindi: kart bir daha çıkmaz');
      await sur(180, 0);
      await cikti(T, 'durunca');
      await intikalDurdur(T);
      await cikti(T, 'takip durunca');
      await T.page.click('#eskiTakip button');
      await T.page.waitForSelector('#eskiTakip', { state: 'detached' });
      dogrula(JSON.stringify(await kayitlar(T)) === '[null,null]', '"Tamam"dan sonra kalan kayıtlar: ' + JSON.stringify(await kayitlar(T)));
      await T.yenile();
      await ilerlet(T, 15000);
      dogrula(!(await kart(T)), '"Tamam"dan sonra yeniden açılışta kart çıktı');

      // Traccar'ı kurmuş ama konumu bilinmeyen telefon da silmelidir; küçük ekranda ana ekran taşmaz
      const S = await ac('S1-kucuk', { it_izci: { k: ESKI.it_izci.k } }, { baglam: { viewport: { width: 320, height: 568 } } });
      await cikti(S, 'küçük ekranda');
      await anaEkran(S);
      await ilerlet(S, 1000);
      const k = await kart(S);
      dogrula(k && k.gorunur && k.tasma <= 0 && k.yazi[2] === 'Tamam', '320×568 ekranda: ' + JSON.stringify(k));
      await S.ekranGoruntusu(path.join(EKRAN, 'kart-kucuk.png'));

      // "Sonra" demiş, hiç kurmamış telefon: kart yok, eski kayıtlar açılışta silinir
      const N = await ac('N1-kurmamis', { it_izci: { s: Date.now() + 86400e3 }, it_izGiz: { t: 1 } });
      await ilerlet(N, 15000);
      dogrula(!(await kart(N)), 'Traccar kurmamış telefonda kart çıktı');
      dogrula(
        JSON.stringify(await kayitlar(N)) === '[null,null]',
        'kurmamış telefonda kalan kayıtlar: ' + JSON.stringify(await kayitlar(N))
      );
      yaz('   · kart çıktı, yolda kalktı, durunca döndü; "Tamam" iki kaydı sildi; 320×568’de taşmıyor; kurmamış telefonda sessiz silindi');
    },

    async kisi() {
      const D = kilitliYol(2, [
        [20, 0],
        [140, 240]
      ]);
      try {
        const hP = D.hesap('surucu'),
          P = await telefon('P2-kisi', { kurulum: D.K, hesap: hP, konum: D.yer(0), saat: D.an(0) });
        D.yurutenDegis(P);
        await menuSec(P, MENU.canliKonum);
        await P.page.waitForSelector('#canliSerit');
        await D.git(120);
        const A = await D.izleyenAc('A', D.hesap('bolukKomutani'), false),
          sec = '#kdIc [data-arac="' + hP.c + '"]',
          satir = async (desen, ne) =>
            bekle(
              async () => {
                await D.git(D.s + 1);
                const x = await A.page
                  .locator(sec)
                  .first()
                  .innerText({ timeout: 1000 })
                  .then(x => x.replace(/\s+/g, ' ').trim())
                  .catch(() => '');
                return desen.test(x) && x;
              },
              { aciklama: ne + ' komutanda kişinin satırı ' + desen, zamanAsimi: 20000, aralik: 200 }
            );
        await konvoyDurumuAc(A);
        await satir(/Son konum: (az önce|şimdi|1 dk önce)/, 'yürürken');
        await D.kilitle();
        const kilit = D.s;
        await D.git(kilit + 270, 15);
        const s1 = await satir(/Son konum: [45] dk önce/, 'telefonu dört buçuk dakikadır kilitliyken');
        dogrula(!/Konum yok/.test(s1), 'dört dakikada "Konum yok" yazdı: ' + s1);
        await D.git(kilit + 690, 30);
        const s2 = await satir(/Son konum: 1[12] dk önce/, 'telefonu on bir dakikadır kilitliyken');
        dogrula(/Konum yok/.test(s2), 'on bir dakikadır susan kişi: ' + s2);
        await A.page.locator(sec).locator('[data-is="goster"]').click();
        await A.page.waitForSelector('#ovAracD.open', { timeout: 15000 });
        const d = await metin(A, '#ovAracD');
        dogrula(/Son konum\s*1[12] dk önce/.test(d) && !/arka plan/i.test(d), 'ayrıntıda son konum: ' + d.slice(0, 300));
        await A.page.click('#ovAracD [data-is="not"]');
        await A.page.waitForSelector('#ovKisiNot.open', { timeout: 15000 });
        const kn = await A.page.evaluate(() => document.getElementById('knMetin').value);
        dogrula(
          saatler(D.an(kilit)).some(x => kn.includes('Saat ' + x + ' itibarıyla')),
          'komutanın notunda son konumun saati (' + hm(D.an(kilit)) + ') yok: ' + kn
        );
        await pencereKapat(A, 'ovKisiNot');
        await pencereKapat(A, 'ovAracD');
        await D.kilitAc();
        await D.git(D.s + 20);
        const s3 = await satir(/Son konum: (az önce|şimdi)/, 'telefon açılınca');
        dogrula(!/Konum yok/.test(s3), 'telefon açılınca: ' + s3);
        yaz('   · "' + s1 + '" → "' + s2 + '" → "' + s3 + '"');
      } finally {
        D.kapat();
      }
    },

    async kilit() {
      const GECIS = 20 + c.D[1] / 22;
      for (const yasar of [false, true]) {
        const D = kilitliYol(yasar ? 19 : 3, [
          [20, 0],
          [20 + 11000 / 22, 11000]
        ]);
        try {
          const n0 = sunucu.bildirimler.length,
            T = await D.yurutenAc(),
            A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true);
          await D.yolaCik();
          await D.git(100);
          const once = await D.ekran(A);
          dogrula(
            once.izliyor && once.fark < 700 && once.durum === 'Yolda' && +once.hiz > 60,
            'kilitten önce komutanda: ' + JSON.stringify(once)
          );
          await D.kilitle(yasar);
          const son = D.metre(100);
          for (const sn of [170, 220, 280, 330]) {
            await D.git(sn, 10);
            const x = await D.ekran(A);
            dogrula(
              x.izliyor && !x.kesik && x.durum === 'Yolda' && x.hiz === '–' && !/duruyor/i.test(x.son + x.madde),
              'giderken kilitlenen telefonun aracı komutanda: ' + JSON.stringify(x)
            );
            dogrula(
              x.p >= son - 300 && x.p <= Math.min(D.metre(D.s), D.yol.D[1]) + 300,
              'ilerleme ' + x.p + ' m, araç ' + Math.round(D.metre(D.s)) + ' m'
            );
            dogrula(/ ?~\d\d\.\d\d$/.test(x.liste[1]), 'geçildiği bilinmeyen nokta geçilmiş görünüyor: ' + JSON.stringify(x.liste));
          }
          await D.git(340);
          await D.kilitAc();
          const e = await D.olay(T, x => x.k === 1 && x.t === 'gec', 'kilit açılınca YKN-1 geçişi yazılmadı');
          dogrula(
            Math.abs(e.ts - D.an(GECIS)) < 45000 && e.yk,
            'YKN-1 ' + hm(e.ts) + (e.yk ? ' (tahmini)' : '') + ', gerçekte ' + hm(D.an(GECIS))
          );
          await D.git(D.s + 30);
          const x = await D.ekran(A);
          dogrula(
            x.fark < 700 && +x.hiz > 60 && x.liste[1].endsWith(' ' + hm(e.ts)),
            'kilit açılınca komutanda (YKN-1 ' + hm(e.ts) + '): ' + JSON.stringify(x)
          );
          const B = haberler(n0);
          dogrula(B.filter(b => ALINDI.test(b)).length === 1, '"arka plana alındı" haberi bir kez gitmeli: ' + JSON.stringify(B));
          const y1 = B.filter(b => /YKN-1/.test(b));
          dogrula(y1.length === 1 && y1[0].includes(hm(e.ts)), 'YKN-1 haberi (kayıtta ' + hm(e.ts) + '): ' + JSON.stringify(B));
          yaz(
            '   · ' +
              (yasar ? 'sayfası yaşayan (Android)' : 'sayfası donan (iPhone)') +
              ' telefon: kilitliyken "Yolda · –"; açılınca YKN-1 ' +
              hm(e.ts) +
              ' (gerçekte ' +
              hm(D.an(GECIS)) +
              '); haberler: ' +
              JSON.stringify(B)
          );
        } finally {
          D.kapat();
        }
      }
    },

    async varis() {
      const VAR = Math.round(20 + c.top / 25),
        D = kilitliYol(4, [
          [20, 0],
          [VAR, c.top]
        ]);
      try {
        const n0 = sunucu.bildirimler.length,
          T = await D.yurutenAc(),
          A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true);
        await D.yolaCik();
        await D.git(60);
        await D.kilitle();
        await D.git(VAR + 120, 20);
        const k = await D.ekran(A);
        dogrula(!/Varıldı/.test(k.bant + k.liste + k.durum), 'varıldığı bilinmezken komutanda "Varıldı" yazdı: ' + JSON.stringify(k));
        await D.kilitAc();
        const acilis = D.an(D.s),
          e = await D.olay(T, x => x.k === 3 && x.t === 'var', 'bitişte açılan telefonda varış yazılmadı'),
          L = (await kayit(T)).s.e;
        dogrula(e.yk && Math.abs(e.ts - acilis) < 45000, 'varış ' + hm(e.ts) + ', telefon ' + hm(acilis) + ' açıldı: ' + JSON.stringify(e));
        dogrula(
          [1, 2].every(i => L.some(q => q.k === i && q.t === 'gec' && q.yk && q.ts > D.an(20) && q.ts < e.ts)),
          'kilitliyken geçilen noktalar tahmini saatle yazılmadı: ' + JSON.stringify(L)
        );
        const x = await D.gorunce(A, x => notSaatleri(x.not).YBN, 'komutanın notunda varış yok'),
          ts = (k, t) => hm(L.find(q => q.k === k && q.t === t).ts);
        dogrula(/^Varıldı/.test(x.bant) && !x.kesik, 'varan konvoy komutanda: ' + JSON.stringify(x));
        dogrula(
          JSON.stringify(notSaatleri(x.not)) === JSON.stringify({ 'YKN-1': ts(1, 'gec'), 'YKN-2': ts(2, 'gec'), 'YBN': ts(3, 'var') }),
          'yürütende ' + JSON.stringify(L) + ', komutanın notunda:\n' + x.not
        );
        const B = haberler(n0),
          g = B.findIndex(b => /YKN-2/.test(b)),
          v = B.findIndex(b => /İntikal tamamlandı/.test(b));
        dogrula(g >= 0 && v > g, 'geçiş haberi varıştan sonra gitti: ' + JSON.stringify(B));
        yaz('   · bitişte açıldı: varış ' + hm(e.ts) + ' (tahmini); komutanda "' + x.bant + '"; haberler: ' + JSON.stringify(B));
      } finally {
        D.kapat();
      }
    },

    async duran() {
      const DUR = 140,
        KALK = DUR + 1200,
        D = kilitliYol(5, [
          [20, 0],
          [DUR, 2640],
          [KALK, 2640],
          [KALK + 400, 11440]
        ]);
      try {
        const T = await D.yurutenAc(),
          hZ = D.hesap('bolukKomutani'),
          A = await D.izleyenAc('A', hZ, true);
        await D.yolaCik();
        await D.git(DUR + 60);
        await D.kilitle();
        await D.git(DUR + 240, 15);
        const a1 = await D.ekran(A);
        dogrula(!a1.kesik && a1.fark < 150 && a1.durum === 'Duruyor', 'durunca kilitlenen telefonun aracı: ' + JSON.stringify(a1));
        await D.git(DUR + 570, 30);
        const a2 = await D.ekran(A);
        dogrula(
          a2.kesik && a2.fark < 150 && a2.durum === 'Konum yok' && /^Konum yok/.test(a2.bant),
          'sekiz dakikadır susan araç: ' + JSON.stringify(a2)
        );
        // uygulamasını şimdi açan komutan: yayın sekiz buçuk dakikadır eski, izleme yine kendiliğinden açılır
        const B = await D.izleyenAc('B', hZ, false),
          b = await bekle(
            async () => {
              await D.git(D.s + 2);
              const x = await D.ekran(B);
              return x.izliyor && x.fark < 150 ? x : null;
            },
            { aciklama: 'telefonu dokuz dakikadır kilitli yürüten: komutanda izleme açılmadı', zamanAsimi: 20000, aralik: 100 }
          );
        await D.git(KALK + 60, 30);
        await D.kilitAc();
        await D.git(KALK + 150, 10);
        for (const t of [A, B]) {
          const x = await D.ekran(t);
          dogrula(!x.kesik && x.fark < 900 && x.durum === 'Yolda', 'araç kalktıktan 2,5 dk sonra ' + t.ad + ': ' + JSON.stringify(x));
        }
        yaz('   · "' + a1.durum + '" → "' + a2.bant + '"; sonradan açılan telefon: "' + b.bant + '"; araç kalkınca ikisinde de yürüdü');
      } finally {
        D.kapat();
      }
    },

    async molada() {
      const DUR = Math.round(20 + c.D[1] / 22),
        KALK = DUR + 1500,
        D = kilitliYol(6, [
          [20, 0],
          [DUR, c.D[1]],
          [KALK, c.D[1]],
          [KALK + 360, c.top]
        ]);
      try {
        const n0 = sunucu.bildirimler.length,
          T = await D.yurutenAc(),
          A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true);
        await D.yolaCik();
        await D.git(DUR + 40);
        await panelAc(T);
        await T.page.click('#bMolaVer');
        await T.page.waitForSelector('#ovMola.open');
        await T.page.click('#molaTur [data-tur="mola"]');
        await T.page.click('#molaBasla');
        await D.git(DUR + 60);
        await D.kilitle();
        for (const s of [DUR + 180, KALK - 90]) {
          await D.git(s, 30);
          const m = await D.ekran(A);
          dogrula(
            m.mola && !m.kesik && m.fark < 150 && /^Molada/.test(m.bant) && m.durum === 'Mola',
            'molada ' + Math.round((s - DUR) / 60) + ' dakikadır kilitli telefon komutanda: ' + JSON.stringify(m)
          );
        }
        await konvoyDurumuAc(A);
        const kd = (await metin(A, '#kdIc')).replace(/\s+/g, ' ');
        dogrula(/Mola/.test(kd) && !/Konum yok/i.test(kd), 'moladaki ana araç konvoy listesinde susmuş görünüyor: ' + kd);
        await pencereKapat(A, 'ovKd');
        await D.git(KALK + 120, 15);
        await D.kilitAc();
        const e = await D.olay(T, q => q.t === 'mx' && q.bit, 'kilit açılınca mola bitmedi');
        dogrula(Math.abs(e.bit - D.an(KALK)) < 60000, 'yürütenin yazdığı kalkış ' + hm(e.bit) + ', gerçekte ' + hm(D.an(KALK)));
        await D.git(D.s + 30);
        const x = await D.ekran(A),
          b = /mola sona ermiştir\. Saat (\d\d\.\d\d)/.exec(x.not);
        dogrula(!x.mola && !x.kesik && x.fark < 900 && x.durum === 'Yolda', 'kilit açılınca komutanda: ' + JSON.stringify(x));
        dogrula(b && b[1] === hm(e.bit), 'komutanın notunda molanın bitişi (' + hm(e.bit) + '):\n' + x.not);
        const L = haberler(n0).filter(q => /mola/i.test(q));
        dogrula(L.filter(q => q.includes(hm(e.bit))).length === 1, 'molanın bittiği haberi (' + hm(e.bit) + '): ' + JSON.stringify(L));
        dogrula(!haberler(n0).some(q => ALINDI.test(q)), 'molada kilitlenen telefon için haber gitti: ' + JSON.stringify(haberler(n0)));
        yaz('   · mola ' + hm(e.bit) + ' bitti (gerçekte ' + hm(D.an(KALK)) + '); haberler: ' + JSON.stringify(L));
      } finally {
        D.kapat();
      }
    },

    async ozel() {
      const VAR = Math.round(20 + c.top / 25),
        BAK = VAR + 240,
        GIT = VAR + 600,
        D = kilitliYol(7, [
          [20, 0],
          [VAR, c.top],
          [GIT, c.top],
          [GIT + 400, c.top + 8000]
        ]);
      try {
        const T = await D.yurutenAc(),
          A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true);
        await D.yolaCik();
        await D.git(60);
        await D.kilitle();
        await D.git(BAK, 20);
        await D.kilitAc();
        await D.git(BAK + 10);
        dogrula(!((await kayit(T)).s.e || []).some(q => q.t === 'var'), 'on saniyede varış yazıldı: deneme başka şeyi sınıyor');
        await D.kilitle();
        await D.git(GIT + 420, 30);
        await D.kilitAc();
        const e = await D.olay(T, q => q.t === 'var', 'uygulama başka yerde açılınca varış yazılmadı');
        dogrula(Math.abs(e.ts - D.an(BAK)) < 60000, 'yürütenin yazdığı varış ' + hm(e.ts) + ', bitişte görüldüğü an ' + hm(D.an(BAK)));
        await D.git(D.s + 30);
        const suren = await T.page.evaluate(() => document.body.classList.contains('takipte')),
          sonIz = ((await T.depoOku('it_iz_G')) || []).pop(),
          g = satirIcerik(sunucu, D.K, 'g');
        dogrula(!suren, 'varışı geçmişte kalan intikalin takibi sürüyor');
        dogrula(sonIz && mesafe(sonIz, D.yer(VAR + 60)) < 500, 'başka yere gidilen yol geçilen yola yazıldı: ' + JSON.stringify(sonIz));
        dogrula(!(g && g.n && g.n.gy), 'güzergah başka yere gidilen yola uyarlandı');
        const x = await D.ekran(A, VAR + 60);
        dogrula(
          x.izliyor && !x.kesik && /^Varıldı/.test(x.bant) && x.fark < 300 && notSaatleri(x.not).YBN === hm(e.ts),
          'araç 8 km ötede, komutanda (varış ' + hm(e.ts) + '): ' + JSON.stringify(x)
        );
        yaz('   · uygulama 8 km ötede açıldı: varış ' + hm(e.ts) + ' yazıldı, takip kapandı; komutanda "' + x.bant + '"');
      } finally {
        D.kapat();
      }
    },

    async yan() {
      const KAVSAK = [39.7, 34.4533],
        KOY = [39.736, 34.4533],
        yanda = q => q[0] > 39.701;
      // telefon, köye sapmadan kilitlenir; ana yola çıkılınca ya da daha dönüş yolundayken açılır
      for (const [no, ACIK, nerede] of [
        [8, 300, 'ana yola çıkınca'],
        [20, 100, 'dönüş yolunda']
      ]) {
        const D = kilitliYol(
            no,
            [
              [20, 0],
              [930, 20000]
            ],
            {
              noktalar: [KISA_NOKTALAR[0], ['YKN-1', 'YKN-1', 'Dereköy', '', ...KOY, 0], KISA_NOKTALAR[3]],
              bacak: (a, b) => (yanda(a) === yanda(b) ? [a, b] : [a, KAVSAK, b])
            }
          ),
          DON = Math.round(20 + D.yol.D[2] / 22); // köyden dönülen an
        try {
          const T = await D.yurutenAc(),
            A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true),
            L = [];
          await D.yolaCik();
          await D.git(DON - 300);
          await D.kilitle();
          await D.git(DON + ACIK, 20);
          await D.kilitAc();
          await D.git(DON + ACIK + 40);
          while (D.s < 900) {
            await D.git(D.s + 20, 10);
            const x = await D.ekran(A),
              geride = Math.round(D.metre(D.s) - x.p);
            L.push([D.s, x.p, geride]);
            dogrula(x.izliyor && !x.kesik && x.fark < 900, 'telefon ' + nerede + ' açıldı, araç yerinde değil: ' + JSON.stringify(x));
            /* köy yolu gidiş dönüş aynıdır: orada açılan telefon köye varılıp varılmadığını bilemez, yol dönüldüğü yere göre kısalır (393);
               ana yolda açılanın ilerlemesi hemen doğrudur */
            if (ACIK === 300)
              dogrula(geride > -400 && geride < 900, 'ilerleme [sn, m, gerçeğin kaç m gerisinde]: ' + JSON.stringify(L.slice(-4)));
          }
          const e = ((await kayit(T)).s.e || []).find(q => q.k === 1 && q.t === 'gec'),
            satir = (await D.ekran(A)).liste.find(x => /Dereköy/.test(x)) || '';
          dogrula(
            e && e.yk && Math.abs(e.ts - D.an(DON)) < 3 * DK,
            'telefon ' + nerede + ' açıldı, köyün saati (gerçekte ' + hm(D.an(DON)) + '): ' + JSON.stringify(e)
          );
          dogrula(satir.includes(hm(e.ts)), 'komutanın listesinde köy (' + hm(e.ts) + '): ' + satir);
          yaz('   · köye kilitliyken girilip dönüldü, telefon ' + nerede + ' açıldı: "' + satir + '" (gerçekte ' + hm(D.an(DON)) + ')');
        } finally {
          D.kapat();
        }
      }
    },

    async olu() {
      const KILIT = 1160,
        D = kilitliYol(9, [
          [20, 0],
          [2020, 10000]
        ]);
      try {
        await D.yurutenAc();
        const A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true, { konum: [39.9, 32.8] });
        await D.yolaCik();
        await D.git(KILIT, 20);
        const n0 = sunucu.bildirimler.length;
        await D.kilitle();
        await A.konumHatasi(3); // komutanın kendi konumu da gelmiyor
        await D.git(KILIT + 660, 20);
        const B = haberler(n0),
          x = await D.ekran(A);
        dogrula(B.filter(b => ALINDI.test(b)).length === 1, '"arka plana alındı" haberi: ' + JSON.stringify(B));
        dogrula(
          x.izliyor &&
            x.kesik &&
            /^Konum yok Son konum \d\d\.\d\d · 1[01] dk önce$/.test(x.bant) &&
            !/duruyor/i.test(x.son + x.madde + x.durum),
          'on bir dakikadır konumu gelmeyen araç: ' + JSON.stringify(x)
        );
        // izleyen telefonun kendi konumu gelmiyorken yakındaki yerlerin uzaklığı konvoydan ölçülmez
        const ben = await A.page.evaluate(() => yerKonumum());
        dogrula(!ben || mesafe(ben, x.ll) > 50000, 'izleyen telefon konvoyun yerini kendi yeri sayıyor: ' + ben);
        yaz('   · haber bir kez gitti; komutanda "' + x.bant + '"');
      } finally {
        D.kapat();
      }
    },

    async temiz() {
      const IPTAL = 200,
        IKINCI = 2400,
        D = kilitliYol(10, [
          [20, 0],
          [IPTAL, 3600],
          [IPTAL + 60, 3600],
          [900, c.top + 8000],
          [960, c.top + 8000],
          [1700, 0],
          [IKINCI, 0],
          [IKINCI + 400, 7200]
        ]);
      try {
        const T = await D.yurutenAc(),
          hZ = D.hesap('bolukKomutani'),
          disi = async (t, ne) => {
            const L = (await t.depoOku('it_iz_G')) || [],
              U = L.filter(q => Math.abs(q[0] - 39.7) > 0.03);
            dogrula(L.length > 1 && !U.length, ne + ' (' + L.length + ' nokta): ' + JSON.stringify(U.slice(0, 3)));
          };
        await D.yolaCik();
        await D.git(60);
        // izleme kendiliğinden açılır
        const B = await D.izleyenAc('B', hZ, false),
          ac = ne =>
            bekle(async () => (await D.git(D.s + 3), (await D.ekran(B)).izliyor), { aciklama: ne, zamanAsimi: 20000, aralik: 100 });
        await ac('yürüyen intikal kendiliğinden izlenmedi');
        await D.git(IPTAL - 20);
        await disi(B, 'ilk konvoyun izi');
        // intikal iptal edilir; araç başka yere gidip çıkışa döner, yolda telefona bakılır. Bu sırada komutan izlemeyi kapatmıştır
        await D.git(IPTAL + 10);
        await intikalDurdur(T);
        await D.kilitle();
        await D.git(IPTAL + 40);
        await izlemedenCik(B);
        await D.git(920, 45);
        await D.kilitAc();
        await D.git(940);
        await D.kilitle();
        await D.git(IKINCI - 30, 45);
        await D.kilitAc();
        await D.git(IKINCI - 5);
        await intikalBaslat(T, { yeni: true });
        await D.git(IKINCI + 60);
        await ac('ikinci intikal kendiliğinden izlenmedi');
        await D.git(IKINCI + 150);
        await disi(T, 'iki intikal arasında gidilen yol yürütende yeni konvoyun izine yazıldı');
        await disi(B, 'iki intikal arasında gidilen yol yeni konvoyun izine yazıldı');
        const x = await D.ekran(B);
        dogrula(x.fark < 900 && !x.kesik, 'ikinci intikal komutanda: ' + JSON.stringify(x));
        yaz('   · iki izleme de temiz başladı; ikinci intikalde araç ' + x.fark + ' m farkla yerinde');
      } finally {
        D.kapat();
      }
    },

    async kisa() {
      const D = kilitliYol(11, [
        [20, 0],
        [820, 12000]
      ]);
      try {
        const T = await D.yurutenAc(),
          A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true),
          n0 = sunucu.bildirimler.length,
          L = [],
          // komutanda araç "Duruyor" görünmez, ilerlemesi hiç geri gitmez, aracın önüne de geçmez
          yerinde = async ne => {
            const x = await D.ekran(A);
            L.push(x.p);
            dogrula(
              x.izliyor && x.p >= (L[L.length - 2] || 0) - 50 && x.p < D.metre(D.s) + 300 && x.durum === 'Yolda' && x.hiz === '–',
              ne + ' ' + JSON.stringify(L) + ': ' + JSON.stringify(x)
            );
          };
        await D.yolaCik();
        await D.git(220);
        await D.kilitle();
        await D.git(320, 15);
        await yerinde('kilitliyken');
        // iki saniye bakılıp yeniden kilitlenir: konum daha gelmedi, telefonun bildiği yer iki dakika öncekidir
        await D.kilitAc();
        await ilerlet(T, 2000);
        await D.kilitle();
        await D.git(D.s + 10);
        await yerinde('iki saniye bakılınca');
        // altı saniye bakılır, konum gelir; hız daha doğrulanmadan (0 görünürken) yeniden kilitlenir
        await D.git(400, 15);
        await D.kilitAc();
        await D.git(D.s + 6, 2);
        await D.kilitle();
        await D.git(D.s + 10);
        await yerinde('altı saniye bakılınca');
        await D.git(500, 15);
        // iPhone arkada kalan uygulamayı kapatmış: sayfa baştan yüklenir; konum hemen gelir (ilk sefer) ya da daha gelmemiştir
        for (const konumsuz of [false, true]) {
          const l = D.yer(D.s);
          await T.page.evaluate(k => localStorage.setItem('__sinama_konum', JSON.stringify(k)), {
            enlem: l[0],
            boylam: l[1],
            dogruluk: 10,
            hiz: 15,
            yon: null
          });
          if (konumsuz) await T.page.addInitScript(() => window.__sinamaKonum && window.__sinamaKonum.hataVer(2));
          await D.yenidenYukle();
          await ilerlet(T, 2000);
          await D.kilitle();
          await D.git(D.s + 10);
          await yerinde('yeniden yüklenip kilitlenince' + (konumsuz ? ' (konumsuz)' : ''));
          await D.git(D.s + 60, 15);
          await yerinde('bir dakika sonra' + (konumsuz ? ' (konumsuz)' : ''));
        }
        const B = haberler(n0).filter(b => ALINDI.test(b) || /yeniden başladı/.test(b));
        dogrula(B.length === 1 && ALINDI.test(B[0]), 'kısa bakışlarda haber yinelendi: ' + JSON.stringify(B));
        yaz('   · dört kısa bakışta haber yinelenmedi; komutanda hep "Yolda", ilerleme (m): ' + L.join(' → '));
      } finally {
        D.kapat();
      }
    },

    async tahmin() {
      const D = kilitliYol(12, [
        [20, 0],
        [820, 12000]
      ]);
      try {
        const T = await D.yurutenAc(),
          A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true);
        await D.yolaCik();
        await D.git(200);
        // telefon haber veremeden kapanır (pili bitti): son yayını giderken gönderdiğidir
        await D.oldur();
        await D.git(290, 10); // daha sonra tahmin, geçildiği bilinmeyen ilk noktanın 1,5 km önünde durur
        const x0 = await D.ekran(A);
        dogrula(
          x0.izliyor && !x0.kesik && x0.fark < 600 && x0.p > D.metre(200) + 300,
          'yayını ansızın kesilen araç son hızıyla yürümedi: ' + JSON.stringify(x0)
        );
        // uygulama yeniden açılır, konum gelmeden mola verilir: yayını kapandığı andaki ilerlemeyi taşır
        await T.page.addInitScript(() => window.__sinamaKonum && window.__sinamaKonum.hataVer(2));
        await D.yenidenYukle();
        await ilerlet(T, 2000);
        await panelAc(T);
        await T.page.click('#bMolaVer');
        await T.page.waitForSelector('#ovMola.open');
        await T.page.click('#molaBasla');
        await ilerlet(T, 2000);
        await D.kilitle(); // konum hiç gelmeden kilitlenir
        const x = await D.gorunce(A, x => x.mola, 'mola komutanda görünmedi');
        dogrula(!x.kesik && x.p >= x0.p, 'konumu gelmeden açılan telefon aracı geri götürdü: ' + x0.p + ' m → ' + JSON.stringify(x));
        yaz('   · bir buçuk dakikadır konumsuz araç ' + x0.fark + ' m farkla yerinde; konumsuz telefonda verilen mola onu geri götürmedi');
      } finally {
        D.kapat();
      }
    },

    async dur() {
      const DUR = 370,
        D = kilitliYol(13, [
          [20, 0],
          [DUR, 7000],
          [DUR + 60, 7000],
          [DUR + 660, 20000]
        ]);
      try {
        const T = await D.yurutenAc(),
          A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true);
        await D.yolaCik();
        await D.git(DUR + 20, 10);
        await intikalDurdur(T);
        await D.kilitle();
        await D.git(DUR + 720, 20); // araç bitişten geçip 8 km daha gitti
        const x = await D.ekran(A, DUR + 30);
        dogrula(
          x.fark < 300 && Math.abs(x.p - 7000) < 400 && !/Varıldı/.test(x.bant + x.liste),
          'durdurulan intikalden sonra gidilen yol konvoyun yolu sayıldı: ' + JSON.stringify(x)
        );
        dogrula(
          /^Durduruldu/.test(x.bant) && x.durum === 'Durduruldu' && !/Konum yok/.test(x.bant + x.son) && !/~/.test(x.liste),
          'durdurulan intikal arıza gibi görünüyor: ' + JSON.stringify(x)
        );
        yaz('   · araç 13 km ötede; komutanda durdurulduğu yerde: "' + x.bant + '"');
      } finally {
        D.kapat();
      }
    },

    async uzun() {
      const ALIS = 9600,
        N = KISA_NOKTALAR.map((q, i) => [...q.slice(0, 5), +(34.5 - i * 0.95).toFixed(4), 0]),
        D = kilitliYol(
          14,
          [
            [20, 0],
            [12200, 243000]
          ],
          { noktalar: N }
        );
      try {
        const T = await D.yurutenAc();
        await D.yolaCik();
        await D.git(200);
        await D.kilitle();
        await D.git(ALIS, 120);
        // iki saat kırk dakikadır yayını olmayan yürüten: "Yola çık" yine sorar
        const B = await telefon('B14-devralan', {
          kurulum: D.K,
          hesap: D.hesap('bolukKomutani', { yetkili: true }),
          konum: D.yer(ALIS),
          saat: D.an(ALIS)
        });
        await yolGelsin(B);
        await intikalBaslat(B);
        dogrula(/bu intikali yürütüyor/.test(B.sonDevral || ''), 'telefonu 160 dakikadır kilitli yürütenin konvoyu sorulmadan alındı');
        D.yurutenDegis(B);
        await D.git(ALIS + 60, 10);
        // kilitliyken geçilenler devralma saatiyle değil, hareketle şimdiki yer arasından tahminle yazılır
        const k = await kayit(B),
          gercek = m => D.an(20 + (m / 243000) * 12180),
          olay = i => (k.s.e || []).find(e => e.k === i && e.t === 'gec') || {},
          S = [0, 1, 2].map(i => [i, olay(i).ts, gercek(D.yol.D[i]), olay(i).yk]);
        dogrula(
          S.every(([i, t, g, yk]) => t && Math.abs(t - g) < 6 * DK && (!i || yk)),
          'kilitliyken geçilen noktaların saati devralan telefonda: ' +
            S.map(([i, t, g, yk]) => i + ': ' + (t ? hm(t) : 'yok') + (yk ? ' ~' : '') + ' (gerçekte ' + hm(g) + ')').join(', ')
        );
        // devralan da kilitlenir; eski yürüten çeyrek saat sonra uygulamasını açar: takibi bırakır
        await D.kilitle();
        await D.git(ALIS + 900, 60);
        const l = D.yer(D.s);
        // bağlantı yavaş: okuma geç gelir. Uyanan telefon önce okur, sonra yayınlar; devralanın satırının üstüne yazmaz (v264)
        await T.page.route(/\/(?:rest\/v1|intikal\/api)\/konum\?select=veri,t&kanal=eq\./, async r => {
          await new Promise(z => setTimeout(z, 500));
          await r.fallback();
        });
        const yazilan = () => sunucu.istekSay({ telefon: T.ad, ad: 'konum', islem: 'yaz', ek: '' }),
          n0 = yazilan();
        await D.kilitAc(T);
        await T.konumAyarla(l[0], l[1], { hiz: 20, dogruluk: 8 });
        await bekle(async () => (await T.page.waitForTimeout(300), await ilerlet(T, 1000), (await T.depoOku('it_takip')) !== 1), {
          aciklama: 'takibi alınan telefon bırakmadı',
          zamanAsimi: 20000,
          aralik: 200
        });
        dogrula(yazilan() === n0, 'takibi alınan telefon, uyanınca devralanın satırının üstüne yazdı');
        dogrula((await B.depoOku('it_takip')) === 1, 'devralan telefonun takibi kapandı');
        yaz(
          '   · 160 dakika kilitli kalan yürütenin konvoyu sorularak alındı, geçiş saatleri ' +
            S.map(x => hm(x[1]) + (x[3] ? ' ~' : '')).join(', ') +
            '; o telefon açılınca bıraktı'
        );
      } finally {
        D.kapat();
      }
    },

    async saat() {
      const D = kilitliYol(15, [
        [20, 0],
        [620, 12000]
      ]);
      try {
        const T = await D.yurutenAc(10 * DK),
          hZ = D.hesap('bolukKomutani'),
          A = await D.izleyenAc('A', hZ, true, { kay: -10 * DK });
        await D.yolaCik();
        await D.git(100);
        await D.kilitle();
        await D.git(200, 10);
        const a = await D.ekran(A);
        dogrula(a.izliyor && !a.kesik && a.durum === 'Yolda', 'saatler yanlışken 100 sn kilitli telefon: ' + JSON.stringify(a));
        const B = await D.izleyenAc('B', hZ, false, { kay: -10 * DK });
        await bekle(async () => (await D.git(D.s + 3), (await D.ekran(B)).izliyor), {
          aciklama: 'saati geri telefonda izleme açılmadı',
          zamanAsimi: 20000,
          aralik: 100
        });
        await D.kilitAc();
        await D.git(D.s + 20);
        const F = [];
        while (D.s < 480) {
          await D.git(D.s + 40, 10);
          for (const t of [A, B]) {
            const x = await D.ekran(t);
            dogrula(x.izliyor && !x.kesik && x.fark < 900, 'saatler yanlışken ' + t.ad + ': ' + JSON.stringify(x));
            F.push(x.fark);
          }
        }
        dogrula((await sayfaSaati(T)) > D.an(60), 'yürütenin saati ileri değil');
        yaz('   · yürütenin saati 10 dk ileri, komutanın 10 dk geri; araç en çok ' + Math.max(...F) + ' m farkla yerinde');
      } finally {
        D.kapat();
      }
    },

    async oncu() {
      const CIK = 920,
        AL = CIK + 240,
        D = kilitliYol(16, [
          [CIK, 0],
          [AL - 20, 3500],
          [AL + 40, 3500],
          [AL + 400, 10700]
        ]);
      try {
        const T = await D.yurutenAc(),
          hB = D.hesap('bolukKomutani', { yetkili: true }),
          // öncü araç çıkıştan çeyrek saat önce, uygulaması açık ayrıldı (285 yol kaydı); 3,5 km ileride konvoyu bekliyor
          B = await D.aracAc('B', hB, s => (s < AL ? Math.max(0, Math.min(3500, (s - 20) * 12)) : D.metre(s)));
        await D.git(CIK - 20, 10);
        await D.yolaCik();
        await D.git(AL);
        const hareket = async t => ((await kayit(t)).s.e || []).find(e => !e.k && e.t === 'gec'),
          e0 = await hareket(T);
        dogrula(e0 && Math.abs(e0.ts - D.an(CIK + 5)) < 60000, 'yürütenin hareket saati: ' + JSON.stringify(e0));
        await yolGelsin(B);
        await intikalBaslat(B);
        D.yurutenDegis(B);
        await D.git(AL + 340, 10);
        const e1 = await hareket(B);
        dogrula(e1 && e1.ts === e0.ts, 'devralan öncü araç hareket saatini değiştirdi: ' + hm(e0.ts) + ' → ' + (e1 && hm(e1.ts)));
        yaz('   · takibi öncü araç aldı; hareket saati ' + hm(e1.ts) + ' kaldı (öncü ' + hm(D.an(20)) + ' ayrılmıştı)');
      } finally {
        D.kapat();
      }
    },

    async gecbas() {
      const KALKIS = 300,
        // beş dakika çıkışta bekler, 5 m/sn ile ayrılır; iki buçuk dakika sonra ana yolda 20 m/sn
        D = kilitliYol(17, [
          [KALKIS, 0],
          [KALKIS + 150, 750],
          [KALKIS + 550, 8750]
        ]);
      try {
        const n0 = sunucu.bildirimler.length,
          T = await D.yurutenAc();
        await D.git(KALKIS + 140); // uygulama açık: telefon gidilen yolu yazar (285)
        await D.yolaCik(); // 700 m
        const e = await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı');
        await D.git(D.s + 20);
        dogrula(
          Math.abs(e.ts - D.an(KALKIS + 30)) < 45000 && !e.yk,
          'hareket ' + hm(e.ts) + (e.yk ? ' (tahmini)' : '') + ', araç çıkıştan ' + hm(D.an(KALKIS + 30)) + ' ayrıldı'
        );
        const not = await T.page.evaluate(() => window.notMetni());
        dogrula(
          not.includes('Kocapınar çıkış noktasından saat ' + hm(e.ts) + ' itibarıyla intikale başlanmıştır'),
          'notta hareket saati ' + hm(e.ts) + ' değil:\n' + not
        );
        const B = haberler(n0);
        dogrula(
          B.filter(x => /hareket edildi/.test(x)).length === 1 && B.some(x => x.includes('YÇN saat ' + hm(e.ts))),
          'hareket haberi: ' + JSON.stringify(B)
        );
        yaz('   · "Yola çık"a 700 m sonra basıldı; hareket ' + hm(e.ts) + ' (araç çıkıştan ' + hm(D.an(KALKIS + 30)) + ' ayrıldı)');
      } finally {
        D.kapat();
      }
    },

    // ---- "Yola çık"a basmayı unutan araç (v275) ----
    async unuttu() {
      const KALKIS = 300,
        D = kilitliYol(20, [
          [KALKIS, 0],
          [KALKIS + 700, 14000]
        ]);
      try {
        const n0 = sunucu.bildirimler.length,
          // it_sonFix: dünkü intikalin son konumu telefonda durur
          T = await D.yurutenAc(0, {
            onceBetik: sozTut,
            depo: { it_sesTur: 'telefon', it_ses: 1, it_sonFix: { ll: [40.1, 34.9], t: D.an(0) - 20 * 3600e3, sp: 0 } }
          }),
          cikis = () => T.page.evaluate(() => noktaYeri(0)),
          c0 = await cikis();
        await D.git(KALKIS + 65);
        dogrula(!(await serit(T)), '1,3 km gidilmişken soruldu');
        await D.yenidenYukle(); // telefon arkada kalan uygulamayı kapatmıştı
        await D.git(KALKIS + 120);
        const y = await serit(T);
        dogrula(
          y.startsWith('Yola çıktınız mı?') && saatler(D.an(KALKIS)).some(h => y.includes('Hareket saati ' + h + ' yazılacak')),
          '2,4 km gidilmişken "' + y + '"; araç ' + hm(D.an(KALKIS)) + ' ayrıldı'
        );
        const S = await T.page.evaluate(() => window.__sozler.filter(x => /daha başlatılmadı/.test(x)));
        dogrula(S.length === 1, 'sesle bir kez sorulmalı: ' + JSON.stringify(S));
        // soru açıkken ekranda tek dolu düğme durur: "Evet, başlat" ("Yola çık" sakinleşir, 31)
        const [evet, yola] = await T.page.evaluate(() =>
          ['ucEvet', 'anaYol'].map(i => getComputedStyle(document.getElementById(i)).backgroundColor)
        );
        dogrula(evet !== yola, '"Yola çıktınız mı?" sorulurken iki dolu düğme var: ' + evet);
        dogrula(!haberler(n0).length && !satirIcerik(sunucu, D.K), 'intikal başlatılmadan gönderildi: ' + JSON.stringify(haberler(n0)));
        await T.ekranGoruntusu(path.join(EKRAN, 'unuttu.png'));
        const G = KALKIS + D.yol.D[1] / 20; // YKN-1'den geçiş
        await D.git(G + 30); // 600 m: YKN-1'in geçildiği 1,5 km sonra yazılır, kendi haberiyle gider
        await dokun(T, '#ucEvet');
        const e0 = await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı');
        await D.git(D.s + 50);
        const e1 = await D.olay(T, x => x.k === 1 && x.t === 'gec', 'YKN-1 geçişi yazılmadı');
        await D.git(D.s + 20);
        dogrula(
          Math.abs(e0.ts - D.an(KALKIS)) < 45000 && !e0.yk,
          'hareket ' + JSON.stringify(e0) + ', araç ' + hm(D.an(KALKIS)) + ' ayrıldı'
        );
        dogrula(Math.abs(e1.ts - D.an(G)) < 45000 && !e1.yk, 'YKN-1 ' + JSON.stringify(e1) + ', araç ' + hm(D.an(G)) + ' geçti');
        dogrula(!(await serit(T)) && (await T.depoOku('it_onIz')) == null, 'yola çıkınca soru ya da ön iz kaldı');
        dogrula(mesafe(await cikis(), c0) < 1, 'çıkış noktası yerinden oynadı: ' + Math.round(mesafe(await cikis(), c0)) + ' m');
        // haberler sırayla gider: ikincisi birincinin yanıtından sonradır
        const YKN1 = x => x.includes('YKN-1 (Dereköy) saat ' + hm(e1.ts));
        for (let i = 0; i < 40 && !haberler(n0).some(YKN1); i++) await new Promise(r => setTimeout(r, 250));
        const B = haberler(n0),
          h = B.filter(x => x.includes('YÇN')); // hareketin haberi bir kez gider
        dogrula(
          h.length === 1 && h[0].includes('YÇN saat ' + hm(e0.ts)) && /hareket edildi/.test(h[0]) && B.filter(YKN1).length === 1,
          'hareket haberi: ' + JSON.stringify(B)
        );
        await D.git(KALKIS + 640, 10);
        const e9 = await D.olay(T, x => x.t === 'var', 'varış yazılmadı'),
          not = await T.page.evaluate(() => window.notMetni()),
          N = notSaatleri(not);
        dogrula(
          not.includes('Kocapınar çıkış noktasından saat ' + hm(e0.ts) + ' itibarıyla intikale başlanmıştır') &&
            N['YKN-1'] === hm(e1.ts) &&
            N.YBN === hm(e9.ts),
          'nottaki saatler: ' + JSON.stringify(N) + '\n' + not
        );
        yaz(
          '   · soru 1,5 km sonra geldi; "Evet"e YKN-1 geçildikten sonra basıldı: hareket ' +
            hm(e0.ts) +
            ', YKN-1 ' +
            hm(e1.ts) +
            ' gerçek saatler'
        );
      } finally {
        D.kapat();
      }
    },

    async unuthayir() {
      const KALKIS = 120,
        D = kilitliYol(21, [
          [KALKIS, 0],
          [KALKIS + 700, 14000]
        ]);
      try {
        const n0 = sunucu.bildirimler.length,
          T = await D.yurutenAc();
        await D.git(KALKIS + 120);
        dogrula(await serit(T), 'soru gelmedi');
        await dokun(T, '#ucHayir');
        for (let i = 0; i < 9; i++) {
          await D.git(D.s + 20);
          dogrula(!(await serit(T)), '"Hayır"dan sonra yeniden soruldu (' + D.s + ' sn)');
        }
        dogrula(!haberler(n0).length && !satirIcerik(sunucu, D.K), '"Hayır" dendi, yine de gönderildi: ' + JSON.stringify(haberler(n0)));
        const G = KALKIS + D.yol.D[1] / 20;
        await D.yolaCik(); // sonradan kendisi bastı
        const e0 = await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı'),
          e1 = await D.olay(T, x => x.k === 1 && x.t === 'gec', 'YKN-1 geçişi yazılmadı');
        await D.git(D.s + 20);
        dogrula(
          Math.abs(e0.ts - D.an(KALKIS)) < 45000 && !e0.yk,
          'hareket ' + JSON.stringify(e0) + ', araç ' + hm(D.an(KALKIS)) + ' ayrıldı'
        );
        dogrula(Math.abs(e1.ts - D.an(G)) < 45000 && !e1.yk, 'YKN-1 ' + JSON.stringify(e1) + ', araç ' + hm(D.an(G)) + ' geçti');
        const B = haberler(n0).filter(x => x.includes('YÇN'));
        dogrula(B.length === 1 && B[0].includes('saat ' + hm(e0.ts)), 'hareketin haberi bir kez gitmeli: ' + JSON.stringify(haberler(n0)));
        yaz(
          '   · "Hayır"dan sonra sorulmadı; 6 km sonra "Yola çık": hareket ' +
            hm(e0.ts) +
            ', YKN-1 ' +
            hm(e1.ts) +
            ' gerçek saatler, tek haber'
        );
      } finally {
        D.kapat();
      }
    },

    async unutoteki() {
      const KALKIS = 60,
        D = kilitliYol(22, [
          [KALKIS, 0],
          [KALKIS + 700, 14000]
        ]);
      try {
        const T = await D.yurutenAc(),
          // konvoyun ikinci aracı 200 m geriden gelir
          B = await D.aracAc('B', D.hesap('bolukKomutani', { yetkili: true }), s => Math.max(0, D.metre(s) - 200));
        await D.git(KALKIS + 130);
        dogrula((await serit(T)) && (await serit(B)), 'iki telefonda da sorulmalı: ' + JSON.stringify([await serit(T), await serit(B)]));
        await dokun(T, '#ucEvet');
        await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı');
        const t0 = D.s;
        while ((await serit(B)) && D.s < t0 + 100) await D.git(D.s + 5);
        dogrula(!(await serit(B)), 'konvoy başlatıldı, öbür araçta soru kalkmadı');
        // konvoy yoldayken açılan telefon
        const C = await D.aracAc('C', D.hesap('surucu'), s => Math.max(0, D.metre(s) - 300));
        for (const son = D.s + 200; D.s < son;) {
          await D.git(D.s + 20);
          dogrula(!(await serit(C)) && !(await serit(B)) && !(await serit(T)), 'konvoy yürürken soruldu');
        }
        yaz('   · ilk araç başlatınca öbüründeki soru ' + (t0 ? 'kalktı' : '') + '; yoldayken açılan telefonda sorulmadı');
      } finally {
        D.kapat();
      }
    },

    async unutyol() {
      const KALKIS = 120,
        // 500. metrede planlanan yoldan ayrılır, 1,5 km kuzeyden gider
        D = kilitliYol(
          23,
          [
            [KALKIS, 0],
            [KALKIS + 700, 14000]
          ],
          { yan: m => [Math.max(0, Math.min(1500, (m - 500) * 1.5)), 0] }
        );
      try {
        const T = await D.yurutenAc();
        let s1 = 0;
        while (D.s < KALKIS + 420 && !s1) {
          await D.git(D.s + 10);
          if (await serit(T)) s1 = D.s;
        }
        dogrula(s1, 'başka yoldan giden araca sorulmadı');
        dogrula(D.metre(s1) > 3500, 'çok erken soruldu: ' + Math.round(D.metre(s1)) + ' m');
        await dokun(T, '#ucEvet');
        const e0 = await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı');
        dogrula(
          Math.abs(e0.ts - D.an(KALKIS)) < 45000 && !e0.yk,
          'hareket ' + JSON.stringify(e0) + ', araç ' + hm(D.an(KALKIS)) + ' ayrıldı'
        );
        yaz('   · başka yoldan giden araca ' + (D.metre(s1) / 1000).toFixed(1) + '. km karşısında soruldu; hareket ' + hm(e0.ts));
      } finally {
        D.kapat();
      }
    },

    async unutkapali() {
      const KALKIS = 120,
        D = kilitliYol(24, [
          [KALKIS, 0],
          [KALKIS + 700, 14000]
        ]);
      try {
        const T = await D.yurutenAc(0, { guvenliMod: true, depo: { it_kapali: 1 } }),
          n0 = sunucu.bildirimler.length;
        await D.git(KALKIS + 120);
        dogrula(await serit(T), 'Kapalı intikalde soru gelmedi');
        const G = KALKIS + D.yol.D[1] / 20;
        await D.git(G + 60);
        await dokun(T, '#ucEvet');
        const e0 = await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı'),
          e1 = await D.olay(T, x => x.k === 1 && x.t === 'gec', 'YKN-1 geçişi yazılmadı');
        dogrula(
          Math.abs(e0.ts - D.an(KALKIS)) < 45000 && !e0.yk,
          'hareket ' + JSON.stringify(e0) + ', araç ' + hm(D.an(KALKIS)) + ' ayrıldı'
        );
        dogrula(Math.abs(e1.ts - D.an(G)) < 45000 && !e1.yk, 'YKN-1 ' + JSON.stringify(e1) + ', araç ' + hm(D.an(G)) + ' geçti');
        dogrula(!haberler(n0).length && !satirIcerik(sunucu, D.K), 'Kapalı intikalde gönderildi: ' + JSON.stringify(haberler(n0)));
        yaz('   · Kapalı intikalde soruldu; hareket ' + hm(e0.ts) + ', YKN-1 ' + hm(e1.ts) + '; hiçbir şey gönderilmedi');
      } finally {
        D.kapat();
      }
    },

    async unutdegil() {
      // çıkışta on dakika bekler, batıdaki güzergahın tersine doğuya 4 km gider, geri döner, çıkışta durur
      const D = kilitliYol(
          25,
          [
            [600, 0],
            [800, 4000],
            [1000, 0],
            [1060, 0]
          ],
          { yan: m => [0, 2 * m] }
        ),
        bak = async (X, t, son, neden) => {
          while (X.s < son) {
            await X.git(X.s + 20, 10);
            const y = await serit(t);
            dogrula(!y, neden + ' (' + X.s + ' sn): ' + y);
          }
        };
      try {
        const n0 = sunucu.bildirimler.length,
          T = await D.yurutenAc();
        await bak(D, T, 600, 'çıkışta beklerken soruldu');
        await bak(D, T, 1060, 'başka yöne giderken soruldu');
        dogrula(!haberler(n0).length, 'gönderildi: ' + JSON.stringify(haberler(n0)));
      } finally {
        D.kapat();
      }
      // uygulama 5. km'de açılır: önce güzergahtan geriye, çıkışa doğru 4 km; sonra döner, varışa gider
      const E = kilitliYol(26, [
        [0, 5000],
        [200, 1000],
        [200 + 350, 8000]
      ]);
      try {
        // kurucununki değil: onda çıkış, telefonun açıldığı yere gelirdi (392)
        const T = await E.yurutenAc(0, { hesap: E.hesap('bolukKomutani', { yetkili: true }) });
        await bak(E, T, 200 + 80, 'çıkışa gelirken ya da yeni dönmüşken soruldu'); // dönüşten sonra 1,6 km
        let y = '';
        while (E.s < 550 && !y) {
          await E.git(E.s + 5);
          y = await serit(T);
        }
        dogrula(y === 'Yola çıktınız mı? İntikal daha başlatılmadı. Hayır Evet, başlat', 'yolda açılan uygulamada soru: "' + y + '"');
        yaz(
          '   · beklerken, ters yönde, çıkışa gelirken sorulmadı; yolda açılan uygulamada ' +
            Math.round(E.metre(E.s)) +
            '. metrede saatsiz soruldu'
        );
      } finally {
        E.kapat();
      }
    },

    async unutmola() {
      const DUR = 295, // 5,7. km: YKN-1'in 1,5 km ötesi, geçişi yazılmıştır
        KALK = DUR + 420,
        D = kilitliYol(27, [
          [10, 0],
          [DUR, 5700],
          [KALK, 5700],
          [KALK + 415, 14000]
        ]);
      try {
        const n0 = sunucu.bildirimler.length,
          T = await D.yurutenAc();
        await D.yolaCik();
        await D.olay(T, x => x.k === 1 && x.t === 'gec', 'YKN-1 geçişi yazılmadı');
        await D.git(DUR + 20);
        await intikalDurdur(T);
        const n1 = haberler(n0).length;
        await D.git(KALK + 40, 10);
        dogrula(!(await serit(T)), 'daha 800 m gidilmişken soruldu: ' + (await serit(T)));
        await D.git(KALK + 110);
        const y = await serit(T);
        dogrula(y === 'Yola devam mı? İntikal durdurulmuş. Hayır Evet, sürdür', 'durdurulmuş intikalde soru: "' + y + '"');
        const G = KALK + (D.yol.D[2] - 5700) / 20; // YKN-2
        await D.git(G + 40);
        await dokun(T, '#ucEvet');
        const e2 = await D.olay(T, x => x.k === 2 && x.t === 'gec', 'YKN-2 geçişi yazılmadı');
        await D.git(D.s + 20);
        dogrula(Math.abs(e2.ts - D.an(G)) < 45000 && !e2.yk, 'YKN-2 ' + JSON.stringify(e2) + ', araç ' + hm(D.an(G)) + ' geçti');
        const E = (await kayit(T)).s.e;
        dogrula(
          E.filter(e => !e.k && e.t === 'gec').length === 1 && haberler(n0).filter(x => /hareket edildi/.test(x)).length === 1,
          'intikal baştan başladı: ' + JSON.stringify([E, haberler(n0).slice(n1)])
        );
        yaz('   · molada durdurulup yeniden başlatılmayan intikal: "Yola devam mı?"; YKN-2 ' + hm(e2.ts) + ' gerçek saat');
      } finally {
        D.kapat();
      }
    },

    async topla() {
      const AYRIL = 60,
        VAR = AYRIL + 150, // 3. km
        KALK = VAR + 1500,
        D = kilitliYol(28, [
          [AYRIL, 0],
          [VAR, 3000],
          [KALK, 3000],
          [KALK + 450, 12000]
        ]);
      try {
        const n0 = sunucu.bildirimler.length,
          T = await D.yurutenAc();
        await D.git(VAR);
        dogrula(await serit(T), 'toplanma yerine giderken soru gelmedi');
        await D.git(VAR + 900, 15);
        dogrula(!(await serit(T)), 'çeyrek saattir toplanma yerinde, soru duruyor: ' + (await serit(T)));
        const cikis = await T.page.evaluate(() => noktaYeri(0));
        dogrula(mesafe(cikis, D.yer(VAR)) < 100, 'YÇN toplanma yerine gelmedi: ' + Math.round(mesafe(cikis, D.yer(VAR))) + ' m uzakta');
        await D.git(KALK - 10, 15);
        await D.yolaCik();
        const e0 = await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı'),
          // sayfanın saati bu sırada da yürür: bilgisayar yavaşsa araç o kadar geç kalkmıştır
          kay = Math.max(0, (await sayfaSaati(T)) - D.an(D.s));
        dogrula(
          Math.abs(e0.ts - D.an(KALK)) < 20000 + kay && !e0.yk,
          'hareket ' + JSON.stringify(e0) + ', konvoy toplanma yerinden ' + hm(D.an(KALK)) + ' kalktı (garajdan ' + hm(D.an(AYRIL)) + ')'
        );
        await D.git(D.s + 20);
        const B = haberler(n0).filter(x => x.includes('YÇN')),
          not = await T.page.evaluate(() => window.notMetni());
        dogrula(B.length === 1 && B[0].includes('YÇN saat ' + hm(e0.ts)), 'hareket haberi: ' + JSON.stringify(haberler(n0)));
        dogrula(not.includes('çıkış noktasından saat ' + hm(e0.ts) + ' itibarıyla intikale başlanmıştır'), 'nottaki hareket: ' + not);
        yaz(
          '   · garajdan ' +
            hm(D.an(AYRIL)) +
            ', toplanma yerinden ' +
            hm(D.an(KALK)) +
            ': hareket ' +
            hm(e0.ts) +
            ', soru kendiliğinden kalktı'
        );
      } finally {
        D.kapat();
      }
    },

    async toplakilit() {
      const AYRIL = 60,
        VAR = AYRIL + 150,
        KALK = VAR + 1800,
        D = kilitliYol(29, [
          [AYRIL, 0],
          [VAR, 3000],
          [KALK, 3000],
          [KALK + 450, 12000]
        ]);
      try {
        const n0 = sunucu.bildirimler.length,
          T = await D.yurutenAc(0, { hesap: D.hesap('surucu') });
        await D.git(VAR + 30, 10);
        dogrula(await serit(T), 'toplanma yerine giderken soru gelmedi');
        await D.kilitle();
        await D.git(KALK + 40, 120);
        await D.kilitAc();
        await D.git(KALK + 160); // YKN-1 (4,3. km) geçildi
        await D.yolaCik();
        const e0 = await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı'),
          G = KALK + (D.yol.D[1] - 3000) / 20,
          e1 = await D.olay(T, x => x.k === 1 && x.t === 'gec', 'YKN-1 geçişi yazılmadı');
        dogrula(
          Math.abs(e0.ts - D.an(KALK)) < 75000,
          'hareket ' +
            JSON.stringify(e0) +
            ' ' +
            hm(e0.ts) +
            ', konvoy toplanma yerinden ' +
            hm(D.an(KALK)) +
            ' kalktı (garajdan ' +
            hm(D.an(AYRIL)) +
            ')'
        );
        dogrula(Math.abs(e1.ts - D.an(G)) < 60000, 'YKN-1 ' + JSON.stringify(e1) + ', araç ' + hm(D.an(G)) + ' geçti');
        dogrula(haberler(n0).filter(x => x.includes('YÇN')).length === 1, 'hareket haberi: ' + JSON.stringify(haberler(n0)));
        yaz('   · telefon kilitli: toplanma yerinden ' + hm(D.an(KALK)) + ' kalkıldı, hareket ' + hm(e0.ts) + ', YKN-1 ' + hm(e1.ts));
      } finally {
        D.kapat();
      }
      // telefon toplanma yerinde kilitlenir, 10 km sonra açılır; noktalar 15 km arayla
      const KALK2 = VAR + 3600,
        AC = KALK2 + 500,
        E = kilitliYol(
          35,
          [
            [AYRIL, 0],
            [VAR, 3000],
            [KALK2, 3000],
            [KALK2 + 2000, 43000]
          ],
          { noktalar: KISA_NOKTALAR.map((p, i) => [...p.slice(0, 4), 39.7, +(34.5 - (i * 15) / 85.6).toFixed(5)]) }
        );
      try {
        const T = await E.yurutenAc();
        await E.git(VAR + 30, 10);
        await E.kilitle();
        await E.git(AC, 600);
        await E.kilitAc();
        await E.git(AC + 40);
        const y = await serit(T); // kilitlenmeden açılmış şerit: saati yeni konumla düzelir
        dogrula(y.startsWith('Yola çıktınız mı?') && !y.includes(hm(E.an(AYRIL))), '13. kilometrede açılan telefonda soru: "' + y + '"');
        await dokun(T, '#ucEvet');
        const e0 = await E.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı');
        dogrula(
          Math.abs(e0.ts - E.an(KALK2)) < 180000 && e0.yk,
          'hareket ' +
            JSON.stringify(e0) +
            ' ' +
            hm(e0.ts) +
            ', toplanma yerinden kalkış ' +
            hm(E.an(KALK2)) +
            ', garajdan ' +
            hm(E.an(AYRIL))
        );
        yaz(
          '   · toplanma yerinde kilitlenip 10 km ötede açılan telefon: kalkış ' + hm(E.an(KALK2)) + ', yazılan ' + hm(e0.ts) + ' (tahmini)'
        );
      } finally {
        E.kapat();
      }
    },

    async unutac() {
      const DUR = 295, // 5,7. km: YKN-1'in 1,5 km ötesi, geçişi yazılmıştır
        KALK = DUR + 600,
        D = kilitliYol(30, [
          [10, 0],
          [DUR, 5700],
          [KALK, 5700],
          [KALK + 415, 14000]
        ]);
      try {
        const T = await D.yurutenAc();
        await D.yolaCik();
        await D.olay(T, x => x.k === 1 && x.t === 'gec', 'YKN-1 geçişi yazılmadı');
        await D.git(DUR + 20);
        await intikalDurdur(T);
        await D.git(DUR + 40);
        await D.kilitle();
        await D.git(KALK - 60, 60);
        await D.yenidenYukle(); // telefon arkada kalan uygulamayı kapatmıştı
        await D.git(KALK + 110);
        const y = await serit(T);
        dogrula(y === 'Yola devam mı? İntikal durdurulmuş. Hayır Evet, sürdür', 'kalkıştan az önce açılan uygulamada soru: "' + y + '"');
      } finally {
        D.kapat();
      }
      // giderken bilerek durdurulan intikal: araç hiç durmadan aynı yolda sürer
      const E = kilitliYol(31, [
        [200, 0],
        [200 + 540, 10800]
      ]);
      try {
        const T = await E.yurutenAc();
        await E.git(190, 15);
        await E.yolaCik();
        await E.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı');
        await E.git(400, 10);
        await intikalDurdur(T);
        for (const son = E.s + 200; E.s < son;) {
          await E.git(E.s + 20, 10);
          dogrula(!(await serit(T)), 'giderken bilerek durdurulan intikal soruldu (' + Math.round(E.metre(E.s)) + '. m)');
        }
        yaz('   · molada kapanıp açılan uygulamada "Yola devam mı?" soruldu; giderken bilerek durdurana sorulmadı');
      } finally {
        E.kapat();
      }
    },

    async unutdonus() {
      const KALK = 460 + 3600,
        D = kilitliYol(32, [
          [60, 0],
          [260, 4000],
          [460, 0],
          [KALK, 0],
          [KALK + 540, 10800]
        ]);
      try {
        const T = await D.yurutenAc();
        await D.git(200, 10);
        dogrula(await serit(T), 'keşifte soru gelmedi');
        await dokun(T, '#ucHayir');
        await D.git(480, 10);
        dogrula(!(await serit(T)), '"Hayır"dan sonra dönüşte soruldu');
        await D.kilitle();
        await D.git(KALK - 120, 600);
        await D.kilitAc();
        await D.git(KALK + 120, 10);
        const y = await serit(T);
        dogrula(
          y.startsWith('Yola çıktınız mı?') && saatler(D.an(KALK)).some(h => y.includes('Hareket saati ' + h + ' yazılacak')),
          'çıkışa dönüp bir saat sonra asıl çıkışta soru: "' + y + '"; araç ' + hm(D.an(KALK)) + ' ayrıldı'
        );
        yaz('   · keşifte "Hayır"; çıkışa dönüldükten sonra asıl çıkışta yeniden soruldu (' + hm(D.an(KALK)) + ')');
      } finally {
        D.kapat();
      }
    },

    async unuttarif() {
      const KALKIS = 60,
        D = kilitliYol(33, [
          [KALKIS, 0],
          [KALKIS + 560, 11200]
        ]);
      try {
        const T = await D.yurutenAc();
        await D.git(20);
        await T.page.evaluate(ll => ytAc({ ad: 'Tepeören', ll }), D.yer(KALKIS + 620));
        await bekle(async () => (await ilerlet(T, 1000), T.page.evaluate(() => !!document.querySelector('#ytOzet .yt-sure'))), {
          zamanAsimi: 20000,
          aciklama: 'yol tarifi hesaplanmadı'
        });
        await T.page.evaluate(() => ytNavBasla());
        await D.git(KALKIS + 120);
        dogrula(await serit(T), '"Yol tarifi"yle gidene sorulmadı');
        const [nav, uc] = await T.page.evaluate(() =>
          ['ytNav', 'ucBant'].map(i => {
            const r = document.getElementById(i).getBoundingClientRect();
            return [r.top, r.bottom].map(Math.round);
          })
        );
        dogrula(nav[1] > nav[0] && uc[0] >= nav[1] - 1, 'soru yönlendirme bandının altında değil: ' + JSON.stringify([nav, uc]));
        await T.ekranGoruntusu(path.join(EKRAN, 'unuttarif.png'));
        await dokun(T, '#ucEvet');
        const e0 = await D.olay(T, x => !x.k && x.t === 'gec', 'hareket yazılmadı');
        await D.git(D.s + 20);
        dogrula(
          Math.abs(e0.ts - D.an(KALKIS)) < 45000 && !e0.yk,
          'hareket ' + JSON.stringify(e0) + ', araç ' + hm(D.an(KALKIS)) + ' ayrıldı'
        );
        dogrula(
          await T.page.evaluate(() => document.body.classList.contains('ytYolda') && anaYolDurum() === 'durdur'),
          '"Evet"ten sonra intikal ve yönlendirme birlikte sürmeli'
        );
        yaz('   · "Yol tarifi" sürerken soruldu; "Evet"ten sonra intikal başladı (hareket ' + hm(e0.ts) + '), yönlendirme sürdü');
      } finally {
        D.kapat();
      }
    },

    async unutdavetli() {
      const KALKIS = 60,
        D = kilitliYol(34, [
          [KALKIS, 0],
          [KALKIS + 700, 14000]
        ]);
      try {
        const T = await D.yurutenAc(0, { hesap: D.hesap('surucu'), depo: { it_rol: 'arac' } });
        await D.git(30);
        await T.page.evaluate(() => document.querySelectorAll('.ov.open').forEach(x => pencereKapat(x))); // "Aracınızı seçin" kapatıldı
        while (D.s < KALKIS + 260) {
          await D.git(D.s + 20, 10);
          const y = await serit(T);
          dogrula(!y, 'aracını seçmemiş davetli sürücüye soruldu: ' + y);
        }
        yaz('   · aracını seçmemiş davetli sürücüye sorulmadı');
      } finally {
        D.kapat();
      }
    },

    async yakin() {
      const UC = [39.7, 34.38], // yan geçiş yolun yarısından sonradır; uçta bitişe kuş uçuşu 2,3 km kalır
        UC2 = [39.7025, 34.38],
        BITIS = [39.7025, 34.4066],
        guneyde = q => q[0] < 39.70125,
        DUR = 420, // bitişin 280 m güneyinden geçerken 4 dakika durur
        VAR = DUR + 240 + 242,
        D = kilitliYol(
          18,
          [
            [20, 0],
            [DUR, 7990],
            [DUR + 240, 7990],
            [VAR, 12830]
          ],
          {
            noktalar: [KISA_NOKTALAR[0], ['YBN', 'YÇN', 'Tepeören', '', ...BITIS, 0]],
            bacak: (a, b) => (guneyde(a) === guneyde(b) ? [a, b] : guneyde(a) ? [a, UC, UC2, b] : [a, UC2, UC, b])
          }
        );
      try {
        const T = await D.yurutenAc(),
          A = await D.izleyenAc('A', D.hesap('bolukKomutani'), true),
          varis = async () => ((await kayit(T)).s.e || []).find(q => q.t === 'var');
        await D.yolaCik();
        await D.git(DUR + 240 + 125, 10); // yolun uzak ucunda; bitişe 2,3 km var
        const x = await D.ekran(A);
        dogrula(
          !/Varıldı/.test(x.bant) && x.fark < 900,
          'bitişin yanından geçen yoldaki duruş komutanda varış sayıldı: ' + JSON.stringify(x)
        );
        await D.git(VAR - 60);
        dogrula(!(await varis()) && (await T.depoOku('it_takip')) === 1, 'bitişin yanından geçen yoldaki duruş varış yazıldı');
        await D.git(VAR + 60);
        const e = await D.olay(T, q => q.t === 'var', 'varış yazılmadı');
        dogrula(Math.abs(e.ts - D.an(VAR)) < 60000, 'varış ' + hm(e.ts) + ', gerçekte ' + hm(D.an(VAR)));
        yaz('   · bitişin 280 m yanındaki duruş varış sayılmadı; varış ' + hm(e.ts));
      } finally {
        D.kapat();
      }
    }
  };
  const istenen = process.argv.slice(2).filter(a => !a.startsWith('--'));
  for (const a of istenen)
    if (!bolumler[a]) throw new Error('bilinmeyen bölüm: ' + a + ' (bölümler: ' + Object.keys(bolumler).join(', ') + ')');
  const adlar = Object.keys(bolumler).filter(a => !istenen.length || istenen.includes(a));
  let kod = 0;
  try {
    for (const a of adlar) {
      yaz('▶ ' + a);
      const bas = Date.now(),
        n0 = telefonlar.length;
      try {
        await bolumler[a]();
        yaz('  ✓ ' + a + ' (' + Math.round((Date.now() - bas) / 1000) + ' sn)');
        // biten bölümün sayfaları kapanır (açık kalanlar denemeyi yavaşlatıyordu)
        for (const t of telefonlar.slice(n0)) await t.page.close().catch(() => {});
      } catch (e) {
        kod = 1;
        yaz('  ✗ ' + a + ': ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
        for (const t of telefonlar.slice(n0)) await t.ekranGoruntusu(path.join(EKRAN, 'HATA-' + a + '-' + t.ad + '.png')).catch(() => {});
      }
    }
    for (const t of telefonlar) {
      const h = t.hatalar(),
        bilinen = h.filter(x => BILINEN_HATA.test(x)),
        kalan = h.filter(x => !BILINEN_HATA.test(x));
      if (bilinen.length) bilgi.push(t.ad + ' (bilinen harita hatası): ' + bilinen[0].split('\n')[0].slice(0, 160));
      if (kalan.length) hatalar.push(t.ad + ': ' + kalan.join(' | ').slice(0, 500));
    }
    const engel = sunucu.istekBul(k => k.engellendi);
    if (engel.length)
      hatalar.push(
        'taklit edilmeyen dış istek: ' +
          engel
            .map(k => k.ad + k.yol)
            .slice(0, 5)
            .join(', ')
      );
    if (sunucu.uyarilar.length) hatalar.push('sunucu uyarısı: ' + sunucu.uyarilar.slice(0, 5).join(' | '));
  } finally {
    for (const t of telefonlar) await t.kapat();
    await tarayici.close().catch(() => {});
    await dunya.kapat();
  }
  for (const b of bilgi) yaz('   (bilgi) ' + b);
  if (hatalar.length) {
    kod = 1;
    for (const h of hatalar) yaz('   HATA ' + h);
  }
  yaz((kod ? '✗ kilitli telefon sınaması BAŞARISIZ' : '✓ kilitli telefon sınaması geçti') + ' · ekranlar: ' + EKRAN);
  return kod;
}

main().then(
  k => process.exit(k),
  e => {
    console.error('BEKLENMEYEN HATA:', e);
    process.exit(1);
  }
);
