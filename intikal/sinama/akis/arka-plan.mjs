#!/usr/bin/env node
// sinama/akis/arka-plan.mjs — arka plan konumunun (Traccar Client) uçtan uca sınaması; sahte sunucuyla, gerçek sunucuya istek gitmez.
//   kisi     canlı konum paylaşan kişinin telefonu: panelde öneri kartı ("Telefon kilitliyken de konumunuz gitsin" · Kur ·
//            Sonra); konum satırında (v<kod>) kişinin okuma anahtarı (ia); "Kur" adım adım pencereyi açar (v248), penceredeki
//            "Traccar'ı ayarla" Traccar'ı kişinin kendi kimliğiyle açar, Traccar yoksa 2 sn sonra Google Play açılır; yola çıkınca kart kalkar, paylaşım yeniden başlayınca çıkar; "Sonra" → 3 gün
//            sorulmaz (uygulama yeniden açılınca da)
//   komutan  satırı 15 dk bayat kişinin arka plan konumu komutan telefonunda: Konvoy durumu ("Son konum (arka plan): saat …"),
//            haritadaki işaret (kilit, açıklama), ayrıntı ("Son konum" arka plan konumunun yaşı); "konum gelmiyor" uyarısı
//            çıkmaz; satırı taze kişide arka plan notu yok
//   gelince  kişinin kimliğine konum gelince öneri kalkar, "Kilitliyken konum açıldı" bildirimi, menüde "Açık"; paylaşım yeniden
//            başlayınca öneri çıkmaz
//   bosluk   uygulama arka plandayken gelen konumlar geri dönünce yol kaydına (yolKaydiEkle) zaman sırasıyla verilir (doğruluk,
//            hız null); aynı nokta iki kez verilmez; kısa ayrılışta sunucu okunmaz; paylaşım kapalıyken (GPS kipi) de dolar
//   intikal  takip telefonunun yayınında okuma anahtarı; yayın kesilince izleyen telefon kişinin kimliğinden gelen konumu gösterir;
//            kurulumun ortak kimliğinden sonradan gelen konum (başkasının telefonu olabilir) konvoyun yeri sayılmaz
//   ortak    yürütenin Traccar'ı eski sürümde, kurulumun ortak kimliğiyle kurulmuş (kişisel kimliğine hiç konum gelmiyor): ortak kimliğin
//            izi konvoyun son yeriyle örtüştüğü için izleyen telefon onu gösterir
//   kilit    yürütenin telefonu yolda kilitlenir, arka plan konumu sürer (v260): komutanın ekranında araç donmaz, "konum duraklatıldı" bildirimi
//            gitmez; bu arada geçilen nokta komutanda saatiyle geçilmiş görünür, kilit açılınca yürütende de aynı saatle yazılır; duran araç
//            yolda ilerletilmez
//   gecbas   "Yola çık"a araç 700 m gittikten sonra basılır (v260): hareket saati basılan değil, arka plan izinde çıkıştan ayrılınan andır
//   varis    yürütenin telefonu kilitliyken araç varır (v260): komutanın ekranında "Varıldı" yazar, varış saati ilerlemez, park edilince arka plan
//            konumu kesilse de "Konum yok" denmez; komutanın notunda kilitliyken geçilen noktalar ve varış yazar. Kilit açılınca aynı saatler
//            kayda geçer, geçiş bildirimi varıştan önce gider
//   duran    kilitli telefonun aracı yolda 40 dakika durur, Traccar da uyur (v260): komutanda "Konum yok" yazmaz, uyarı çıkmaz, araç yerindedir;
//            konvoydaki öbür araç da "Mola · …" görünür; uygulamasını o sırada açan komutanda izleme kendiliğinden açılır; araç kalkınca yürür
//   molada   mola verilip telefon kilitlenir, araç öyle yola çıkar (v260): komutanın ekranında ve notunda mola gerçek kalkış saatiyle biter;
//            kilit açılınca aynı saat kayda geçer, haberi bir kez gider
//   ozel     kilitliyken varılır, sonra araçla başka yere gidilir (v260): komutanda araç bitişte kalır (uygulamayı sonradan açanda da); yürüten
//            uygulamayı orada açınca varış gerçek saatiyle yazılır, takip kapanır, güzergah o yola uyarlanmaz
//
//   node derle.mjs && node sinama/akis/arka-plan.mjs   [--kapi=<n>] [--ekran=<klasör>]
// Çıkış kodu: 0 geçti · 1 en az bir denetim tutmadı ya da beklenmeyen hata.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  kurulumUret,
  kurulumTanit,
  satirCoz,
  sha256hex,
  menuSec,
  MENU,
  KISILER,
  bekle,
  dogrula,
  izlemeDurumu,
  intikalBaslat,
  panelAc,
  pencereKapat,
  mesafe
} from '../dunya.mjs';
import { KISA_NOKTALAR, cizgi, yolNoktasi, saatliTelefon, ilerlet, sayfaSaati, surus, kayit, toastBekle } from './cekirdek-yardimci.mjs';
import { aracOlarakKatil, konvoyDurumuAc, metin } from './konvoy-yardimci.mjs';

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
// Traccar'a verilen kimlikler (uygulamanın kuralı, 230): kurulumun kimliği ve kişinin (hesabın) kimliği; okuma anahtarı sha256'sıdır
const kurulumKimligi = K => 'hisar-' + K.kimlik.jeton.slice(0, 24);
const kisiKimligi = (K, h) => kurulumKimligi(K) + '-' + h.c;
const MAGAZA_ANDROID = 'https://play.google.com/store/apps/details?id=org.traccar.client';
const ARKA = 'Son konum (arka plan): saat ';

/** Sunucudaki şifreli satırı çözer (yalnız doğrulama için). */
const satirIcerik = (sunucu, K, ek = '') => {
  const s = sunucu.satir(K.kimlik.kanal, ek);
  return s ? satirCoz(K, s.veri) : null;
};
/** Paneldeki öneri kartı (#izTeklif): yazıları; yoksa null. */
const oneri = t =>
  t.page.evaluate(() => {
    const el = document.getElementById('izTeklif');
    if (!el) return null;
    const q = s => el.querySelector(s),
      y = s => ((q(s) || {}).textContent || '').trim();
    return {
      baslik: y('b'),
      alt: y('.izle-teklif-alt'),
      sonra: y('[data-is="sonra"]'),
      kur: y('[data-is="kur"]'),
      panelde: !!el.closest('#anaYuvaPanel'),
      gorunur: el.getClientRects().length > 0
    };
  });
const menuEtiketi = (t, id) => t.page.evaluate(i => (document.querySelector('#' + i + ' [data-durum]') || {}).textContent || '', id);
/* "Traccar'ı ayarla" ve mağaza: başsız tarayıcıda Traccar yok; Traccar bağlantısına gidilmez ve window.open bir şey açmaz, ikisi de kaydedilir.
   Uygulamanın kendi dinleyicisi (şeridin üstünde) yine çalışır: yalnız varsayılan gidiş durdurulur. */
const acilanlariYakala = t =>
  t.page.evaluate(() => {
    window.__acilan = [];
    window.open = u => (window.__acilan.push(String(u)), {});
    document.addEventListener(
      'click',
      e => {
        const a = e.target.closest && e.target.closest('a[href^="org.traccar.client:"]');
        if (!a) return;
        window.__acilan.push(a.getAttribute('href'));
        e.preventDefault();
      },
      true
    );
  });
const acilanlar = t => t.page.evaluate(() => window.__acilan || []);
/** Ekran kilidi / başka uygulamaya geçiş: belge gizli görünür ve görünürlük olayı gelir (cekirdek.mjs "arkaplan" ile aynı). */
const gizli = (t, g) =>
  t.page.evaluate(g => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, g);
