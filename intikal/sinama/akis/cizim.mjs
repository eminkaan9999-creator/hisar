#!/usr/bin/env node
// Çizim haritanın (MapLibre; telefonların hemen hepsinde) sınaması: kendi parçaları gelmezken çizim bırakılmaz ve gelince sayfa yenilenmeden
// dolar; yakınlaşıp uzaklaşırken harita ekranın tamamını örter (v226-v255'te her seferinde yana kayıp kararıyordu); telefon çizim belleğini geri
// alınca harita yeniden kurulur; uydu görüntüsü gelmeyince alttaki kendi haritamız görünür; "Yola çık" haritayı uzaklaştırmaz; normal modda dış
// kaynağa yalnız yurt dışına bakılırken gidilir; yolumuz varken haritanın kendi akaryakıt, hastane yazıları çizilmez.
//
//   node derle.mjs && node sinama/akis/cizim.mjs [--kapi=8841]      ekranlar sinama/akis/cikti/cizim/ altına
// Çıkış kodu: 0 geçti · 1 doğrulama tutmadı ya da beklenmeyen hata.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  kurulumUret,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  intikalBaslat,
  intikalDurdur,
  haritaAc,
  bekle,
  dogrula,
  istekOzeti,
  ORNEK_NOKTALAR,
  KISILER
} from '../dunya.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
const EKRAN = arg('ekran') || path.join(path.dirname(fileURLToPath(import.meta.url)), 'cikti', 'cizim');
const bas = Date.now();
const yaz = (...a) => console.log('[' + ((Date.now() - bas) / 1000).toFixed(1).padStart(5) + ' sn]', ...a);
const uyu = ms => new Promise(r => setTimeout(r, ms));
async function adim(ad, f) {
  const t = Date.now();
  yaz('▶ ' + ad);
  await f();
  yaz('  tamam (' + ((Date.now() - t) / 1000).toFixed(1) + ' sn)');
}
const ekran = (T, ad, durum) => T.ekranGoruntusu(path.join(EKRAN, ad + '-' + durum + '.png'));
/** Görünen harita: çizim (vektör) mi, ekranda karo var mı. */
const harita = T =>
  T.page.evaluate(() => ({
    vk: document.getElementById('mapw').classList.contains('vk'),
    tuval: !!document.querySelector('#gl canvas'),
    karo: [...document.querySelectorAll('#map .leaflet-tile-pane img')].filter(i => i.complete && i.naturalWidth > 0).length
  }));

const kurulum = kurulumUret();
const dunya = await dunyaKur({ kurulum, uygulama: { port: +(arg('kapi') || 8841) } });
const { sunucu } = dunya;
const tarayici = await tarayiciAc({ proxy: { server: 'http://127.0.0.1:8829', bypass: '127.0.0.1,localhost' } });
const telefonlar = [];
const hesap = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
let kod = 0;
async function telefon(ad, sec = {}) {
  const T = await telefonAc(tarayici, sunucu, { url: dunya.url, ad, kurulum, kurulumYolu: 'yerel', hesap, vektorHarita: true, ...sec });
  telefonlar.push(T);
  return T;
}

