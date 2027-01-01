// sinama/akis/cati.mjs — çatı alanının kalıcı sınaması (ana ekran, çekmece, sekmeler, pencere ve geri yığını, onay, bildirim,
// kurulum, sürüm güncelleme, açılış bekçisi, görünüm, iPhone'un kısa açtığı ekran). Koş: node sinama/akis/cati.mjs
//   --bolum=menu,geri   yalnız bu bölümler          --ekran=<klasör>   ekran görüntülerinin yeri (varsayılan: sinama/cikti/cati)
// Ekran görüntüsü adı: <ekran>-<durum>-<genişlik>.png. Sabit bekleme yok: her adım bir koşulu bekler. Bekçi bölümü uygulamanın
// kendi 9 sn'lik sınırını beklediği için ~25 sn sürer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  kurulumUret,
  kurulumTanit,
  kurulumKoduGir,
  anaEkran,
  pencereKapat,
  KISILER,
  SECICI,
  dogrula,
  bekle,
  cekmeceAc,
  cekmeceKapat,
  menuSec,
  haritaAc,
  intikalBaslat,
  intikalDurdur,
  dokun,
  dokunSurukle
} from '../dunya.mjs';
import { orta, sayfaOku, kanalYamasi, belgeMi } from './cati-yardimci.mjs';
import { sohbetAc as mesajSohbetAc } from './mesaj-yardimci.mjs';

// Belgenin açıldığı adres (uygulama ?v= damgasını açılışta adresten siler)
const acilisAdresi = T => T.page.evaluate(() => performance.getEntriesByType('navigation')[0].name);
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const EKRAN = path.resolve(arg('ekran') || fileURLToPath(new URL('../cikti/cati', import.meta.url)));
const SECILEN = (arg('bolum') || '').split(',').filter(Boolean);
fs.mkdirSync(EKRAN, { recursive: true });

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const dunya = await dunyaKur();
const { sunucu, kurulum, url } = dunya;
const tarayici = await tarayiciAc();
const sonuclar = [];
const uyarilar = [];

// ───────────── yardımcılar ─────────────
const resim = (T, ekran, durum) => T.ekranGoruntusu(path.join(EKRAN, ekran + '-' + durum + '-' + T.page.viewportSize().width + '.png'));
const acikMi = (T, secici) =>
  T.page
    .locator(secici)
    .count()
    .then(n => n > 0);
const kapanmasini = (T, id) => T.page.waitForFunction(i => !document.getElementById(i).classList.contains('open'), id);
const birlikBekle = (T, ad) => T.page.waitForFunction(b => document.getElementById('hBirlik').textContent === b, ad);
const hataYok = (T, once = 0) => {
  const h = T.hatalar().slice(once);
  dogrula(h.length === 0, T.ad + ': sayfa/konsol hatası: ' + h.join(' | '));
};
// version.json isteği açılıştan 2,5 sn sonra gider: o ana dek sorulacak bir şey (kurulum onayı) sorulmuş olur
const surumIstegi = T => T.page.waitForRequest(r => /\/version\.json/.test(r.url()), { timeout: 20000 });
// Android'in geri tuşu: tarayıcı geçmişinde bir adım geri; uygulamanın popstate işi bitene dek beklenir
const geri = T =>
  T.page.evaluate(
    () =>
      new Promise(r => {
        addEventListener('popstate', () => setTimeout(r, 0), { once: true });
        history.back();
      })
  );
// açık katman sayısı tarayıcı geçmişine yazılana dek (geri tuşu ancak ondan sonra o katmanı kapatır)
const gecmisBekle = (T, n) => T.page.waitForFunction(n => ((history.state && history.state.hk) || 0) === n, n);
const toastBekle = (T, kalip, aciklama) =>
  bekle(async () => kalip.test(await T.toast()), { zamanAsimi: 8000, aciklama: aciklama || 'bildirim: ' + kalip });
const etkinSekme = T =>
  T.page.evaluate(() =>
    [...document.querySelectorAll('#altNav .anB')]
      .filter(b => b.getAttribute('aria-current') === 'page')
      .map(b => b.dataset.k)
      .join(',')
  );

async function bolum(ad, f) {
  if (SECILEN.length && !SECILEN.includes(ad)) return;
  const t0 = Date.now();
  try {
    await f();
    sonuclar.push({ ad, durum: 'GEÇTİ', ms: Date.now() - t0 });
    console.log('GEÇTİ  ' + ad + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn)');
  } catch (e) {
    sonuclar.push({ ad, durum: 'KALDI', ms: Date.now() - t0, hata: e });
    console.log('KALDI  ' + ad + ': ' + String((e && e.message) || e).split('\n')[0]);
  }
}

// Ana telefon: kayıtlı kurulum + açık oturum (kurucu)
const hesapA = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
const A = await telefonAc(tarayici, sunucu, {
  url,
  ad: 'A',
  kurulum,
  kurulumYolu: 'yerel',
  hesap: hesapA,
  ac: false,
  depo: { it_kucuk: null }
});
const vjA = surumIstegi(A);
vjA.catch(() => {}); // bölüm seçilmezse beklenmez
await A.git('');

// ───────────── sabit düzen (v264) ─────────────
/* Kullanıcının sözü: "menüler ya da ekrandaki her şey yüzmeyecek, hareketler sabit, hız daha kibar olsun; sadece ses yüzecek". Üç denetim:
   parçalar birbirine binmez (binen), ses düğmesinden başka yüzen parça yoktur (yuzen), açılıp kapanan hiçbir şey kaymaz (kayan) */
const kare = T =>
  T.page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
const binen = T =>
  T.page.evaluate(() => {
    const K = [
      '#ustKap',
      '#panel',
      '#hrtCubuk',
      '#altNav',
      '#fAsist',
      '#navHiz',
      '#fPusula',
      '#fAra',
      '#fKatman',
      '#fBildir',
      '#fOrtala',
      '#tutamak'
    ]
      .map(s => [s, document.querySelector(s)])
      .filter(([, e]) => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
      .map(([s, e]) => [s, e, e.getBoundingClientRect()]);
    const L = [];
    K.forEach(([a, e, r], i) =>
      K.slice(i + 1).forEach(([b, f, q]) => {
        if (e.contains(f)) return;
        if (r.left < q.right - 1 && r.right > q.left + 1 && r.top < q.bottom - 1 && r.bottom > q.top + 1) L.push(a + ' ↔ ' + b);
      })
    );
    return L;
  });
/* Haritanın üstünde duran, zemini olan her parça haritanın iki yan kenarına da değer: kenardan ayrık duran kart, düğme, gösterge yüzüyor demektir.
   İç içe parçalardan en dıştakine bakılır. Haritanın kendi işaretleri, kaynak yazısı, ses düğmesi ve köşeye yapışık büyütme işareti sayılmaz */
const yuzen = T =>
  T.page.evaluate(() => {
    const kok = document.getElementById('app'),
      en = innerWidth,
      yan = matchMedia('(orientation:landscape) and (max-height:540px)').matches
        ? document.getElementById('panel').getBoundingClientRect().left
        : document.getElementById('mapw').getBoundingClientRect().left || en, // büyük ekranda sütunun kenarı (96)
      boyali = e => {
        const c = getComputedStyle(e);
        return (
          !/^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor) ||
          c.backgroundImage !== 'none' ||
          c.boxShadow !== 'none' ||
          parseFloat(c.borderTopWidth) > 0
        );
      },
      gorunur = e => {
        const c = getComputedStyle(e);
        return e.getClientRects().length && c.visibility !== 'hidden' && +c.opacity > 0;
      },
      harita = e => e.id === 'mapw' || e.id === 'map' || e.id === 'gl',
      D = new Set();
    for (const e of document.body.querySelectorAll('*')) {
      if (e === kok || harita(e) || e.closest('.leaflet-container, #gl, #fAsist, svg') || !gorunur(e) || !boyali(e)) continue;
      let u = e;
      for (let a = e.parentElement; a && a !== kok && a !== document.body; a = a.parentElement)
        if (!harita(a) && gorunur(a) && boyali(a)) u = a;
      D.add(u);
    }
    return [...D]
      .filter(u => {
        const r = u.getBoundingClientRect();
        if (r.width < 2 || r.height < 2 || r.bottom < 1 || r.top > innerHeight - 1 || r.right < 1 || r.left > en - 1) return false;
        if (u.closest('#evAc')) return r.right < en - 1; // köşedeki işaret
        const sol = r.left < 1 ? 0 : Math.abs(r.left - yan) < 1.5 ? 1 : 9,
          sag = r.right > en - 1 ? 1 : Math.abs(r.right - yan) < 1.5 ? 0 : -9;
        return sol > sag;
      })
      .map(u => {
        const r = u.getBoundingClientRect();
        return (
          (u.id ? '#' + u.id : '.' + String(u.className).split(' ')[0]) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(',')
        );
      });
  });
/* Verilen öğeye dokunur, hemen ardından başlamış yer ve boy hareketlerini verir (renk değişimi, dönen bekleme simgesi, ses düğmesi sayılmaz) */
const kayan = (T, dokun) =>
  T.page.evaluate(dokun => {
    if (dokun) document.querySelector(dokun).click();
    const YER = /^(all|transform|translate|scale|top|right|bottom|left|inset|width|height|margin|padding|clip|max|min|flex|grid)/;
    return document
      .getAnimations()
      .map(a => [a, a.effect && a.effect.target])
      .filter(([a, e]) => {
        if (!e || e.closest('#fAsist, .leaflet-container') || /donen|yukleniyor/.test(e.className)) return false;
        const ne = a.transitionProperty ? [a.transitionProperty] : a.effect.getKeyframes().flatMap(k => Object.keys(k));
        return ne.some(x => YER.test(x.replace(/[A-Z]/g, h => '-' + h.toLowerCase())));
      })
      .map(([a, e]) => (e.id || String(e.className).split(' ')[0]) + ' (' + (a.transitionProperty || a.animationName) + ')');
  }, dokun || '');
// Ekrandaki parçaların yeri: durum değişse de aynı kalması gerekenler
const SABIT = ['#hrtCubuk', '#tutamak', '#altNav', '.ana-sira', '#anaIzle', '#bNot', '#anMesaj', '#anaMenu'],
  SABIT_YOL = ['#navHiz', '#fAra', '#fBildir', '#fOrtala'],
  yerleri = (T, L) =>
    T.page.evaluate(
      L =>
        L.map(s => {
          const r = document.querySelector(s).getBoundingClientRect();
          // hız sola yapışıktır; sınır levhası, yol belli olunca sağına eklenir
          return s + ' ' + (r.width ? [s === '#navHiz' ? r.left : r.right, r.top, r.bottom].map(Math.round).join('/') : 'yok');
        }).join(' '),
      L
    );
/* Çizilen her karede verilen parçaların yeri (art arda aynı olanlar bir kez yazılır): açılan ekranın hiçbir parçası sonradan oynamamalı. Yer, kare
   çizildikten sonra okunur; döndürdüğü işlev izlemeyi bitirir ve görülen durumları verir */
const kareleriIzle = async (T, L) => {
  await T.page.evaluate(L => {
    const I = (window.__kare = { K: [], acik: true }),
      kanal = new MessageChannel();
    kanal.port1.onmessage = () => {
      if (!I.acik) return;
      const s = L.map(s => {
        const e = document.querySelector(s),
          r = e && e.getBoundingClientRect();
        return s + ' ' + (r && r.width ? [r.left, r.top, r.right, r.bottom].map(Math.round).join('/') : 'yok');
      }).join(' ');
      if (s !== I.K[I.K.length - 1]) I.K.push(s);
      requestAnimationFrame(() => kanal.port2.postMessage(0));
    };
    kanal.port2.postMessage(0);
  }, L);
  return () => T.page.evaluate(() => ((window.__kare.acik = false), window.__kare.K));
};
const sabitDuzen = async (T, ne) => {
  await kare(T); // ölçülen yerler bir sonraki karede yazılır (370)
  const B = await binen(T),
    Y = await yuzen(T);
  dogrula(!B.length, ne + ' parçalar üst üste: ' + B.join(', '));
  dogrula(!Y.length, ne + ' ses düğmesinden başka yüzen parça: ' + Y.join(' · '));
};