/** Olmaması gereken bir şeyin olmadığını görmek için: sahte saat ilerler, süren istekler sunucuya ulaşsın diye kısa bekleme. */
const sakinlestir = async (t, ms) => {
  await ilerlet(t, ms);
  await new Promise(r => setTimeout(r, 1000));
};
const izciOkumalari = (sunucu, t, anahtar, i0 = 0) =>
  sunucu.istekler.slice(i0).filter(k => k.telefon === t.ad && k.ad === 'izci' && k.islem === 'oku' && k.yol.includes('oku=' + anahtar));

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
  const S_ = {}; // bölümler arası: telefonlar, kimlikler
  /* Kilitli telefon denemelerinin ortak düzeni (v260). P: yolculuk [[sn, metre], …], aralar düz hızla; yolun sonundan ötesi intikalden sonra
     gidilen başka yoldur (kuzeye). uyur(sn): Traccar o an uyuyor. Kilitli telefonun sayfası yaşamaz (iPhone). Sunucunun saati telefonları izler;
     telefonların saati yolculuğunkinden geri kalmaz. Bölüm `kapat` ile biter */
  const kilitliYol = (no, P, uyur = () => false) => {
    const K_ = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
    kurulumTanit(sunucu, K_);
    const S0 = Date.now() + 5000,
      an0 = sunucu._an,
      izleyen = [],
      izler = []; // [Traccar kimliği, yürütenin kaç m gerisinde]
    let ileri = 0,
      iz = 0,
      yuruten = null,
      kilitli = false;
    sunucu._an = () => an0.call(sunucu) + ileri;
    const metre = s => {
        let i = 1;
        while (i < P.length - 1 && P[i][0] < s) i++;
        const [a, m] = P[i - 1],
          [b, n] = P[i];
        return m + (n - m) * Math.max(0, Math.min(1, (s - a) / (b - a)));
      },
      hiz = s => metre(s + 0.5) - metre(s - 0.5),
      yer = (s, geri = 0) => {
        const m = Math.max(0, metre(s) - geri),
          l = yolNoktasi(c, m).ll;
        return m > c.top ? [l[0] + (m - c.top) / 111195, l[1]] : l;
      },
      esle = async t => {
        const kal = S0 + D.s * 1000 - (await sayfaSaati(t));
        if (kal > 0) await ilerlet(t, kal);
      };
    const D = {
      K: K_,
      s: 0,
      metre,
      yer,
      an: s => S0 + s * 1000,
      hesap: (kisi, sec = {}) => hazirHesap(sunucu, K_, { profil: KISILER[kisi], ...sec }),
      izEkle: (h, geri = 0) => izler.push([kisiKimligi(K_, h), geri]),
      // yürüten telefon (kurucu); arka plan konumu çalışır
      async yurutenAc() {
        const h = D.hesap('kurucu', { kurucu: true });
        D.izEkle(h);
        yuruten = await telefon('T' + no + '-yuruten', { kurulum: K_, hesap: h, konum: yer(0), saat: S0 });
        return yuruten;
      },
      // izleyen telefon: izle doğruysa izleme açık (link), değilse boşta (izleme kendiliğinden açılmalı)
      async izleyenAc(ad, h, izle) {
        const t = await telefon(ad + no + '-izleyen', {
          kurulum: K_,
          kurulumYolu: izle ? 'link' : 'yerel',
          hesap: h,
          konum: null,
          saat: S0 + D.s * 1000
        });
        izleyen.push(t);
        return t;
      },
      async git(bit, adim = 5) {
        while (D.s < bit) {
          D.s = Math.min(bit, D.s + adim);
          for (; iz <= D.s; iz += 21)
            if (!uyur(iz))
              for (const [kimlik, geri] of izler) {
                const l = yer(iz, geri);
                sunucu.izciKonumYaz(kimlik, { lat: l[0], lon: l[1], hiz: hiz(iz), dogruluk: 10, zaman: S0 + iz * 1000 });
              }
          if (yuruten && !kilitli) {
            const l = yer(D.s);
            await yuruten.konumAyarla(l[0], l[1], { hiz: hiz(D.s), dogruluk: 6 });
            await esle(yuruten);
          }
          for (const t of izleyen) await esle(t);
          ileri = Math.max(ileri, S0 + D.s * 1000 - Date.now());
          await new Promise(r => setTimeout(r, 80));
        }
      },
      async yolaCik() {
        await D.git(5);
        await yuruten.page.evaluate(() => document.getElementById('anaYol').click());
      },
      async kilitle() {
        await gizli(yuruten, true);
        await yuruten.konumHatasi(2);
        kilitli = true;
      },
      async kilitAc() {
        await gizli(yuruten, false);
        kilitli = false;
        await yuruten.page.clock.fastForward(Math.max(0, S0 + D.s * 1000 - (await sayfaSaati(yuruten))));
      },
      // izleyen telefonun ekranı: aracın gerçek yerine uzaklığı (m; s: şimdi), bant, varış, liste, not
      async ekran(t, s = D.s) {
        const x = await t.page.evaluate(() => {
          document.body.classList.remove('panel-kucuk');
          noktaListYaz();
          const y = i => document.getElementById(i).innerText.replace(/\s+/g, ' ').trim();
          return {
            izliyor: document.body.classList.contains('komutan'),
            kesik: document.body.classList.contains('kesik'),
            ll: (kdAna() || {}).ll,
            mola: !!yolMola(),
            bant: y('ybKm') + ' ' + y('ybAd'),
            varis: y('neVar'),
            son: y('kmtSon'),
            liste: [...document.querySelectorAll('#noktaList .nk')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
            not: window.notMetni()
          };
        });
        return { ...x, fark: x.ll ? Math.round(mesafe(x.ll, yer(s))) : null };
      },
      kapat: () => (sunucu._an = an0)
    };
    return D;
  };
  const bolumler = {
    async kisi() {
      const hP = hazirHesap(sunucu, K, { profil: KISILER.surucu });
      const idP = kisiKimligi(K, hP);
      Object.assign(S_, { hP, idP, iaP: sha256hex(idP) });
      // kişinin telefonunun saati 15 dk geride: konum satırı komutan telefonunda 15 dk bayat görünür (kilitli telefon satır yazamaz)
      const P = (S_.P = await telefon('P-kisi', { hesap: hP, konum: yolNoktasi(c, 500).ll, saat: Date.now() - 15 * DK }));
      await menuSec(P, MENU.canliKonum);
      await P.page.waitForSelector('#canliSerit');
      const o = await bekle(
        async () => {
          const x = await oneri(P);
          return x && x.gorunur ? x : null;
        },
        { aciklama: 'canlı konum başlayınca öneri kartı çıkmadı', zamanAsimi: 20000 }
      );
      dogrula(
        o.baslik === 'Telefon kilitliyken de konumunuz gitsin' &&
          o.alt === 'Bir kez kurulur, iki dakika sürer' &&
          o.sonra === 'Sonra' &&
          o.kur === 'Kur' &&
          o.panelde,
        'öneri kartı: ' + JSON.stringify(o)
      );
      // "Kur": adım adım pencere; dört adım, hiçbiri bitmemiş; "Traccar'ı ayarla" kişinin kimliğiyle
      await P.page.click('#izTeklif [data-is="kur"]');
      await P.page.waitForSelector('#ovIzci.open');
      const pen = await P.page.evaluate(() => ({
        adim: document.querySelectorAll('#izAdim > li').length,
        tamam: document.querySelectorAll('#izAdim > li.tamam').length,
        durum: document.getElementById('izciDur').textContent,
        magaza: [...document.querySelectorAll('.izle-magaza')].filter(a => a.getClientRects().length).map(a => a.href),
        href: document.getElementById('izOto').getAttribute('href')
      }));
      dogrula(
        pen.adim === 4 && pen.tamam === 0 && /Henüz konum gelmedi/.test(pen.durum) && pen.magaza.length === 1 && pen.magaza[0] === MAGAZA_ANDROID,
        'adım adım pencere: ' + JSON.stringify(pen)
      );
      await P.ekranGoruntusu(path.join(EKRAN, 'pencere.png'));
      const u = new URL(pen.href);
      dogrula(
        u.protocol === 'org.traccar.client:' &&
          u.searchParams.get('id') === idP &&
          /\/functions\/v1\/izci$/.test(u.searchParams.get('url') || '') &&
          u.searchParams.get('distance') === '150',
        '"Traccar\'ı ayarla" bağlantısı kişinin kimliğiyle değil: ' + pen.href
      );
      const v = await sunucu.bekle(
        () => {
          const x = satirIcerik(sunucu, K, 'v' + hP.c);
          return x && x.ll && x.ia ? x : null;
        },
        { aciklama: 'kişinin konum satırı okuma anahtarıyla yazılmadı', zamanAsimi: 20000 }
      );
      dogrula(v.ia === S_.iaP, 'satırdaki okuma anahtarı kişinin kimliğinin sha256’sı değil: ' + v.ia);
      await P.ekranGoruntusu(path.join(EKRAN, 'oneri.png'));
      yaz('   · öneri kartı çıktı; satırda okuma anahtarı (ia) var; "Kur" adım adım pencereyi açtı; bağlantıda kişinin kimliği: ' + idP);

      // "Traccar'ı ayarla": Traccar bağlantısı açılır; sayfa 2 sn sonra hâlâ öndeyse (Traccar yüklü değil) telefonun mağazası
      await acilanlariYakala(P);
      await P.page.click('#izOto');
      const A = await bekle(
        async () => {
          const L = await acilanlar(P);
          return L.length >= 2 ? L : null;
        },
        { aciklama: 'Traccar açılamayınca mağaza açılmadı', zamanAsimi: 10000 }
      );
      dogrula(A[0] === pen.href && A[1] === MAGAZA_ANDROID && A.length === 2, 'açılanlar: ' + JSON.stringify(A));
      dogrula(
        (await P.page.locator('#izAdim > li.tamam').count()) === 2 && /bekleniyor/.test(await P.page.textContent('#izciDur')),
        'ayarlayınca ilk iki adım biter, "Konum bekleniyor" yazar'
      );
      await pencereKapat(P, 'ovIzci');
      yaz('   · "Traccar\'ı ayarla": önce Traccar bağlantısı, 2 sn sonra Google Play; pencerede ilk iki adım tamam, "Konum bekleniyor"');

      // "Sonra" (ikinci kişi): kart kalkar, 3 gün sorulmaz; uygulama yeniden açılınca paylaşım sürer, öneri ve sunucu sorusu yok
      const hS = hazirHesap(sunucu, K, { profil: KISILER.nisanci });
      const iaS = sha256hex(kisiKimligi(K, hS));
      const S = (S_.S = await telefon('S-kisi', { hesap: hS, konum: yolNoktasi(c, 900).ll }));
      S_.hS = hS;
      await menuSec(S, MENU.canliKonum);
      await bekle(() => oneri(S), { aciklama: 'S: öneri kartı çıkmadı', zamanAsimi: 20000 });
      // yola çıkınca (hız 16 km/sa üstü) kart kalkar; durunca hemen değil, bir dakika sonra yeniden çıkar (yolda açılan uygulamada
      // öneri ilk duruşta görülsün); paylaşım yeniden başlayınca da çıkar
      const yS = await surus(S, c, { dan: 900, a: 1500, hiz: 10, adimSn: 3, kadar: async () => !(await oneri(S)) });
      dogrula(!(await oneri(S)), 'S: yola çıkınca öneri kalkmadı');
      const llS = yolNoktasi(c, yS.m).ll;
      await S.konumAyarla(llS[0], llS[1], { hiz: 0 });
      await sakinlestir(S, 8000);
      dogrula(!(await oneri(S)), 'S: durur durmaz öneri yeniden çıktı');
      await bekle(
        async () => {
          await ilerlet(S, 10000);
          return oneri(S);
        },
        { aciklama: 'S: bir dakika durunca öneri yeniden çıkmadı', zamanAsimi: 30000 }
      );
      await menuSec(S, MENU.canliKonum);
      await S.page.waitForSelector('#canliSerit', { state: 'detached' });
      await sakinlestir(S, 4000);
      await menuSec(S, MENU.canliKonum);
      await bekle(
        async () => {
          await ilerlet(S, 1000);
          return oneri(S);
        },
        { aciklama: 'S: paylaşım yeniden başlayınca öneri çıkmadı', zamanAsimi: 20000 }
      );
      yaz('   · yola çıkınca öneri kalktı, bir dakika durunca yeniden çıktı; paylaşım yeniden başlayınca da çıktı');
      await S.page.click('#izTeklif [data-is="sonra"]');
      await S.page.waitForSelector('#izTeklif', { state: 'detached' });
      const kS = await S.depoOku('it_izci'),
        sT = await sayfaSaati(S);
      dogrula(kS && Math.abs(kS.s - (sT + 3 * 24 * 3600e3)) < 2 * DK, '"Sonra" 3 gün sonrasını yazmadı: ' + JSON.stringify(kS));
      const i0 = sunucu.istekler.length;
      await S.yenile();
      await S.page.waitForSelector('#canliSerit', { timeout: 20000 });
      await sakinlestir(S, 8000);
      dogrula(!(await oneri(S)), '"Sonra"dan sonra yeniden açılışta öneri çıktı');
      dogrula(!izciOkumalari(sunucu, S, iaS, i0).length, '"Sonra"dan sonra yeniden açılışta sunucuya soruldu');
      yaz('   · "Sonra": kart kalktı, 3 gün sonrası yazıldı; yeniden açılışta paylaşım sürdü, öneri çıkmadı');
    },

    async komutan() {
      const { hP, hS, idP, iaP } = S_;
      // kişinin telefonu kilitliyken 1 km ilerlemiş; Traccar konumu 4 dk önce (satırı 15 dk önce)
      const zP = Date.now() - 4 * DK,
        llP = yolNoktasi(c, 1500).ll;
      S_.zP = zP;
      // kilitli telefonun satırı sunucuya da 15 dk önce yazılmıştır (yalnız saati geri olan telefonun yeni satırı düzeltilir: 480 aracSaat)
      const satirlar = sunucu.tablo.konum,
        geri = s => ({ ...s, t: new Date(Date.parse(s.t) - 15 * DK).toISOString() });
      for (const [k, s] of satirlar) if (k.endsWith('v' + hP.c)) satirlar.set(k, geri(s));
      satirlar.set = (k, s) => Map.prototype.set.call(satirlar, k, k.endsWith('v' + hP.c) ? geri(s) : s);
      sunucu.izciKonumYaz(idP, { lat: llP[0], lon: llP[1], hiz: 1.4, dogruluk: 12, zaman: zP });
      const hK = hazirHesap(sunucu, K, { profil: KISILER.kurucu, kurucu: true });
      const W = await telefonAc(tarayici, sunucu, {
        url: dunya.url,
        ad: 'W-komutan',
        kurulum: K,
        kurulumYolu: 'yerel',
        depo: { it_izle: 0 },
        hesap: hK,
        konum: c.L[0]
      });
      telefonlar.push(W);
      const i0 = sunucu.istekler.length,
        t0 = Date.now();
      await konvoyDurumuAc(W);
      const secP = '#kdIc [data-arac="' + hP.c + '"]',
        secS = '#kdIc [data-arac="' + hS.c + '"]',
        yazi = ARKA + hm(zP);
      const satir = sec =>
        W.page
          .locator(sec)
          .first()
          .innerText({ timeout: 1000 })
          .then(x => x.replace(/\s+/g, ' ').trim());
      const sP = await bekle(
        async () => {
          const x = await satir(secP).catch(() => '');
          return x.includes(yazi) ? x : null;
        },
        { aciklama: 'Konvoy durumunda kişinin arka plan konumu görünmedi', zamanAsimi: 30000 }
      );
      dogrula(!/Konum yok|Sinyal yok/.test(sP) && /dk önce/.test(sP), 'arka plan konumu 4 dk önceyken satır: ' + sP);
      const sS = await bekle(() => satir(secS).catch(() => ''), { aciklama: 'satırı taze kişi listede yok' });
      dogrula(/Son konum: az önce/.test(sS) && !/arka plan/.test(sS), 'satırı taze kişinin satırı: ' + sS);
      await W.ekranGoruntusu(path.join(EKRAN, 'konvoy-durumu.png'));
      // 15 dk bayat satır için "konum gelmiyor" uyarısı verilmez: arka plan konumu ilk çizimden önce okunur
      const uy = (await W.depoOku('it_kdUy')) || {};
      dogrula(!Object.keys(uy).some(k => k.startsWith(hP.c + ':')), 'komutan telefonunda kişi için uyarı verildi: ' + JSON.stringify(uy));
      yaz('   · Konvoy durumu: "' + sP + '" · satırı taze kişi: "' + sS + '"');

      // haritadaki işaret: kilit simgesi ve açıklama (title); satırı taze kişinin işaretinde kilit yok
      const isaretSec = '.leaflet-marker-pane .arac-isaret[title="' + yazi + '"]';
      await W.page.waitForSelector(isaretSec, { state: 'attached', timeout: 15000 });
      const im = await W.page.evaluate(s => {
        const L = [...document.querySelectorAll('.leaflet-marker-pane .arac-isaret')];
        const kilit = e => {
          const k = e.querySelector('.arac-arka');
          return !!k && !k.hidden;
        };
        return { n: L.length, bu: kilit(document.querySelector(s)), oburleri: L.filter(e => !e.matches(s)).map(kilit) };
      }, isaretSec);
      dogrula(im.n === 2 && im.bu && im.oburleri.length === 1 && !im.oburleri[0], 'işaretler: ' + JSON.stringify(im));

      // ayrıntı: Konvoy durumunda satıra dokununca açılır; "Son konum" arka plan konumunun yaşı (satırın 15 dk'sı değil)
      await W.page.locator(secP).locator('[data-is="goster"]').click();
      await W.page.waitForSelector('#ovAracD.open', { timeout: 15000 });
      const d = await metin(W, '#ovAracD');
      const m = /Son konum\s*(\d+) dk önce/.exec(d);
      dogrula(m && +m[1] >= 3 && +m[1] <= 9, 'ayrıntıda son konum arka plan konumunun yaşı değil: ' + d.slice(0, 300));
      await W.ekranGoruntusu(path.join(EKRAN, 'ayrinti.png'));
      dogrula(d.includes('(arka plan, saat ' + hm(zP) + ')'), 'ayrıntıda konumun arka plandan geldiği yazmıyor: ' + d.slice(0, 300));
      // komutanın hazırladığı not, kişinin telefonu kilitliyken gelen son konumu yazar
      await W.page.click('#ovAracD [data-is="not"]');
      await W.page.waitForSelector('#ovKisiNot.open', { timeout: 15000 });
      const kn = await W.page.evaluate(() => document.getElementById('knMetin').value);
      dogrula(kn.includes('Saat ' + hm(zP) + ' itibarıyla'), 'komutanın notunda arka plan konumu yok: ' + kn);
      await pencereKapat(W, 'ovKisiNot');
      await pencereKapat(W, 'ovAracD');
      await pencereKapat(W, 'ovKd');
      /* haritada işarete dokununca da ayrıntı açılır. İşaretin kendisi sıfır boyludur (konumu taşır): dokunulan, içindeki daire.
         14. yakınlıkta iki kişi tek işarette toplanır ("+1"): ilk dokunuş yaklaştırır, ikincisi ayrıntıyı açar */
      const isaret = W.page.locator(isaretSec + ' > i');
      await bekle(
        async () => {
          await isaret.click({ timeout: 5000 }).catch(() => isaret.evaluate(x => x.click()));
          return W.page
            .waitForSelector('#ovAracD.open', { timeout: 3000 })
            .then(() => true)
            .catch(() => false);
        },
        { aciklama: 'işarete dokununca ayrıntı açılmadı', zamanAsimi: 30000 }
      );
      await pencereKapat(W, 'ovAracD');
      yaz(
        '   · işarette kilit ve "' +
          yazi +
          '"; ayrıntıda "Son konum ' +
          m[1] +
          ' dk önce"; komutanın notu saat ' +
          hm(zP) +
          "'teki konumu yazdı"
      );

      // okuma sıklığı: kişi başına ilk okuma, sonra en çok 30 sn'de bir; satırı taze kişi için hiç okunmaz
      const nP = izciOkumalari(sunucu, W, iaP, i0).length,
        nS = izciOkumalari(sunucu, W, sha256hex(kisiKimligi(K, hS)), i0).length,
        ust = 2 + Math.floor((Date.now() - t0) / 30000);
      dogrula(nP >= 1 && nP <= ust, 'komutan kişinin arka plan konumunu ' + nP + ' kez okudu (en çok ' + ust + ')');
      dogrula(nS === 0, 'satırı taze kişinin arka plan konumu okundu: ' + nS);
      S_.W = W;
      delete satirlar.set;
      yaz('   · komutan telefonu ' + Math.round((Date.now() - t0) / 1000) + ' sn’de kişinin konumunu ' + nP + ' kez okudu');
    },

    async gelince() {
      const { P, iaP } = S_;
      // "Kur"dan sonra uygulama açıkken yarım dakikada bir sorulur: kişinin kimliğine konum gelince öneri kalkar
      await bekle(
        async () => {
          await ilerlet(P, 5000);
          return !(await oneri(P));
        },
        { aciklama: 'kişinin kimliğine konum gelince öneri kalkmadı', zamanAsimi: 30000 }
      );
      await toastBekle(P, /^Kilitliyken konum açıldı/);
      dogrula((await menuEtiketi(P, 'bIzci')) === 'Açık', 'menüde arka plan takibi "Açık" değil: ' + (await menuEtiketi(P, 'bIzci')));
      const k = (await P.depoOku('it_izci')) || {};
      dogrula(k.g && k.g[iaP] > 0, 'konumun geldiği kaydedilmedi: ' + JSON.stringify(k));
      // paylaşım durup yeniden başlayınca öneri çıkmaz, sunucuya da sorulmaz
      await menuSec(P, MENU.canliKonum);
      await P.page.waitForSelector('#canliSerit', { state: 'detached' });
      const i0 = sunucu.istekler.length;
      await menuSec(P, MENU.canliKonum);
      await P.page.waitForSelector('#canliSerit');
      await sakinlestir(P, 8000);
      dogrula(!(await oneri(P)), 'konum geldikten sonra paylaşım yeniden başlayınca öneri çıktı');
      dogrula(!izciOkumalari(sunucu, P, iaP, i0).length, 'konum geldikten sonra öneri için sunucuya soruldu');
      yaz('   · konum gelince öneri kalktı, "Kilitliyken konum açıldı" bildirimi, menüde "Açık"; yeniden paylaşımda öneri yok');
    },

    async bosluk() {
      const { P, idP } = S_;
      // yol kaydı işlevi (başka alan, yolKaydiEkle(ll, t, acc, sp)) sarılır: çağrılar kaydedilir, varsa asıl işlev de çalışır
      await P.page.evaluate(() => {
        window.__yol = [];
        const asil = window.yolKaydiEkle;
        window.yolKaydiEkle = function (ll, t, acc, sp) {
          window.__yol.push({ ll, t, acc, sp });
          if (typeof asil === 'function') return asil.apply(this, arguments);
        };
      });
      await gizli(P, true);
      const g = await bekle(() => P.depoOku('it_izGiz'), { aciklama: 'arka plana geçerken son konum saklanmadı' });
      dogrula(g.t > 0, 'saklanan son konum anı: ' + JSON.stringify(g));
      // kilitliyken Traccar'dan üç konum (sunucuya karışık sırayla yazılır)
      const N = [600, 750, 900].map((m, i) => ({ ll: yolNoktasi(c, m).ll, t: g.t + (i + 1) * DK }));
      for (const i of [2, 0, 1]) sunucu.izciKonumYaz(idP, { lat: N[i].ll[0], lon: N[i].ll[1], hiz: 2, dogruluk: 12, zaman: N[i].t });
      await ilerlet(P, 4 * DK);
      await gizli(P, false);
      const Y = await bekle(
        async () => {
          const L = await P.page.evaluate(() => window.__yol);
          return L.length >= 3 ? L : null;
        },
        { aciklama: 'geri dönünce arka plan konumları yol kaydına verilmedi', zamanAsimi: 15000 }
      );
      // izin bütün noktaları zaman sırasıyla; iz noktasında doğruluk ve hız yok (null)
      dogrula(
        Y.length === 3 &&
          Y.every((y, i) => y.t === N[i].t && Math.abs(y.ll[0] - N[i].ll[0]) < 1e-6 && Math.abs(y.ll[1] - N[i].ll[1]) < 1e-6),
        'yol kaydına verilen noktalar (sıra, zaman, yer): ' + JSON.stringify(Y)
      );
      dogrula(
        Y.every(y => y.acc === null && y.sp === null),
        'yol kaydına verilen doğruluk/hız: ' + JSON.stringify(Y)
      );
      await bekle(async () => (await P.depoOku('it_izGiz')) == null, { aciklama: 'boşluk doldurulunca kayıt (it_izGiz) silinmedi' });
      const kY = (await P.depoOku('it_izci')) || {};
      dogrula(kY.y === N[2].t, 'yol kaydına verilen son noktanın anı saklanmadı: ' + JSON.stringify(kY.y));
      yaz('   · arka plandayken gelen 3 konum geri dönünce yol kaydına zaman sırasıyla verildi (doğruluk, hız: null)');
      // ikinci dönüşte aynı noktalar yeniden verilmez (boşluk verilen son noktadan başlar)
      const i1 = sunucu.istekler.length;
      await gizli(P, true);
      await ilerlet(P, 3 * DK);
      await gizli(P, false);
      await bekle(async () => izciOkumalari(sunucu, P, sha256hex(idP), i1).length > 0, {
        aciklama: 'ikinci dönüşte boşluk için sunucu okunmadı',
        zamanAsimi: 15000
      });
      await sakinlestir(P, 2000);
      dogrula((await P.page.evaluate(() => window.__yol.length)) === 3, 'aynı arka plan konumları yol kaydına yeniden verildi');
      // kısa ayrılışta (son kendi konumundan 2 dakikadan az) sunucu okunmaz
      const llP0 = yolNoktasi(c, 500).ll;
      await P.konumAyarla(llP0[0], llP0[1], { hiz: 0 });
      const i2 = sunucu.istekler.length;
      await gizli(P, true);
      await ilerlet(P, 30000);
      await gizli(P, false);
      await sakinlestir(P, 3000);
      dogrula(!izciOkumalari(sunucu, P, sha256hex(idP), i2).length, 'kısa ayrılışta boşluk için sunucu okundu');
      // paylaşım kapalıyken de (haritanın GPS kipi) boşluk dolar. (Komutan bölümünde yazılan konumun saati bu telefonun saatinden
      // ileridedir; saati gelince o da verilir: yalnız yeni noktanın verildiği ve sıranın bozulmadığı denetlenir.)
      await menuSec(P, MENU.canliKonum);
      await P.page.waitForSelector('#canliSerit', { state: 'detached' });
      const n4 = await P.page.evaluate(() => window.__yol.length);
      await gizli(P, true);
      const g2 = await bekle(() => P.depoOku('it_izGiz'), { aciklama: 'paylaşım kapalıyken arka plana geçince son konum saklanmadı' });
      const ll4 = yolNoktasi(c, 1100).ll,
        t4 = Math.max(g2.t, N[2].t) + DK;
      sunucu.izciKonumYaz(idP, { lat: ll4[0], lon: ll4[1], hiz: 2, dogruluk: 12, zaman: t4 });
      await ilerlet(P, 3 * DK);
      await gizli(P, false);
      const Y4 = await bekle(
        async () => {
          const L = (await P.page.evaluate(() => window.__yol)).slice(n4);
          return L.some(y => y.t === t4) ? L : null;
        },
        { aciklama: 'paylaşım kapalıyken (GPS kipi) boşluk yol kaydına verilmedi', zamanAsimi: 15000 }
      );
      dogrula(
        Y4.every((y, i) => y.t > g2.t && (!i || y.t > Y4[i - 1].t)),
        'GPS kipindeki boşluğun noktaları (sıra, an): ' + JSON.stringify(Y4)
      );
      yaz('   · ikinci dönüşte aynı noktalar verilmedi; kısa ayrılışta sunucu okunmadı; paylaşım kapalıyken (GPS kipi) de boşluk doldu');
    },

    async intikal() {
      // kendi kurulumu: önceki bölümlerin kişileri ve yayını karışmasın
      const K2 = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(sunucu, K2);
      const hT = hazirHesap(sunucu, K2, { profil: KISILER.kurucu, kurucu: true }),
        idT = kisiKimligi(K2, hT),
        iaT = sha256hex(idT);
      const T = await telefon('T-takip', { kurulum: K2, hesap: hT, konum: c.L[0] });
      await intikalBaslat(T);
      await surus(T, c, { dan: 0, a: 500 });
      await bekle(
        async () => {
          await ilerlet(T, 5000);
          return (satirIcerik(sunucu, K2) || {}).ia === iaT;
        },
        { aciklama: 'takip telefonunun yayınında okuma anahtarı (ia) yok', zamanAsimi: 40000, aralik: 200 }
      );
      const e = satirIcerik(sunucu, K2);
      dogrula(Array.isArray(e.e), 'yayında olaylar (e) yok: ' + Object.keys(e).join(','));
      yaz('   · takip telefonunun yayınında okuma anahtarı (ia) ve olaylar (e) var');
      const hZ = hazirHesap(sunucu, K2, { profil: KISILER.bolukKomutani });
      const Z = await telefon('Z-izleyen', { kurulum: K2, kurulumYolu: 'link', hesap: hZ });
      await bekle(
        async () => {
          await ilerlet(Z, 6000);
          const d = await izlemeDurumu(Z);
          return d.izliyor && /Son konum: saat \d\d\.\d\d/.test(d.sonKonum || '') ? d : null;
        },
        { aciklama: 'izleyen telefon konvoyu göstermedi', zamanAsimi: 40000, aralik: 200 }
      );
      // takip telefonu kilitlendi: yayın kesilir; konum kişinin kimliğiyle Traccar'dan gelir
      await T.kapat();
      await ilerlet(Z, 3 * DK);
      const z1 = (await sayfaSaati(Z)) - 20000,
        l1 = yolNoktasi(c, 2500).ll;
      sunucu.izciKonumYaz(idT, { lat: l1[0], lon: l1[1], hiz: 20, zaman: z1 });
      const saatDeseni = t => new RegExp('saat ' + hm(t).replace('.', '\\.'));
      const d1 = await bekle(
        async () => {
          await ilerlet(Z, 15000);
          const d = await izlemeDurumu(Z);
          return saatDeseni(z1).test(d.sonKonum || '') ? d : null;
        },
        { aciklama: 'izleyen telefon kişinin kimliğinden gelen arka plan konumunu göstermedi', zamanAsimi: 60000, aralik: 200 }
      );
      dogrula(izciOkumalari(sunucu, Z, iaT).length > 0, 'izleyen telefon yayındaki okuma anahtarını okumadı');
      yaz('   · yayın kesilince izleyen telefon kişinin kimliğinden gelen konumu gösterdi: "' + d1.sonKonum + '"');
      /* kurulumun ortak kimliğiyle gelen daha yeni konum (önceki sürümlerin Traccar kurulumu): dünkü yürütücünün telefonu olabilir. Yürütenin
         kendi kimliği biliniyorken gösterilmez (v259); kimliği bilinmeyen konvoyda gösterilir (cekirdek.mjs izci) */
      await ilerlet(Z, 2 * DK);
      const z2 = (await sayfaSaati(Z)) - 10000,
        l2 = yolNoktasi(c, 3500).ll,
        ortakOku = () => izciOkumalari(sunucu, Z, sha256hex(kurulumKimligi(K2))).length;
      sunucu.izciKonumYaz(kurulumKimligi(K2), { lat: l2[0], lon: l2[1], hiz: 20, zaman: z2 });
      const o0 = ortakOku();
      await bekle(
        async () => {
          await ilerlet(Z, 15000);
          return ortakOku() >= o0 + 2;
        },
        { aciklama: 'izleyen telefon kurulumun kimliğini okumadı', zamanAsimi: 60000, aralik: 200 }
      );
      await ilerlet(Z, 2000);
      const d2 = await izlemeDurumu(Z);
      dogrula(saatDeseni(z1).test(d2.sonKonum || ''), 'başka telefonun arka plan konumu konvoyun yeri sayıldı: ' + d2.sonKonum);
      yaz('   · kurulumun ortak kimliğinden gelen konum konvoyun yeri sayılmadı: "' + d2.sonKonum + '"');
    },

    async ortak() {
      const K3 = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(sunucu, K3);
      const hT = hazirHesap(sunucu, K3, { profil: KISILER.kurucu, kurucu: true });
      const T = await telefon('T3-takip', { kurulum: K3, hesap: hT, konum: c.L[0] });
      await intikalBaslat(T);
      await surus(T, c, { dan: 0, a: 500 });
      await bekle(
        async () => {
          await ilerlet(T, 5000);
          return (satirIcerik(sunucu, K3) || {}).ia;
        },
        { aciklama: 'yayında okuma anahtarı yok', zamanAsimi: 40000, aralik: 200 }
      );
      const Z = await telefon('Z3-izleyen', {
        kurulum: K3,
        kurulumYolu: 'link',
        konum: [39.9, 32.8],
        hesap: hazirHesap(sunucu, K3, { profil: KISILER.bolukKomutani })
      });
      await bekle(
        async () => {
          await ilerlet(Z, 6000);
          const d = await izlemeDurumu(Z);
          return d.izliyor && /Son konum: saat \d\d\.\d\d/.test(d.sonKonum || '');
        },
        { aciklama: 'izleyen telefon konvoyu göstermedi', zamanAsimi: 40000, aralik: 200 }
      );
      await T.kapat();
      const yazIz = (m, zaman) => {
        const l = yolNoktasi(c, m).ll;
        sunucu.izciKonumYaz(kurulumKimligi(K3), { lat: l[0], lon: l[1], hiz: 15, zaman });
      };
      yazIz(700, (await sayfaSaati(Z)) - 5000);
      await ilerlet(Z, 4 * DK);
      const z = (await sayfaSaati(Z)) - 20000;
      yazIz(2500, z);
      const d = await bekle(
        async () => {
          await ilerlet(Z, 15000);
          const x = await izlemeDurumu(Z);
          return new RegExp('saat ' + hm(z).replace('.', '\\.')).test(x.sonKonum || '') ? x : null;
        },
        { aciklama: 'ortak kimlikle kurulu Traccar\'ın konumu izleyen telefonda görünmedi', zamanAsimi: 60000, aralik: 200 }
      );
      yaz('   · eski (ortak) kimlikle kurulu Traccar\'dan gelen konum gösterildi: "' + d.sonKonum + '"');
      // izleyen telefonun kendi konumu gelmiyorken yakındaki yerlerin uzaklığı konvoydan ölçülmez
      await Z.konumHatasi(3);
      await ilerlet(Z, 3 * DK);
      const ben = await Z.page.evaluate(() => yerKonumum());
      dogrula(!ben || mesafe(ben, yolNoktasi(c, 2500).ll) > 50000, 'izleyen telefon konvoyun yerini kendi yeri sayıyor: ' + ben);
    },

    async kilit() {
      const K4 = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(sunucu, K4);
      const hT = hazirHesap(sunucu, K4, { profil: KISILER.kurucu, kurucu: true }),
        hZ = hazirHesap(sunucu, K4, { profil: KISILER.bolukKomutani }),
        S0 = Date.now() + 5000,
        HIZ = 22,
        KALKIS = 20, // sn: araç bu ana dek çıkışta durur
        KILIT = 100;
      let dur = 1e9; // sn: araç bu anda durur
      const metre = s => Math.max(0, Math.min(s, dur) - KALKIS) * HIZ,
        hiz = s => (s > KALKIS && s < dur ? HIZ : 0),
        yerde = s => yolNoktasi(c, metre(s)).ll;
      // Traccar 21 saniyede bir yazar
      let iz = 0;
      const izYaz = s => {
        for (; iz <= s; iz += 21) {
          const l = yerde(iz);
          sunucu.izciKonumYaz(kisiKimligi(K4, hT), { lat: l[0], lon: l[1], hiz: hiz(iz), dogruluk: 10, zaman: S0 + iz * 1000 });
        }
      };
      // sunucunun saati telefonların sahte saatini izler
      const an0 = sunucu._an;
      let ileri = 0;
      sunucu._an = () => an0.call(sunucu) + ileri;
      try {
        const n0 = sunucu.bildirimler.length,
          T = await telefon('T4-yuruten', { kurulum: K4, hesap: hT, konum: yerde(0), saat: S0 }),
          Z = await telefon('Z4-izleyen', { kurulum: K4, kurulumYolu: 'link', hesap: hZ, konum: null, saat: S0 });
        let s = 0,
          kilitli = false;
        const git = async bit => {
          for (; s < bit;) {
            s += 5;
            izYaz(s);
            const l = yerde(s);
            if (!kilitli) await T.konumAyarla(l[0], l[1], { hiz: hiz(s), dogruluk: 6 });
            await ilerlet(T, 5000);
            await ilerlet(Z, 5000);
            ileri = Math.max(ileri, (await sayfaSaati(Z)) - Date.now());
            await new Promise(r => setTimeout(r, 80));
          }
        };
        // komutanın ekranında aracın yeri (m), gerçek yerden ne kadar geride olduğu ve nokta listesi. Sahte saat gerçeğinden hızlı aktığından
        // yanıtların ulaşması için (saat ilerletilmeden) en çok 2 sn beklenir
        const komutanda = async () => {
          const d = await izlemeDurumu(Z);
          return c.top - 1000 * parseFloat(String(d.kalan).replace(',', '.')) * (/\bm$/.test(d.kalan) ? 0.001 : 1);
        };
        const geride = async sinir => {
          let x = 0;
          for (const son = Date.now() + 2000; ;) {
            x = Math.round(metre(s) - (await komutanda()));
            if (Math.abs(x) < sinir || Date.now() > son) return x;
            await new Promise(r => setTimeout(r, 100));
          }
        };
        const liste = () =>
          Z.page.evaluate(() => {
            document.body.classList.remove('panel-kucuk');
            noktaListYaz();
            return [...document.querySelectorAll('#noktaList .nk')].map(x => x.innerText.replace(/\s+/g, ' ').trim());
          });
        await git(5);
        await T.page.evaluate(() => document.getElementById('anaYol').click());
        await git(KILIT);
        const g0 = await geride(700);
        dogrula(Math.abs(g0) < 700, 'kilitten önce araç komutanda ' + g0 + ' m geride');

        // telefon kilitlenir: sayfaya GPS gelmez ama sayfa bir süre yaşar (Android), bekleyen yayını eski konumla gönderir; yeni konum yalnız
        // Traccar'dan
        await gizli(T, true);
        await T.konumHatasi(2);
        kilitli = true;
        const k0 = s,
          geri = [];
        for (; s < k0 + 195;) {
          await git(s + 15);
          if (s - k0 >= 45) geri.push(await geride(500));
        }
        dogrula(
          geri.every(x => Math.abs(x) < 900), // Traccar 20, okuma 15 sn'de bir: 22 m/sn'de en çok ≈770 m
          'telefon kilitlenince araç komutanın ekranında geride kalıyor (45. sn’den sonra, m): ' + geri.join(', ')
        );
        const gecis = S0 + (KALKIS + c.D[1] / HIZ) * 1000,
          saat = new RegExp(' (' + [-20000, 0, 20000].map(x => hm(gecis + x).replace('.', '\\.')).join('|') + ')$'),
          L = await liste();
        dogrula(saat.test(L[1]) && /~/.test(L[2]), 'kilitliyken geçilen nokta komutanda: ' + JSON.stringify(L) + ' · geçiş ' + hm(gecis));
        yaz(
          '   · kilitli telefonun aracı komutanda en çok ' + Math.max(...geri.map(Math.abs)) + ' m geride; YKN-1 geçilmiş: "' + L[1] + '"'
        );

        // araç durur: bildirilen hızla ileri götürülmez
        dur = s + 5;
        await git(s + 90);
        const g1 = await geride(150);
        dogrula(Math.abs(g1) < 150, 'duran araç komutanda ' + g1 + ' m geride (eksi: ileride)');

        // kilit açılır: yürüten geçişi izden, aynı saatle yazar
        await gizli(T, false);
        kilitli = false;
        await git(s + 40);
        const e = await bekle(async () => (await git(s + 5), ((await kayit(T)).s.e || []).find(x => x.k === 1 && x.t === 'gec')), {
          aciklama: 'kilit açılınca YKN-1 geçişi yazılmadı',
          zamanAsimi: 30000,
          aralik: 100
        });
        dogrula(
          Math.abs(e.ts - gecis) < 45000 && !e.yk,
          'YKN-1 geçişi ' + hm(e.ts) + (e.yk ? ' (tahmini)' : '') + ', gerçekte ' + hm(gecis)
        );
        const B = sunucu.bildirimler.slice(n0).map(b => b.metin || '');
        dogrula(!B.some(x => /duraklatıldı|yeniden başladı/.test(x)), 'arka plan konumu sürerken bildirim gitti: ' + JSON.stringify(B));
        const y1 = B.filter(x => /YKN-1/.test(x));
        dogrula(y1.length === 1 && y1[0].includes(hm(e.ts)), 'YKN-1 bildirimi (kayıtta ' + hm(e.ts) + '): ' + JSON.stringify(B));
        yaz('   · duran araç yerinde; kilit açılınca YKN-1 ' + hm(e.ts) + ' yazıldı; bildirimler: ' + JSON.stringify(B));
      } finally {
        sunucu._an = an0;
      }
    },

    async varis() {
      const K6 = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(sunucu, K6);
      const hT = hazirHesap(sunucu, K6, { profil: KISILER.kurucu, kurucu: true }),
        hZ = hazirHesap(sunucu, K6, { profil: KISILER.bolukKomutani }),
        S0 = Date.now() + 5000,
        HIZ = 25,
        KILIT = 60, // sn: 1 km gidilmiş
        VAR = 20 + c.top / HIZ,
        metre = s => Math.max(0, Math.min(c.top, (s - 20) * HIZ)),
        hiz = s => (s > 20 && s < VAR ? HIZ : 0),
        yerde = s => yolNoktasi(c, metre(s)).ll,
        an = m => S0 + (20 + m / HIZ) * 1000;
      let iz = 0;
      const izYaz = s => {
        // park edildikten 6 dakika sonra Traccar uyur
        for (; iz <= s; iz += 21) {
          const l = yerde(iz);
          if (iz < VAR + 360)
            sunucu.izciKonumYaz(kisiKimligi(K6, hT), { lat: l[0], lon: l[1], hiz: hiz(iz), dogruluk: 10, zaman: S0 + iz * 1000 });
        }
      };
      const an0 = sunucu._an;
      let ileri = 0;
      sunucu._an = () => an0.call(sunucu) + ileri;
      try {
        const n0 = sunucu.bildirimler.length,
          T = await telefon('T6-yuruten', { kurulum: K6, hesap: hT, konum: yerde(0), saat: S0 }),
          Z = await telefon('Z6-izleyen', { kurulum: K6, kurulumYolu: 'link', hesap: hZ, konum: null, saat: S0 });
        let s = 0,
          kilitli = false;
        const git = async (bit, adim = 5) => {
          for (; s < bit;) {
            s += adim;
            izYaz(s);
            const l = yerde(s);
            if (!kilitli) {
              await T.konumAyarla(l[0], l[1], { hiz: hiz(s), dogruluk: 6 });
              await ilerlet(T, adim * 1000);
            }
            await ilerlet(Z, adim * 1000);
            ileri = Math.max(ileri, (await sayfaSaati(Z)) - Date.now());
            await new Promise(r => setTimeout(r, 80));
          }
        };
        const ekranda = () =>
          Z.page.evaluate(() => {
            document.body.classList.remove('panel-kucuk');
            noktaListYaz();
            const y = i => document.getElementById(i).innerText.replace(/\s+/g, ' ').trim();
            return {
              bant: y('ybKm') + ' ' + y('ybAd'),
              varis: y('neVar'),
              kesik: document.body.classList.contains('kesik'),
              liste: [...document.querySelectorAll('#noktaList .nk')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
              not: window.notMetni()
            };
          });
        await git(5);
        await T.page.evaluate(() => document.getElementById('anaYol').click());
        await git(KILIT);
        await gizli(T, true);
        await T.konumHatasi(2);
        kilitli = true;
        const k0 = s;
        await git(VAR + 60, 15);
        // 1. dakikada, 5. dakikada ve arka plan konumu 8 dakikadır kesikken aynı ekran
        const yakin = (x, t) => [-20000, 0, 20000].some(f => x.endsWith(hm(t + f))),
          son = an(c.top - 300);
        const E = [];
        for (const bit of [0, 240, 840]) {
          await git(VAR + 60 + bit, 30);
          const d = await bekle(
            async () => {
              const x = await ekranda();
              return /^Varıldı/.test(x.bant) ? x : (await ilerlet(Z, 2000), null);
            },
            { aciklama: 'araç vardı, komutanda "Varıldı" yazmıyor: ' + JSON.stringify(await ekranda()), zamanAsimi: 8000, aralik: 200 }
          );
          E.push(d);
          dogrula(
            !d.kesik && yakin(d.varis, son),
            'varıştan ' + (60 + bit) + ' sn sonra komutanda varış ' + d.varis + ', gerçekte ' + hm(son)
          );
          dogrula(
            yakin(d.liste[1], an(c.D[1])) && yakin(d.liste[2], an(c.D[2])) && yakin(d.liste[3], son),
            'komutanın nokta listesi: ' + JSON.stringify(d.liste)
          );
        }
        dogrula(E[1].varis === E[2].varis, 'varış saati ilerledi: ' + E.map(x => x.varis).join(' → '));
        const saat = /saat (\d\d\.\d\d)/,
          madde = E[1].not.split('\n').filter(x => /^\d+\. YKN|^\d+\. YBN/.test(x));
        dogrula(
          madde.length === 3 &&
            /YBN \(.+ giriş yapılmış olup intikal tamamlanmıştır\.$/.test(madde[2]) &&
            yakin(saat.exec(madde[2])[1], son),
          'komutanın notunda kilitliyken geçilen noktalar ve varış yok:\n' + E[1].not
        );
        yaz('   · kilitliyken varıldı; komutanda "' + E[2].bant + '", varış ' + E[2].varis + '; not: ' + madde[2]);

        await gizli(T, false);
        kilitli = false;
        await T.page.clock.fastForward((s - k0) * 1000);
        const e = await bekle(async () => (await git(s + 5), ((await kayit(T)).s.e || []).find(x => x.k === 3 && x.t === 'var')), {
          aciklama: 'kilit açılınca varış yazılmadı',
          zamanAsimi: 40000,
          aralik: 100
        });
        dogrula(hm(e.ts) === E[2].varis, 'yürütenin yazdığı varış ' + hm(e.ts) + ', komutanda görünen ' + E[2].varis);
        await git(s + 10);
        const B = sunucu.bildirimler.slice(n0).map(b => b.metin || ''),
          g = B.findIndex(x => /YKN-2/.test(x)),
          v = B.findIndex(x => /İntikal tamamlandı/.test(x));
        dogrula(g >= 0 && v > g, 'geçiş bildirimi varıştan sonra gitti: ' + JSON.stringify(B));
        yaz('   · kilit açılınca aynı saatle yazıldı; bildirimler: ' + JSON.stringify(B));
      } finally {
        sunucu._an = an0;
      }
    },

    async duran() {
      const DUR = 140,
        KALK = DUR + 2400,
        D = kilitliYol(
          7,
          [
            [20, 0],
            [DUR, 2640],
            [KALK, 2640],
            [KALK + 400, 11440]
          ],
          s => s > DUR + 120 && s < KALK
        );
      try {
        await D.yurutenAc();
        const hZ = D.hesap('bolukKomutani'),
          hV = D.hesap('surucu'),
          A = await D.izleyenAc('A', hZ, true),
          V = await telefon('V7-arac', { kurulum: D.K, hesap: hV, konum: D.yer(0), saat: D.an(0) });
        await aracOlarakKatil(V, { plaka: '06 ABC 123', tip: 'Transit' });
        D.izEkle(hV, 250);
        await V.kapat(); // öbür aracın telefonu da kilitli
        await D.yolaCik();
        await D.git(60);
        await D.kilitle();
        const dogru = (ne, x) =>
          dogrula(x.izliyor && !x.kesik && x.fark < 150 && /^Araç duruyor\. Son konum: saat /.test(x.son), ne + ': ' + JSON.stringify(x));
        await D.git(DUR + 480, 20);
        dogru('6 dakikadır arka plan konumu gelmeyen, duran araç', await D.ekran(A));
        // uygulamasını şimdi açan komutan: yayın 9 dakikadır eski, izleme yine kendiliğinden açılır
        const B = await D.izleyenAc('B', hZ, false),
          b = await bekle(
            async () => {
              await D.git(D.s + 2);
              const x = await D.ekran(B);
              return x.izliyor && x.fark < 150 ? x : null;
            },
            { aciklama: 'telefonu 9 dakikadır kilitli yürüten: komutanda izleme açılmadı', zamanAsimi: 20000, aralik: 100 }
          );
        await D.git(DUR + 2100, 30);
        const a = await D.ekran(A);
        dogru('33 dakikadır arka plan konumu gelmeyen, duran araç', a);
        dogru('sonradan açılan telefonda 33 dakikadır duran araç', await D.ekran(B));
        await konvoyDurumuAc(A);
        const sV = await bekle(
          () =>
            A.page
              .locator('#kdIc [data-arac="' + hV.c + '"]')
              .first()
              .innerText({ timeout: 1000 })
              .then(x => x.replace(/\s+/g, ' ').trim())
              .catch(() => ''),
          { aciklama: 'Konvoy durumunda öbür araç yok' }
        );
        dogrula(/Mola · 3\d dk/.test(sV), 'duran öbür aracın satırı: ' + sV);
        const uy = Object.keys((await A.depoOku('it_kdUy')) || {}).filter(k => k.startsWith(hV.c + ':'));
        dogrula(!uy.length, 'duran öbür araç için uyarı verildi: ' + uy);
        await pencereKapat(A, 'ovKd');
        yaz('   · "' + a.son + '"; öbür araç: ' + sV + '; sonradan açılan telefon: "' + b.bant + '"');
        // araç kalkar: ilk konumla birlikte komutanda da yürür
        await D.git(KALK + 150, 15);
        for (const t of [A, B]) {
          const x = await D.ekran(t);
          dogrula(!x.kesik && x.fark < 900, 'araç kalktıktan 2,5 dk sonra ' + t.ad + ': ' + JSON.stringify(x));
        }
      } finally {
        D.kapat();
      }
    },

    async molada() {
      const DUR = Math.round(20 + c.D[1] / 22),
        KALK = DUR + 1500,
        D = kilitliYol(
          8,
          [
            [20, 0],
            [DUR, c.D[1]],
            [KALK, c.D[1]],
            [KALK + 360, c.top]
          ],
          s => s > DUR + 360 && s < KALK
        );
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
        await D.git(DUR + 180, 15);
        const m = await D.ekran(A);
        dogrula(m.mola && !m.kesik && m.fark < 150, 'molada kilitlenen telefon komutanda: ' + JSON.stringify(m));
        await D.git(KALK + 120, 15);
        const yakin = t => [-20000, 0, 20000, 40000].map(f => hm(t + f)),
          biten = x => /mola sona ermiştir\. Saat (\d\d\.\d\d)/.exec(x),
          x = await D.ekran(A),
          b = biten(x.not);
        dogrula(!x.mola && !x.kesik && x.fark < 900, 'molada kilitli araç kalktıktan 2 dk sonra komutanda: ' + JSON.stringify(x));
        dogrula(b && yakin(D.an(KALK)).includes(b[1]), 'komutanın notunda molanın bitişi (gerçekte ' + hm(D.an(KALK)) + '):\n' + x.not);
        await D.kilitAc();
        const e = await bekle(async () => (await D.git(D.s + 5), ((await kayit(T)).s.e || []).find(q => q.t === 'mx' && q.bit)), {
          aciklama: 'kilit açılınca mola bitmedi',
          zamanAsimi: 40000,
          aralik: 100
        });
        dogrula(hm(e.bit) === b[1], 'yürütenin yazdığı kalkış ' + hm(e.bit) + ', komutanda görünen ' + b[1]);
        await D.git(D.s + 20);
        const L = sunucu.bildirimler
          .slice(n0)
          .map(q => q.metin || '')
          .filter(q => /mola/i.test(q));
        dogrula(L.filter(q => q.includes(b[1])).length === 1, 'molanın bittiği haberi: ' + JSON.stringify(L));
        dogrula(biten((await D.ekran(A)).not)[1] === b[1], 'komutanın notundaki saat değişti');
        yaz('   · mola komutanda kilitliyken bitti (' + b[1] + ', gerçekte ' + hm(D.an(KALK)) + '); haber: ' + JSON.stringify(L));
      } finally {
        D.kapat();
      }
    },

    async ozel() {
      const VAR = Math.round(20 + c.top / 25),
        OZEL = VAR + 900,
        D = kilitliYol(
          9,
          [
            [20, 0],
            [VAR, c.top],
            [OZEL, c.top],
            [OZEL + 400, c.top + 8000]
          ],
          s => s > VAR + 360 && s < OZEL
        );
      try {
        const T = await D.yurutenAc(),
          hZ = D.hesap('bolukKomutani'),
          A = await D.izleyenAc('A', hZ, true),
          saat = [-20000, 0, 20000].map(f => hm(D.an(VAR - 12) + f)); // bitişe 300 m kala
        await D.yolaCik();
        await D.git(60);
        await D.kilitle();
        await D.git(OZEL + 420, 30);
        // araç 8 km ötede; komutanda bitişte durur
        const vardi = (ne, x) =>
          dogrula(
            x.izliyor && !x.kesik && /^Varıldı/.test(x.bant) && x.fark < 300 && saat.includes(x.varis),
            ne + ' (varış ' + saat[1] + '): ' + JSON.stringify(x)
          );
        const a = await D.ekran(A, VAR + 60);
        vardi('vardıktan sonra başka yere giden araç komutanda', a);
        const B = await D.izleyenAc('B', hZ, false),
          b = await bekle(
            async () => {
              await D.git(D.s + 2);
              const x = await D.ekran(B, VAR + 60);
              return x.izliyor && /^Varıldı \S/.test(x.bant) && /\d/.test(x.varis) ? x : null;
            },
            { aciklama: 'araç başka yere gittikten sonra açılan telefonda varış görünmüyor', zamanAsimi: 20000, aralik: 100 }
          );
        vardi('sonradan açılan telefonda', b);
        yaz('   · araç 8 km ötede; komutanda "' + a.bant + '" ' + a.varis + ', sonradan açılan telefonda ' + b.varis);

        await D.kilitAc();
        const e = await bekle(async () => (await D.git(D.s + 5), ((await kayit(T)).s.e || []).find(q => q.t === 'var')), {
          aciklama: 'uygulama başka yerde açılınca varış yazılmadı',
          zamanAsimi: 40000,
          aralik: 100
        });
        dogrula(hm(e.ts) === a.varis && !e.yk, 'yürütenin yazdığı varış ' + hm(e.ts) + ', komutanda görünen ' + a.varis);
        await D.git(D.s + 30);
        const suren = await T.page.evaluate(() => document.body.classList.contains('takipte')),
          sonIz = ((await T.depoOku('it_iz_G')) || []).pop(),
          g = satirIcerik(sunucu, D.K, 'g');
        dogrula(!suren, 'varışı geçmişte kalan intikalin takibi sürüyor');
        dogrula(sonIz && mesafe(sonIz, D.yer(VAR + 60)) < 500, 'başka yere gidilen yol geçilen yola yazıldı: ' + JSON.stringify(sonIz));
        dogrula(!(g && g.n && g.n.gy), 'güzergah başka yere gidilen yola uyarlandı');
        vardi('kilit açıldıktan sonra komutanda', await D.ekran(A, VAR + 60));
        yaz('   · uygulama 8 km ötede açıldı: varış ' + hm(e.ts) + ' yazıldı, takip kapandı');
      } finally {
        D.kapat();
      }
    },

    async gecbas() {
      const K5 = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(sunucu, K5);
      const hT = hazirHesap(sunucu, K5, { profil: KISILER.kurucu, kurucu: true }),
        S0 = Math.floor(Date.now() / DK) * DK,
        KALKIS = 600;
      // on dakika çıkışta bekler, 5 m/sn ile ayrılır; iki buçuk dakika sonra ana yolda 20 m/sn
      const metre = s => (s < KALKIS ? 0 : s < KALKIS + 150 ? (s - KALKIS) * 5 : 750 + (s - KALKIS - 150) * 20),
        hiz = s => (s < KALKIS ? 0 : s < KALKIS + 150 ? 5 : 20),
        yerde = s => yolNoktasi(c, metre(s)).ll,
        ayrilis = S0 + (KALKIS + 30) * 1000; // 150 m çevreden çıkılan an (tam dakikanın ortası)
      let iz = 0;
      const izYaz = s => {
        for (; iz <= s; iz += 21) {
          const l = yerde(iz);
          sunucu.izciKonumYaz(kisiKimligi(K5, hT), { lat: l[0], lon: l[1], hiz: hiz(iz), dogruluk: 10, zaman: S0 + iz * 1000 });
        }
      };
      const an0 = sunucu._an;
      let s = KALKIS + 80;
      const fark = S0 + s * 1000 - Date.now();
      sunucu._an = () => an0.call(sunucu) + fark;
      try {
        izYaz(s);
        const n0 = sunucu.bildirimler.length,
          T = await telefon('T5-gecbas', { kurulum: K5, hesap: hT, konum: yerde(s), saat: S0 + s * 1000 });
        const git = async bit => {
          for (; s < bit;) {
            s += 5;
            izYaz(s);
            const l = yerde(s);
            await T.konumAyarla(l[0], l[1], { hiz: hiz(s), dogruluk: 6 });
            await ilerlet(T, 5000);
            await new Promise(r => setTimeout(r, 60));
          }
        };
        await git(KALKIS + 140); // 700 m
        await T.page.evaluate(() => document.getElementById('anaYol').click());
        await git(KALKIS + 190);
        // telefon kilitlenir, 3 dakika sonra açılır
        await gizli(T, true);
        await T.page.clock.fastForward(180000);
        s += 180;
        izYaz(s);
        await gizli(T, false);
        const e = await bekle(async () => (await git(s + 5), ((await kayit(T)).s.e || []).find(x => !x.k && x.t === 'gec')), {
          aciklama: 'hareket yazılmadı',
          zamanAsimi: 40000,
          aralik: 100
        });
        await git(s + 20);
        dogrula(
          hm(e.ts) === hm(ayrilis) && !e.yk,
          'hareket ' + hm(e.ts) + (e.yk ? ' (tahmini)' : '') + ', araç çıkıştan ' + hm(ayrilis) + ' ayrıldı'
        );
        const not = await T.page.evaluate(() => window.notMetni());
        dogrula(
          not.includes('Kocapınar çıkış noktasından saat ' + hm(ayrilis) + ' itibarıyla intikale başlanmıştır'),
          'notta hareket saati ' + hm(ayrilis) + ' değil:\n' + not
        );
        const B = sunucu.bildirimler.slice(n0).map(b => b.metin || '');
        dogrula(
          B.filter(x => /hareket edildi/.test(x)).length === 1 && B.some(x => x.includes('YÇN saat ' + hm(ayrilis))),
          'hareket bildirimi: ' + JSON.stringify(B)
        );
        yaz('   · "Yola çık"a 700 m sonra basıldı; hareket ' + hm(e.ts) + ' (araç çıkıştan ' + hm(ayrilis) + ' ayrıldı)');
      } finally {
        sunucu._an = an0;
      }
    }
  };
  // bölüm → önce geçmesi gereken bölüm (verilen bölümlerin gerektirdikleri de koşar)
  const GEREK = { komutan: 'kisi', gelince: 'komutan', bosluk: 'gelince' };
  const istenen = process.argv.slice(2).filter(a => !a.startsWith('--'));
  for (const a of istenen)
    if (!bolumler[a]) throw new Error('bilinmeyen bölüm: ' + a + ' (bölümler: ' + Object.keys(bolumler).join(', ') + ')');
  const kosacak = new Set();
  const ekle = a => (GEREK[a] && ekle(GEREK[a]), kosacak.add(a));
  (istenen.length ? istenen : Object.keys(bolumler)).forEach(ekle);
  const adlar = Object.keys(bolumler).filter(a => kosacak.has(a));
  const gecen = new Set();
  let kod = 0;
  try {
    for (const a of adlar) {
      if (GEREK[a] && !gecen.has(GEREK[a])) {
        yaz('– ' + a + ': atlandı (' + GEREK[a] + ' geçmedi)');
        kod = 1;
        continue;
      }
      yaz('▶ ' + a);
      const bas = Date.now();
      try {
        await bolumler[a]();
        gecen.add(a);
        yaz('  ✓ ' + a + ' (' + Math.round((Date.now() - bas) / 1000) + ' sn)');
      } catch (e) {
        kod = 1;
        yaz('  ✗ ' + a + ': ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
        for (const t of telefonlar) await t.ekranGoruntusu(path.join(EKRAN, 'HATA-' + a + '-' + t.ad + '.png')).catch(() => {});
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
  yaz((kod ? '✗ arka plan konumu sınaması BAŞARISIZ' : '✓ arka plan konumu sınaması geçti') + ' · ekranlar: ' + EKRAN);
  return kod;
}

main().then(
  k => process.exit(k),
  e => {
    console.error('BEKLENMEYEN HATA:', e);
    process.exit(1);
  }
);