try {
  // ─────────── çizim harita: çekim kesilince bırakılmaz, yakınlaşırken kaymaz, yurt dışında dolu gelir (v256) ───────────
  const cizimDepo = a => ({ it_vkGeri: 1, it_vkGoc: 1, it_altlik: a, it_gunduz: a, it_altlikElle: Date.now(), it_cizim: 1 });
  /** Haritanın (panelin üstünde kalan) orta bölümündeki renk sayısı: boş harita tek renktir. */
  const renkler = async T => {
    const y = await T.page.evaluate(() => {
        const r = document.getElementById('mapw').getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom].map(Math.round);
      }),
      im = await T.page.screenshot({
        clip: { x: y[0] + 60, y: y[1] + 130, width: y[2] - y[0] - 130, height: 150 }
      });
    return T.page.evaluate(async b64 => {
      const im = new Image();
      im.src = 'data:image/png;base64,' + b64;
      await im.decode();
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 48;
      const g = c.getContext('2d');
      g.drawImage(im, 0, 0, 64, 48);
      const d = g.getImageData(0, 0, 64, 48).data,
        R = new Set();
      for (let i = 0; i < d.length; i += 4) R.add((d[i] >> 1) + ',' + (d[i + 1] >> 1) + ',' + (d[i + 2] >> 1));
      return R.size;
    }, im.toString('base64'));
  };
  const cizimMi = (h, ne) => dogrula(h.vk && h.tuval && !h.karo, ne + ': çizim harita bırakıldı ' + JSON.stringify(h));

  await adim('çizim harita, kendi parçaları 15 sn gelmiyor: çizim bırakılmaz, gelince sayfa yenilenmeden dolar', async () => {
    let kes = true;
    const V = await telefon('kesik', { ac: false, depo: cizimDepo('harita') });
    let istek = 0;
    await V.context.route(/\/harita-tr\/(dem\/)?\d+\/\d+\/\d+\.(pbf|webp)/, r => {
      istek++;
      return kes ? r.abort() : r.fallback();
    });
    await V.git('');
    await uyu(15000);
    cizimMi(await harita(V), 'parçalar gelmezken');
    const bos = await renkler(V),
      once = istek;
    kes = false;
    const dolu = await bekle(async () => (await renkler(V)) > bos + 15 && renkler(V), {
      zamanAsimi: 30000,
      aciklama: 'parçalar gelince harita dolmadı (önce ' + bos + ' renk)'
    });
    yaz('  boşken ' + bos + ' renk, ' + once + ' istek; dolunca ' + dolu + ' renk');
    dogrula(once < 400, 'gelmeyen parçalar durmadan istendi: ' + once);
    await ekran(V, 'ana', 'cizim-geri-geldi');

    // yakınlaşıp uzaklaşırken çizim harita her karede haritanın tamamını örter; tuval CSS ile kaydırılmaz
    const olc = await V.page.evaluate(async () => {
      const t = document.querySelector('#gl canvas'),
        m = document.getElementById('mapw').getBoundingClientRect(),
        K = [];
      let sur = true;
      const bak = () => {
        const r = t.getBoundingClientRect(),
          c = getComputedStyle(t);
        K.push(
          [r.left <= m.left + 1, r.top <= m.top + 1, r.right >= m.right - 1, r.bottom >= m.bottom - 1, c.transform === 'none'].every(
            Boolean
          )
        );
        if (sur) requestAnimationFrame(bak);
      };
      requestAnimationFrame(bak);
      for (const s of ['in', 'in', 'out', 'out', 'out']) {
        document.querySelector('.leaflet-control-zoom-' + s).click();
        await new Promise(z => setTimeout(z, 420));
      }
      sur = false;
      return { n: K.length, kotu: K.filter(x => !x).length };
    });
    dogrula(olc.n > 5 && !olc.kotu, 'yakınlaşırken çizim harita ekranı örtmüyor: ' + JSON.stringify(olc));

    // telefon çizim belleğini geri alınca harita yeniden kurulur (v255'te bellek geri verilse de uygulama kapatılana dek boş kalıyordu)
    await uyu(1500);
    const tam = await renkler(V);
    const git = () =>
      V.page.evaluate(() => {
        const g = document.querySelector('#gl canvas').getContext('webgl2');
        window.__bellek = g.getExtension('WEBGL_lose_context');
        window.__bellek.loseContext();
      });
    const gel = () => V.page.evaluate(() => window.__bellek.restoreContext());
    const gor = v =>
      V.page.evaluate(v => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => !v });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'visible' : 'hidden') });
        document.dispatchEvent(new Event('visibilitychange'));
      }, v);
    const doldu = async ne => {
      const t = Date.now();
      await bekle(async () => (await renkler(V)) > bos + 15, { zamanAsimi: 15000, aralik: 300, aciklama: ne + ': harita boş kaldı' });
      cizimMi(await harita(V), ne);
      yaz('  ' + ne + ': ' + ((Date.now() - t) / 1000).toFixed(1) + ' sn sonra dolu');
    };
    await git();
    await uyu(400);
    dogrula((await renkler(V)) < bos + 15, 'deneme kurulamadı: bellek gidince harita boşalmalıydı (' + tam + ' renk)');
    await gel();
    await doldu('bellek gidip geri geldi');
    // güzergahın tuvali de silinmiş olabilir: öne gelince yeniden çizilir
    const cizgi = sil =>
      V.page.evaluate(sil => {
        let n = 0;
        for (const c of document.querySelectorAll('#map .leaflet-overlay-pane canvas')) {
          if (sil) c.width = c.width + 0;
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
        }
        return n;
      }, sil);
    const cizgiOnce = await cizgi(false);
    await gor(false);
    await git();
    dogrula(cizgiOnce > 200 && !(await cizgi(true)), 'deneme kurulamadı: güzergahın tuvali silinemedi (' + cizgiOnce + ')');
    await uyu(300);
    await gel();
    await uyu(300);
    await gor(true);
    await doldu('arkadayken gidip geri geldi');
    dogrula((await cizgi(false)) > cizgiOnce / 2, 'öne gelince güzergah çizgisi geri gelmedi');
    await gor(false);
    await git();
    await uyu(300);
    // öne gelince telefon belleği hemen vermiyor: ilk deneme tutmaz, çizim haritadan vazgeçilmez
    await V.page.evaluate(() => {
      const M = HTMLCanvasElement.prototype,
        f = M.getContext;
      M.getContext = function (t, ...a) {
        return /webgl/.test(t) ? null : f.call(this, t, ...a);
      };
      setTimeout(() => (M.getContext = f), 2500);
    });
    await gor(true);
    await doldu('arkadayken gitti, geç geri geldi');
    await V.kapat();
  });

  await adim('uydu, görüntü hiç gelmiyor: altta kendi haritamız görünür, karo haritaya geçilmez', async () => {
    const V = await telefon('uydu', { depo: cizimDepo('uydu'), dis: { karo: 'kes' } });
    const n = await bekle(async () => (await renkler(V)) > 25 && renkler(V), {
      zamanAsimi: 30000,
      aciklama: 'uydu görüntüsü yokken harita boş kaldı'
    });
    await uyu(4000);
    cizimMi(await harita(V), 'uydu görüntüsü yokken');
    yaz('  ' + n + ' renk');
    await ekran(V, 'ana', 'uydu-goruntusuz');
    await V.kapat();
  });

  await adim('normal modda yurt dışı (KKTC): dış çizim harita; Türkiye içinde dış kaynağa hiç istek yok', async () => {
    const dis = () => sunucu.istekler.filter(k => /openfreemap/.test(k.ad || '')).length;
    let once = dis();
    const I = await telefon('ic', { depo: cizimDepo('harita') });
    await uyu(5000);
    dogrula(dis() === once, 'Türkiye içinde dış haritaya istek gitti: ' + (dis() - once));
    await I.kapat();
    once = dis();
    const atf = T => T.page.evaluate(() => document.querySelector('#map .leaflet-control-attribution').textContent);
    const kktc = { konum: [35.19, 33.36], depo: { ...cizimDepo('harita'), it_ycn: { k: 'sec', p: ORNEK_NOKTALAR[0].slice(4, 6) } } };
    // ana ekranın kartında güzergah durur (Türkiye içi): yurt dışı haritası, harita açılıp kendi yerine gidince gelir
    const yerime = async T => {
      await haritaAc(T);
      await T.page.click('#fOrtala');
    };
    const D = await telefon('kktc', { ...kktc, dis: { vektor: 'bos' } });
    await yerime(D);
    await bekle(async () => /OpenFreeMap/.test(await atf(D)) && dis() > once, {
      zamanAsimi: 20000,
      aciklama: 'yurt dışında dış harita açılmadı'
    });
    cizimMi(await harita(D), 'yurt dışında');
    await ekran(D, 'ana', 'yurt-disi');
    await D.kapat();
    once = dis();
    const E = await telefon('kktc-yok', { ...kktc, dis: { vektor: '504' } });
    await yerime(E);
    await bekle(() => dis() > once, { zamanAsimi: 20000, aciklama: 'dış harita hiç denenmedi' });
    await bekle(async () => !/OpenFreeMap/.test(await atf(E)), {
      zamanAsimi: 20000,
      aciklama: 'dış harita yanıt vermeyince kendi haritamıza dönülmedi'
    });
    cizimMi(await harita(E), 'dış harita yanıt vermezken');
    await E.kapat();
  });

  await adim('"Yola çık": harita bütün güzergaha uzaklaşmadan sürüş görünümüne geçer', async () => {
    // telefon ilk noktada duruyor, harita yakın; basınca bütün güzergahı sığdıran görünüme gidilmez (v255'te gidip geri uçuyordu)
    const Y = await telefon('yolacik', { konum: ORNEK_NOKTALAR[0].slice(4, 6), depo: { ...cizimDepo('harita'), it_kucuk: null } });
    await uyu(4000);
    const z = await Y.page.evaluate(() => {
      const M = L.Map.prototype;
      window.__zoom = [];
      for (const ad of ['fitBounds', 'flyToBounds']) {
        const f = M[ad];
        M[ad] = function (...a) {
          window.__zoom.push(ad);
          return f.apply(this, a);
        };
      }
      return document.body.className;
    });
    // haritanın kendi yer yazıları: önce akaryakıt, hastane … katmanları, sonra lokanta, dükkân … katmanları
    await Y.page.evaluate(() => {
      const M = maplibregl.Map.prototype,
        f = M.jumpTo;
      M.jumpTo = function (...a) {
        window.__cizim = this;
        return f.apply(this, a);
      };
    });
    const yazilar = () =>
      Y.page.evaluate(() => {
        const m = window.__cizim;
        // stildeki bütün yer yazısı katmanları (13. ve 14. kademenin parçaları ayrı katmandadır)
        return (m ? m.getStyle().layers : [])
          .filter(l => l['source-layer'] === 'poi')
          .map(l =>
            (l.layout || {}).visibility === 'none'
              ? 'gizli'
              : /\["!",\["in",\["get","class"\],\["literal",\["fuel","hospital"/.test(JSON.stringify(l.filter))
                ? 'süzülü'
                : 'hepsi'
          )
          .join();
      });
    await intikalBaslat(Y);
    await uyu(3000);
    const g = await Y.page.evaluate(() => window.__zoom);
    dogrula(!g.length, '"Yola çık" haritayı bütün güzergaha uzaklaştırdı: ' + g.join(', ') + ' (' + z + ')');
    await ekran(Y, 'ana', 'yola-cik');
    // araç yürürken harita yürür; yazılar o sırada kalkar
    const n = ORNEK_NOKTALAR[0].slice(4, 6);
    let i = 0;
    await bekle(
      async () => {
        await Y.konumAyarla(n[0], n[1] - ++i * 0.0003, { hiz: 20, yon: 270, dogruluk: 6 });
        return (await yazilar()) === 'süzülü,süzülü,gizli,gizli';
      },
      { zamanAsimi: 25000, aciklama: 'giderken haritanın kendi akaryakıt, lokanta yazıları kalkmadı' }
    ).catch(async e => {
      throw new Error(e.message + ' (' + (await yazilar()) + ')');
    });
    await intikalDurdur(Y);
    await haritaAc(Y);
    await bekle(
      async () => {
        await Y.page.evaluate(() => haritaGez());
        await Y.page.mouse.move(180, 330);
        await Y.page.mouse.wheel(0, i++ % 2 ? 60 : -60);
        return (await yazilar()) === 'süzülü,süzülü,hepsi,hepsi';
      },
      { zamanAsimi: 25000, aciklama: 'durunca yalnız akaryakıt, hastane … gizli kalmalıydı' }
    ).catch(async e => {
      throw new Error(e.message + ' (' + (await yazilar()) + ')');
    });
    await Y.kapat();
  });

  // ───── son denetimler ─────
  for (const T of telefonlar) {
    const h = T.hatalar().filter(x => !/Failed to load resource|ERR_FAILED|504/.test(x));
    dogrula(h.length === 0, T.ad + ' sayfa/konsol hatası: ' + h.join(' | '));
  }
  dogrula(sunucu.uyarilar.length === 0, 'sahte sunucu uyarıları: ' + sunucu.uyarilar.join(' | '));
  const engel = sunucu.istekBul(k => k.engellendi);
  dogrula(engel.length === 0, 'taklit edilmeyen dış istek: ' + engel.map(istekOzeti).slice(0, 8).join(' | '));
  yaz('GEÇTİ');
} catch (e) {
  kod = 1;
  console.error('BAŞARISIZ:', (e && e.stack) || e);
  for (const T of telefonlar) {
    try {
      await T.ekranGoruntusu(path.join(EKRAN, 'HATA-' + T.ad + '.png'));
    } catch (_) {}
    if (T.hatalar().length) console.error(T.ad + ' hataları:', T.hatalar().slice(0, 12).join('\n  '));
  }
  console.error('son istekler:\n  ' + sunucu.istekler.slice(-12).map(istekOzeti).join('\n  '));
} finally {
  await tarayici.close();
  await dunya.kapat();
}
process.exit(kod);