try {
  // ───────────── kurulum ─────────────
  await bolum('kayitli-kurulum', async () => {
    await birlikBekle(A, kurulum.cfg.u);
    await vjA;
    const acik = await A.acikPencereler();
    dogrula(!acik.length, 'kayıtlı kurulumla açılışta pencere açılmamalı: ' + acik.join(','));
    await resim(A, 'ana', 'olagan');
  });

  await bolum('ilk-kurulum-baglanti', async () => {
    const B = await telefonAc(tarayici, sunucu, { url, ad: 'B', kurulum, ac: false });
    try {
      const vj = surumIstegi(B);
      await B.git('#a=' + kurulum.kisa.kod);
      const cfg = await B.depoOku('it_cfg');
      dogrula(cfg && cfg.c && cfg.c.k === kurulum.cfg.c.k, 'kısa bağlantının kurulumu yazılmadı');
      dogrula((await B.depoOku('it_kodham')) === kurulum.kisa.kod, 'işlenen bağlantı (it_kodham) yazılmadı');
      await birlikBekle(B, kurulum.cfg.u);
      await vj;
      dogrula(!(await acikMi(B, '#ovOnay.open')), 'ilk kurulumda onay sorulmamalı');
      await B.page.waitForSelector('#ovHesap.open'); // hesap yok: hesap penceresi
      dogrula(!(await acikMi(B, '#kur.open')), 'Android tarayıcısında "kurulum hazır" penceresi açılmamalı');
      await resim(B, 'kurulum', 'baglanti');
      hataYok(B);
    } finally {
      await B.kapat();
    }
  });

  await bolum('ilk-kurulum-kod', async () => {
    const C = await telefonAc(tarayici, sunucu, { url, ad: 'C', kurulumYolu: 'yok' });
    try {
      await C.page.waitForSelector('#ovHesap.open');
      await C.page.click(SECICI.hesap.kodVar);
      await C.page.waitForSelector('#kur.open');
      dogrula(!(await C.page.locator('#a2hs').isVisible()), "iPhone notu Android'de görünmemeli");
      await resim(C, 'kurulum', 'bos');
      await C.page.click('#kurBtn');
      await toastBekle(C, /yapıştırın/, 'boş kodda uyarı yok');
      await C.page.fill('#kurKod', 'bu bir kurulum kodu değil');
      await C.page.click('#kurBtn');
      await toastBekle(C, /geçersiz/, 'bozuk kodda uyarı yok');
      dogrula(await acikMi(C, '#kur.open'), 'bozuk kodda pencere açık kalmalı');
      dogrula(!(await C.depoOku('it_cfg')), 'bozuk kod kurulum yazmamalı');
      await C.page.click('#kur.open [data-kapat]'); // ✕ (R5 C1.5)
      await kapanmasini(C, 'kur');
      await kurulumKoduGir(C, url + '#a=' + kurulum.kisa.kod); // ortak yardımcı: "Kurulum kodum var" → yapıştır → Kur
      await birlikBekle(C, kurulum.cfg.u);
      dogrula((await C.depoOku('it_kodham')) === kurulum.kisa.kod, "yapıştırılan bağlantı it_kodham'a yazılmadı");
      hataYok(C);
    } finally {
      await C.kapat();
    }
  });

  await bolum('kurulum-sonekli-kod', async () => {
    // araç daveti (.arac) yapıştırılınca uygulama bağlantıyla yeniden açılır: sonek açılışta işlenir
    const C = await telefonAc(tarayici, sunucu, { url, ad: 'C2', kurulumYolu: 'yok' });
    try {
      const kod = kurulum.kisa.kod + '.arac';
      await C.page.waitForSelector('#ovHesap.open');
      await C.page.click(SECICI.hesap.kodVar);
      await C.page.waitForSelector('#kur.open');
      await C.page.fill('#kurKod', 'Konvoya katılmak için: ' + url + '#a=' + kod + ' (Hisar İntikal)');
      await C.yenilenmeBekle(() => C.page.click('#kurBtn'));
      dogrula(C.page.url().endsWith('#a=' + kod), 'yeniden açılış adresi bağlantıyı taşımıyor: ' + C.page.url());
      dogrula((await C.depoOku('it_kodham')) === kod, "sonekli bağlantı it_kodham'a yazılmadı");
      await birlikBekle(C, kurulum.cfg.u);
      hataYok(C);
    } finally {
      await C.kapat();
    }
  });

  await bolum('kurulum-ios', async () => {
    const T = await telefonAc(tarayici, sunucu, { url, ad: 'I', kurulum, baglam: { userAgent: IPHONE_UA } });
    try {
      await T.page.waitForSelector('#kur.open');
      dogrula(await T.page.locator('#kur .kur-hazir').isVisible(), '"Kurulum hazır" anlatımı görünmüyor');
      dogrula(!(await T.page.locator('#kur .kur-form').isVisible()), 'kod alanı gizlenmeli');
      dogrula((await T.page.textContent('#kurBtn')).trim() === 'Tamam', 'düğme "Tamam" olmalı');
      await resim(T, 'kurulum', 'ios-hazir');
      await T.page.click('#kurBtn');
      await kapanmasini(T, 'kur');
      hataYok(T);
    } finally {
      await T.kapat();
    }
  });

  await bolum('farkli-kurulum', async () => {
    // R3b-10: telefonda başka kurulum varken gelen bağlantı sorulur; Vazgeç kalıcıdır; Evet kurulumu değiştirir
    const kuzey = kurulumUret({ birlik: 'Kuzey Taburu' }),
      guney = kurulumUret({ birlik: 'Güney Taburu' }),
      dogu = kurulumUret({ birlik: 'Doğu Taburu' });
    kurulumTanit(sunucu, kuzey);
    kurulumTanit(sunucu, guney);
    const D = await telefonAc(tarayici, sunucu, {
      url,
      ad: 'D',
      kurulum,
      kurulumYolu: 'yerel',
      hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.bolukKomutani }),
      ac: false
    });
    try {
      await D.git('#a=' + kuzey.kisa.kod);
      await D.page.waitForSelector('#ovOnay.open');
      dogrula(/değiştirilsin/.test(await D.page.textContent('#onT')), 'onay başlığı yanlış');
      const metin = await D.page.textContent('#onP');
      dogrula(metin.includes('Kuzey Taburu') && metin.includes(kurulum.cfg.u), 'onay metni iki kurulumu da adıyla söylemeli: ' + metin);
      dogrula(
        await D.page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('#ovOnay')),
        'odak onay kutusunda değil'
      );
      await resim(D, 'onay', 'kurulum');
      await D.page.click('#onH');
      await kapanmasini(D, 'ovOnay');
      await toastBekle(D, /değiştirilmedi/);
      dogrula((await D.depoOku('it_cfg')).c.k === kurulum.cfg.c.k, 'Vazgeç sonrası kurulum değişmemeli');
      dogrula(((await D.depoOku('it_kodRet')) || []).includes(kuzey.kisa.kod), 'reddedilen bağlantı kaydedilmedi');
      // aynı bağlantı yeniden: sorulmaz
      let vj = surumIstegi(D);
      await D.adresAc(url + '#a=' + kuzey.kisa.kod);
      await vj;
      dogrula(!(await acikMi(D, '#ovOnay.open')), 'reddedilen bağlantı yeniden sorulmamalı');
      // başka bir kurulum: Evet → kurulum değişir, uygulama yeniden açılır
      await D.adresAc(url + '#a=' + guney.kisa.kod);
      await D.page.waitForSelector('#ovOnay.open');
      await D.yenilenmeBekle(() => D.page.click('#onE'));
      dogrula((await D.depoOku('it_cfg')).c.k === guney.cfg.c.k, 'Evet sonrası kurulum değişmedi');
      dogrula(((await D.depoOku('it_cfgOnceki')) || { c: {} }).c.k === kurulum.cfg.c.k, 'önceki kurulum saklanmadı (it_cfgOnceki)');
      await birlikBekle(D, 'Güney Taburu');
      // #k= (tam kod): aynı kurulum sessizce, başka kurulum soruyla
      vj = surumIstegi(D);
      await D.adresAc(url + '#k=' + guney.tamKod);
      await vj;
      dogrula(!(await acikMi(D, '#ovOnay.open')), 'aynı kurulumun tam kodu sorulmamalı');
      await D.adresAc(url + '#k=' + dogu.tamKod);
      await D.page.waitForSelector('#ovOnay.open');
      await D.page.click('#onH');
      await kapanmasini(D, 'ovOnay');
      dogrula((await D.depoOku('it_cfg')).c.k === guney.cfg.c.k, '#k= Vazgeç sonrası kurulum değişmemeli');
      hataYok(D);
    } finally {
      await D.kapat();
    }
  });

  // ───────────── "Tümü" sayfası (gruplar ve kapanma yolları: kapilar.mjs) ─────────────
  await bolum('menu', async () => {
    const p = A.page;
    await anaEkran(A);
    await p.click(SECICI.altSekme('menu'));
    await p.waitForSelector(SECICI.cekmece);
    dogrula((await p.getAttribute(SECICI.altSekme('menu'), 'aria-expanded')) === 'true', '"Tümü" düğmesi aria-expanded=true olmalı');
    dogrula((await etkinSekme(A)) === 'menu', 'sayfa açıkken "Tümü" işaretli olmalı: ' + (await etkinSekme(A)));
    dogrula(!(await p.evaluate(() => document.getElementById('menuGelismis').open)), 'Gelişmiş kapalı başlamalı');
    const ad = await p.textContent('#ckHesAd');
    dogrula(/Kemal/.test(ad) && /AYDIN/.test(ad), 'hesap satırında ad yok: ' + ad);
    dogrula((await p.textContent('#ckHesRol')).trim() === 'Kurucu', 'hesap satırında rol yanlış');
    dogrula(await p.locator('#bYon').isVisible(), "kurucu Yönetim'i görmeli");
    await resim(A, 'menu', 'acik');
    // arama: büyük/küçük harf ve Türkçe harf katlanır
    await p.fill('#ckAra', 'gece gorusu');
    await p.waitForFunction(
      () =>
        !document.getElementById('bGG').classList.contains('menu-elendi') &&
        document.getElementById('bRapor').classList.contains('menu-elendi')
    );
    await p.fill('#ckAra', 'İNTİKAL RAPORU');
    await p.waitForFunction(
      () =>
        !document.getElementById('bRapor').classList.contains('menu-elendi') &&
        document.getElementById('bGG').classList.contains('menu-elendi')
    );
    await p.fill('#ckAra', 'simulasyon');
    await p.waitForFunction(
      () =>
        document.getElementById('bOrnek').getClientRects().length > 0 && document.getElementById('bRapor').classList.contains('menu-elendi')
    );
    await p.fill('#ckAra', 'ilerlemeyi sifirla');
    await p.waitForFunction(
      () => document.getElementById('menuGelismis').open && document.getElementById('bReset').getClientRects().length > 0
    );
    await p.fill('#ckAra', 'qzxv');
    await p.waitForFunction(() => {
      const b = document.querySelector('#cekmece .menu-bos');
      return !b.hidden && b.textContent.includes('qzxv');
    });
    await resim(A, 'menu', 'ara-bos');
    await p.click('#cekmece .menu-yer-ara-dugme');
    await p.waitForSelector('#ovAra.open');
    dogrula((await p.inputValue('#mAra')) === 'qzxv', 'harita araması menüdeki sözcükle açılmadı');
    dogrula(!(await acikMi(A, SECICI.cekmece)), '"Haritada ara" çekmeceyi kapatmalı');
    await anaEkran(A);
    // yeniden açılışta arama sıfırlanır
    await cekmeceAc(A);
    dogrula(
      (await p.inputValue('#ckAra')) === '' && (await p.locator('#ovMenu .menu-elendi').count()) === 0,
      'çekmece yeniden açılınca arama sıfırlanmalı'
    );
    // kapatma yolları: ✕ (odak "Tümü" düğmesine döner), Esc; yatayda da bütün ekranı kaplar
    await p.locator('#mKapat').focus();
    await cekmeceKapat(A);
    dogrula(
      (await p.evaluate(() => document.activeElement && document.activeElement.dataset.k)) === 'menu',
      'kapatınca odak "Tümü" düğmesine dönmeli'
    );
    const g = p.viewportSize();
    await p.setViewportSize({ width: 844, height: 390 });
    await cekmeceAc(A);
    const kap = await p.evaluate(() => {
      const r = document.getElementById('cekmece').getBoundingClientRect();
      return r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight;
    });
    dogrula(kap, '"Tümü" yatayda bütün ekranı kaplamalı');
    await cekmeceKapat(A);
    await p.setViewportSize(g);
    await cekmeceAc(A);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('#cekmece.acik'));
    await cekmeceAc(A);
    // dikey çekiş listeyi kaydırır, sayfa açık kalır, özellik açılmaz
    const liste = await p.locator('#ovMenu').boundingBox();
    const lx = Math.round(liste.x + liste.width / 2);
    await dokunSurukle(A, [lx, Math.round(liste.y + liste.height - 60)], [lx + 6, Math.round(liste.y + 80)], { sure: 300 });
    await p.waitForFunction(() => document.getElementById('ovMenu').scrollTop > 0);
    dogrula(await acikMi(A, SECICI.cekmece), 'dikey çekiş sayfayı kapatmamalı');
    dogrula(!(await A.acikPencereler()).length, 'dikey çekiş bir özelliği açmamalı');
    await cekmeceKapat(A);
    dogrula((await etkinSekme(A)) === '', 'sayfa kapanınca düğme işaretlenmemeli: ' + (await etkinSekme(A)));
    // menüden seçilen öğe çekmeceyi kapatıp kendi işini açar
    await menuSec(A, 'bKural', { yol: 'cekmece' });
    await p.waitForSelector('#ovKural.open');
    await anaEkran(A);
    // eski kodun "Ad: Durum" yazımı durum etiketine çevrilir (geçiş uyumu)
    await p.evaluate(() => (document.getElementById('bGG').lastChild.textContent = 'Gece görüşü: Otomatik'));
    await cekmeceAc(A);
    const et = await p.evaluate(() => {
      const d = document.querySelector('#bGG [data-durum]');
      return { metin: d.textContent, gizli: d.hidden, ad: document.querySelector('#bGG .satir-ad').textContent };
    });
    dogrula(et.metin === 'Otomatik' && !et.gizli && et.ad === 'Gece görüşü', 'eski durum yazımı etikete çevrilmedi: ' + JSON.stringify(et));
    await cekmeceKapat(A);
    hataYok(A);
  });

  // ───────────── alttaki panelin düğmeleri (v248) ─────────────
  await bolum('sekmeler', async () => {
    const p = A.page;
    await anaEkran(A);
    const adlar = await p.evaluate(() =>
      [...document.querySelectorAll('#altNav .anB')].map(b => [b.dataset.k, b.querySelector('span').textContent.trim()])
    );
    dogrula(
      JSON.stringify(adlar.map(x => x[0])) === '["yol","izle","not","msj","menu"]' &&
        ['Yola çık', 'İzlemeyi bırak', 'Durdur'].includes(adlar[0][1]) &&
        adlar
          .slice(1)
          .map(x => x[1])
          .join(',') === 'Konvoy,Bilgi notu,Mesajlar,Tümü',
      'ana düğmeler: ' + JSON.stringify(adlar)
    );
    dogrula((await etkinSekme(A)) === '', 'başta hiçbir ana düğme işaretli olmamalı');
    for (const [k, ov] of [
      ['msj', 'ovMsj'],
      ['not', 'ovNot']
    ]) {
      // pencere alt çubuğun da üstündedir (TASARIM: --z-pencere > --z-gezinme): pencere kapanınca işaret kalkar
      await p.click(SECICI.altSekme(k));
      await p.waitForSelector('#' + ov + '.open');
      await bekle(async () => (await etkinSekme(A)) === k, { zamanAsimi: 3000, aciklama: k + ' düğmesi etkin işaretlenmedi' });
      await pencereKapat(A, ov);
      await bekle(async () => (await etkinSekme(A)) === '', {
        zamanAsimi: 3000,
        aciklama: 'pencere kapanınca işaret kalkmadı'
      });
    }
    // Konvoyu izle: Konvoy durumu açılır
    await p.click(SECICI.altSekme('izle'));
    await p.waitForSelector('#ovKd.open');
    await anaEkran(A);
    // "Tümü" sayfası açılır
    await p.click(SECICI.altSekme('menu'));
    await p.waitForSelector(SECICI.cekmece);
    await cekmeceKapat(A);
    await anaEkran(A);
    // arama ana ekranın başlığındadır, harita açılınca üstte kalır (v261); yazı aramayı, harf hesabı açar
    await p.click('#araAc');
    await p.waitForSelector('#ovAra.open');
    await anaEkran(A);
    dogrula((await p.textContent('#araHarf')).trim() === 'K', 'hesap düğmesinde adın harfi olmalı');
    await p.click('#araHesap');
    await p.waitForSelector('#ovProfil.open');
    await anaEkran(A);
    // güzergah satırı: nereden nereye, yol ve süre; dokununca harita ayrıntılarıyla açılır, içinde noktalar ve yakındaki yer çipleri vardır (v257)
    const guz = async () => (await p.textContent('#agAd')).trim() + ' | ' + (await p.textContent('#agAlt')).trim();
    await bekle(async () => /^Çınarlı → Güneşli \| [\d,.]+ km · /.test(await guz()), {
      zamanAsimi: 5000,
      aciklama: 'güzergah satırında çıkış, varış, yol ve süre yazmalı'
    });
    dogrula(!(await p.isVisible('#noktaList')) && !(await p.isVisible('#anaCip')), 'ana ekranda güzergahın ayrıntısı görünmemeli');
    await dokun(A, '#anaGuz');
    await p.waitForFunction(() => document.body.classList.contains('evh') && !document.body.classList.contains('panel-kucuk'));
    const noktalar = await p.evaluate(() =>
      [...document.querySelectorAll('#noktaList .nk')].map(
        e => e.querySelector('.kes').textContent + ' ' + e.querySelector('b').textContent.trim()
      )
    );
    dogrula(
      noktalar.length === 4 && noktalar[0].trim() === 'YÇNÇınarlı' && /^YKN-1Akpınar [\d,.]+ km$/.test(noktalar[1]),
      'ayrıntılardaki noktalar: ' + JSON.stringify(noktalar)
    );
    await p.click('#anaCip .cip >> nth=0');
    await p.waitForSelector('#ovKat.open');
    await pencereKapat(A, 'ovKat');
    await dokun(A, '#tutamak');
    await p.waitForFunction(() => document.body.classList.contains('panel-kucuk'));
    await anaEkran(A);
    hataYok(A);
  });

  // ───────────── geri tuşu ─────────────
  await bolum('geri', async () => {
    const p = A.page;
    await anaEkran(A);
    await gecmisBekle(A, 0);
    await menuSec(A, 'bYerAra'); // Menü → Yer ara (v242)
    await p.waitForSelector('#ovAra.open');
    await gecmisBekle(A, 1);
    await geri(A);
    await kapanmasini(A, 'ovAra');
    await cekmeceAc(A);
    await gecmisBekle(A, 1);
    await geri(A);
    await p.waitForFunction(() => !document.querySelector('#cekmece.acik'));
    // üst üste iki pencere: geri önce üsttekini kapatır
    await p.evaluate(() => {
      pencereAc('ovAra');
      pencereAc('kur');
    });
    await p.waitForSelector('#kur.open');
    await gecmisBekle(A, 2);
    await geri(A);
    await kapanmasini(A, 'kur');
    dogrula(await acikMi(A, '#ovAra.open'), 'alttaki pencere açık kalmalı');
    await gecmisBekle(A, 1);
    await geri(A);
    await kapanmasini(A, 'ovAra');
    dogrula(belgeMi(p.url(), url), 'geri tuşu uygulamadan çıkarmamalı: ' + p.url());
    // kalıcı pencere (onay) geri tuşuyla kapanmaz; düğmeyle yanıtlanır
    await gecmisBekle(A, 0);
    await p.evaluate(() => {
      window.__sinamaOnay = onay('Sınama sorusu', '');
    });
    await p.waitForSelector('#ovOnay.open');
    await gecmisBekle(A, 1);
    await geri(A);
    dogrula(await acikMi(A, '#ovOnay.open'), 'onay kutusu geri tuşuyla kapanmamalı');
    await p.click('#onH');
    dogrula((await p.evaluate(() => window.__sinamaOnay)) === false, 'Vazgeç false döndürmeli');
    await kapanmasini(A, 'ovOnay');
    // pencere düğmeyle kapanınca geçmiş de geri sarılır: geri tuşu ikinci kez basılmak zorunda kalmaz
    await menuSec(A, 'bYerAra'); // Menü → Yer ara (v242)
    await p.waitForSelector('#ovAra.open');
    await pencereKapat(A, 'ovAra');
    await p.waitForFunction(() => !(history.state && history.state.hk));
    // Safari'nin gizli sekmesi: Navigation API eklenen kaydı görmez; kapanan pencerenin kaydı yine de geri sarılır, geçmişte birikmez (v264)
    await p.evaluate(() => {
      const ilk = { index: 0, url: location.href };
      Object.defineProperty(window, 'navigation', {
        configurable: true,
        value: { currentEntry: ilk, entries: () => [ilk], addEventListener() {} }
      });
      window.__geriSay = 0;
      window.addEventListener('popstate', () => window.__geriSay++);
    });
    for (let i = 1; i <= 2; i++) {
      await p.evaluate(() => pencereAc('ovAra'));
      await gecmisBekle(A, 1);
      await pencereKapat(A, 'ovAra');
      await bekle(() => p.evaluate(n => window.__geriSay === n, i), {
        zamanAsimi: 4000,
        aciklama: 'kapanan pencerenin kaydı geri sarılmalı'
      });
    }
    // katman ekranda görünür görünmez sayfa yenilenirse yenilenen sayfa tabana döner, uygulamadan çıkmaz
    // (önceden kayıt bir sonraki görevde yazılıyordu; yenilemeyle yarışınca geri sarma boş sayfaya düşüyordu)
    for (let i = 0; i < 3; i++) {
      await dokun(A, SECICI.altSekme('menu'));
      await p.waitForSelector('#cekmece.acik');
      await A.yenile();
      await p.waitForFunction(() => !(history.state && history.state.hk));
      dogrula(belgeMi(p.url(), url), 'yenileme uygulamadan çıkarmamalı: ' + p.url());
    }
    // geride uygulamanın kaydı yokken katman kaydıyla açılan sayfa geri sarmaz (dışarı çıkardı); kayıt sıfırlanır
    await A.git('');
    await p.evaluate(() => history.replaceState({ hk: 1 }, ''));
    await A.yenile();
    await p.waitForFunction(() => history.state && history.state.hk === 0);
    dogrula(belgeMi(p.url(), url), 'kayıt sabitlenirken uygulamadan çıkılmamalı: ' + p.url());
    hataYok(A);
    // Navigation API olmayan telefon (iOS 26.2'den eski iPhone): onay kutusunun geri gidişi, ardından gelen yenilemeyi iptal ediyor, "Kapalıya
    // geç" (o gün "Normal moda geç") hiçbir şey yapmıyordu (v264)
    const E = await telefonAc(tarayici, sunucu, {
      url,
      ad: 'E',
      kurulum,
      kurulumYolu: 'yerel',
      hesap: hazirHesap(sunucu, kurulum, { profil: { ...KISILER.muhabere, adi: 'Veli' } }),
      guvenliMod: true,
      ac: false
    });
    try {
      await E.context.addInitScript(() => Object.defineProperty(window, 'navigation', { configurable: true, value: undefined }));
      await E.git('');
      for (const beklenen of ['1', '0']) {
        await E.yenilenmeBekle(
          async () => {
            await menuSec(E, 'bKapali', { yol: 'cekmece' });
            await E.page.waitForSelector('#ovOnay.open');
            await E.page.click('#onE');
          },
          { zamanAsimi: 15000 }
        );
        dogrula((await E.page.evaluate(() => localStorage.getItem('it_kapali'))) === beklenen, 'kapalı intikale geçiş yazılmadı');
        dogrula(belgeMi(E.page.url(), url), 'kapalı intikale geçiş uygulamadan çıkarmamalı: ' + E.page.url());
      }
      hataYok(E);
    } finally {
      await E.kapat();
    }
  });

  // ───────────── ekran açık kalır (v272) ─────────────
  /* Konum yalnız ekran açıkken gider. Telefonun kendisi düşürdüğü kilit yeniden istenir; takip bitince bırakılır. iOS 18.4'ten eski iPhone'da
     ana ekrandan açılan uygulamada kilit işe yaramaz: "Yola çık"a basılırken başlayan küçük video ekranı açık tutar (391) */
  await bolum('ekran-acik', async () => {
    const taklit = ver => {
      const K = (window.__kilit = { L: [], play: 0, pause: 0, jest: 0, oturum: [], izin: ver !== 'jest' });
      let oynar = false;
      class Kilit extends EventTarget {
        released = false;
        async release() {
          this.released = true;
          this.dispatchEvent(new Event('release'));
        }
      }
      Object.defineProperty(navigator, 'wakeLock', {
        configurable: true,
        value: {
          request: async () => {
            if (!ver) throw new DOMException('pil tasarrufu', 'NotAllowedError');
            // WebKit: bu sayfada daha önce alınmadıysa ancak dokunuştan sonraki birkaç saniyede verilir
            K.izin = K.izin || navigator.userActivation.isActive;
            console.log('KİLİT ' + (K.izin ? 'verildi' : 'verilmedi'));
            if (!K.izin) throw new DOMException('Permission was denied', 'NotAllowedError');
            K.L.push(new Kilit());
            return K.L[K.L.length - 1];
          }
        }
      });
      Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { set type(t) { K.oturum.push(t); } } }); // prettier-ignore
      Object.defineProperty(HTMLMediaElement.prototype, 'paused', { configurable: true, get: () => !oynar });
      HTMLMediaElement.prototype.play = function () {
        K.play++;
        K.jest += navigator.userActivation.isActive ? 1 : 0;
        K.v = [this.src.slice(0, 22), this.loop, this.muted, this.hasAttribute('playsinline')].join(' ');
        // sesli video da dokunulmadan başlamaz
        if (ver === 'jest' && !navigator.userActivation.isActive) return Promise.reject(new DOMException('izin yok', 'NotAllowedError'));
        oynar = true;
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = () => {
        K.pause++;
        oynar = false;
      };
    };
    const ua = s => IPHONE_UA.replace('17_5', s),
      hesap = hazirHesap(sunucu, kurulum, { profil: { ...KISILER.uzman, adi: 'Selim' } });
    // [ad, tarayıcı kimliği, ana ekrandan açıldı, kilit verilir, video beklenir]
    const L = [
      ['Android', null, true, true, false],
      ['iOS 18.4', ua('18_4'), true, true, false],
      ['Safari sekmesi, iOS 17.5', ua('17_5'), false, true, false],
      ['iOS 16.7', ua('16_7'), true, true, true],
      ['pil tasarrufundaki Android', null, true, false, true]
    ];
    for (const [ad, kim, bagimsiz, ver, video] of L) {
      const T = await telefonAc(tarayici, sunucu, {
        url,
        ad: 'K',
        kurulum,
        kurulumYolu: 'yerel',
        hesap,
        bagimsiz,
        baglam: kim ? { userAgent: kim } : {},
        ac: false
      });
      try {
        await T.context.addInitScript(taklit, ver);
        await T.git('');
        const oku = () =>
          T.page.evaluate(() => {
            const K = window.__kilit;
            return { ...K, L: K.L.map(x => x.released) };
          });
        await intikalBaslat(T);
        let d = await oku();
        if (ver) dogrula(d.L.length === 1 && !d.L[0], ad + ': yola çıkınca ekran kilidi istenmeli: ' + JSON.stringify(d));
        dogrula(!!d.play === video, ad + ': video ' + (video ? 'oynamalı: ' : 'oynamamalı: ') + JSON.stringify(d));
        if (video) {
          dogrula(
            d.v === 'data:video/mp4;base64, false false true',
            ad + ': yinelenmeyen, sesi kısılmamış, satır içi video olmalı: ' + d.v
          );
          dogrula(d.oturum[d.oturum.length - 1] === 'ambient', ad + ': çalan müzik kesilmemeli: ' + d.oturum);
          if (ver) dogrula(d.jest === d.play, ad + ': video dokunuş sırasında başlamalı: ' + d.jest + '/' + d.play);
        }
        if (ver) {
          await T.page.evaluate(() => void window.__kilit.L[0].release()); // telefon kilidi kendisi düşürdü
          await T.page.waitForFunction(() => window.__kilit.L.length === 2, null, { timeout: 5000 });
        }
        if (!kim && ver) {
          // sürücüye ne yapacağı bir kez yazılır
          await T.page.waitForFunction(() =>
            /^Telefonu kilitlemeyin: ekran kendiliğinden kararır/.test(document.getElementById('toast').textContent)
          );
          dogrula((await T.depoOku('it_ekranSoz')) === 1, 'söz sayılmalı');
        }
        await intikalDurdur(T);
        await T.page.waitForTimeout(1500);
        d = await oku();
        dogrula(d.L.every(Boolean), ad + ': takip bitince kilit bırakılmalı: ' + JSON.stringify(d.L));
        if (ver) dogrula(d.L.length === 2, ad + ': takip bitince yeni kilit istenmemeli: ' + d.L.length);
        if (video) dogrula(d.pause > 0, ad + ': takip bitince video durmalı');
        hataYok(T);
      } finally {
        await T.kapat();
      }
    }

    /* Yolda yeniden açılan uygulama (telefon arkada kapatmış ya da sayfa yenilenmiş): takip kendiliğinden sürer, iPhone ise kilidi dokunulmadan vermez.
       Ne yapacağı yazar, ilk dokunuşta kilit alınır, yerine oynayan video durur; önceki açılıştan kalan "Konumunuz gitmiyor" bildirimi kalkar.
       evaluate de dokunuş sayıldığından sayfa yeniden açıldıktan sonra yalnız konsola bakılır */
    {
      const T = await telefonAc(tarayici, sunucu, { url, ad: 'K', kurulum, kurulumYolu: 'yerel', hesap, bagimsiz: true, baglam: { userAgent: ua('18_6') }, ac: false }); // prettier-ignore
      try {
        await T.context.addInitScript(taklit, 'jest');
        await T.context.addInitScript(() => {
          const oku = () => JSON.parse(localStorage.getItem('sinama_bild') || '[]'),
            yaz = L => localStorage.setItem('sinama_bild', JSON.stringify(L)),
            kayit = {
              showNotification: async (baslik, s) => yaz(oku().concat([[baslik, s.tag]])),
              getNotifications: async ({ tag }) => oku().filter(x => x[1] === tag).map(() => ({ close: () => yaz(oku().filter(x => x[1] !== tag)) })), // prettier-ignore
              pushManager: { getSubscription: async () => null, subscribe: async () => Promise.reject(new Error('yok')) }
            };
          Object.defineProperty(window, 'Notification', { configurable: true, value: class { static permission = 'granted'; static requestPermission = async () => 'granted'; } }); // prettier-ignore
          Object.defineProperty(navigator.serviceWorker, 'ready', { configurable: true, get: async () => kayit });
          addEventListener('DOMContentLoaded', () => {
            const e = document.getElementById('toast');
            new MutationObserver(() => console.log('YAZI ' + e.textContent)).observe(e, {
              childList: true,
              characterData: true,
              subtree: true
            });
          });
        });
        await T.git('');
        await intikalBaslat(T);
        await T.page.waitForTimeout(500);
        await T.page.evaluate(() => localStorage.setItem('sinama_bild', JSON.stringify([['Konumunuz gitmiyor', 'ekran']])));
        const L2 = [];
        T.page.on('console', m => /^(KİLİT|YAZI) /.test(m.text()) && L2.push(m.text()));
        await T.page.waitForTimeout(6000); // son evaluate'in dokunuş sayıldığı süre geçsin
        L2.length = 0;
        await T.page.goto(url).catch(() => {});
        await T.page.waitForTimeout(18500);
        dogrula(
          L2.includes('KİLİT verilmedi') && !L2.includes('KİLİT verildi'),
          'dokunulmadan kilit alınmamalı (sınamanın kendisi): ' + L2.join(' | ')
        );
        dogrula(L2.includes('YAZI Ekran açık kalsın diye ekrana bir kez dokunun'), 'ne yapacağı yazmalı: ' + L2.join(' | '));
        L2.length = 0;
        await T.page.touchscreen.tap(195, 300);
        await T.page.waitForTimeout(1500);
        dogrula(L2.includes('KİLİT verildi'), 'ilk dokunuşta kilit alınmalı: ' + L2.join(' | '));
        const d = await T.page.evaluate(() => ({ L: __kilit.L.map(x => x.released), play: __kilit.play, pause: __kilit.pause, bild: localStorage.getItem('sinama_bild') })); // prettier-ignore
        dogrula(d.L.length === 1 && !d.L[0], 'tek kilit açık durmalı: ' + JSON.stringify(d));
        dogrula(d.play > 0 && d.pause > 0, 'kilit verilmeyince oynayan video, kilit alınınca durmalı: ' + JSON.stringify(d));
        dogrula(d.bild === '[]', 'önceki açılıştan kalan "Konumunuz gitmiyor" bildirimi kalkmalı: ' + d.bild);
        await intikalDurdur(T);
        hataYok(T);
      } finally {
        await T.kapat();
      }
    }

    // harekât merkezi açık durdukça ekran kapanmaz: başka uygulamaya geçip dönünce düşen kilit yeniden istenir, kapatınca bırakılır
    {
      const T = await telefonAc(tarayici, sunucu, { url, ad: 'H', kurulum, kurulumYolu: 'yerel', hesap: hazirHesap(sunucu, kurulum, { kurucu: true, profil: { ...KISILER.kurucu, adi: 'Veli' } }), ac: false }); // prettier-ignore
      try {
        await T.context.addInitScript(taklit, true);
        await T.git('');
        const kilitler = () => T.page.evaluate(() => window.__kilit.L.map(x => x.released)),
          bekleK = x => T.page.waitForFunction(x => JSON.stringify(window.__kilit.L.map(k => k.released)) === x, JSON.stringify(x), { timeout: 6000 }); // prettier-ignore
        dogrula(!(await kilitler()).length, 'boştaki telefon ekranı açık tutmamalı');
        await menuSec(T, 'bHm');
        await T.page.waitForSelector('#hxOv.open');
        await bekleK([false]);
        await T.page.evaluate(() => void window.__kilit.L[0].release());
        await bekleK([true, false]);
        await T.page.evaluate(() => pencereKapat('hxOv'));
        await bekleK([true, true]);
        hataYok(T);
      } finally {
        await T.kapat();
      }
    }
  });

  // ───────────── onay kutusu ve bildirim ─────────────
  await bolum('onay', async () => {
    const p = A.page;
    await anaEkran(A);
    await p.evaluate(() => {
      window.__sinamaOnaylar = Promise.all([onay('Birinci soru', 'Açıklama satırı'), onay('İkinci soru')]);
    });
    await p.waitForSelector('#ovOnay.open');
    dogrula((await p.textContent('#onT')) === 'Birinci soru', 'ilk soru gösterilmedi');
    dogrula(await p.locator('#onP').isVisible(), 'açıklama görünmüyor');
    await resim(A, 'onay', 'acik');
    await p.click('#onE');
    await p.waitForFunction(() => document.getElementById('onT').textContent === 'İkinci soru');
    dogrula(!(await p.locator('#onP').isVisible()), 'açıklamasız soruda boş paragraf görünmemeli');
    dogrula(await acikMi(A, '#ovOnay.open'), 'sıradaki soru için kutu açık kalmalı');
    await p.click('#onH');
    await kapanmasini(A, 'ovOnay');
    const y = await p.evaluate(() => window.__sinamaOnaylar);
    dogrula(JSON.stringify(y) === '[true,false]', 'yanıtlar sırayla dönmeli: ' + JSON.stringify(y));
    // kutu yanıtsız kapatılırsa (oturum düşünce bütün pencereler kapanır) soru "Vazgeç" sayılır, sıradaki sorulur: bekleyen iş askıda kalmaz
    await p.evaluate(() => {
      window.__sinamaOnaylar = Promise.all([onay('Üçüncü soru'), onay('Dördüncü soru')]);
    });
    await p.waitForSelector('#ovOnay.open');
    await p.evaluate(() => pencereKapat('ovOnay'));
    await p.waitForFunction(() => document.getElementById('onT').textContent === 'Dördüncü soru');
    await p.click('#onE');
    await kapanmasini(A, 'ovOnay');
    const z = await p.evaluate(() => window.__sinamaOnaylar);
    dogrula(JSON.stringify(z) === '[false,true]', 'yanıtsız kapanan soru "Vazgeç" sayılmalı: ' + JSON.stringify(z));
    // yanıttan hemen sonra sayfayı yenileyen iş: kutu kapanırken geçmiş eşitlemesi yenilemeyi iptal etmemeli
    await A.yenilenmeBekle(async () => {
      await p.evaluate(() => {
        onay('Yeniden yüklensin mi?', '').then(e => e && location.reload());
      });
      await p.waitForSelector('#ovOnay.open');
      await p.click('#onE');
    });
    hataYok(A);
  });

  /* Ekranlar bir anda yerinde açılıp kapanır (v264): süren ya da yinelenen dokunuş, parmağın altına yeni gelen düğmeye basmış sayılmaz (005
     DOKUN). Ses düğmesi basılı tutulunca açılan pencerede "Yapay zekâ ile sohbet" kapanıyordu (o hâli: ses.mjs) */
  await bolum('dokunus', async () => {
    const p = A.page,
      parmak = await A.context.newCDPSession(p),
      bas = n => parmak.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...n, id: 1 }] }),
      kalk = () => parmak.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
      yeri = async s => {
        const r = await p.locator(s).boundingBox();
        return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
      },
      // aynı yere iki kez, art arda; aradaki süre hızlı bir çift dokunuşunki kadardır
      cift = async s => {
        const n = await yeri(s);
        await p.waitForTimeout(350);
        for (let i = 0; i < 2; i++) {
          await bas(n);
          await p.waitForTimeout(30);
          await kalk();
          await p.waitForTimeout(70);
        }
      },
      acik = () =>
        p.evaluate(() =>
          [...document.querySelectorAll('.ov.open')]
            .map(o => o.id)
            .concat(document.getElementById('cekmece').classList.contains('acik') ? 'Tümü' : [])
            .join()
        ),
      takipte = () => p.evaluate(() => document.body.classList.contains('takipte'));
    await anaEkran(A);
    await gecmisBekle(A, 0);
    // açılan sayfanın o noktasındaki işe basılmaz
    for (const [s, ne] of [
      ['#anaMenu', 'Tümü'],
      ['.ev-is[data-is=yakit]', 'ovKat'],
      ['#anMesaj', 'ovMsj']
    ]) {
      await cift(s);
      await bekle(async () => (await acik()) !== '', { aciklama: ne + ' açılmadı' });
      dogrula((await acik()) === ne, s + ' iki kez dokununca yalnız ' + ne + ' açılmalı: ' + (await acik()));
      if (ne === 'Tümü') await cekmeceKapat(A);
      else await pencereKapat(A, ne);
      await gecmisBekle(A, 0);
    }
    // kapanan sayfanın altından çıkan düğmeye (hesap) basılmaz
    await cekmeceAc(A);
    await cift('#mKapat');
    dogrula((await acik()) === '', '✕ iki kez dokununca altındaki düğmeye basılmamalı: ' + (await acik()));
    // "Yola çık"a iki kez dokunan, yerine gelen "Durdur"a basmış olmaz
    await haritaAc(A);
    await cift('#anaYol');
    await bekle(takipte, { zamanAsimi: 8000, aciklama: 'yola çıkılmadı' });
    await p.waitForTimeout(400);
    dogrula((await acik()) === '', '"Yola çık"a iki kez dokununca soru açılmamalı: ' + (await acik()));
    // basılıyken düğmenin işi değişirse (takip başka telefona geçti) o dokunuş yeni işi yapmaz
    await bas(await yeri('#anaYol'));
    await p.evaluate(() => {
      document.getElementById('anaYol').dataset.durum = 'birak';
      anaYolYaz();
    });
    await kalk();
    await p.waitForTimeout(200);
    dogrula((await acik()) === '' && (await takipte()), 'basılıyken işi değişen düğmeye basılmış sayılmamalı: ' + (await acik()));
    // "Durdur"a iki kez dokunan, soruyu görmeden yanıtlamış olmaz
    await cift('#anaYol');
    await p.waitForSelector('#ovOnay.open');
    await p.waitForTimeout(400);
    dogrula((await acik()) === 'ovOnay' && (await takipte()), '"Durdur"a iki kez dokununca soru açık kalmalı, intikal sürmeli');
    // soru görüldükten sonraki dokunuş geçerlidir
    await dokun(A, '#onE');
    await bekle(async () => !(await takipte()), { zamanAsimi: 5000, aciklama: 'yanıt verilince intikal durmalı' });
    // basılıyken açılan pencere: parmak kalkınca oradaki düğmeye basılmış sayılmaz
    await p.waitForTimeout(400);
    await anaEkran(A);
    const n = await yeri('#anaMenu'),
      // 0,2 sn sonra "Evet"i parmağın altına gelen bir soru açılır; telefon ondan sonra o kadar süre meşguldür
      soruGelir = mesgul =>
        p.evaluate(mesgul => {
          window.__evet = null;
          setTimeout(() => {
            onay('Parmağın altında açılan soru', '').then(e => (window.__evet = e));
            document.querySelector('#ovOnay .sheet').style.cssText = 'position:fixed;inset:auto 0 0 0';
            document.getElementById('onE').style.cssText = 'position:fixed;inset:auto 0 0 0;height:220px;z-index:9';
            for (const t = performance.now(); performance.now() - t < mesgul;);
          }, 200);
        }, mesgul),
      yanitsiz = async ne => {
        await p.waitForTimeout(200);
        const altta = await p.evaluate(({ x, y }) => (document.elementFromPoint(x, y).closest('button') || {}).id, n);
        dogrula(altta === 'onE' && (await acik()) === 'ovOnay', ne + ' soru yanıtlanmamalı: ' + altta + ' · ' + (await acik()));
        await p.evaluate(() => {
          document.querySelector('#ovOnay .sheet').style.cssText = '';
          document.getElementById('onE').style.cssText = '';
        });
        // fare ve klavye etkilenmez: bilgisayardaki tıklama hemen geçer
        await p.click('#onH');
        await kapanmasini(A, 'ovOnay');
        dogrula((await p.evaluate(() => window.__evet)) === false, ne + ' soru "Vazgeç"le kapanmalı');
      };
    await soruGelir(0);
    await bas(n);
    await p.waitForSelector('#ovOnay.open');
    await p.waitForTimeout(60);
    await kalk();
    await yanitsiz('basılıyken açılan');
    // yavaş telefon: soru açılırken yapılan dokunuş ancak yarım saniye sonra işlenir; soru görülmeden yapılmıştır, yanıt sayılmaz
    await p.waitForTimeout(400);
    await soruGelir(600);
    await new Promise(coz => setTimeout(coz, 330));
    const giden = [bas(n)]; // yanıtı beklenmez: telefon o an meşguldür
    await new Promise(coz => setTimeout(coz, 60));
    giden.push(kalk());
    await Promise.all(giden);
    await yanitsiz('telefon meşgulken açılan');
    await parmak.detach();
    hataYok(A);
  });

  await bolum('bildirim', async () => {
    const p = A.page;
    await p.evaluate(() => toast('Sınama bildirimi'));
    await toastBekle(A, /^Sınama bildirimi$/);
    dogrula(await acikMi(A, '#toast.acik'), 'bildirim görünür değil');
    dogrula((await p.getAttribute('#toast', 'role')) === 'status', 'bildirim ekran okuyucuya duyurulmalı (role=status)');
    /* hep üstteki parçanın hemen altında durur (v264): haritada başlığın, açık sayfada sayfanın başlığının, "Tümü"nde aramanın altında. Başlığı ve
       kapatma düğmesini örtmez; pencere açılıp kapanınca yeni yerine geçer */
    const yeri = ust =>
      p.evaluate(ust => {
        const k = s => document.querySelector(s).getBoundingClientRect(),
          t = k('#toast');
        return [t.left, t.top - (ust ? k(ust).bottom : 0), innerWidth - t.right, t.height].map(Math.round);
      }, ust);
    const altinda = async (ust, ne) => {
      const [sol, ara, sag, boy] = await yeri(ust);
      dogrula(!sol && Math.abs(ara) <= 1 && !sag && boy >= 44 && boy < 80, ne + ': bildirim yerinde değil ' + [sol, ara, sag, boy]);
    };
    await altinda('#ustKap', 'ana ekran');
    await p.evaluate(() => pencereAc('ovProfil'));
    await altinda('#ovProfil .p-bas', 'açık sayfa');
    await p.evaluate(() => toast('İkinci bildirim'));
    await altinda('#ovProfil .p-bas', 'açık sayfada yazılan bildirim');
    await p.evaluate(() => pencereKapat('ovProfil'));
    await altinda('#ustKap', 'sayfa kapanınca');
    await p.evaluate(() => {
      cekmeceAc();
      toast('Üçüncü bildirim');
    });
    await altinda('.cekmece-bas', '"Tümü" açıkken');
    await p.evaluate(() => {
      cekmeceKapat();
      pencereAc('ovSesSec');
      toast('Dördüncü bildirim');
    });
    await altinda('', 'alta yapışık pencerede ekranın üstünde');
    await p.evaluate(() => pencereKapat('ovSesSec'));
    await altinda('#ustKap', 'alttaki pencere kapanınca');
    await p.waitForFunction(() => !document.getElementById('toast').classList.contains('acik'), null, { timeout: 10000 });
  });

  // ───────────── ana ekran (v261) ─────────────
  await bolum('ana', async () => {
    const p = A.page,
      sinif = s => p.evaluate(s => document.body.classList.contains(s), s),
      govde = s => p.waitForFunction(s => document.body.classList.contains(s), s),
      kutular = t =>
        t.page.evaluate(() =>
          [...document.querySelectorAll('.ana-dort > button')].filter(b => b.offsetParent).map(b => b.innerText.trim())
        );
    await anaEkran(A);
    await govde('ev');
    // selam: rütbe selamın yanında, ad altında
    const selam = await p.evaluate(() => [document.getElementById('evSelam').textContent, document.getElementById('evAd').textContent]);
    dogrula(
      /^(Günaydın|İyi günler|İyi akşamlar|İyi geceler), Tnk\.Yzb\.$/.test(selam[0]) && selam[1] === 'Kemal AYDIN',
      'selam: ' + JSON.stringify(selam)
    );
    dogrula(
      (await kutular(A)).join() === 'Konvoy,Bilgi notu,Mesajlar,Konaklama,Akaryakıt,Yol tarifi,Çizelge,Tümü',
      'ana ekranın kutuları: ' + (await kutular(A)).join()
    );
    // kutu kendi penceresini açar, kapanınca ana ekrana dönülür
    for (const [is, pencere] of [
      ['konak', 'ovKonak'],
      ['yakit', 'ovKat'],
      ['rapor', 'ovRapor']
    ]) {
      await dokun(A, '.ev-is[data-is=' + is + ']');
      await p.waitForSelector('#' + pencere + '.open');
      await pencereKapat(A, pencere);
      dogrula(await sinif('ev'), is + ' kapanınca ana ekranda olunmalı');
    }
    await gecmisBekle(A, 0);
    // karttaki harita bütün güzergahı gösterir; dokununca tam ekran açılır, telefonun geri tuşu ana ekrana döndürür
    const guzergahSigar = () =>
      p.evaluate(() => {
        const k = document.getElementById('evAc').getBoundingClientRect(),
          c = k.width
            ? k
            : {
                left: 0,
                right: innerWidth,
                top: document.getElementById('ustKap').getBoundingClientRect().bottom,
                bottom: document.getElementById('panel').getBoundingClientRect().top
              };
        return [...document.querySelectorAll('.leaflet-marker-icon')]
          .filter(e => /nokta|isaret|yk/.test(e.className))
          .every(e => {
            const r = e.getBoundingClientRect(),
              x = r.left + r.width / 2,
              y = r.top + r.height / 2;
            return x >= c.left - 2 && x <= c.right + 2 && y >= c.top - 2 && y <= c.bottom + 2;
          });
      });
    await bekle(guzergahSigar, { zamanAsimi: 5000, aciklama: 'karttaki haritada bütün noktalar görünmeli' });
    dogrula(!(await p.isVisible('#navFab')) && !(await p.isVisible('#tutamak')), 'ana ekranda harita çubuğu görünmemeli');
    await sabitDuzen(A, 'ana ekranda');
    await resim(A, 'ana', 'ev');
    // harita yerinde açılır, büyüyerek gelmez
    let K = await kayan(A, '#evAc');
    dogrula(!K.length, 'harita açılırken kayan parça: ' + K.join(', '));
    await govde('evh');
    await sabitDuzen(A, 'açılan haritada');
    dogrula(
      (await p.isVisible('#fKatman')) && (await p.isVisible('#araAc')) && (await p.isVisible('#evDon')),
      'açılan haritada düğmeler ve arama olmalı'
    );
    await bekle(guzergahSigar, { zamanAsimi: 5000, aciklama: 'açılan haritada bütün noktalar görünmeli' });
    await resim(A, 'ana', 'ev-harita');
    await gecmisBekle(A, 1);
    await p.goBack();
    await govde('ev');
    await gecmisBekle(A, 0);
    await dokun(A, '#evAc');
    await govde('evh');
    await dokun(A, '#evDon');
    await govde('ev');
    // haritada bir yer gösterilince ana ekran çekilir; yerin kartı kapanınca döner (geri tuşuna bir kez basmak yeter)
    for (const kapat of [() => p.click('#pdKapat'), () => p.goBack()]) {
      await gecmisBekle(A, 0);
      await p.evaluate(() => {
        poiDetay({ ll: [39.75, 32.9], tur: 'yer', ad: 'Sınama Yeri', alt: 'Mevki' });
        yerOdakla([39.75, 32.9]);
      });
      await p.waitForFunction(() => document.body.classList.contains('yerAcik') && !document.body.classList.contains('ev'));
      await gecmisBekle(A, 2);
      await kapat();
      await govde('ev');
      dogrula(!(await acikMi(A, '#ovPoi.open')), 'yer kartı kapanmalı');
    }
    // biten intikalin özeti de geri tuşuyla kapanır, uygulamadan çıkılmaz
    await gecmisBekle(A, 0);
    const cikis = async () => (await p.textContent('#agAd')).split(' → ')[0],
      gidis = await cikis();
    await p.evaluate(() => {
      localStorage.setItem('it_arsiv', JSON.stringify(arsivAnah()));
      arsivUygula();
    });
    await dokun(A, '#anaGuz');
    await govde('akGoster');
    await gecmisBekle(A, 1);
    await p.goBack();
    await govde('ev');
    dogrula(!(await sinif('akGoster')) && belgeMi(p.url(), url), 'geri tuşu özeti kapatıp ana ekrana dönmeli');
    // özetteki "Dönüşü aç" dönüş yolunu açar ve ana ekrana döndürür (v260'ta özet kalkıyor, ekran haritada kalıyordu)
    await dokun(A, '#anaGuz');
    await govde('akGoster');
    await dokun(A, '#akDonus');
    await govde('ev');
    await gecmisBekle(A, 0);
    dogrula(!(await sinif('akGoster')) && !(await sinif('arsiv')) && (await cikis()) !== gidis, 'dönüş yolu açılmalı: ' + (await cikis()));
    await p.evaluate(() => setYon('G'));
    await bekle(async () => (await cikis()) === gidis, { aciklama: 'gidiş yolu geri gelmeli' });
    // yola çıkınca sürüş ekranı gelir, durunca ana ekran geri döner
    await intikalBaslat(A, { panelKucuk: true });
    dogrula(!(await sinif('ev')) && !(await sinif('evh')) && (await p.isVisible('#yolBant')), 'yolda ana ekran kalkmalı');
    await intikalDurdur(A);
    await p.waitForFunction(() => document.body.classList.contains('ev') || document.body.classList.contains('evh'));
    await anaEkran(A);
    // sürücünün kutularında raporun yerini "Araca katıl" alır
    const B = await telefonAc(tarayici, sunucu, {
      url,
      ad: 'B',
      kurulum,
      kurulumYolu: 'yerel',
      hesap: hazirHesap(sunucu, kurulum, { profil: { ...KISILER.surucu, adi: 'Ali' } }),
      depo: { it_kucuk: null }
    });
    try {
      await B.page.waitForFunction(() => document.body.classList.contains('ev'));
      await bekle(async () => (await kutular(B)).join() === 'Konvoy,Bilgi notu,Mesajlar,Konaklama,Araca katıl,Akaryakıt,Yol tarifi,Tümü', {
        zamanAsimi: 5000,
        aciklama: 'sürücünün kutuları: ' + (await kutular(B)).join()
      });
      hataYok(B);
    } finally {
      await B.kapat();
    }
    hataYok(A);
  });

  // ───────────── uzun adlar: çıkış, varış, yol ve süre, soyadı görünür ─────────────
  await bolum('uzun', async () => {
    const kU = kurulumUret({
      noktalar: [
        ['YÇN', 'YBN', 'Kocapınar 7nci Topçu Alayı', '', 39.7, 34.5, 0],
        ['YBN', 'YÇN', 'Tepeören Lojistik Destek Komutanlığı', '', 39.7, 34.2, 0]
      ]
    });
    kurulumTanit(sunucu, kU);
    const kisi = {
      rutbe: 'Astsb.Kd.Bçvş.',
      sinif: 'Ulş.',
      adi: 'Abdurrahman Gazi',
      soyadi: 'Karamanoğlu',
      bl: 'Karargâh',
      tk: '',
      gorev: ''
    };
    for (const [w, h] of [
      [320, 568],
      [360, 640],
      [393, 852]
    ]) {
      const U = await telefonAc(tarayici, sunucu, {
        url,
        ad: 'U' + w,
        kurulum: kU,
        kurulumYolu: 'yerel',
        hesap: hazirHesap(sunucu, kU, { profil: { ...kisi, adi: kisi.adi + (w === 320 ? '' : ' ' + w) } }),
        baglam: { viewport: { width: w, height: h } },
        konum: [39.7, 34.5],
        depo: { it_kucuk: null }
      });
      try {
        const u = U.page;
        const olc = () =>
          u.evaluate(() => {
            const kutu = e => e.getBoundingClientRect(),
              tam = e => e.scrollWidth <= e.clientWidth + 1,
              guz = kutu(document.getElementById('anaGuz')),
              alt = kutu(document.getElementById('agAlt')),
              [cik, var_] = document.getElementById('agAd').children,
              [ad, soy] = document.getElementById('evAd').children,
              kim = kutu(document.querySelector('.ev-kim'));
            return {
              alt: alt.height > 10 && alt.top >= kutu(var_).bottom - 1 && alt.bottom <= guz.bottom + 0.5,
              satir: Math.round(kutu(var_).top - kutu(cik).top),
              varis: var_.textContent,
              cikis: tam(cik),
              soy: tam(soy) && kutu(soy).right <= kim.right + 0.5 && soy.textContent,
              // ad ya okunur ya da bütünüyle gizlenir
              ad:
                Math.abs(kutu(ad).top - kutu(soy).top) < 2
                  ? kutu(ad).width > 40 && kutu(soy).left > kutu(ad).right
                  : kutu(soy).left < kim.left + 1,
              selam: Math.round(kutu(document.getElementById('evSelam')).height),
              yan: document.documentElement.scrollWidth <= innerWidth
            };
          });
        await u.waitForFunction(() => document.body.classList.contains('ev') && /km · /.test(document.getElementById('agAlt').textContent));
        const z = await olc();
        dogrula(
          z.alt && z.satir > 14 && /^ → Tepeören/.test(z.varis) && z.cikis && z.soy === 'KARAMANOĞLU' && z.ad && z.selam < 24 && z.yan,
          w + ' px, ana ekran: ' + JSON.stringify(z)
        );
        await resim(U, 'uzun', 'ev');
        await u.locator('#evAc').tap();
        await u.waitForFunction(() => document.body.classList.contains('evh'));
        const y = await olc();
        dogrula(y.alt && y.satir > 14 && y.yan, w + ' px, harita: ' + JSON.stringify(y));
        await resim(U, 'uzun', 'harita');
        hataYok(U);
      } finally {
        await U.kapat();
      }
    }
  });

  // ───────────── harita ekranı: ayrıntılar yerinde açılır, yerinde kapanır (v264) ─────────────
  await bolum('panel', async () => {
    const p = A.page,
      govde = s => p.waitForFunction(s => document.body.classList.contains(s), s),
      govdeDegil = s => p.waitForFunction(s => !document.body.classList.contains(s), s),
      sabit = [...SABIT, '#fKatman', '#fOrtala', '#anaYol'];
    await anaEkran(A);
    await haritaAc(A);
    await govde('panel-kucuk'); // v248: harita görünsün diye ayrıntılar kapalı başlar
    await sabitDuzen(A, 'ayrıntılar kapalıyken');
    const yer = await yerleri(A, sabit);
    dogrula(!/yok/.test(yer), 'çubukta ya da altında görünmeyen parça: ' + yer);
    let K = await kayan(A, '#tutamak');
    await govdeDegil('panel-kucuk');
    dogrula(!K.length, 'ayrıntılar açılırken kayan parça: ' + K.join(', '));
    await sabitDuzen(A, 'ayrıntılar açıkken');
    dogrula((await yerleri(A, sabit)) === yer, 'ayrıntılar açılınca yerinden oynayan parça: ' + yer + ' → ' + (await yerleri(A, sabit)));
    dogrula((await p.getAttribute('#tutamak', 'aria-expanded')) === 'true', 'düğme aria-expanded=true olmalı');
    K = await kayan(A, '#tutamak');
    await govde('panel-kucuk');
    dogrula(!K.length, 'ayrıntılar kapanırken kayan parça: ' + K.join(', '));
    dogrula((await yerleri(A, sabit)) === yer, 'ayrıntılar kapanınca yerinden oynayan parça');
    dogrula((await A.depoOku('it_kucuk')) === 1, 'kapalı hâli kaydedilmedi');
    dogrula((await p.getAttribute('#tutamak', 'aria-expanded')) === 'false', 'düğme aria-expanded=false olmalı');
    await resim(A, 'ana', 'panel-kucuk');
    await dokun(A, '#anaGuz'); // kapalıyken güzergah satırına dokunmak açar (v257)
    await govdeDegil('panel-kucuk');
    dogrula((await A.depoOku('it_kucuk')) === 0, 'açık hâli kaydedilmedi');
    // son satır bütünüyle görünür: çubuğun altında kalmaz (v256)
    const son = await p.evaluate(() => {
      const ic = document.querySelector('.panel-icerik'),
        L = [...ic.children].filter(e => e.getClientRects().length && e.offsetHeight);
      return {
        sigar: ic.scrollHeight <= ic.clientHeight + 1,
        alt: L.length ? Math.round(L[L.length - 1].getBoundingClientRect().bottom) : 0,
        cubuk: Math.round(document.getElementById('hrtCubuk').getBoundingClientRect().top)
      };
    });
    dogrula(son.alt && (!son.sigar || son.alt <= son.cubuk), 'ayrıntıların sonu çubuğun altında kalıyor: ' + JSON.stringify(son));
    // aşağı çekince kapanır, yukarı çekince açılır; parça parmağı izlemez
    for (const [dy, kapali] of [
      [60, true],
      [-60, false],
      [60, true]
    ]) {
      const [x, y] = await orta(A, '#tutamak');
      await dokunSurukle(A, [x, y], [x, y + dy]);
      await (kapali ? govde : govdeDegil)('panel-kucuk');
      dogrula((await yerleri(A, sabit)) === yer, 'çekince yerinden oynayan parça');
    }
    // çekişten sonraki 400 ms içindeki dokunuş bilerek yutulur (fareyle çekince bırakışta gelen tıklama geri açmasın); insan parmağını
    // kaldırıp yeniden dokunana dek bu süre geçer
    await p.waitForTimeout(450);
    await dokun(A, '#tutamak');
    await govdeDegil('panel-kucuk');
    await dokun(A, '#tutamak');
    await govde('panel-kucuk');
    // pencere ve "Tümü" de yerinde açılır
    for (const [ac, acik] of [
      ['#anaMenu', '#cekmece.acik'],
      ['#bNot', '#ovNot.open'],
      ['#fKatman', '#ovKatman.open']
    ]) {
      K = await kayan(A, ac);
      dogrula(!K.length, ac + ' açılırken kayan parça: ' + K.join(', '));
      await p.waitForSelector(acik);
      K = await p.evaluate(
        () => (
          history.back(),
          new Promise(r => addEventListener('popstate', () => setTimeout(() => r(document.getAnimations().length), 0), { once: true }))
        )
      );
      dogrula(!K, ac + ' kapanırken süren hareket: ' + K);
      await p.waitForFunction(s => !document.querySelector(s), acik);
    }
    hataYok(A);
  });

  /* Açılan pencere açıldığı yerde kalır (v264): listesi sonradan gelen ya da dokununca uzayan pencere tam sayfadır, alttan açılan pencerenin boyu
     değişmez. Önceden akaryakıt listesi gelince pencere 106 px uzuyor, "Diğer bilgiler"e basınca düğme parmağın altından 336 px kaçıyordu */
  await bolum('boy', async () => {
    const p = A.page,
      ust = s => p.evaluate(s => Math.round(document.querySelector(s).getBoundingClientRect().top), s),
      // pencere açılırken ve içi gelirken çizilen her karede kapsayanı ve ✕'i aynı yerde
      izle = async (id, ac, geldi) => {
        const dur = await kareleriIzle(A, ['#' + id + ' .sheet', '#' + id + ' .p-kapat']);
        await ac();
        await p.waitForSelector('#' + id + '.open');
        await geldi();
        const K = (await dur()).filter(k => !/yok/.test(k));
        dogrula(K.length === 1, id + ' açıldıktan sonra oynadı: ' + K.join(' → '));
      },
      // penceredeki bir şeye dokununca ne pencere ne dokunulan şey yer değiştirir
      bas = async (id, s) => {
        await p.locator(s).scrollIntoViewIfNeeded();
        const once = [await ust('#' + id + ' .sheet'), await ust(s)];
        await dokun(A, s);
        await kare(A);
        const sonra = [await ust('#' + id + ' .sheet'), await ust(s)];
        dogrula(once.join() === sonra.join(), id + ': ' + s + ' dokununca oynadı (pencere, düğme): ' + once + ' → ' + sonra);
      };
    // ağ yavaşken: araçlar pencere açıldıktan sonra okunur
    sunucu.gecikme = 500;
    await A.yenile();
    await anaEkran(A);
    await izle(
      'ovKd',
      () => dokun(A, '#anaIzle'),
      () => p.waitForFunction(() => document.getElementById('kdIc').firstChild && !document.querySelector('#kdIc .donen'))
    );
    sunucu.gecikme = 0;
    await pencereKapat(A, 'ovKd');
    await izle(
      'ovKat',
      () => dokun(A, '.ev-is[data-is=yakit]'),
      () => p.waitForFunction(() => document.getElementById('katListe').firstChild && !document.querySelector('#katListe .donen'))
    );
    await pencereKapat(A, 'ovKat');
    await menuSec(A, 'bAracKatil', { yol: 'cekmece' });
    await bas('ovArac', '#arcDiger summary');
    dogrula(await p.isVisible('#arcGorev'), '"Diğer bilgiler" açılmadı');
    await pencereKapat(A, 'ovArac');
    // asistan: sohbet uzadıkça pencere yukarı uzamaz, örnek sözler yerinde kalır
    await p.evaluate(() => asPanelAc());
    for (const no of [0, 1, 2]) {
      await bas('asPanel', '#asCipler [data-no="' + no + '"]');
      await bekle(() => p.evaluate(n => document.querySelectorAll('#asAkis .balon:not(.giden):not(.as-gecici)').length > n, no), {
        aciklama: 'asistan ' + (no + 1) + '. sözü yanıtlamadı'
      });
    }
    await resim(A, 'boy', 'asistan');
    await pencereKapat(A, 'asPanel');
    await haritaAc(A);
    // yol tarifi hazırlanırken alttaki parça: yol hesaplanınca ve adımlar açılınca yukarı uzamaz
    sunucu.gecikme = 500;
    const dur = await kareleriIzle(A, ['#ytAlt', '#ytKapat2']);
    await p.evaluate(ll => ytAc({ ad: 'Kuyubaşı', ll }), [39.62, 34.81]);
    await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
    sunucu.gecikme = 0;
    const K = (await dur()).filter(k => !/yok/.test(k));
    dogrula(K.length === 1, 'yol tarifinin alttaki parçası yol hesaplanınca oynadı: ' + K.join(' → '));
    const adim = async () => [await ust('#ytAlt'), await ust('#ytAdim summary')].join();
    await p.locator('#ytAdim summary').scrollIntoViewIfNeeded();
    const once = await adim();
    await dokun(A, '#ytAdim summary');
    await p.waitForSelector('#ytAdimIc > *');
    dogrula((await adim()) === once, 'adımlar açılınca oynadı (parça, düğme): ' + once + ' → ' + (await adim()));
    await resim(A, 'boy', 'yol-tarifi');
    await p.evaluate(() => ytKapat());
    await intikalBaslat(A, { panelKucuk: true });
    await p.evaluate(() => molaSor());
    await p.waitForSelector('#ovMola.open');
    await bas('ovMola', '#molaTur [data-tur=kon]');
    await bas('ovMola', '#molaTur [data-tur=mola]');
    await resim(A, 'boy', 'mola');
    // soluk duran kalkış saatine dokunmak Konaklama'yı seçer
    await dokun(A, '#molaSaat');
    await p.waitForSelector('#molaTur [data-tur=kon][aria-checked=true]');
    await pencereKapat(A, 'ovMola');
    await intikalDurdur(A);
    // açılır bölüm yalnız tam sayfada olur (bu ana dek kurulan bütün pencereler)
    const acilir = await p.evaluate(() =>
      [...document.querySelectorAll('.ov:not([data-tur=tam]) details')].map(
        e => e.closest('.ov').id + ': ' + e.textContent.trim().slice(0, 30)
      )
    );
    dogrula(!acilir.length, 'altta açılan pencerede açılır bölüm: ' + acilir.join(' · '));
    // yatay telefonda sayfanın başlığı ve alt çubuğu iki kenara uzanır; yazısı çentiğin payında kalmaz
    const pay = await p.addStyleTag({ content: ':root{--ga-sol:59px!important;--ga-sag:59px!important;--ga-alt:21px!important}' });
    await p.setViewportSize({ width: 852, height: 393 });
    await p.evaluate(() => document.getElementById('bRapor').click());
    await p.waitForSelector('#ovRapor.open');
    const kenar = await p.evaluate(() =>
      ['.p-bas', '.p-alt', '.p-baslik', '.p-kapat'].map(s => {
        const r = document.querySelector('#ovRapor ' + s).getBoundingClientRect();
        return [r.left, innerWidth - r.right].map(Math.round);
      })
    );
    dogrula(
      kenar[0].join() === '0,0' && kenar[1].join() === '0,0' && kenar[2][0] >= 59 && kenar[3][1] >= 59,
      'yatay sayfanın başlığı, alt çubuğu, yazısı ve ✕ (soldan, sağdan): ' + JSON.stringify(kenar)
    );
    await resim(A, 'boy', 'yatay');
    await pencereKapat(A, 'ovRapor');
    await p.setViewportSize({ width: 390, height: 844 });
    await pay.evaluate(s => s.remove());
    await anaEkran(A);
    hataYok(A);
  });

  await bolum('gostergeler', async () => {
    const p = A.page;
    await anaEkran(A);
    await haritaAc(A);
    const bosta = await yerleri(A, SABIT),
      gorulen = await kareleriIzle(A, [
        '#yolBant',
        '#ybYon',
        '#ybDon',
        '#ybKm',
        '#ybAd',
        '#ybSaat',
        '#hat',
        '#fBildir',
        '#fOrtala',
        '#navEta'
      ]);
    // takibin ilk konumu, telefonda olduğu gibi biraz sonra gelir
    await p.evaluate(() => {
      const g = navigator.geolocation,
        izle = g.watchPosition.bind(g);
      g.watchPosition = (iyi, ...r) => izle(k => setTimeout(iyi, 700, k), ...r);
    });
    await intikalBaslat(A, { panelKucuk: true }); // hız göstergesi yalnız yolda görünür (v248)
    await p.waitForFunction(() => document.body.classList.contains('hareket'));
    // "Yola çık": sürüş bandı ilk karede bütün satırlarıyla gelir, ilk konumla uzamaz (v264: tarif yarım saniye sonra geliyor, altındakiler kayıyordu)
    await p.waitForTimeout(1500);
    const K = await gorulen();
    await p.evaluate(() => delete navigator.geolocation.watchPosition);
    dogrula(K.length === 2, 'yola çıkınca parçalar sonradan oynuyor: ' + K.slice(1).join(' ⇒ '));
    dogrula(!/yok/.test(K[1]), 'sürüş bandının tarifi ya da çubuğun düğmesi yok: ' + K[1]);
    await sabitDuzen(A, 'yolda');
    dogrula((await yerleri(A, SABIT)) === bosta, 'yola çıkınca yerinden oynayan parça: ' + bosta + ' → ' + (await yerleri(A, SABIT)));
    // hız: çubuğun solunda küçük bir sayı, yanında sınır levhası; çubuğun boyunu aşmaz, yerinden oynatılamaz
    const hiz = () =>
      p.evaluate(() => {
        const r = document.getElementById('navHiz').getBoundingClientRect(),
          c = document.getElementById('hrtCubuk').getBoundingClientRect();
        return {
          yazi: parseFloat(getComputedStyle(document.getElementById('nhV')).fontSize),
          icinde: r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5 && r.width > 20,
          sol: Math.round(r.left),
          ust: Math.round(r.top)
        };
      });
    const h0 = await hiz();
    dogrula(h0.yazi <= 22 && h0.icinde && h0.sol === 0, 'hız küçük ve çubuğun içinde olmalı: ' + JSON.stringify(h0));
    // aynı bilgi ekranda bir kez yazılır (v256): sıradaki nokta üstteki bantta, kalan yol ve varış alttaki süre satırında, hız göstergede
    const tekrar = () =>
      p.evaluate(() => {
        const gor = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).length;
        return {
          bant: gor('#yolBant'),
          sure: gor('#navEta'),
          satir: gor('#alt') && /^Sıradaki/.test(document.getElementById('alt').textContent) ? 1 : 0,
          hiz: gor('#navHiz') + gor('.panel-gost .gosterge')
        };
      });
    const bir = t => t.bant === 1 && t.sure === 1 && !t.satir && t.hiz === 1;
    let t = await tekrar();
    dogrula(bir(t), 'ayrıntılar kapalıyken bilgi iki kez yazılıyor: ' + JSON.stringify(t));
    // "Konumum" hep yerindedir: harita aracı izlerken sade, kaydırılınca dolu
    const izliyor = b => p.waitForFunction(b => document.getElementById('fOrtala').classList.contains('bagli') === b, b),
      zemin = () => p.evaluate(() => getComputedStyle(document.getElementById('fOrtala')).backgroundColor);
    await izliyor(true);
    const yolda = await yerleri(A, [...SABIT, ...SABIT_YOL]),
      sade = await zemin(),
      ayni = async ne => {
        await sabitDuzen(A, ne);
        const y = await yerleri(A, [...SABIT, ...SABIT_YOL]);
        dogrula(y === yolda, ne + ' yerinden oynayan parça: ' + yolda + ' → ' + y);
      };
    dogrula(!/yok/.test(yolda), 'yolda çubukta görünmeyen parça: ' + yolda);
    await dokun(A, '#tutamak');
    await p.waitForFunction(() => !document.body.classList.contains('panel-kucuk'));
    await ayni('yolda ayrıntılar açıkken');
    t = await tekrar();
    dogrula(bir(t), 'ayrıntılar açıkken bilgi iki kez yazılıyor: ' + JSON.stringify(t));
    const y = await p.evaluate(() => {
      const u = document.getElementById('ustKap').getBoundingClientRect().bottom,
        a = document.getElementById('panel').getBoundingClientRect().top;
      return u + (a - u) * 0.3;
    });
    await dokunSurukle(A, [240, y], [200, y + 30]);
    await izliyor(false);
    dogrula((await zemin()) !== sade, 'harita kaydırılınca konum düğmesi dolmalı');
    await ayni('harita kaydırılınca');
    await dokun(A, '#fOrtala');
    await izliyor(true);
    await bekle(async () => (await zemin()) === sade, { zamanAsimi: 2000, aciklama: 'araca dönünce konum düğmesi sade olmalı' });
    await dokun(A, '#tutamak');
    await p.waitForFunction(() => document.body.classList.contains('panel-kucuk'));
    // hız göstergesi basılı tutup sürüklenince de yerinde durur (önceden taşınabiliyordu)
    const m = await p.locator('#mapw').boundingBox();
    await dokunSurukle(A, await orta(A, '#navHiz'), [m.x + m.width / 2, m.y + m.height / 2], { basili: 520, sure: 300 });
    await ayni('hız göstergesi sürüklenince');
    dogrula((await A.depoOku('it_wPos')) == null, 'göstergenin yeri kaydedilmemeli');
    // yalnız ses düğmesi taşınır
    const k0 = await orta(A, '#fAsist');
    await dokunSurukle(A, k0, [60, m.y + m.height * 0.4], { basili: 60, sure: 300 });
    await p.waitForFunction(x => Math.abs(document.getElementById('fAsist').getBoundingClientRect().left - x) > 100, k0[0]);
    await p.waitForFunction(() => !document.getElementById('fAsist').getAnimations().length);
    await ayni('ses düğmesi taşınınca');
    // uyarı şeritleri üst parçanın altına boydan boya yapışır; altındaki parçalar yerinden oynamaz
    await p.evaluate(() => toast('Güzergah konvoya gönderildi'));
    await p.waitForSelector('#toast.acik');
    await ayni('kısa bildirim görünürken');
    await resim(A, 'ana', 'yolda-bildirim');
    // önceki sürümde taşınmış göstergenin kaydı yeri değiştirmez
    await p.evaluate(() => localStorage.setItem('it_wPos', '{"v":3,"navHiz":[120,300]}'));
    await A.yenile();
    await p.waitForFunction(() => document.body.classList.contains('hareket'));
    await izliyor(true);
    await ayni('yeniden açılınca');
    await p.evaluate(() => localStorage.removeItem('it_wPos'));
    await anaEkran(A);
    // "Durdur": ekran bir kez değişir, parçalar sonradan yer değiştirmez (v264)
    const duran = await kareleriIzle(A, ['#evAc', '#anaGuz', '#anaYol', '#fAsist', '#anaIzle']);
    await intikalDurdur(A);
    await p.waitForTimeout(3500);
    const D = await duran();
    dogrula(D.length === 2, 'durdurunca parçalar sonradan oynuyor: ' + D.slice(1).join(' ⇒ '));
    hataYok(A);
  });

  // v242: Gidiş / Dönüş başlıktan menüye taşındı ("Tümü" → Gidiş / Dönüş); özellik yönü değiştirir, etiketi yönü gösterir
  await bolum('gidis-donus', async () => {
    const p = A.page;
    await anaEkran(A);
    await menuSec(A, 'bYonDegis', { yol: 'cekmece' });
    await p.waitForFunction(
      () => document.getElementById('yD').classList.contains('on') && !document.getElementById('yG').classList.contains('on')
    );
    dogrula((await A.depoOku('it_yon')) === 'D', 'dönüş kaydedilmedi');
    await toastBekle(A, /Dönüş güzergahı açıldı/);
    await cekmeceAc(A);
    dogrula((await p.textContent('#bYonDegis [data-durum]')).trim() === 'Dönüş', 'menü satırı yönü göstermeli');
    await cekmeceKapat(A);
    await menuSec(A, 'bYonDegis');
    await p.waitForFunction(() => document.getElementById('yG').classList.contains('on'));
    dogrula((await A.depoOku('it_yon')) === 'G', 'gidiş kaydedilmedi');
    hataYok(A);
  });

  // ───────────── yetkisiz rol ─────────────
  await bolum('yetkisiz-rol', async () => {
    const T = await telefonAc(tarayici, sunucu, {
      url,
      ad: 'S',
      kurulum,
      kurulumYolu: 'yerel',
      hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu })
    });
    try {
      await cekmeceAc(T);
      dogrula(!(await T.page.locator('#bYon').isVisible()), 'Yönetim yetkisiz hesapta görünmemeli');
      dogrula(/Sürücü/.test(await T.page.textContent('#ckHesRol')), 'hesap satırı görevi göstermeli');
      await resim(T, 'menu', 'yetkisiz');
      await cekmeceKapat(T);
      let hata = null;
      try {
        await menuSec(T, 'bYon', { yol: 'cekmece' });
      } catch (e) {
        hata = e;
      }
      dogrula(hata && /gizli/.test(hata.message), 'gizli öğe seçilebilmemeli');
      hataYok(T);
    } finally {
      await T.kapat();
    }
  });

  // ───────────── sürüm güncelleme ─────────────
  await bolum('surum', async () => {
    const { html, surum } = sayfaOku();
    // Sahte yayın: sunucunun sürümü R.sunucu; R.eski verilirse sıradaki belge isteği bir kez o sürümle yanıtlanır (telefondaki
    // eski sürüm); R.tut verilirse version.json yanıtı onu bekler; R.kes: version.json'a ulaşılamaz.
    const R = { sunucu: surum, eski: null, tut: null, kes: false };
    const sayfa = v => kanalYamasi(html, sunucu).replace('const SURUM=' + surum + ';', 'const SURUM=' + v + ';');
    const T = await telefonAc(tarayici, sunucu, {
      url,
      ad: 'U',
      kurulum,
      kurulumYolu: 'yerel',
      hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.nisanci, kurucu: true }),
      ac: false
    });
    try {
      await T.page.route(
        u => belgeMi(u.href, url),
        route => {
          const v = R.eski != null && route.request().resourceType() === 'document' ? R.eski : R.sunucu;
          if (route.request().resourceType() === 'document') R.eski = null;
          return route.fulfill({
            status: 200,
            contentType: 'text/html; charset=utf-8',
            headers: { 'Cache-Control': 'no-cache' },
            body: sayfa(v)
          });
        }
      );
      await T.page.route(
        u => u.pathname.endsWith('/intikal/version.json'),
        async route => {
          if (R.kes) return route.abort('internetdisconnected');
          if (R.tut) await R.tut;
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            headers: { 'Cache-Control': 'no-store' },
            body: JSON.stringify({ v: R.sunucu })
          });
        }
      );
      const surumYazi = v =>
        T.page.waitForFunction(v => document.getElementById('surumYazi').textContent === 'Sürüm ' + v && window.__hazir === 1, v, {
          timeout: 25000
        });
      // 1) açılışta yeni sürüm bulunur, kullanıcı henüz dokunmadıysa hemen uygulanır (önce indirilip önbelleğe yazılır)
      R.sunucu = surum + 1;
      R.eski = surum;
      await T.git('');
      await T.yenilenmeBekle(async () => {}, { zamanAsimi: 25000 });
      await surumYazi(surum + 1);
      dogrula(/[?&]v=/.test(await acilisAdresi(T)), 'yenileme ?v= ile olmalı');
      dogrula(!/[?&]v=/.test(T.page.url()), 'damga adreste kalmamalı (v248)');
      const onb = await T.page.evaluate(async () => {
        const c = await caches.open('hisar-app-v1');
        const r = await c.match(new URL('index.html', location.href).href);
        return r ? r.text() : '';
      });
      dogrula(onb.includes('const SURUM=' + (surum + 1) + ';'), 'yeni sürüm önbelleğe yazılmadı');
      // 2) kullanıcı dokunduysa bant çıkar; "Sonra" bandı kapatır; menüden "Uygulamayı güncelle" yeni sürümü açar
      let birak;
      R.tut = new Promise(r => (birak = r));
      R.sunucu = surum + 2;
      R.eski = surum + 1;
      await T.yenile();
      await dokun(T, '#anaGuz');
      birak();
      await T.page.waitForSelector('#ysHazir.acik', { timeout: 20000 });
      R.tut = null;
      dogrula((await T.page.textContent('#surumYazi')) === 'Sürüm ' + (surum + 1), 'bant varken sayfa yenilenmemeli');
      await resim(T, 'ana', 'surum-bant');
      await T.page.click('#ysHazir [data-ys=sonra]');
      await T.page.waitForFunction(() => !document.getElementById('ysHazir').classList.contains('acik'));
      await T.yenilenmeBekle(() => menuSec(T, 'bGuncel', { yol: 'cekmece' }), { zamanAsimi: 25000 });
      await surumYazi(surum + 2);
      // 3) bandın "Güncelle" düğmesi
      R.tut = new Promise(r => (birak = r));
      R.sunucu = surum + 3;
      R.eski = surum + 2;
      await T.yenile();
      await dokun(T, '#anaGuz');
      birak();
      await T.page.waitForSelector('#ysHazir.acik', { timeout: 20000 });
      R.tut = null;
      await T.yenilenmeBekle(() => T.page.click('#ysHazir [data-ys=guncelle]'), { zamanAsimi: 25000 });
      await surumYazi(surum + 3);
      // 4) güncel sürümde menüden denetim · 5) sunucuya ulaşılamıyor
      await menuSec(T, 'bGuncel', { yol: 'cekmece' });
      await toastBekle(T, new RegExp('güncel · Sürüm ' + (surum + 3)));
      R.kes = true;
      await menuSec(T, 'bGuncel', { yol: 'cekmece' });
      await toastBekle(T, /ulaşılamadı/);
      R.kes = false;
      // 6) banda bakılmadı, telefon 2 dakikadır elde değil: süren intikal bölünmez; iş bitince yeni sürüm kendiliğinden açılır (v250)
      await T.context.clock.install();
      R.tut = new Promise(r => (birak = r));
      R.sunucu = surum + 4;
      R.eski = surum + 3;
      await T.yenile();
      await intikalBaslat(T);
      birak();
      await T.page.waitForSelector('#ysHazir.acik', { timeout: 20000 });
      R.tut = null;
      // kurulu saatte performance.timeOrigin yenilemede değişmez: yenilenme, yazan sürümden anlaşılır
      const ileri = async ms => {
        const istek = surumIstegi(T);
        await T.context.clock.fastForward(ms);
        await istek;
      };
      await ileri(185000);
      await T.page.waitForTimeout(1500);
      dogrula((await T.page.textContent('#surumYazi')) === 'Sürüm ' + (surum + 3), 'süren intikal yeni sürüm için bölünmemeli');
      await intikalDurdur(T);
      await ileri(185000);
      await surumYazi(surum + 4);
      // 7) kapalı pencerenin arkasında kaydedilmemiş güzergah taslağı var: yeni sürüm yine kendiliğinden açılır, taslak yitmez (v269, 140 dzSakla)
      R.sunucu = surum + 5;
      await menuSec(T, 'bDuzenle', { yol: 'cekmece' });
      await T.page.fill('#dzListe .gzr-ad[data-i="1"]', 'Yeni ad');
      await pencereKapat(T);
      await ileri(185000);
      await surumYazi(surum + 5);
      await menuSec(T, 'bDuzenle', { yol: 'cekmece' });
      dogrula((await T.page.inputValue('#dzListe .gzr-ad[data-i="1"]')) === 'Yeni ad', 'kaydedilmemiş taslak yeni sürümde de durmalı');
      await T.page.click('#dzTaslakAt');
      await pencereKapat(T);
      hataYok(T);
    } finally {
      await T.kapat();
    }
  });

  // ───────────── açılış bekçisi ─────────────
  await bolum('bekci', async () => {
    const { html, surum } = sayfaOku();
    const hesapK = hazirHesap(sunucu, kurulum, { profil: KISILER.muhabere }),
      yapisik = t =>
        t.page.evaluate(() => {
          const e = document.getElementById('bekci'),
            r = e.getBoundingClientRect(),
            s = getComputedStyle(e);
          return (
            [r.left, innerWidth - r.right, innerHeight - r.bottom].every(x => Math.abs(x) < 1) && s.borderRadius + s.boxShadow === '0pxnone'
          );
        });
    // 1) ana betik bozuk: 9. sn'de "Uygulama açılamadı"; onarım taze sayfayı indirip önbelleğe yazar ve yeniden açar
    let bozuk = true;
    const T = await telefonAc(tarayici, sunucu, { url, ad: 'K', kurulum, kurulumYolu: 'yerel', hesap: hesapK, ac: false });
    try {
      await T.page.route(
        u => belgeMi(u.href, url),
        route => {
          let t = kanalYamasi(html, sunucu);
          if (bozuk) t = t.replace('const SURUM=' + surum + ';', 'const SURUM=' + surum + ';)');
          return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: t });
        }
      );
      await T.page.goto(url, { waitUntil: 'domcontentloaded' });
      await T.page.waitForFunction(() => /açılamadı/.test((document.getElementById('bekci') || {}).textContent || ''), null, {
        timeout: 20000
      });
      dogrula(!(await T.page.evaluate(() => window.__hazir)), 'bozuk betikle uygulama hazır olmamalı');
      dogrula(await yapisik(T), 'açılış uyarısı yüzmemeli: alt kenara boydan boya yapışıktır');
      await resim(T, 'bekci', 'hata');
      const once = T.hatalar().length; // bozuk betiğin sözdizimi hatası beklenendir
      bozuk = false;
      const t0 = await T.page.evaluate(() => performance.timeOrigin);
      await T.page.click('#bkTemiz');
      await T.page.waitForFunction(o => performance.timeOrigin !== o && window.__hazir === 1 && !document.getElementById('bekci'), t0, {
        timeout: 25000
      });
      dogrula(/[?&]v=/.test(await acilisAdresi(T)), 'onarım ?v= ile yeniden açmalı');
      dogrula((await T.page.evaluate(() => sessionStorage.getItem('it_onarSay'))) === '1', 'onarım sayacı yazılmadı');
      const onb = await T.page.evaluate(async () => {
        const r = await (await caches.open('hisar-app-v1')).match(new URL('index.html', location.href).href);
        return r ? (await r.text()).length : 0;
      });
      dogrula(onb > 100000, 'onarım taze sayfayı önbelleğe yazmadı');
      hataYok(T, once);
    } finally {
      await T.kapat();
    }
    // 2) sayfa yavaş iniyor: "Yükleniyor" der, uygulama inince kendiliğinden kalkar
    const Y = await telefonAc(tarayici, sunucu, { url, ad: 'K2', kurulum, kurulumYolu: 'yerel', hesap: hesapK, ac: false });
    try {
      const t = kanalYamasi(html, sunucu);
      const i = t.indexOf('const SURUM=' + surum + ';'),
        bas = t.lastIndexOf('<script>', i),
        son = t.indexOf('</script>', i);
      const betik = t.slice(bas + '<script>'.length, son);
      await Y.page.route(
        u => belgeMi(u.href, url),
        route =>
          route.fulfill({
            status: 200,
            contentType: 'text/html; charset=utf-8',
            body: t.slice(0, bas) + '<script src="sinama-yavas.js"></script>' + t.slice(son + '</script>'.length)
          })
      );
      await Y.page.route(
        u => u.pathname.endsWith('/sinama-yavas.js'),
        async route => {
          await new Promise(r => setTimeout(r, 11500)); // zayıf bağlantı benzetimi: ana betik 11,5 sn'de iner
          await route.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: betik });
        }
      );
      await Y.page.goto(url, { waitUntil: 'commit' });
      await Y.page.waitForFunction(() => /Yükleniyor/.test((document.getElementById('bekci') || {}).textContent || ''), null, {
        timeout: 15000
      });
      dogrula(await yapisik(Y), '"Yükleniyor" yazısı da alt kenara yapışık olmalı');
      await resim(Y, 'bekci', 'yavas');
      await Y.page.waitForFunction(() => window.__hazir === 1 && !document.getElementById('bekci'), null, { timeout: 25000 });
      hataYok(Y);
    } finally {
      await Y.kapat();
    }
  });

  // ───────────── görünüm: boyutlar, yatay, büyük yazı ─────────────
  await bolum('gorunum', async () => {
    const p = A.page;
    const duzen = () =>
      p.evaluate(() => {
        const W = innerWidth,
          H = innerHeight,
          sorun = [],
          uyari = [];
        const r = s => {
          const e = document.querySelector(s);
          return e && e.getClientRects().length ? e.getBoundingClientRect() : null;
        };
        if (document.documentElement.scrollWidth > W + 1) sorun.push('yatay taşma: ' + document.documentElement.scrollWidth + ' > ' + W);
        const nav = r('#altNav');
        if (!nav || nav.bottom > H + 1 || nav.top < 0) sorun.push('alt sekme çubuğu ekranda değil');
        document.querySelectorAll('#altNav .anB').forEach(b => {
          const k = b.getBoundingClientRect();
          if (k.height < 44 || k.width < 44)
            sorun.push('küçük dokunma hedefi: sekme ' + b.dataset.k + ' ' + Math.round(k.width) + '×' + Math.round(k.height));
        });
        // harita bütün ekranı kaplar (yatayda sağ sütuna dek); alttaki üç parça birbirine bitişiktir
        const pan = r('#panel'),
          cub = r('#hrtCubuk'),
          hr = r('#mapw'),
          yatay = matchMedia('(orientation:landscape) and (max-height:540px)').matches;
        if (hr.top > 0 || hr.bottom < H || hr.left > 0 || (yatay ? Math.abs(hr.right - pan.left) > 1 : hr.right < W))
          sorun.push('harita ekranı kaplamıyor: ' + [hr.left, hr.top, hr.right, hr.bottom].map(Math.round).join(','));
        if (Math.abs(cub.top - pan.bottom) > 1.5 || Math.abs(nav.top - cub.bottom) > 1.5)
          sorun.push('alttaki parçalar ayrı: ' + [pan.bottom, cub.top, cub.bottom, nav.top].map(Math.round).join(','));
        // ses düğmesi üst ve alt parçalara binmez; harita düğmeleri çubuğun içindedir
        const ust_ = r('#ustKap'),
          alt_ = yatay ? H : Math.min(pan.top, cub.top);
        const kure = r('#fAsist');
        if (kure && (kure.top < ust_.bottom - 1 || kure.bottom > alt_ + 1))
          sorun.push('ses düğmesi biniyor: ' + Math.round(kure.top) + '–' + Math.round(kure.bottom));
        for (const s of ['#fKatman', '#fOrtala', '#navHiz']) {
          const k = r(s);
          if (k && (k.top < cub.top - 0.5 || k.bottom > cub.bottom + 0.5)) sorun.push('çubuğun dışında: ' + s);
        }
        const harita = r('#mapw');
        if (!harita || alt_ - ust_.bottom < 160 || harita.width < 240)
          sorun.push('harita alanı çok küçük: ' + (harita ? Math.round(harita.width) + '×' + Math.round(harita.height) : 'yok'));
        const ust = r('.ust');
        if (!ust || ust.top < -1) sorun.push('üst başlık ekranda değil');
        // dokunma hedefi en az 44×44: öğenin ortasından 21 px uzaktaki dört nokta da öğeye düşmeli (görünmez genişletme dâhil)
        const hedef = (s, e) => {
          const k = e.getBoundingClientRect(),
            x = k.left + k.width / 2,
            y = k.top + k.height / 2;
          const kacan = [
            [0, -21],
            [0, 21],
            [-21, 0],
            [21, 0]
          ]
            .map(([a, b]) => document.elementFromPoint(x + a, y + b))
            .filter(n => !n || (n !== e && !e.contains(n)));
          if (kacan.length)
            sorun.push(
              "dokunma hedefi 44 px'ten küçük: " +
                s +
                ' (' +
                Math.round(k.width) +
                '×' +
                Math.round(k.height) +
                '; komşu: ' +
                [...new Set(kacan.map(n => (n ? n.id || n.className.baseVal || n.className || n.tagName : 'yok')))].join(', ') +
                ')'
            );
        };
        for (const s of ['#araAc', '#araHesap', '#anaGuz', '#anaYol', '#anaMenu', '#fKatman', '#fOrtala', '#fAsist', '#havaCip']) {
          const e = document.querySelector(s);
          if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') continue;
          const k = e.getBoundingClientRect();
          if (k.right > W + 1 || k.bottom > H + 1 || k.left < -1) sorun.push('ekrandan taşan: ' + s);
          else hedef(s, e);
        }
        // alttaki düğmelerin yazısı hiçbir genişlikte kesilmez
        document.querySelectorAll('#altNav .anB>span').forEach(sp => {
          if (sp.getClientRects().length && sp.scrollWidth > sp.clientWidth + 1) sorun.push('düğme yazısı kesiliyor: ' + sp.textContent);
        });
        document
          .querySelectorAll('.ana-ust .gosterge-sayi, .panel-gost .gosterge-sayi, .panel-gost .gosterge-ad, .ust-hat .ust-hat-ad, #ckHesAd')
          .forEach(e => {
            if (e.getClientRects().length && e.scrollWidth > e.clientWidth + 1)
              uyari.push('kesilen yazı: ' + (e.id || e.className) + ' “' + e.textContent.trim() + '”');
          });
        return { sorun, uyari };
      });
    const buyukYazi = kat =>
      p.evaluate(kat => {
        const ad = new Set();
        for (const ss of document.styleSheets) {
          let kurallar;
          try {
            kurallar = ss.cssRules;
          } catch (_) {
            continue;
          }
          for (const k of kurallar)
            if (k.selectorText === ':root' && k.style) for (const pr of k.style) if (/^--y\d+$/.test(pr)) ad.add(pr);
        }
        const st = document.documentElement.style;
        for (const pr of ad) {
          st.removeProperty(pr);
          if (kat !== 1)
            st.setProperty(pr, 'calc(' + getComputedStyle(document.documentElement).getPropertyValue(pr).trim() + ' * ' + kat + ')');
        }
        return ad.size;
      }, kat);
    const oturdu = async () => {
      await kare(A); // ölçülen yerler bir sonraki karede yazılır (370)
      await p.waitForFunction(() => !document.getElementById('fAsist').getAnimations().length);
    };
    const denetle = async ad => {
      const d = await duzen();
      for (const u of d.uyari) uyarilar.push(ad + ': ' + u);
      dogrula(!d.sorun.length, ad + ': ' + d.sorun.join(' · '));
    };
    // ana ekran (v261): başlık, kart ve sekiz kutu ekrana sığar, hiçbiri öbürüne binmez, yazıları kesilmez
    const evDenetle = async ad => {
      const L = await p.evaluate(() => {
        const sorun = [],
          r = s => document.querySelector(s).getBoundingClientRect(),
          W = innerWidth,
          H = innerHeight,
          bas = r('#evBas'),
          kart = r('#evAc'),
          sira = r('.ana-sira'),
          pan = r('#panel');
        if (document.documentElement.scrollWidth > W + 1) sorun.push('yatay taşma');
        if (kart.height < 110) sorun.push('kartın haritası ' + Math.round(kart.height) + ' px');
        if (bas.bottom > kart.top) sorun.push('başlık karta biniyor');
        if (Math.abs(kart.bottom - pan.top) > 1.5 || Math.abs(pan.bottom - sira.top) > 1.5)
          sorun.push('kartın parçaları ayrı: ' + [kart.bottom, pan.top, pan.bottom, sira.top].map(Math.round));
        const kure = r('#fAsist');
        if (kure.width && (kure.top < kart.top || kure.bottom > kart.bottom || kure.right > kart.right))
          sorun.push('ses düğmesi haritanın dışında');
        for (const e of document.querySelectorAll('.ana-dort > button, #anaYol, #anaGuz, #araAc, #araHesap')) {
          if (!e.offsetParent) continue;
          const k = e.getBoundingClientRect(),
            y = e.querySelector('span, b');
          if (k.left < 0 || k.right > W || k.top < 0 || k.bottom > H) sorun.push('ekrandan taşan: ' + (e.id || e.dataset.is));
          if (k.width < 44 || k.height < 44) sorun.push('küçük dokunma hedefi: ' + (e.id || e.dataset.is));
          if (e.closest('.ana-dort') && y.scrollWidth > y.clientWidth + 1) sorun.push('kesilen yazı: ' + y.textContent);
          if (e.closest('.ana-dort') && k.top < sira.bottom - 1) sorun.push('kutu üstündeki satıra biniyor: ' + y.textContent);
        }
        return sorun;
      });
      dogrula(!L.length, ad + ': ' + L.join(' · '));
    };
    for (const [w, h, ad] of [
      [390, 844, 'olagan'],
      [360, 640, 'olagan'],
      [844, 390, 'yatay']
    ]) {
      await p.setViewportSize({ width: w, height: h });
      await anaEkran(A);
      if (w !== 844) {
        await p.waitForFunction(() => document.body.classList.contains('ev'));
        await oturdu();
        await sabitDuzen(A, w + '×' + h + ' ana ekran');
        await evDenetle(w + '×' + h + ' ana ekran');
        await resim(A, 'ana', 'ev-' + ad);
        await buyukYazi(1.3);
        await oturdu();
        await evDenetle(w + '×' + h + ' ana ekran, büyük yazı');
        await resim(A, 'ana', 'ev-buyukyazi');
        await buyukYazi(1);
        await haritaAc(A);
      }
      await p.waitForFunction(() => getComputedStyle(document.getElementById('cekmece')).visibility === 'hidden');
      await oturdu();
      await denetle(w + '×' + h);
      await sabitDuzen(A, w + '×' + h + ' harita');
      await resim(A, 'ana', ad);
      await cekmeceAc(A);
      const kusur = await p.evaluate(() => {
        const c = document.getElementById('cekmece').getBoundingClientRect();
        const k = [...document.querySelectorAll('#ovMenu .satir')]
          .filter(b => b.getClientRects().length && !b.closest('details:not([open])'))
          .filter(b => {
            const r = b.getBoundingClientRect(),
              a = b.querySelector('.satir-ad');
            return r.height < 44 || r.width < 44 || a.scrollWidth > a.clientWidth + 1 || r.right > innerWidth + 1;
          })
          .map(b => b.id);
        if (c.left > 0 || c.top > 0 || c.right < innerWidth || c.bottom < innerHeight - 1)
          k.push('sayfanın yeri ' + [c.left, c.top, c.right, c.bottom].map(Math.round).join(','));
        return k;
      });
      dogrula(!kusur.length, w + '×' + h + ' "Tümü": ' + kusur.join(','));
      await resim(A, 'menu', ad);
      await cekmeceKapat(A);
      if (w !== 844) {
        dogrula((await buyukYazi(1.3)) >= 5, 'yazı boyu değişkenleri bulunamadı');
        await oturdu();
        await denetle(w + '×' + h + ' büyük yazı');
        await resim(A, 'ana', 'buyukyazi');
        await cekmeceAc(A);
        await resim(A, 'menu', 'buyukyazi');
        await cekmeceKapat(A);
        await buyukYazi(1);
      }
    }
    await p.setViewportSize({ width: 390, height: 844 });
    hataYok(A);
  });
  // ───────────── büyük ekran: dizüstü, televizyon, yatay tablet (v277) ─────────────
  /* Telefon düzeni büyük ekrana yayılıyor, izlerken haritaya 120 px kalıyordu. Parçalar solda sabit bir sütundadır, kalan yerin tamamı haritadır
     (css/96); boşta bütün güzergah görünür, iş bitince harita yine ona döner (562) */
  await bolum('genis', async () => {
    const G = await telefonAc(tarayici, sunucu, {
      url,
      ad: 'G',
      kurulum,
      kurulumYolu: 'yerel',
      hesap: hesapA,
      depo: { it_kucuk: null },
      baglam: { viewport: { width: 1366, height: 650 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false }
    });
    const p = G.page,
      sinif = k => p.evaluate(k => document.body.classList.contains(k), k),
      butun = () => p.evaluate(() => evRota()), // harita bütün güzergahı gösteriyor
      // parçalar yukarıdan aşağı sütunu, harita kalan yerin tamamını doldurur
      duzen = async (ad, parca) => {
        await kare(G);
        await bekle(
          async () => {
            const L = await p.evaluate(parca => {
              const r = s => document.querySelector(s).getBoundingClientRect(),
                m = r('#mapw'),
                P = parca.map(r),
                L = [],
                esit = (a, b) => Math.abs(a - b) < 1.6;
              if (m.left < 379 || m.left > 441 || !esit(m.right, innerWidth) || !esit(m.top, 0) || !esit(m.bottom, innerHeight))
                L.push('harita ' + [m.left, m.top, m.right, m.bottom].map(Math.round));
              P.forEach((k, i) => {
                if (
                  !esit(k.left, 0) ||
                  !esit(k.right, m.left) ||
                  !esit(k.top, i ? P[i - 1].bottom : 0) ||
                  (i === P.length - 1 && !esit(k.bottom, innerHeight))
                )
                  L.push(parca[i] + ' ' + [k.left, k.top, k.right, k.bottom].map(Math.round));
              });
              if (document.documentElement.scrollWidth > innerWidth) L.push('yatay taşma');
              const s = document.querySelector('#fAsist');
              if (s.offsetParent) {
                const k = s.getBoundingClientRect();
                if (k.left < m.left || k.right > m.right || k.bottom > m.bottom) L.push('ses düğmesi haritanın dışında');
              }
              return L;
            }, parca);
            return !L.length || ((duzen.son = L.join(' · ')), false);
          },
          { zamanAsimi: 4000, aciklama: 'büyük ekran, ' + ad + ': sütun ve harita yan yana durmalı' }
        ).catch(e => {
          throw new Error(e.message + ' — ' + duzen.son);
        });
      },
      SUTUN = ['#ustKap', '#panel', '#hrtCubuk', '#altNav'],
      // güzergahın iki ucunun adı haritanın içinde
      uclar = ad =>
        bekle(
          () =>
            p.evaluate(() => {
              const m = document.querySelector('#mapw').getBoundingClientRect(),
                L = [...document.querySelectorAll('.leaflet-marker-icon')].filter(e => /^Y[ÇB]N/.test(e.textContent.trim()));
              return (
                L.length > 1 &&
                L.every(e => {
                  const k = e.getBoundingClientRect();
                  return k.left >= m.left && k.right <= m.right && k.top >= m.top && k.bottom <= m.bottom;
                })
              );
            }),
          { zamanAsimi: 8000, aciklama: ad + ': güzergahın iki ucu haritada görünmeli' }
        ),
      pencere = id =>
        p.evaluate(id => {
          const k = document.querySelector('#' + id + ' > .sheet').getBoundingClientRect();
          return [k.left, k.top, k.right, k.bottom].map(Math.round);
        }, id),
      haritaya = () => p.mouse.click(900, 320);
    try {
      await p.waitForFunction(() => window.__hazir === 1);
      await p.waitForFunction(() => document.body.classList.contains('evh') && /km · /.test(document.getElementById('agAlt').textContent));
      // boşta: selam, hep açık ayrıntılar (telefonda kapalı açılır), bütün güzergah
      dogrula(!(await sinif('ev')) && !(await sinif('evk')), 'alçak pencerede ana ekran ve büyük kutular olmamalı');
      dogrula(
        await p.evaluate(() => document.getElementById('evAd').textContent.trim() && document.getElementById('evSelam').offsetHeight > 0),
        'sütunun başında selam ve ad olmalı'
      );
      dogrula((await p.locator('#panel .nk').count()) === kurulum.cfg.p.length, 'ayrıntılarda güzergahın noktaları yazmalı');
      dogrula(!(await p.isVisible('#tutamak')), 'ayrıntılar hep açıktır: "Ayrıntı" düğmesi olmamalı');
      await duzen('boşta', SUTUN);
      await sabitDuzen(G, 'büyük ekran, boşta');
      await uclar('açılış');
      dogrula(await butun(), 'boşta bütün güzergah durmalı');
      const sutun = await p.evaluate(() => Math.round(document.querySelector('#mapw').getBoundingClientRect().left));
      await resim(G, 'genis', 'bosta');

      // pencere sütunda açılır, harita görünür kalır; bildirim pencerenin başlığının altında, haritaya tıklayınca kapanır
      await p.click('#bNot');
      await p.waitForSelector('#ovNot.open');
      dogrula((await pencere('ovNot')).join() === [0, 0, sutun, 650].join(), 'Bilgi notu sütunda açılmalı: ' + (await pencere('ovNot')));
      const t = await p.evaluate(() => {
        toast('Deneme');
        const k = document.querySelector('.toast').getBoundingClientRect(),
          b = document.querySelector('#ovNot .p-bas').getBoundingClientRect();
        return [k.left, k.top - b.bottom, k.right].map(Math.round).join();
      });
      dogrula(t === [0, 0, sutun].join(), 'bildirim pencerenin eninde, başlığın altında olmalı: ' + t);
      await resim(G, 'genis', 'not');
      await haritaya();
      await kapanmasini(G, 'ovNot');
      await p.click('#anaMenu');
      await p.waitForSelector('#cekmece.acik');
      dogrula(
        (await p.evaluate(() => Math.round(document.getElementById('cekmece').getBoundingClientRect().right))) === sutun,
        '"Tümü" sütunda açılmalı'
      );
      await haritaya();
      await p.waitForSelector('#cekmece:not(.acik)', { state: 'attached' });
      dogrula(await butun(), 'pencereler kapanınca harita bütün güzergahta kalmalı');

      // yer türleri tekerlekle yana kayar
      const c = await p.evaluate(() => {
        const k = [...document.querySelectorAll('#panel .cipler')].find(x => x.offsetParent && x.scrollWidth > x.clientWidth);
        k.id = k.id || 'denemeCipler';
        const r = k.getBoundingClientRect();
        return { id: k.id, x: r.left + 40, y: r.top + r.height / 2 };
      });
      await p.mouse.move(c.x, c.y);
      await p.mouse.wheel(0, 120);
      await p.waitForFunction(id => document.getElementById(id).scrollLeft > 0, c.id);

      // yol tarifi: duraklar ve özet sütunda, yolun iki ucu haritada; kapanınca yine bütün güzergah
      await p.evaluate(() => ytAc({ ad: 'Karataş', ll: [39.9, 33.5] }));
      await p.waitForSelector('#ytGit, #ytOzet .dugme');
      await duzen('yol tarifi', ['#ytUst', '#ytAlt']);
      await resim(G, 'genis', 'yoltarifi');
      await p.evaluate(() => ytKapat());
      await p.waitForFunction(() => document.body.classList.contains('evh'));
      await uclar('yol tarifi kapanınca');

      // haritayı kaydıran serbest gezer; güzergah satırı bütününü geri getirir, geri tuşuna görünmez bir adım eklemez
      await p.mouse.move(900, 320);
      await p.mouse.down();
      await p.mouse.move(700, 420, { steps: 6 });
      await p.mouse.up();
      await bekle(async () => !(await butun()), { aciklama: 'kaydırınca harita serbest kalmalı' });
      const hk = await p.evaluate(() => (history.state && history.state.hk) || 0);
      await p.click('#anaGuz');
      await bekle(butun, { aciklama: 'güzergah satırı bütün güzergahı göstermeli' });
      await uclar('güzergah satırı');
      dogrula((await p.evaluate(() => (history.state && history.state.hk) || 0)) === hk, 'güzergah satırı geri tuşuna katman eklememeli');

      // yolda ve bitince
      await intikalBaslat(G);
      await p.waitForFunction(() => document.body.classList.contains('hareket'));
      dogrula(!(await butun()), 'yolda harita araca yaklaşmalı');
      await duzen('yolda', SUTUN);
      await sabitDuzen(G, 'büyük ekran, yolda');
      await resim(G, 'genis', 'yolda');
      await intikalDurdur(G);
      await bekle(butun, { aciklama: 'intikal durunca harita bütün güzergaha dönmeli' });
      await duzen('durunca', SUTUN);

      // haritadan yer seçerken harita bütün ekranda
      await menuSec(G, 'bDuzenle');
      await p.waitForSelector('#ovGuz.open, .ov.open');
      await p.evaluate(() => [...document.querySelectorAll('.ov.open button')].find(b => /Haritadan seç/.test(b.textContent)).click());
      await p.waitForFunction(
        () => document.body.classList.contains('haritaSec') && document.querySelector('#mapw').getBoundingClientRect().left < 1
      );
      await p.evaluate(() =>
        [...document.querySelectorAll('button')].find(b => b.offsetParent && /^Bitir$/.test(b.textContent.trim())).click()
      );
      await p.waitForFunction(() => !document.body.classList.contains('haritaSec'));
      await p.keyboard.press('Escape');
      await p.waitForFunction(() => !document.querySelector('.ov.open'));

      // yazdırırken sayfa kâğıdın ölçüsüne döner: düzen değişmez
      await p.emulateMedia({ media: 'print' });
      await p.evaluate(() => evYaz()); // zamanlayıcı o sırada da çalışabilir
      await kare(G);
      dogrula((await sinif('evh')) && !(await sinif('ev')), 'yazdırırken telefon düzenine geçmemeli');
      await p.emulateMedia({ media: 'screen' });

      // yüksek pencere: telefonun ana ekranındaki büyük düğme ve sekiz iş
      await p.setViewportSize({ width: 1440, height: 950 });
      await p.waitForFunction(() => document.body.classList.contains('evk'));
      await duzen('yüksek pencere', SUTUN);
      await sabitDuzen(G, 'büyük ekran, yüksek pencere');
      dogrula((await p.locator('.ana-dort > .ana-is:visible').count()) === 8, 'sekiz iş görünmeli');
      await resim(G, 'genis', 'yuksek');

      // pencere telefon boyuna inip büyüyünce her düzen kendi hâline döner
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForFunction(
        () => document.body.classList.contains('ev') && document.querySelector('#mapw').getBoundingClientRect().left < 1
      );
      await sabitDuzen(G, 'küçülen pencere');
      await p.setViewportSize({ width: 1366, height: 650 });
      await p.waitForFunction(() => document.body.classList.contains('evh') && !document.body.classList.contains('evk'));
      await duzen('yeniden büyüyen pencere', SUTUN);
      await uclar('yeniden büyüyen pencere');
      hataYok(G);
    } finally {
      await G.kapat();
    }
    // giriş yapılmadan büyük ekranda da harita ve güzergah görünmez
    const H = await telefonAc(tarayici, sunucu, {
      url,
      ad: 'H',
      kurulum,
      kurulumYolu: 'yerel',
      baglam: { viewport: { width: 1366, height: 650 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false }
    });
    try {
      await H.page.waitForSelector('#ovHesap.open');
      const k = await H.page.evaluate(() => {
        const r = document.querySelector('#ovHesap > .sheet').getBoundingClientRect(),
          f = document.getElementById('hsAd').getBoundingClientRect();
        return [r.left, r.right, r.height, f.width].map(Math.round);
      });
      dogrula(k[0] === 0 && k[1] === 1366 && k[2] === 650 && k[3] <= 400, 'giriş sayfası bütün ekranı kaplamalı, formu dar olmalı: ' + k);
      await resim(H, 'genis', 'giris');
      hataYok(H);
    } finally {
      await H.kapat();
    }
  });
  // ───────────── iPhone'un kısa açtığı ekran ─────────────
  /* Ana ekrana eklenmiş uygulamada iOS sayfayı durum çubuğu kadar (59 px) kısa açıp sonra büyütüyor: sabit (fixed) öğeler tam ekrana, sayfaya
     bağlı (absolute) olanlar kısa ekrana göre diziliyordu. v253-v259'da kullanıcının telefonunda her açılışta yaprak ikiye bölünüyor, arasından
     harita görünüyor, ses düğmesi sürüş bandına biniyordu. Burada sayfa 59 px kısa tutulur; ana ekran bundan etkilenmemelidir */
  await bolum('iphone', async () => {
    const p = A.page;
    await p.setViewportSize({ width: 393, height: 852 });
    await anaEkran(A);
    await p.waitForFunction(() => document.body.classList.contains('ev'));
    const stil = await p.addStyleTag({
      content: ':root{--ga-ust:59px;--ga-alt:34px}body{position:relative;height:calc(100% - 59px)!important}'
    });
    const bak = async ad => {
      await sabitDuzen(A, 'iPhone, ' + ad);
      const d = await p.evaluate(() => {
        const r = i => document.getElementById(i).getBoundingClientRect();
        return {
          ara: yaprakAra()[0],
          kok: innerHeight - r('app').bottom,
          alt: innerHeight - r('altNav').bottom,
          harita: innerHeight - r('mapw').bottom // #map yolda gidiş yönüne döner
        };
      });
      dogrula(!d.ara && !d.kok && !d.alt && !d.harita, 'iPhone, ' + ad + ': yaprak bölünüyor ya da ekran dolmuyor ' + JSON.stringify(d));
      await resim(A, 'iphone', ad.replace(' ', '-'));
    };
    const boy = async kucuk => {
      if ((await p.evaluate(() => document.body.classList.contains('panel-kucuk'))) !== kucuk) await dokun(A, '#tutamak');
      await p.waitForFunction(k => document.body.classList.contains('panel-kucuk') === k, kucuk);
    };
    /* Parmakla çekince bütün ekran oynamaz (v264). Safari esnemeyi kökün kuralından okur, gövdedekini saymaz: iPhone'da neresinden çekilse menüler
       parmakla birlikte kayıyordu. Eski iPhone'da ve kök ekrandan uzun kaldığında (açılışta üst şerit kadar) çekmeyi touch-action durdurur: sayfa
       burada bilerek uzatılır */
    const cek = async (ad, seciciler) => {
      const uzat = await p.addStyleTag({ content: 'body::after{content:"";display:block;height:150vh}' });
      dogrula(await p.evaluate(() => (scrollTo(0, 40), scrollY === 40 && (scrollTo(0, 0), true))), 'deneme: sayfa uzatılamadı');
      await p.evaluate(() => {
        window.__oynayan = 0;
        window.__oynadi = () => (window.__oynayan = Math.max(window.__oynayan, Math.round(scrollY + visualViewport.offsetTop)));
        addEventListener('scroll', window.__oynadi);
      });
      for (const s of seciciler) {
        const [x, y] = await orta(A, s);
        await dokunSurukle(A, [x, y], [x, Math.max(4, y - 110)]);
        const k = await p.evaluate(() => window.__oynayan);
        dogrula(!k, 'iPhone, ' + ad + ': ' + s + ' parmakla çekilince bütün ekran ' + k + ' px oynadı');
      }
      await p.evaluate(() => removeEventListener('scroll', window.__oynadi));
      await uzat.evaluate(e => e.remove());
    };
    const kok = await p.evaluate(() => {
      const c = getComputedStyle(document.documentElement);
      return [c.overscrollBehaviorX, c.overscrollBehaviorY, c.touchAction].join(' ');
    });
    dogrula(kok === 'none none none', 'sayfanın kökü esnememeli (00-temel.css): ' + kok);
    // basılı tutunca telefon çubuktaki yazıyı seçip üstüne kendi menüsünü açmaz (31)
    const secilen = await p.evaluate(() =>
      ['#evAd', '#ybKm', '#ybTarif', '#navEta', '#navHiz', '#map', '#sarjE', '#ytNav', '.p-baslik'].filter(x => {
        const e = document.querySelector(x),
          c = e && getComputedStyle(e);
        return c && (c.webkitUserSelect || c.userSelect) !== 'none'; // WebKit yalnız ön ekli adını bilir
      })
    );
    dogrula(!secilen.length, 'basılı tutunca yazısı seçilen: ' + secilen);
    await bak('ana ekran');
    await cek('ana ekran', ['#evBas', '#evAc', '.ana-dort']);
    // "Tümü"nün altında ekranın alt payı bir kez bırakılır: iki kez sayılıyor, 34 px boş dururken son satır kesiliyordu
    await cekmeceAc(A);
    const dip = await p.evaluate(() => {
      const e = document.querySelector('.cekmece-alt');
      return innerHeight - e.getBoundingClientRect().bottom + parseFloat(getComputedStyle(e).paddingBottom);
    });
    await resim(A, 'iphone', 'tumu');
    dogrula(dip >= 34 && dip < 45, '"Tümü"nün altında boş kalan: ' + dip + ' px');
    await cekmeceKapat(A);
    await gecmisBekle(A, 0);
    await haritaAc(A);
    await boy(true);
    await bak('boşta');
    await cek('harita', ['#araCubuk', '.ana-dort']);
    await boy(false);
    await bak('boşta açık');
    await intikalBaslat(A, { panelKucuk: true });
    await p.waitForFunction(() => document.body.classList.contains('hareket'));
    await bak('yolda');
    await boy(false);
    await bak('yolda açık');
    await intikalDurdur(A);
    await stil.evaluate(s => s.remove());
    await p.setViewportSize({ width: 390, height: 844 });
    hataYok(A);
  });

  // ───────────── iPhone'da ekranın kenarı ─────────────
  /* iPhone, ekranın kenarından başlayan kaydırmayı geri ya da ileri sayar, bütün ekranı parmakla birlikte kaydırır; dokunuş orada önlenir (005 kenarTut) */
  await bolum('kenar', async () => {
    const T = await telefonAc(tarayici, sunucu, {
      url,
      ad: 'KN',
      kurulum,
      kurulumYolu: 'yerel',
      hesap: hazirHesap(sunucu, kurulum, { profil: { ...KISILER.muhabere, adi: 'Selim' } }),
      baglam: { viewport: { width: 393, height: 852 }, userAgent: IPHONE_UA },
      bagimsiz: true
    });
    const p = T.page;
    try {
      await p.evaluate(() => {
        window.__kn = { onlenen: [], tik: [] };
        addEventListener('touchstart', e => window.__kn.onlenen.push(e.defaultPrevented), { passive: true });
        addEventListener('click', e => window.__kn.tik.push((e.target.closest('button') || e.target).id || e.target.className), true);
      });
      const sifirla = () => p.evaluate(() => void (window.__kn = { onlenen: [], tik: [] }));
      const kn = () => p.evaluate(() => window.__kn);
      const cek = async (x1, x2, y, onlenir, ne) => {
        await p.waitForTimeout(350);
        await sifirla();
        await dokunSurukle(T, [x1, y], [x2, y]);
        const k = await kn();
        dogrula(k.onlenen.length === 1 && k.onlenen[0] === onlenir, ne + ': dokunuş ' + (onlenir ? 'önlenmeliydi' : 'önlenmemeliydi'));
        dogrula(!onlenir || !k.tik.length, ne + ': çekiş tıklama sayıldı ' + k.tik);
      };
      const degdir = async (x, y) => {
        await p.waitForTimeout(350);
        await sifirla();
        await p.touchscreen.tap(x, y);
      };
      const kutu = secici => p.locator(secici).boundingBox();

      // ana ekran: kutunun kenarına dokunmak onu yine bir kez açar, kenardan çekmek hiçbir şey yapmaz
      const ev = await kutu('#evAc');
      await cek(389, 200, ev.y + ev.height / 2, true, 'ana ekranda sağ kenardan');
      const k = await kutu('#anaMenu');
      dogrula(k.x + k.width > 390, 'deneme: "Tümü" sağ kenarda olmalı ' + JSON.stringify(k));
      await degdir(k.x + k.width - 6, k.y + k.height / 2);
      await p.waitForSelector('#cekmece.acik');
      dogrula((await kn()).tik.join() === 'anaMenu', 'kenardaki kutuya dokunmak bir kez sayılmalı ' + (await kn()).tik);
      // pencerede kenardan geri dönüş telefonundur
      await cek(4, 60, 500, false, 'pencerede');
      await cekmeceKapat(T);

      // harita: kenardan çekince harita parmakla kayar, kıpırdamayan dokunuş haritaya ulaşır
      await haritaAc(T);
      const bati = () => p.evaluate(() => poiAlan().b.getWest());
      const [, y] = await orta(T, '#mapw');
      for (const [x1, x2, ne] of [
        [4, 170, 'haritada sol kenardan'],
        [389, 210, 'haritada sağ kenardan'],
        [120, 260, 'haritada ortadan']
      ]) {
        const once = await bati();
        await cek(x1, x2, y, x1 < 28 || x1 > 365, ne);
        await bekle(async () => ((await bati()) - once) * (x1 - x2) > 0, { aciklama: ne + ': harita parmakla kaymadı' });
      }
      await degdir(8, y);
      await p.waitForFunction(() => window.__kn.tik.length === 1);
      // üstündeki katman yeni kapandıysa aynı yere yinelenen dokunuş burada da sayılmaz (005 DOKUN)
      await p.evaluate(() => katDegisti(false));
      await p.touchscreen.tap(8, y);
      await p.waitForTimeout(100);
      dogrula((await kn()).tik.length === 1, 'katman kapanınca kenara yinelenen dokunuş haritaya geçti');

      // ses düğmesi sağ kenarda durur: kenarından tutulunca da yalnız düğme gider, dokununca bir kez açılır
      const s = await kutu('#fAsist');
      await cek(s.x + s.width - 5, 120, s.y + s.height / 2, true, 'ses düğmesi');
      await bekle(async () => (await kutu('#fAsist')).x < 100, { aciklama: 'ses düğmesi parmakla gitmedi' });
      await p.waitForTimeout(400);
      const s2 = await kutu('#fAsist');
      await degdir(s2.x + 5, s2.y + s2.height / 2);
      await p.waitForSelector('#asPanel.open');
      dogrula((await kn()).tik.filter(x => x === 'fAsist').length === 1, 'ses düğmesine kenarından dokunmak bir kez sayılmalı');
      hataYok(T);
    } finally {
      await T.kapat();
    }
  });

  // ───────────── ekran klavyesi ─────────────
  /* Yazı yazmak (005 EKRAN, KLV). Benzetim: klavye açılınca görünen alan kısalır, alan klavyenin altında kaldıysa telefon bütün sayfayı yukarı iter.
     Ana ekrana eklenen iPhone uygulamasında innerHeight de kısalabilir (kucuk); klavye kapanınca ekran üst şerit kadar (59 px) kısa kalır, kökün boyu
     değişince düzelir. inat: telefon sayfayı geri vermez. Android'de Chrome görünen alanı scrollTo ile değil öğeyi göstererek geri verir (gerçek
     motorda denendi). Ekran 852, klavye 336 px */
  const klavyeli = async (ad, adi, android) => {
    const Y = await telefonAc(tarayici, sunucu, {
      url,
      ad,
      kurulum,
      kurulumYolu: 'yerel',
      hesap: hazirHesap(sunucu, kurulum, { profil: { ...KISILER.muhabere, adi } }),
      baglam: { viewport: { width: 393, height: 852 }, ...(android ? {} : { userAgent: IPHONE_UA }) },
      bagimsiz: !android,
      ac: false
    });
    const p = Y.page;
    await Y.context.addInitScript(android => {
      const S = (window.__klv = { px: 0, itme: 0, eksik: 0, kucuk: !android, inat: false, geri: 0, olcum: 0 }),
        vv = window.visualViewport,
        koy = (n, ad, get) => Object.defineProperty(n, ad, { configurable: true, get }),
        haber = () => {
          for (const n of [window, vv])
            for (const ad of ['resize', 'scroll']) if (n !== window || ad === 'scroll' || S.kucuk || !S.px) n.dispatchEvent(new Event(ad));
        },
        yerine = olur => {
          S.geri++;
          if (!olur || S.inat || !S.itme) return;
          S.itme = 0;
          setTimeout(haber, 16);
        };
      koy(screen, 'height', () => 852);
      koy(window, 'innerHeight', () => 852 - S.eksik - (S.kucuk ? S.px : 0));
      koy(window, 'scrollY', () => (android ? 0 : S.itme));
      koy(vv, 'height', () => 852 - S.eksik - S.px);
      koy(vv, 'offsetTop', () => S.itme);
      window.scrollTo = () => yerine(!android);
      const goster = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (o) {
        return android && this.id === 'app' ? yerine(true) : goster.call(this, o);
      };
      // klavye 250 ms'de açılır; sayfa onunla birlikte itilir
      S.ac = px => {
        const r = document.activeElement.getBoundingClientRect(),
          it = Math.max(0, Math.min(px, Math.round(r.bottom + 24 - (852 - px))));
        let k = 0;
        S.px = px;
        (function it_() {
          S.itme = Math.round((it * ++k) / 8);
          haber();
          if (k < 8) setTimeout(it_, 30);
        })();
        return it;
      };
      S.kapat = () => {
        S.px = 0;
        S.eksik = android ? 0 : 59;
        haber();
      };
      new MutationObserver(L => {
        const kok = document.documentElement;
        if (kok.classList.contains('kisa-ekran') || !L.some(m => m.target === kok && /kisa-ekran/.test(m.oldValue || ''))) return;
        S.olcum++;
        if (!S.eksik) return;
        S.eksik = 0;
        haber();
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    }, android);
    await Y.git('');
    if (!android) await p.addStyleTag({ content: ':root{--ga-ust:59px;--ga-alt:34px}html:not(.kisa-ekran){height:100vh}' });
    const durum = secici =>
      p.evaluate(sec => {
        const S = window.__klv,
          ov = [...document.querySelectorAll('.ov.open')].pop(),
          r = e => e.getBoundingClientRect(),
          b = ov && r(ov.querySelector('.p-bas, .kon-bas, .sheet')),
          a = sec && document.querySelector(sec);
        return {
          itme: S.itme,
          eksik: S.eksik,
          geri: S.geri,
          olcum: S.olcum,
          kisa: document.documentElement.classList.contains('kisa-ekran'),
          klavye: document.documentElement.style.getPropertyValue('--klavye'),
          bas: b && Math.round(b.top),
          son: ov && Math.round(r(ov.querySelector('.sheet')).bottom),
          alan: a && [Math.round(r(a).top), Math.round(r(a).bottom)],
          odak: document.activeElement.id
        };
      }, secici);
    const bekleDurum = async (secici, uygun, ne) => {
      let d;
      await bekle(async () => uygun((d = await durum(secici))), { zamanAsimi: 4000, aralik: 60, aciklama: ne }).catch(() => {
        throw new Error('klavye: ' + ne + ' ' + JSON.stringify(d));
      });
      return d;
    };
    const klavyeAc = () => p.evaluate(() => window.__klv.ac(336));
    // klavye kapanır; iPhone'da ekran 59 px kısa kalır, uygulama telefona yeniden ölçtürür. Her şey eski yerine döner
    const klavyeKapat = async (ne, birak = true) => {
      await p.evaluate(b => {
        if (b) document.activeElement.blur();
        window.__klv.kapat();
      }, birak);
      await bekleDurum(
        null,
        d => !d.klavye && !d.itme && !d.eksik && !d.kisa && d.son === 852,
        ne + ': klavye kapandı, ekran yerine dönmedi'
      );
    };
    // alan altta (mesaj yazma): telefon sayfayı iter, sayfa yerine döner; başlık görünür, yazma alanı klavyenin hemen üstündedir
    const mesajYaz = async ne => {
      await mesajSohbetAc(Y, '');
      await dokun(Y, '#msjGir');
      await p.waitForFunction(() => document.activeElement.id === 'msjGir');
      dogrula((await klavyeAc()) > 200, 'deneme: alttaki alan için sayfa itilmeliydi');
      const m = await bekleDurum(
        '#msjGir',
        d => d.klavye === '336px' && !d.itme && d.bas === 0 && d.son === 516,
        ne + ', mesaj: sayfa yukarıda kaldı'
      );
      dogrula(m.alan[1] <= 516 && m.alan[1] > 516 - 24, ne + ', mesaj: yazma alanı klavyenin hemen üstünde olmalı ' + JSON.stringify(m));
    };
    return { Y, p, durum, bekleDurum, klavyeAc, klavyeKapat, mesajYaz };
  };
  await bolum('klavye', async () => {
    const { Y, p, durum, bekleDurum, klavyeAc, klavyeKapat, mesajYaz } = await klavyeli('Y', 'Kemal', false);
    try {
      for (const kucuk of [true, false]) {
        const ne = kucuk ? 'ekranı küçülten iPhone' : 'ekranı küçültmeyen iPhone';
        await p.evaluate(k => (window.__klv.kucuk = k), kucuk);

        // a) alan üstte: sayfa itilmez, pencere klavyenin üstünde biter; 2,5 saniyeden uzun yazınca da ekran kısalmaz
        await anaEkran(Y);
        await dokun(Y, '#araAc');
        await p.waitForSelector('#ovAra.open');
        await p.waitForFunction(() => document.activeElement.id === 'mAra');
        dogrula((await klavyeAc()) === 0, 'deneme: üstteki alan için sayfa itilmemeliydi');
        await bekleDurum(
          '#mAra',
          d => d.klavye === '336px' && d.son === 516 && d.bas === 0,
          ne + ', arama: pencere klavyenin üstünde bitmeli'
        );
        await p.waitForTimeout(2900);
        const uzun = await durum('#mAra');
        dogrula(!uzun.kisa && uzun.son === 516, ne + ', arama: uzun yazınca ekran kısaldı ' + JSON.stringify(uzun));
        if (kucuk) await resim(Y, 'klavye', 'arama');
        await klavyeKapat(ne + ', arama');
        await pencereKapat(Y, 'ovAra');

        // b) alan altta
        await mesajYaz(ne);
        if (kucuk) await resim(Y, 'klavye', 'mesaj');
        await klavyeKapat(ne + ', mesaj');
        await pencereKapat(Y, 'ovMsj');

        // c) alan uzun listenin içinde (bilgi notu, olay özeti): sayfa dönünce yazılan yer ekranda aynı yerde kalır
        await dokun(Y, '#bNot');
        await p.waitForSelector('#ovNot.open');
        await dokun(Y, '#notSkOlay');
        await dokun(Y, '#nyOzet');
        await p.waitForFunction(() => document.activeElement.id === 'nyOzet');
        const once = await durum('#nyOzet'),
          it = await klavyeAc();
        dogrula(it > 40, 'deneme: listedeki alan için sayfa itilmeliydi ' + JSON.stringify(once));
        const n = await bekleDurum('#nyOzet', d => d.klavye === '336px' && !d.itme && d.bas === 0, ne + ', not: sayfa yukarıda kaldı');
        dogrula(
          Math.abs(n.alan[0] - (once.alan[0] - it)) <= 2,
          ne + ', not: yazılan yer ekranda oynadı ' + JSON.stringify([once.alan, it, n.alan])
        );
        if (kucuk) await resim(Y, 'klavye', 'not');
        await klavyeKapat(ne + ', not');
        await pencereKapat(Y, 'ovNot');
      }

      // d) sayfayı geri vermeyen telefon: en çok üç kez denenir, sayfa telefonun koyduğu yerde kalır, yazılan alan görünür; sonraki alanda denenmez
      await p.evaluate(() => (window.__klv.inat = true));
      await mesajSohbetAc(Y, '');
      await dokun(Y, '#msjGir');
      await p.evaluate(() => (window.__klv.geri = 0));
      const itilen = await klavyeAc();
      await bekleDurum('#msjGir', d => d.geri > 0, 'inat eden telefon: hiç denenmedi');
      await p.waitForTimeout(1200);
      const k1 = await durum('#msjGir');
      dogrula(k1.geri <= 3 && k1.itme === itilen, 'inat eden telefon: ' + JSON.stringify(k1));
      dogrula(k1.alan[1] - k1.itme <= 516 && k1.alan[0] - k1.itme > 0, 'inat eden telefonda yazılan alan görünmüyor ' + JSON.stringify(k1));
      await p.evaluate(() => {
        window.__klv.inat = false;
        document.activeElement.blur();
        window.__klv.kapat();
      });
      await bekleDurum(null, d => !d.klavye && !d.itme && !d.eksik, 'inat eden telefon: klavye kapanınca sayfa dönmeli');
      // ölçüm (985 yazi): klavye kapanınca 59 px eksik, 2 sn sonra tam; bu telefon itilen sayfayı geri vermedi
      let olcum;
      await bekle(async () => /^\[59,0,(\d+),\1,\[852,516,852\]\]$/.test((olcum = JSON.stringify(await Y.depoOku('it_yaziEkran')))), {
        zamanAsimi: 5000,
        aciklama: 'yazış ölçümü'
      }).catch(() => {
        throw new Error('klavye: yazış ölçümü ' + olcum);
      });
      hataYok(Y);
    } finally {
      await Y.kapat();
    }
  });
  await bolum('klavye-android', async () => {
    const { Y, klavyeKapat, mesajYaz } = await klavyeli('YA', 'Cemal', true);
    try {
      await mesajYaz('Android');
      await resim(Y, 'klavye', 'android');
      await klavyeKapat('Android, geri tuşuyla', false); // alan odakta kalır
      hataYok(Y);
    } finally {
      await Y.kapat();
    }
  });
} finally {
  const engel = sunucu.istekBul(k => k.engellendi);
  if (engel.length)
    sonuclar.push({
      ad: 'dış istek',
      durum: 'KALDI',
      hata: new Error('taklit edilmeyen dış istek: ' + engel.map(k => k.ad + k.yol).join(' '))
    });
  if (sunucu.uyarilar.length)
    sonuclar.push({ ad: 'sahte sunucu', durum: 'KALDI', hata: new Error('uyarı: ' + sunucu.uyarilar.join(' | ')) });
  await A.kapat();
  await tarayici.close();
  await dunya.kapat();
}
for (const u of uyarilar) console.log('UYARI  ' + u);
const kalan = sonuclar.filter(s => s.durum !== 'GEÇTİ');
for (const s of kalan) console.error('\n' + s.ad + ':', s.hata);
console.log('\n' + (sonuclar.length - kalan.length) + '/' + sonuclar.length + ' bölüm geçti · ekran görüntüleri: ' + EKRAN);
process.exit(kalan.length ? 1 : 0);
