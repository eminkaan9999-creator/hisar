// sinama/akis/cati.mjs — çatı alanının kalıcı sınaması (ana ekran, çekmece, sekmeler, pencere ve geri yığını, onay, bildirim,
// kurulum, sürüm güncelleme, açılış bekçisi, görünüm). Koş: node sinama/akis/cati.mjs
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
  menuSayfaAc,
  dokunSurukle
} from '../dunya.mjs';
import { orta, sayfaOku, kanalYamasi, belgeMi } from './cati-yardimci.mjs';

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
const A = await telefonAc(tarayici, sunucu, { url, ad: 'A', kurulum, kurulumYolu: 'yerel', hesap: hesapA, ac: false });
const vjA = surumIstegi(A);
vjA.catch(() => {}); // bölüm seçilmezse beklenmez
await A.git('');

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

  // ───────────── çekmece (menü) ─────────────
  await bolum('menu', async () => {
    const p = A.page;
    await anaEkran(A);
    await p.click(SECICI.altSekme('menu'));
    await p.waitForSelector(SECICI.cekmece);
    dogrula((await p.getAttribute(SECICI.altSekme('menu'), 'aria-expanded')) === 'true', 'Menü düğmesi aria-expanded=true olmalı');
    dogrula(await acikMi(A, '#cekPerde.acik'), 'perde açılmadı');
    // v242: dört ana düğme sekme değil; çekmece açıkken hiçbiri işaretli değildir
    dogrula((await etkinSekme(A)) === '', 'çekmece açıkken ana düğme işaretlenmemeli: ' + (await etkinSekme(A)));
    // v246: menü tek ekrana sığan kutulardır; satırlar kutuların sayfalarındadır (ayrıntı: kapilar.mjs)
    const kutular = await p.evaluate(() =>
      [...document.querySelectorAll('#menuKutu .menu-kutu')].filter(b => b.getClientRects().length).map(b => b.querySelector('.satir-ad').textContent)
    );
    dogrula(
      kutular.join() === 'Yeni intikal,Konvoy,Harita,Konumum,Yolda bildir,Sesli asistan,Kişiler,Formlar,Raporlar,Ayarlar',
      'menü kutuları: ' + kutular.join()
    );
    dogrula(!(await p.evaluate(() => document.getElementById('menuGelismis').open)), 'Gelişmiş kapalı başlamalı');
    const ad = await p.textContent('#ckHesAd');
    dogrula(/Kemal/.test(ad) && /AYDIN/.test(ad), 'hesap satırında ad yok: ' + ad);
    dogrula((await p.textContent('#ckHesRol')).trim() === 'Kurucu', 'hesap satırında rol yanlış');
    await resim(A, 'menu', 'acik');
    // kutular ve her sayfadaki satırlar: adı var, en az 44 px, gerçek düğme
    const kusurlu = secici =>
      p.evaluate(
        s =>
          [...document.querySelectorAll(s)]
            .filter(b => b.getClientRects().length && !b.closest('details:not([open])'))
            .filter(b => !b.querySelector('.satir-ad').textContent.trim() || b.getBoundingClientRect().height < 44 || b.type !== 'button')
            .map(b => b.id || b.dataset.sayfa),
        secici
      );
    const kusur = await kusurlu('#menuKutu .menu-kutu');
    for (const sayfa of ['yol', 'konvoy', 'harita', 'konum', 'kisi', 'form', 'rapor', 'ayar']) {
      await menuSayfaAc(A, sayfa);
      kusur.push(...(await kusurlu('.menu-grup.acik .satir')));
      if (sayfa === 'kisi') dogrula(await p.locator('#bYon').isVisible(), "kurucu Yönetim'i görmeli");
    }
    dogrula(!kusur.length, 'adı boş, 44 px\'ten alçak ya da type="button" olmayan öğe: ' + kusur.join(','));
    await p.click('#mGeri');
    await p.click('#mAraB');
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
    await p.waitForFunction(() => document.getElementById('menuGelismis').open && document.getElementById('simOn').getClientRects().length > 0);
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
    // kapatma yolları: ✕ (odak menü sekmesine döner), perde, Esc, sola kaydırma
    await p.locator('#mKapat').focus();
    await cekmeceKapat(A);
    dogrula(
      (await p.evaluate(() => document.activeElement && document.activeElement.dataset.k)) === 'menu',
      'kapatınca odak menü sekmesine dönmeli'
    );
    // telefonda menü tam ekrandır; perde yatay ekranda görünür
    const g = p.viewportSize();
    await p.setViewportSize({ width: 844, height: 390 });
    await cekmeceAc(A);
    await p.locator('#cekPerde').click({ position: { x: 844 - 12, y: 195 } });
    await p.waitForFunction(() => !document.querySelector('#cekmece.acik'));
    await p.setViewportSize(g);
    await cekmeceAc(A);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('#cekmece.acik'));
    await cekmeceAc(A);
    // uzun sayfada (alçak ekranda Harita) dikey çekiş listeyi kaydırır, menü açık kalır, satır açılmaz
    await p.setViewportSize({ width: 390, height: 520 });
    await menuSayfaAc(A, 'harita');
    const liste = await p.locator('#ovMenu').boundingBox();
    const lx = Math.round(liste.x + liste.width / 2);
    await dokunSurukle(A, [lx, Math.round(liste.y + liste.height - 60)], [lx + 6, Math.round(liste.y + 80)], { sure: 300 });
    await p.waitForFunction(() => document.getElementById('ovMenu').scrollTop > 0);
    dogrula(await acikMi(A, SECICI.cekmece), 'dikey çekiş çekmeceyi kapatmamalı');
    dogrula(!(await A.acikPencereler()).length, 'dikey çekiş bir satırı açmamalı');
    // sola çekiş listedeki bir satırın üstünde başlar: önceden tarayıcı bu çekişi alıyordu, çekmece kapanmıyordu
    const x = Math.round(g.width * 0.6);
    const y = await p.evaluate(() => {
      const L = document.getElementById('ovMenu').getBoundingClientRect();
      // kapalı bölümdeki satırın da kutusu ölçülebilir (Chromium): yalnız açık bölümlerdeki satırlar
      const s = [...document.querySelectorAll('#ovMenu .satir')]
        .filter(e => e.getClientRects().length && !e.closest('details:not([open])'))
        .map(e => e.getBoundingClientRect())
        .find(r => r.height && r.top >= L.top && r.bottom <= L.bottom);
      return s ? Math.round(s.top + s.height / 2) : -1;
    });
    const bas = y > 0 && (await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest('#ovMenu .satir'), [x, y]));
    dogrula(bas, 'sola çekiş bir menü satırının üstünde başlamalı');
    await dokunSurukle(A, [x, y], [20, y], { sure: 160 });
    await p.waitForFunction(() => !document.querySelector('#cekmece.acik'));
    await p.setViewportSize(g);
    dogrula((await etkinSekme(A)) === '', 'çekmece kapanınca ana düğme işaretlenmemeli: ' + (await etkinSekme(A)));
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

  // ───────────── ana ekranın dört büyük düğmesi (v242) ─────────────
  await bolum('sekmeler', async () => {
    const p = A.page;
    await anaEkran(A);
    const adlar = await p.evaluate(() => [...document.querySelectorAll('#altNav .anB')].map(b => [b.dataset.k, b.querySelector('span').textContent.trim()]));
    dogrula(
      JSON.stringify(adlar.map(x => x[0])) === '["yol","izle","not","msj"]' &&
        ['Yola çık', 'İzlemeyi bırak', 'Durdur'].includes(adlar[0][1]) &&
        adlar.slice(1).map(x => x[1]).join(',') === 'Konvoyu izle,Bilgi notu,Mesajlar',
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
    // başlıktaki Menü düğmesi çekmeceyi açar
    await p.click(SECICI.altSekme('menu'));
    await p.waitForSelector(SECICI.cekmece);
    await cekmeceKapat(A);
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
    // katman ekranda görünür görünmez sayfa yenilenirse yenilenen sayfa tabana döner, uygulamadan çıkmaz
    // (önceden kayıt bir sonraki görevde yazılıyordu; yenilemeyle yarışınca geri sarma boş sayfaya düşüyordu)
    for (let i = 0; i < 3; i++) {
      await p.locator(SECICI.altSekme('menu')).tap();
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

  await bolum('bildirim', async () => {
    const p = A.page;
    await p.evaluate(() => toast('Sınama bildirimi'));
    await toastBekle(A, /^Sınama bildirimi$/);
    dogrula(await acikMi(A, '#toast.acik'), 'bildirim görünür değil');
    dogrula((await p.getAttribute('#toast', 'role')) === 'status', 'bildirim ekran okuyucuya duyurulmalı (role=status)');
    await p.waitForFunction(() => !document.getElementById('toast').classList.contains('acik'), null, { timeout: 10000 });
  });

  // ───────────── ana ekran: panel, göstergeler, yön ─────────────
  await bolum('panel', async () => {
    const p = A.page;
    await anaEkran(A);
    const govde = s => p.waitForFunction(s => document.body.classList.contains(s), s);
    const govdeDegil = s => p.waitForFunction(s => !document.body.classList.contains(s), s);
    await p.locator('#tutamak').tap();
    await govde('panel-kucuk');
    dogrula((await A.depoOku('it_kucuk')) === 1, 'küçük boy kaydedilmedi');
    dogrula((await p.getAttribute('#tutamak', 'aria-expanded')) === 'false', 'tutamak aria-expanded=false olmalı');
    await resim(A, 'ana', 'panel-kucuk');
    await p.locator('#durum').tap(); // küçükken durum satırına dokunmak açar
    await govdeDegil('panel-kucuk');
    dogrula((await A.depoOku('it_kucuk')) === 0, 'olağan boy kaydedilmedi');
    // panel yeni boyuna kayarak oturur (≤260 ms): tutamağın yeri kayma bitince ölçülür
    await p.waitForFunction(() => !document.getElementById('panel').classList.contains('panel-gec'));
    let [x, y] = await orta(A, '#tutamak');
    await dokunSurukle(A, [x, y], [x, y - 170]);
    await govde('panel-buyuk');
    await p.waitForFunction(() => !document.getElementById('panel').classList.contains('panel-gec'));
    await resim(A, 'ana', 'panel-buyuk');
    [x, y] = await orta(A, '#tutamak');
    await dokunSurukle(A, [x, y], [x, y + 170]);
    await govdeDegil('panel-buyuk');
    dogrula(!(await p.evaluate(() => document.body.classList.contains('panel-kucuk'))), 'büyükten aşağı çekmek bir adım (olağan) inmeli');
    await p.waitForFunction(() => !document.getElementById('panel').classList.contains('panel-gec'));
    [x, y] = await orta(A, '#tutamak');
    await dokunSurukle(A, [x, y], [x, y + 170]);
    await govde('panel-kucuk');
    // sürüklemeden sonraki 400 ms içindeki tıklama bilerek yutulur (fareyle sürükleyince bırakışta gelen tıklama paneli geri açmasın);
    // insan parmağını kaldırıp yeniden dokunana dek bu süre geçer
    await p.waitForTimeout(450);
    await p.locator('#tutamak').tap();
    await govdeDegil('panel-kucuk');
    hataYok(A);
  });

  await bolum('gostergeler', async () => {
    const p = A.page;
    await anaEkran(A);
    const id = await p.evaluate(() =>
      ['navHiz', 'navEta', 'gpsSerit', 'navFab'].find(i => {
        const e = document.getElementById(i);
        return e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
      })
    );
    dogrula(id, 'taşınabilir gösterge görünmüyor');
    const [x, y] = await orta(A, '#' + id),
      m = await p.locator('#mapw').boundingBox();
    await dokunSurukle(A, [x, y], [m.x + m.width / 2, m.y + m.height / 2], { basili: 520, sure: 300 });
    await p.waitForFunction(i => document.getElementById(i).classList.contains('ana-tasindi'), id);
    const w = await A.depoOku('it_wPos');
    dogrula(w && w.v === 2 && Array.isArray(w[id]), 'gösterge yeri kaydedilmedi: ' + JSON.stringify(w));
    await resim(A, 'ana', 'gosterge-tasindi');
    await A.yenile();
    await p.waitForFunction(i => document.getElementById(i).classList.contains('ana-tasindi'), id);
    await menuSec(A, 'bWSifirla', { yol: 'cekmece' });
    await p.waitForFunction(i => !document.getElementById(i).classList.contains('ana-tasindi'), id);
    await toastBekle(A, /varsayılan/);
    hataYok(A);
  });

  // v242: Gidiş / Dönüş başlıktan menüye taşındı (Menü → İntikal → Gidiş / Dönüş); satır yönü değiştirir, etiketi yönü gösterir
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
      hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.nisanci }),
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
      dogrula(/[?&]v=/.test(T.page.url()), 'yenileme ?v= ile olmalı');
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
      await T.page.locator('#hBirlik').tap();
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
      await T.page.locator('#hBirlik').tap();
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
      hataYok(T);
    } finally {
      await T.kapat();
    }
  });

  // ───────────── açılış bekçisi ─────────────
  await bolum('bekci', async () => {
    const { html, surum } = sayfaOku();
    const hesapK = hazirHesap(sunucu, kurulum, { profil: KISILER.muhabere });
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
      await resim(T, 'bekci', 'hata');
      const once = T.hatalar().length; // bozuk betiğin sözdizimi hatası beklenendir
      bozuk = false;
      const t0 = await T.page.evaluate(() => performance.timeOrigin);
      await T.page.click('#bkTemiz');
      await T.page.waitForFunction(o => performance.timeOrigin !== o && window.__hazir === 1 && !document.getElementById('bekci'), t0, {
        timeout: 25000
      });
      dogrula(/[?&]v=/.test(T.page.url()), 'onarım ?v= ile yeniden açmalı');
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
        // panel açıkken harita ile panelin arasında boşluk ya da üst üste binme olmamalı (yatay düzende panel yanda)
        const pan = r('#panel'),
          hr = r('#mapw');
        // panel haritanın altına köşe yarıçapı kadar (--kose-3) biner; arada boşluk kalmamalı
        const bin = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kose-3')) || 0;
        if (pan && hr && !matchMedia('(orientation:landscape) and (max-height:540px)').matches && Math.abs(pan.top - (hr.bottom - bin)) > 1)
          sorun.push('harita ile panel arası: ' + Math.round(pan.top - hr.bottom) + ' px (beklenen -' + bin + ')');
        const harita = r('#mapw');
        if (!harita || harita.height < 120 || harita.width < 120)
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
        for (const s of ['#bStart', '#bIzle', '#yG', '#yD', '#tutamak', '#fKatman', '#fOrtala', '#fBildir']) {
          const e = document.querySelector(s);
          if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') continue;
          const k = e.getBoundingClientRect();
          if (k.right > W + 1 || k.bottom > H + 1 || k.left < -1) sorun.push('ekrandan taşan: ' + s);
          else hedef(s, e);
        }
        // eylem düğmelerinin yazısı hiçbir genişlikte kesilmez; sığmazsa sözcük sınırında iki satıra iner
        document.querySelectorAll('.panel-eylem>.dugme>span').forEach(sp => {
          if (!sp.getClientRects().length) return;
          if (sp.scrollWidth > sp.clientWidth + 1) sorun.push('düğme yazısı kesiliyor: ' + sp.parentNode.id);
          const t = sp.firstChild;
          if (!t || t.nodeType !== 3) return;
          let i = 0;
          for (const s of t.data.split(' ')) {
            const r = document.createRange();
            r.setStart(t, i);
            r.setEnd(t, i + s.length);
            i += s.length + 1;
            if (new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 1)
              sorun.push('düğme yazısı sözcük ortasından bölünüyor: ' + sp.parentNode.id + ' “' + s + '”');
          }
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
    const denetle = async ad => {
      const d = await duzen();
      for (const u of d.uyari) uyarilar.push(ad + ': ' + u);
      dogrula(!d.sorun.length, ad + ': ' + d.sorun.join(' · '));
    };
    for (const [w, h, ad] of [
      [390, 844, 'olagan'],
      [360, 640, 'olagan'],
      [844, 390, 'yatay']
    ]) {
      await p.setViewportSize({ width: w, height: h });
      await anaEkran(A);
      await p.waitForFunction(
        () =>
          !document.getElementById('panel').classList.contains('panel-gec') &&
          getComputedStyle(document.getElementById('cekmece')).visibility === 'hidden'
      );
      await denetle(w + '×' + h);
      await resim(A, 'ana', ad);
      await cekmeceAc(A);
      const kusur = await p.evaluate(() => {
        const c = document.getElementById('cekmece').getBoundingClientRect();
        const k = [...document.querySelectorAll('#ovMenu .satir, #ovMenu .menu-kutu')]
          .filter(b => b.getClientRects().length && b.getBoundingClientRect().height < 44)
          .map(b => b.id || b.dataset.sayfa);
        const m = document.getElementById('ovMenu');
        if (m.scrollHeight > m.clientHeight + 1) k.push('kutular sığmıyor ' + m.scrollHeight + ' > ' + m.clientHeight);
        if (c.right > innerWidth + 1 || c.width < 240) k.push('çekmece genişliği ' + Math.round(c.width));
        return k;
      });
      dogrula(!kusur.length, w + '×' + h + ' çekmece: ' + kusur.join(','));
      await resim(A, 'menu', ad);
      await cekmeceKapat(A);
      if (w !== 844) {
        dogrula((await buyukYazi(1.3)) >= 5, 'yazı boyu değişkenleri bulunamadı');
        await p.waitForFunction(() => !document.getElementById('panel').classList.contains('panel-gec'));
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
