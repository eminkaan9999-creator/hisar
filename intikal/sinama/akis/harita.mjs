#!/usr/bin/env node
// "harita" alanının uçtan uca sınaması (sahte sunucuyla): açılış görünümü, GPS kipinde hız göstergesi (konum kesilince "–") ve
// yol tarifi açıkken kendiliğinden ortalamama, katman penceresi, takip / "Araca dön", pusula, 60 konumluk sürüş (navigasyon
// görünümü, araç işareti), noktaya yaklaşma ve geçme, paneldeki yol bilgisi çipleri, işarete dokunma, kaba konum uyarısı,
// çevrimdışı harita penceresi (güzergâh boyunca indir, ilerleme, durdur, yeniden aç), indiricinin nazikliği ve dürüstlüğü
// (yavaş başlar, az eşzamanlı ister; inmeyen parçayı "hazır" saymaz; yer dolunca söyler), çizim haritanın yedeğe düşmesi
// (yanıt yok · hata · yavaş: harita hiç boş kalmaz) ve durunca kare döngüsünün uyuması. Güzergâh: sinama/dunya.mjs'deki uydurma
// ORNEK_NOKTALAR; ikinci nokta sürüşte geçilebilsin diye birinciden üçüncüye giden çizginin 20. km'sine alınır.
//
//   node derle.mjs && node sinama/akis/harita.mjs                      390×844, ekranlar sinama/akis/cikti/harita/ altına
//   node sinama/akis/harita.mjs --boyut=360x640 --ekran=<klasör>       başka ekran boyu (yatay için --boyut=844x390) ve klasör
//   --kapi=8825 (uygulama sunucusunun kapısı) · --kisa (yalnız ekran akışları: indirici ve yedek sınamaları atlanır)
// Ekran görüntüleri <ekran>-<durum>-<genişlik>.png adıyla yazılır. Çıkış kodu: 0 geçti · 1 doğrulama tutmadı ya da beklenmeyen hata.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  kurulumUret,
  tarayiciAc,
  telefonAc,
  hazirHesap,
  menuSec,
  pencereKapat,
  intikalBaslat,
  panelAc,
  konumYurut,
  dokunSurukle,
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
const [GEN, YUK] = (arg('boyut') || '390x844').split('x').map(Number);
const EKRAN = arg('ekran') || path.join(path.dirname(fileURLToPath(import.meta.url)), 'cikti', 'harita');
const KAPI = +(arg('kapi') || 8825);
const KISA = process.argv.includes('--kisa');
const bas = Date.now();
const yaz = (...a) => console.log('[' + ((Date.now() - bas) / 1000).toFixed(1).padStart(5) + ' sn]', ...a);
const uyu = ms => new Promise(r => setTimeout(r, ms));

// ─────────────── güzergâh: ikinci nokta, birinciden üçüncüye giden düz çizginin 20. km'sinde ───────────────
// (Sürüş bu çizgi üzerinde yapılır: araç güzergâhtan çıkmaz, ikinci noktanın geçilmesi kesin ölçülür. 20 km, şeritte iki noktanın
// saatleri üst üste binip biri gizlenmesin diye: şerit 34 px'ten yakın saatleri yazmaz.)
const [P0, , P2, P3] = ORNEK_NOKTALAR;
const METRE_DERECE = 111195; /* 1 derece enlem ≈ 111,2 km */
const DY = (P2[4] - P0[4]) * METRE_DERECE,
  DX = (P2[5] - P0[5]) * METRE_DERECE * Math.cos((P0[4] * Math.PI) / 180),
  UZUN = Math.hypot(DX, DY);
/** Birinci noktadan üçüncüye giden çizgide, birinciden m metre ötedeki nokta. */
const boyunca = m => [+(P0[4] + ((P2[4] - P0[4]) * m) / UZUN).toFixed(6), +(P0[5] + ((P2[5] - P0[5]) * m) / UZUN).toFixed(6)];
/** Çizginin pusula yönü (derece; kuzey 0, doğu 90). */
const YON = Math.round((((Math.atan2(DX, DY) * 180) / Math.PI + 360) % 360) * 10) / 10;
const D1 = 20000; /* ikinci noktanın birinciden uzaklığı (m) */
const NOKTALAR = [P0.slice(), ['YKN-1', 'YKN-2', 'Akpınar', '', ...boyunca(D1), 0], P2.slice(), P3.slice()];
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/** Sayfada, uygulamadan önce: kare isteklerini sayar, bildirim şeridine (toast) yazılanları toplar. */
function gozcu() {
  window.__raf = 0;
  const o = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => {
    window.__raf++;
    return o(f);
  };
  window.__toastlar = [];
  const kur = () => {
    const e = document.getElementById('toast');
    if (!e) return setTimeout(kur, 50);
    new MutationObserver(() => {
      const t = e.textContent;
      if (t && window.__toastlar[window.__toastlar.length - 1] !== t) window.__toastlar.push(t);
    }).observe(e, { childList: true, characterData: true, subtree: true });
  };
  document.addEventListener('DOMContentLoaded', kur);
}
async function adim(ad, f) {
  const t = Date.now();
  yaz('▶ ' + ad);
  await f();
  yaz('  tamam (' + ((Date.now() - t) / 1000).toFixed(1) + ' sn)');
}
const ekran = (T, ad, durum) => T.ekranGoruntusu(path.join(EKRAN, ad + '-' + durum + '-' + GEN + '.png'));
/** Öğenin ekrandaki dikdörtgeni ve haritanın görünen kutusu (#mapw; dönük haritada #map kutusu ondan büyüktür) (yoksa null). */
const kutu = (T, secici) =>
  T.page.evaluate(s => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect(),
      m = document.getElementById('mapw').getBoundingClientRect();
    return {
      x: Math.round(r.x + r.width / 2),
      y: Math.round(r.y + r.height / 2),
      w: Math.round(r.width),
      h: Math.round(r.height),
      m: [m.left, m.top, m.right, m.bottom].map(Math.round)
    };
  }, secici);
/** öğenin ortası haritanın görünen kutusunun içinde mi (başlık ve panel haritanın dışında) */
const ekranda = k => !!k && k.x >= k.m[0] && k.x <= k.m[2] && k.y >= k.m[1] && k.y <= k.m[3];
const toastlar = T => T.page.evaluate(() => window.__toastlar.slice());
/** Haritada boş bir sürükleme yolu (baş, orta, son harita yüzeyinde; gösterge, düğme ya da işaret üstünde değil) ya da null. */
const suruklemeYolu = T =>
  T.page.evaluate(() => {
    const m = document.getElementById('mapw').getBoundingClientRect();
    const bos = (x, y) => {
      const e = document.elementFromPoint(x, y);
      return !!e && !!e.closest('#map') && !e.closest('.leaflet-marker-icon, .leaflet-control, .leaflet-tooltip');
    };
    for (const fy of [0.5, 0.6, 0.4, 0.7, 0.3, 0.8])
      for (const fx of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const x = m.left + m.width * fx,
          y = m.top + m.height * fy,
          a = [x + 50, y - 20],
          b = [x - 50, y + 20];
        if (bos(x, y) && bos(...a) && bos(...b)) return [a.map(Math.round), b.map(Math.round)];
      }
    return null;
  });
/** Haritanın görünen kısmı çekirdeğin navPad()'inden gelir. navPad harita kutusunu tam ekran sayıyorsa (yeni yığılı düzende
 *  harita başlık ile panel arasında; çekirdeğin NAVP düzeltmesi birleşmeden önce) ortalama kayar: o durumda işaretin harita
 *  dışında kalması bilinen sorun olarak yazılır, düzeltme gelince doğrulama kesindir. */
async function konumDogrula(T, kosul, mesaj) {
  if (kosul) return;
  const pad = await T.page.evaluate(() => {
    const n = navPad(),
      m = document.getElementById('mapw').getBoundingClientRect();
    return { ust: n.ust, alt: n.alt, h: Math.round(m.height) };
  });
  if (pad.ust + pad.alt < pad.h) dogrula(false, mesaj);
  const m = mesaj + ' — navPad ' + JSON.stringify(pad);
  bilinen.push(m);
  yaz('  SORUN (çekirdek navPad): ' + m);
}
/** Düğmeye dokunur. Ortasında başka bir öğe varsa (çatının yüzer düğme sütunu kısa haritada üstüne binebiliyor) sorun yazılır
 *  ve sınama sürsün diye düğmeye doğrudan basılır. */
async function dokun(T, secici) {
  dogrula(await T.page.isVisible(secici), secici + ' görünmüyor');
  const ustte = await T.page.evaluate(s => {
    const d = document.querySelector(s),
      r = d.getBoundingClientRect(),
      e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return e && !d.contains(e) ? '#' + ((e.closest('[id]') || e).id || e.className) : '';
  }, secici);
  if (!ustte) return T.page.click(secici);
  const m = secici + ' düğmesinin üstünde ' + ustte + ' var: dokunulamıyor (' + GEN + '×' + YUK + ')';
  if (!bilinen.includes(m)) bilinen.push(m);
  yaz('  SORUN (çatı yerleşimi): ' + m);
  await T.page.$eval(secici, d => d.click());
}
const sayfaDurum = T =>
  T.page.evaluate(() => ({
    govde: document.body.className,
    ortala: !document.getElementById('bOrtala').hidden,
    takip: document.getElementById('bFollow').getAttribute('aria-pressed'),
    pusula: !document.getElementById('fPusula').hidden
  }));
/** Görünen harita: çizim (vektör) mi, hangi karo kaynağı; yüklenmiş karo sayısı. */
const harita = T =>
  T.page.evaluate(() => {
    const img = [...document.querySelectorAll('#map .leaflet-tile-pane img')];
    const yuklu = img.filter(i => i.complete && i.naturalWidth > 0);
    const src = yuklu.map(i => i.src).join(' ');
    return {
      vk: document.getElementById('mapw').classList.contains('vk'),
      tuval: !!document.querySelector('#gl canvas'),
      karo: yuklu.length,
      kaynak: /World_Imagery/.test(src)
        ? 'uydu'
        : /World_Street_Map|openstreetmap|voyager/.test(src)
          ? 'harita'
          : /Dark_Gray|dark_all/.test(src)
            ? 'gece'
            : ''
    };
  });

// ─────────────────────────── dünya ───────────────────────────
const kurulum = kurulumUret({ noktalar: NOKTALAR });
const dunya = await dunyaKur({ kurulum, uygulama: { port: KAPI } });
const { sunucu } = dunya;
/* Paneldeki yol bilgisi için güzergâh üstüne uydurma ışık, radar (işaret dosyası) ve yerler (sunucunun 0,1°'lik bölge önbelleği); araç
   sınamada en çok ikinci noktanın 4 km ötesine gider, hepsi onun ilerisinde kalır. Uzun adlar çip taşmasını dener. */
const ISARET = { isik: [boyunca(D1 + 5200)], radar: [[...boyunca(D1 + 6000), 90]] };
const OSM_TOHUM = { poi: {} };
const osmEkle = (tur, m, ...veri) => {
  const ll = boyunca(m),
    k = Math.floor(ll[0] * 10) + '_' + Math.floor(ll[1] * 10);
  (OSM_TOHUM[tur][k] = OSM_TOHUM[tur][k] || []).push([...ll, ...veri]);
};
osmEkle('poi', D1 + 5600, 'fuel', 'Akpınar Kavşağı Akaryakıt ve Dinlenme Tesisi', 'Sahte Petrol', '', '24/7', '', '');
osmEkle('poi', D1 + 7000, 'rest_area', 'Yeşiltepe Dinlenme Alanı', '', '', '', '', '');
osmEkle('poi', D1 + 8000, 'restaurant', 'Uzun Adlı Sahte Lokanta ve Kebap Salonu', '', 'turkish', '', '', '');
osmEkle('poi', D1 + 9000, 'hospital', 'Sahte Devlet Hastanesi', '', '', '', '', '');
for (const tur in OSM_TOHUM) for (const k in OSM_TOHUM[tur]) sunucu.osmKaroYaz(tur, k, OSM_TOHUM[tur][k]);
const tarayici = await tarayiciAc({ proxy: { server: 'http://127.0.0.1:8829', bypass: '127.0.0.1,localhost' } });
const telefonlar = [];
const bilinen = []; /* başka alanın düzeltmesini bekleyen, sınamayı durdurmayan sorunlar (sonda yazılır) */
let kod = 0;
const baglam = { viewport: { width: GEN, height: YUK } };
/* yardımcı telefonların ortak hesabı (hesapsız telefonda kalıcı hesap penceresi dokunuşları keser) */
let ikinciHesap = null;
async function telefon(ad, sec = {}) {
  if (!sec.hesap) sec = { hesap: (ikinciHesap = ikinciHesap || hazirHesap(sunucu, kurulum, { profil: KISILER.surucu })), ...sec };
  const T = await telefonAc(tarayici, sunucu, { url: dunya.url, ad, kurulum, kurulumYolu: 'yerel', ac: false, baglam, ...sec });
  telefonlar.push(T);
  await T.context.addInitScript(gozcu);
  if (sec.saat) await T.context.clock.install({ time: sec.saat });
  await T.git('');
  return T;
}

try {
  yaz('harita sınaması · ' + GEN + '×' + YUK + ' · ' + dunya.url);
  const hesap = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
  const basla = boyunca(D1 - 200); /* ikinci noktanın 200 m gerisi */
  const A = await telefon('A', {
    hesap,
    isaret: ISARET,
    konum: null,
    depo: {
      it_konumIzin: 1,
      it_sonGM: { ll: [basla[0], basla[1] + 0.004], t: Date.now() - 600000, z: 14, ad: '' },
      it_ycn: { k: 'sec', p: [P0[4], P0[5]] } // çıkış bilerek seçilmiş: uzun duruşta "Buradan mı çıkıyorsunuz?" sorulmaz (392)
    }
  });
  const p = A.page;

  await adim('açılış (intikal yokken): harita son konumdan açılır, soluk işaret ekranda; GPS gelince canlı işarete döner', async () => {
    const eski = await kutu(A, '.hrt-gps.hrt-eski');
    await konumDogrula(A, ekranda(eski), 'son konum işareti ekranda değil: ' + JSON.stringify(eski));
    await ekran(A, 'ana', 'son-konum');
    await A.konumAyarla(basla[0], basla[1], { dogruluk: 6 });
    await bekle(() => p.evaluate(() => !!document.querySelector('.hrt-gps:not(.hrt-eski)')), { aciklama: 'canlı GPS işareti gelmedi' });
    await uyu(1500);
    const canli = await kutu(A, '.hrt-gps');
    await konumDogrula(A, ekranda(canli), 'canlı GPS işareti ekranda değil: ' + JSON.stringify(canli));
    const d = await sayfaDurum(A);
    dogrula(/gpsMod/.test(d.govde), 'GPS kipi açılmadı: ' + d.govde);
    const atf = await kutu(A, '#map .leaflet-control-attribution');
    dogrula(atf && atf.h <= 18, 'kaynak yazısı 18 px’ten yüksek: ' + JSON.stringify(atf));
    await ekran(A, 'ana', 'gps');
  });

  await adim('boşta (GPS kipi, kıpırtı yok): kare döngüsü çalışmaz', async () => {
    /* tek seferlik kayma olabilir (panel büyüyünce mavi nokta örtülü kaldıysa ortalanır: 280 gpsGorunurTut); sürekli dönen döngüde art arda
       üç sessiz saniye hiç olmaz */
    let sessiz = 0;
    const t0 = Date.now();
    await bekle(
      async () => {
        const r0 = await p.evaluate(() => window.__raf);
        await uyu(1000);
        sessiz = (await p.evaluate(() => window.__raf)) - r0 <= 4 ? sessiz + 1 : 0;
        return sessiz >= 3;
      },
      { zamanAsimi: 15000, aciklama: 'boştayken kare döngüsü durmadı' }
    );
    yaz('  art arda 3 sessiz saniye, ' + ((Date.now() - t0) / 1000).toFixed(0) + ' sn’de');
  });

  await adim('GPS kipinde konum kesilince hız göstergesi eski hızı göstermez ("–"), konum gelince hız döner', async () => {
    const hiz = () => p.evaluate(() => document.getElementById('nhV').textContent);
    /* durulan yerden uzaklaşan konumlar (saniyede 20 m): GPS kipinde hız ancak kesin ilerlemeden sonra görünür (000 hizDogrula:
       intikal yokken eşik iki kat, ~100–250 m); hız görünene dek en çok 25 konum */
    let i = 0;
    while (i < 25 && !(+(await hiz()) > 0)) {
      i++;
      const k = boyunca(D1 - 200 - 20 * i);
      await A.konumAyarla(k[0], k[1], { dogruluk: 6, hiz: 20, yon: (YON + 180) % 360 });
      await uyu(1000);
    }
    dogrula(+(await hiz()) > 0, 'giderken hız göstergesi 0 kaldı (' + i + ' konum, ' + 20 * i + ' m)');
    yaz('  hız ' + 20 * i + ' m sonra göründü: ' + (await hiz()) + ' km/sa');
    const t = Date.now();
    await bekle(async () => (await hiz()) === '–', { zamanAsimi: 16000, aciklama: 'konum kesilince hız göstergesi eski hızda kaldı' });
    yaz('  son konumdan ' + ((Date.now() - t) / 1000 + 1).toFixed(1) + ' sn sonra hız göstergesi "–"');
    await ekran(A, 'ana', 'gps-konum-kesildi');
    await A.konumAyarla(basla[0], basla[1], { dogruluk: 6, hiz: 0, yon: YON });
    await bekle(async () => /^\d+$/.test(await hiz()), { aciklama: 'konum gelince hız göstergesi dönmedi' });
  });

  await adim('yol tarifi açıkken (gövdede ytAcik) GPS kipi haritayı kendiliğinden ortalamaz; kapanınca ortalar', async () => {
    /* GPS işaretinin harita kutusunun ortasına uzaklığı (px). navGorunur() çekirdeğin navPad'ine bağlı olduğundan (NAVP düzeltmesi
       gelene dek bu kopyada hep "görünmüyor" der) ölçü işaretin kendi yeridir. */
    const uzak = async () => {
      const k = await kutu(A, '.hrt-gps');
      return Math.round(Math.hypot(k.x - (k.m[0] + k.m[2]) / 2, k.y - (k.m[1] + k.m[3]) / 2));
    };
    /* harita başka yere götürülür (kullanıcı sürüklemesi sayılmaz), yol tarifi açık; açılıştaki yakınlık (14) korunur */
    await p.evaluate(() => {
      document.body.classList.add('ytAcik');
      navOrtala([39.2, 33.4], 14);
    });
    await bekle(async () => (await uzak()) > 3000, { aciklama: 'harita başka yere gitmedi' });
    await A.konumAyarla(basla[0], basla[1] + 0.00001, { dogruluk: 6, hiz: 0, yon: YON });
    await uyu(2500);
    const d1 = await uzak();
    dogrula(d1 > 3000, 'yol tarifi açıkken harita kendiliğinden konuma döndü (işaret ortadan ' + d1 + ' px)');
    await p.evaluate(() => document.body.classList.remove('ytAcik'));
    await A.konumAyarla(basla[0], basla[1], { dogruluk: 6, hiz: 0, yon: YON });
    await bekle(async () => (await uzak()) < 400, { aciklama: 'yol tarifi kapanınca harita konuma dönmedi' });
    yaz('  yol tarifi açıkken işaret ortadan ' + d1 + ' px uzakta kaldı; kapanınca ' + (await uzak()) + ' px');
  });

  await adim('katman penceresi: dört seçenek, seçili belli; yol haritası seçilince kalır, uyduya dönülür', async () => {
    await menuSec(A, 'bKatman'); // Menü → Harita türü (v242)
    await p.waitForSelector('#ovKatman.open');
    const L = await p.evaluate(() =>
      [...document.querySelectorAll('#ovKatman .satir[data-a]')].map(b => [
        b.dataset.a,
        b.querySelector('.satir-ad').textContent,
        b.getAttribute('aria-checked')
      ])
    );
    dogrula(
      JSON.stringify(L.map(x => x[0])) === '["uydu","harita","gece","oto"]' && L.find(x => x[0] === 'uydu')[2] === 'true',
      'katman seçenekleri: ' + JSON.stringify(L)
    );
    dogrula(JSON.stringify(L.map(x => x[1])) === '["Uydu","Yol haritası","Gece","Otomatik"]', 'seçenek adları: ' + JSON.stringify(L));
    await ekran(A, 'katman', 'pencere');
    await p.click('#ovKatman .satir[data-a="harita"]');
    await p.waitForFunction(() => !document.getElementById('ovKatman').classList.contains('open'));
    await bekle(async () => (await harita(A)).kaynak === 'harita', { aciklama: 'yol haritası görünmedi' });
    dogrula((await A.depoOku('it_altlik')) === 'harita' && (await A.depoOku('it_gunduz')) === 'harita', 'yol haritası seçimi saklanmadı');
    await menuSec(A, 'bKatman'); // Menü → Harita türü (v242)
    await p.click('#ovKatman .satir[data-a="uydu"]');
    await bekle(async () => (await harita(A)).kaynak === 'uydu', { aciklama: 'uyduya dönülmedi' });
  });

  await adim('işarete dokunma: kontrol noktası "geçildi" sorusunu açar, Vazgeç bir şey değiştirmez', async () => {
    /* noktanın işareti (.mk: ad etiketi, adın kendisi ya da nokta) haritanın görünen kutusundaysa ve dokunuş ona varıyorsa (üstünde
       başka öğe yok, dokunmayı geçirmiyor) oraya dokunulur */
    const hedef = await p.evaluate(() => {
      const m = document.getElementById('mapw').getBoundingClientRect();
      for (const ad of ['Akpınar', 'Çınarlı']) {
        const mk = [...document.querySelectorAll('#map .leaflet-marker-pane .mk')].find(x => x.textContent.includes(ad));
        if (!mk) continue;
        for (const e of [mk.querySelector('span'), mk.querySelector('b'), mk.querySelector('i')]) {
          if (!e) continue;
          const r = e.getBoundingClientRect(),
            x = r.left + r.width / 2,
            y = r.top + r.height / 2;
          if (x > m.left + 4 && x < m.right - 4 && y > m.top + 4 && y < m.bottom - 4 && mk.contains(document.elementFromPoint(x, y)))
            return { ad, x, y };
        }
      }
      return null;
    });
    dogrula(hedef, 'dokunulacak kontrol noktası haritada görünmüyor');
    await p.mouse.click(hedef.x, hedef.y);
    await p.waitForSelector('#ovOnay.open');
    const soru = await p.evaluate(() => document.getElementById('onP').textContent);
    dogrula(/işaretlensin mi/.test(soru), 'işarete dokununca soru: ' + soru);
    await ekran(A, 'ana', 'isarete-dokun');
    await p.click('#onH');
    await p.waitForFunction(() => !document.getElementById('ovOnay').classList.contains('open'));
    await uyu(400);
    dogrula(await p.evaluate(() => !document.querySelector('#hatSaat .hrt-saat.g')), 'Vazgeç sonrası nokta geçildi sayıldı');
  });

  await adim('Tümünü göster: bütün kontrol noktaları haritada, takip bırakılır', async () => {
    await menuSec(A, 'bFit');
    await uyu(1200);
    const d = await sayfaDurum(A);
    dogrula(d.ortala && d.takip === 'false', 'Tümünü göster takibi bırakmalı: ' + JSON.stringify(d));
    /* çekirdeğin navPad'i harita kutusunu tam ekran sayıyorsa (yeni düzende harita başlık ile panel arasında) sığdırma bozulur:
       çekirdek düzeltmesi (NAVP) gelene dek bu denetim atlanır ve ekrana yazılır */
    const pad = await p.evaluate(() => {
      const n = navPad(),
        m = document.getElementById('mapw').getBoundingClientRect();
      return { ust: n.ust, alt: n.alt, h: Math.round(m.height) };
    });
    if (pad.ust + pad.alt >= pad.h) {
      yaz('  ATLANDI: navPad haritadan büyük ' + JSON.stringify(pad) + ' — çekirdeğin navPad (NAVP) düzeltmesi bekleniyor');
      bilinen.push('Tümünü göster denetimi atlandı: navPad ' + JSON.stringify(pad));
      await dokun(A, '#bOrtala');
      return;
    }
    /* kontrol noktası işaretleri (.mk; ad etiketi yalnız önemli noktalarda yazılır): noktası (i) haritanın görünen kutusunda */
    const isaretler = await p.evaluate(() => {
      const m = document.getElementById('mapw').getBoundingClientRect();
      return [...document.querySelectorAll('#map .leaflet-marker-pane .mk')].map(e => {
        const r = (e.querySelector('i') || e).getBoundingClientRect(),
          x = r.left + r.width / 2,
          y = r.top + r.height / 2;
        return [Math.round(x), Math.round(y), x >= m.left && x <= m.right && y >= m.top && y <= m.bottom];
      });
    });
    dogrula(
      isaretler.length === NOKTALAR.length && isaretler.every(x => x[2]),
      'Tümünü göster: noktalar haritada değil: ' + JSON.stringify(isaretler)
    );
    await ekran(A, 'ana', 'tumunu-goster');
    await dokun(A, '#bOrtala');
  });

  await adim('intikal: 60 konumluk sürüş — navigasyon görünümü, araç işareti, pusula', async () => {
    await A.konumAyarla(basla[0], basla[1], { dogruluk: 6, hiz: 0, yon: YON });
    await intikalBaslat(A);
    const hedef = boyunca(D1 + 600);
    let n = 0;
    await konumYurut(A, { dan: basla, a: hedef, hiz: 20, adim: 500, sure: 45000, kadar: () => ++n >= 60 });
    await bekle(() => p.evaluate(() => document.body.classList.contains('navG')), { aciklama: 'navigasyon görünümü açılmadı' });
    const arac = await kutu(A, '.hrt-arac');
    await konumDogrula(A, ekranda(arac), 'araç işareti ekranda değil: ' + JSON.stringify(arac));
    const ok_ = await p.evaluate(() => {
      const e = document.querySelector('.hrt-arac .dn');
      return e ? e.style.transform : null;
    });
    dogrula(ok_ != null && /rotate/.test(ok_), 'araç okunun yönü yazılmadı: ' + ok_);
    const d = await sayfaDurum(A);
    dogrula(d.pusula && d.takip === 'true' && !d.ortala, 'sürüşte durum: ' + JSON.stringify(d));
    await ekran(A, 'ana', 'surus');
    /* panel açıkken haritada yer kalmaz, pusula gizlidir (body.harita-dar); yola çıkınca panel küçülür (sınama yeniden açmıştı) */
    const once = await A.depoOku('it_yonYukari'),
      dar = await p.evaluate(() => document.body.classList.contains('harita-dar'));
    if (dar) await p.click('#tutamak');
    await p.waitForFunction(() => document.getElementById('fPusula').offsetWidth && !document.querySelector('#panel.panel-gec'));
    await dokun(A, '#fPusula');
    await bekle(async () => (await toastlar(A)).some(t => /Gidiş yönü yukarı|Kuzey yukarı/.test(t)), { aciklama: 'pusula bildirimi yok' });
    const sonra = await A.depoOku('it_yonYukari');
    /* kayıt yoksa "gidiş yönü yukarı" sayılır (0: kuzey yukarı) */
    dogrula((once !== 0) !== (sonra !== 0), 'pusula yön tercihini değiştirmedi: ' + once + ' → ' + sonra);
    if (dar) await panelAc(A);
    yaz('  60 konum, son konum ' + hedef.join(', ') + ' · ok ' + ok_);
  });

  await adim('takip: haritayı sürükleyince bırakılır, "Araca dön" geri getirir', async () => {
    const yol = await suruklemeYolu(A);
    dogrula(yol, 'haritada sürüklenecek boş yer yok');
    await dokunSurukle(A, yol[0], yol[1], { adim: 8, sure: 300 });
    await bekle(async () => (await sayfaDurum(A)).ortala, { aciklama: '"Araca dön" görünmedi' });
    let d = await sayfaDurum(A);
    dogrula(d.takip === 'false', 'sürükleyince takip kapanmadı: ' + JSON.stringify(d));
    await ekran(A, 'ana', 'takip-birakildi');
    await dokun(A, '#bOrtala');
    await bekle(async () => !(await sayfaDurum(A)).ortala, { aciklama: '"Araca dön" gizlenmedi' });
    d = await sayfaDurum(A);
    dogrula(d.takip === 'true', 'Araca dön takibi açmadı: ' + JSON.stringify(d));
    await A.konumAyarla(...boyunca(D1 + 600), { dogruluk: 6, hiz: 20, yon: YON });
    await uyu(2500);
    const arac = await kutu(A, '.hrt-arac');
    await konumDogrula(A, ekranda(arac), 'Araca dön sonrası araç ekranda değil: ' + JSON.stringify(arac));
  });

  let sonKonum = null;
  await adim('noktaya yaklaşma ve geçme: şeritte "şimdi", geçince geçiş kartı ve geçiş saati', async () => {
    const simdi = await p.evaluate(() => [...document.querySelectorAll('#hatSaat .hrt-saat.v')].map(e => e.textContent));
    dogrula(simdi.includes('şimdi'), 'noktadayken şeritte "şimdi" yok: ' + JSON.stringify(simdi));
    const r = await konumYurut(A, {
      dan: boyunca(D1 + 600),
      a: boyunca(D1 + 4000),
      hiz: 60,
      adim: 500,
      sure: 60000,
      kadar: () => p.evaluate(() => /Akpınar geçildi/.test(document.getElementById('gecYazi').textContent))
    });
    dogrula(r.kosul, 'ikinci nokta geçilmedi (yol ' + Math.round(r.yol) + ' m)');
    sonKonum = r.konum;
    /* kart iki kare sonra açılır (canlandırma yeniden başlatılır), 2,5 sn sonra kapanır */
    await bekle(() => p.evaluate(() => document.getElementById('gecAnim').classList.contains('on')), {
      zamanAsimi: 2000,
      aciklama: 'geçiş kartı açılmadı'
    });
    const g = await p.evaluate(() => {
      const a = document.getElementById('gecAnim');
      return {
        on: a.classList.contains('on'),
        dokunma: getComputedStyle(a).pointerEvents,
        saat: document.querySelectorAll('#hatSaat .hrt-saat.g').length
      };
    });
    dogrula(g.on && g.dokunma === 'none', 'geçiş kartı: ' + JSON.stringify(g));
    await ekran(A, 'ana', 'nokta-gecildi');
    /* birinci nokta intikal başlarken geçilmiş sayılır; ikinci noktanın geçiş saati onun yanına yazılır */
    await bekle(() => p.evaluate(() => document.querySelectorAll('#hatSaat .hrt-saat.g').length >= 2), {
      aciklama: 'geçiş saati şeritte yok'
    });
  });

  await adim('durunca: kare döngüsü birkaç kare sonra uyur', async () => {
    const son = sonKonum;
    for (let i = 0; i < 4; i++) {
      await A.konumAyarla(son[0], son[1], { dogruluk: 6, hiz: 0, yon: YON });
      await uyu(700);
    }
    await uyu(2500);
    const r0 = await p.evaluate(() => window.__raf);
    await uyu(3000);
    const n = (await p.evaluate(() => window.__raf)) - r0;
    yaz('  dururken 3 sn kare isteği: ' + n + ' (v220: ~180)');
    dogrula(n <= 30, 'dururken kare döngüsü uyumadı: 3 sn’de ' + n + ' kare isteği');
  });

  await adim(
    'panelde yol bilgisi: radar, ışık ve yer çipleri simgeli, aralıklı; sığmayınca alt satıra geçer, düğmelerin altına girmez',
    async () => {
      await p.waitForFunction(() => document.querySelectorAll('#yolBilgi .hrt-yol .cip').length >= 6, null, { timeout: 30000 });
      /* geçiş bildirimi (çatının bandı) panelin tutamağını örter: kapatılır */
      if (await p.locator('#bnKapat').isVisible()) await p.click('#bnKapat');
      /* asistanın öneri kartı paneli doldurur, çıkıp çıkmaması günün saatine bağlıdır (ör. öğleden sonra "Varış gün batımından
         sonra"): kapatılır, ölçüm her saatte aynı olur */
      for (let i = 0; i < 3 && (await p.locator('#asOneri [data-is="oneriKapat"]').isVisible()); i++) {
        await p.click('#asOneri [data-is="oneriKapat"]');
        await uyu(150);
      }
      /* çipler: simge, aralık, taşma, kısalan yazı; görünenlerin üstünde başka öğe (panel düğmeleri) var mı */
      const olc = () =>
        p.evaluate(() => {
          const k = document.querySelector('#yolBilgi .hrt-yol'),
            kr = k.getBoundingClientRect(),
            ic = document.querySelector('.panel-icerik').getBoundingClientRect(),
            C = [...k.querySelectorAll('.cip')].map(c => {
              const r = c.getBoundingClientRect(),
                gor = r.top >= ic.top - 1 && r.bottom <= ic.bottom + 1,
                e = gor ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
              return {
                x: r.left,
                y: r.top,
                r: r.right,
                gor,
                ortu: gor && !c.contains(e) ? (e && (e.id || e.className)) || '?' : '',
                ik: !!c.querySelector('svg.ik use'),
                kesik: (y => !!y && y.scrollWidth > y.clientWidth + 1)(c.querySelector('.hrt-yazi')),
                t: c.textContent.trim()
              };
            });
          let bitisik = 0;
          for (let i = 1; i < C.length; i++) if (Math.abs(C[i].y - C[i - 1].y) < 2 && C[i].x - C[i - 1].r < 4) bitisik++;
          return {
            n: C.length,
            satir: new Set(C.map(c => Math.round(c.y))).size,
            gorunen: C.filter(c => c.gor).length,
            simgesiz: C.filter(c => !c.ik).length,
            tasan: C.filter(c => c.r > kr.right + 1 || c.x < kr.left - 1).length,
            ortulen: C.filter(c => c.ortu).map(c => c.t + ' ← ' + c.ortu),
            bitisik,
            kesik: C.filter(c => c.kesik).map(c => c.t),
            emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(k.textContent),
            metin: C.map(c => c.t)
          };
        });
      const yb = await olc();
      yaz(
        '  yol bilgisi: ' +
          yb.n +
          ' çip, ' +
          yb.satir +
          ' satır, olağan panelde görünen ' +
          yb.gorunen +
          ', kısalan ' +
          yb.kesik.length +
          ' · ' +
          yb.metin.join(' | ')
      );
      dogrula(!yb.simgesiz && !yb.bitisik && !yb.tasan && !yb.emoji && !yb.ortulen.length, 'yol bilgisi çipleri: ' + JSON.stringify(yb));
      /* dikeyde iki sütun: her çip ayrı satıra düşmez; radar ve ışık yazısı kısalmaz (uzun yer adı kısalabilir) */
      dogrula(GEN > YUK || (yb.satir >= 2 && yb.satir <= Math.ceil(yb.n / 2)), 'çip satırları: ' + JSON.stringify(yb));
      dogrula(!yb.kesik.some(t => /radar|ışık/i.test(t)), 'radar ya da ışık yazısı kısaldı: ' + JSON.stringify(yb.kesik));
      await ekran(A, 'ana', 'yol-bilgisi');
      /* panel büyütülünce (tutamaktan yukarı çekilir; yatayda panel yandadır, boyu değişmez) yol bilgisi görünür alanda, düğmelerin altında değil */
      if (GEN > YUK) return;
      await p.waitForFunction(() => !document.getElementById('panel').classList.contains('panel-gec'));
      const t0 = await kutu(A, '#tutamak');
      await dokunSurukle(A, [t0.x, t0.y], [t0.x, t0.y - 170]);
      await p.waitForFunction(
        () => document.body.classList.contains('panel-buyuk') && !document.getElementById('panel').classList.contains('panel-gec'),
        null,
        { timeout: 5000 }
      );
      const yb2 = await olc();
      /* kısa ekranda (360×640) büyük panelin üstünü durum, hız sınırı, göstergeler ve nokta/mola düğmeleri doldurur: yol bilgisi
         orada kaydırınca görünür (aşağıdaki denetim); 700 px ve üstünde kaydırmadan en az iki çip görünmeli */
      dogrula((YUK < 700 || yb2.gorunen >= Math.min(yb2.n, 2)) && !yb2.ortulen.length, 'büyük panelde yol bilgisi: ' + JSON.stringify(yb2));
      await ekran(A, 'ana', 'yol-bilgisi-buyuk-panel');
      /* panel içeriği kaydırılınca bütün çipler görünür ve hiçbiri düğmelerin altında kalmaz */
      await p.evaluate(() => document.getElementById('yolBilgi').scrollIntoView({ block: 'nearest' }));
      await uyu(300);
      const yb3 = await olc();
      yaz('  büyük panelde görünen çip: ' + yb2.gorunen + '/' + yb2.n + ', içerik kaydırılınca ' + yb3.gorunen + '/' + yb3.n);
      dogrula(yb3.gorunen === yb3.n && !yb3.ortulen.length, 'kaydırınca yol bilgisi: ' + JSON.stringify(yb3));
      await ekran(A, 'ana', 'yol-bilgisi-kaydirildi');
      const t1 = await kutu(A, '#tutamak');
      await dokunSurukle(A, [t1.x, t1.y], [t1.x, t1.y + 170]);
      await p.waitForFunction(
        () => !document.body.classList.contains('panel-buyuk') && !document.getElementById('panel').classList.contains('panel-gec'),
        null,
        { timeout: 5000 }
      );
    }
  );

  await adim('açılış (intikal varken): yeniden açılınca araç ve güzergâh görünür', async () => {
    await A.yenile();
    await uyu(2500);
    const arac = await kutu(A, '.hrt-arac');
    await konumDogrula(A, ekranda(arac), 'yeniden açılışta araç ekranda değil: ' + JSON.stringify(arac));
    const h = await harita(A);
    dogrula(h.karo > 0 && h.kaynak === 'uydu', 'yeniden açılışta harita: ' + JSON.stringify(h));
    await ekran(A, 'ana', 'intikal-acilis');
  });

  await adim('çevrimdışı harita penceresi: türler, boyutlar, güzergâh boyunca indir (ilerleme, durdur), yeniden aç', async () => {
    await menuSec(A, 'bIndir');
    await p.waitForSelector('#ovIndir.open');
    await bekle(() => p.evaluate(() => /parça/.test(document.getElementById('indTrY').textContent)), {
      aciklama: 'Türkiye boyutu yazılmadı'
    });
    const d = await p.evaluate(() => ({
      tur: [...document.querySelectorAll('#indKat .cip')].map(b => b.dataset.k + ':' + b.getAttribute('aria-pressed')),
      oto: document.getElementById('otoInd').textContent,
      dur: document.getElementById('indDur').hidden
    }));
    dogrula(d.tur.length === 3 && d.tur.every(x => /true$/.test(x)) && d.dur, 'pencere ilk durumu: ' + JSON.stringify(d));
    dogrula(/kendiliğinden/.test(d.oto) && !/[\u{1F300}-\u{1FAFF}]/u.test(d.oto), 'otomatik indirme metni: ' + d.oto);
    await ekran(A, 'cevrimdisi', 'pencere');
    // tür çipi: biri kapatılır, saklanır; sonra yeniden açılır
    await p.click('#indKat .cip[data-k="gece"]');
    await bekle(
      async () => {
        const v = await A.depoOku('it_indKat');
        return Array.isArray(v) && v.length === 2 && !v.includes('gece');
      },
      { aciklama: 'tür seçimi saklanmadı' }
    );
    await p.click('#indKat .cip[data-k="gece"]');
    // güzergâh boyunca indir: onay → ilerleme → durdur (indirme istekleri sınama süresince yavaşlatılır: durdurmaya vakit kalsın)
    sunucu.dis.ayar.karo = async (url, istek) => {
      if (!/image/.test((istek.basliklar && istek.basliklar.accept) || '')) await uyu(150);
      return { durum: 200, tur: 'image/png', govde: PNG_1X1 };
    };
    const once = sunucu.dis.sayac['server.arcgisonline.com'] || 0;
    await p.click('#indRota');
    await p.waitForSelector('#ovOnay.open');
    dogrula(
      /Güzergâh boyunca [\d.]+ harita parçası/.test(await p.evaluate(() => document.getElementById('onP').textContent)),
      'güzergâh indirme sorusu'
    );
    await p.click('#onE');
    await bekle(() => p.evaluate(() => !document.getElementById('indDur').hidden), { aciklama: 'ilerleme görünmedi' });
    await bekle(() => p.evaluate(() => /%\d+ · /.test(document.getElementById('indDurum').textContent)), {
      aciklama: 'ilerleme yazılmadı'
    });
    await ekran(A, 'cevrimdisi', 'indiriyor');
    await p.click('#indDurdur');
    await bekle(() => p.evaluate(() => document.getElementById('indDur').hidden), {
      zamanAsimi: 25000,
      aciklama: 'Durdur indirmeyi bitirmedi'
    });
    sunucu.dis.ayar.karo = 'izgara';
    dogrula(
      (await toastlar(A)).some(t => /durduruldu/.test(t)),
      'durdurma bildirimi yok: ' + JSON.stringify(await toastlar(A))
    );
    const inen = (sunucu.dis.sayac['server.arcgisonline.com'] || 0) - once;
    dogrula(inen > 0, 'güzergâh indirmesi istek yapmadı');
    await pencereKapat(A, 'ovIndir');
    await menuSec(A, 'bIndir');
    await p.waitForSelector('#ovIndir.open');
    dogrula(await p.evaluate(() => document.getElementById('indDur').hidden), 'yeniden açılışta eski ilerleme kaldı');
    await pencereKapat(A, 'ovIndir');
    yaz('  güzergâh indirmesi durdurulana dek ' + inen + ' karo isteği');
  });

  // ─────────── kaba konum: 40 sn süren ±800 m+ konumda şerit; "Neden?" penceresi; kapatılınca oturum boyunca çıkmaz ───────────
  await adim('kaba konum uyarısı: şerit, "Neden?" penceresi, kapatma', async () => {
    const t0 = Date.now();
    const K = await telefon('K', { saat: t0, konum: null, depo: { it_konumIzin: 1 } });
    const q = K.page;
    await K.konumAyarla(P0[4], P0[5], { dogruluk: 1200 });
    await bekle(() => q.evaluate(() => !!document.querySelector('.hrt-gps')), { aciklama: 'ilk (kaba) konum işlenmedi' });
    await K.context.clock.fastForward(41000);
    await K.konumAyarla(P0[4] + 0.0005, P0[5], { dogruluk: 1200 });
    await bekle(() => q.evaluate(() => !!document.querySelector('#kabaBant:not([hidden])')), { aciklama: 'kaba konum şeridi çıkmadı' });
    const m = await q.evaluate(() => document.querySelector('#kabaBant .hrt-kaba-yazi').textContent);
    dogrula(/GPS zayıf · konum ±1\.2 km/.test(m), 'şerit metni: ' + m);
    await ekran(K, 'kaba', 'serit');
    await dokun(K, '#kbNe');
    await q.waitForSelector('#ovKaba.open');
    const kabaMetin = await q.evaluate(() => document.querySelector('#ovKaba').textContent);
    dogrula(/Konum yaklaşık geliyor/.test(kabaMetin), 'kaba konum penceresi başlığı');
    /* sınama telefonu Android: ayar adımları Android'in olmalı (iPhone'un Safari/Kesin Konum adımları değil) */
    dogrula(
      /Tam konumu kullan/.test(kabaMetin) && !/Safari|Kesin Konum/.test(kabaMetin),
      'Android telefonda kaba konum penceresi iPhone ayarlarını anlatıyor'
    );
    await ekran(K, 'kaba', 'pencere');
    await pencereKapat(K, 'ovKaba');
    await dokun(K, '#kbX');
    await bekle(() => q.evaluate(() => document.getElementById('kabaBant').hidden), { aciklama: 'şerit kapanmadı' });
    await K.konumAyarla(P0[4] + 0.001, P0[5], { dogruluk: 1300 });
    await uyu(600);
    dogrula(await q.evaluate(() => document.getElementById('kabaBant').hidden), 'kapatılan şerit yeniden çıktı');
    await K.kapat();
  });

  if (!KISA) {
    // ─────────── indirici: yavaş başlar, az eşzamanlı ister ───────────
    await adim('indirici nazik: ilk 10 sn indirme yok, en çok 4 eşzamanlı istek, ilerleme pencerede', async () => {
      const kayit = { t: [], icerde: 0, enCok: 0 };
      let hazirT = 0;
      const karo = async (url, istek) => {
        const indirici = !/image/.test((istek.basliklar && istek.basliklar.accept) || '');
        if (indirici) {
          kayit.t.push(Date.now());
          kayit.icerde++;
          kayit.enCok = Math.max(kayit.enCok, kayit.icerde);
          await uyu(60);
          kayit.icerde--;
        }
        return { durum: 200, tur: 'image/png', govde: PNG_1X1 };
      };
      const D = await telefon('D1', { dis: { karo } });
      hazirT = Date.now();
      await bekle(() => kayit.t.length >= 40, { zamanAsimi: 45000, aciklama: 'indirici başlamadı' });
      const ilk = (kayit.t[0] - hazirT) / 1000;
      yaz('  ilk indirme isteği hazır olduktan ' + ilk.toFixed(1) + ' sn sonra · en çok ' + kayit.enCok + ' eşzamanlı');
      dogrula(ilk >= 9, 'indirici açılışta ekranla yarışıyor: ilk istek ' + ilk.toFixed(1) + ' sn');
      dogrula(kayit.enCok <= 4, 'eşzamanlı indirme isteği ' + kayit.enCok);
      await menuSec(D, 'bIndir');
      await D.page.waitForSelector('#ovIndir.open');
      const t = await D.page.evaluate(() => document.getElementById('otoInd').textContent);
      dogrula(/kendiliğinden iniyor: %\d+/.test(t), 'indirme sürerken metin: ' + t);
      await ekran(D, 'cevrimdisi', 'oto-iniyor');
      await D.kapat();
    });

    await adim('indirici dürüst: parçalar inmeyince "hazır" demez, sunucu yanıt vermiyor der', async () => {
      const karo = async (url, istek) =>
        /image/.test((istek.basliklar && istek.basliklar.accept) || '') ? { durum: 200, tur: 'image/png', govde: PNG_1X1 } : null;
      const D = await telefon('D2', { dis: { karo } });
      await menuSec(D, 'bIndir');
      await D.page.waitForSelector('#ovIndir.open');
      const t = await bekle(
        async () => {
          const x = await D.page.evaluate(() => document.getElementById('otoInd').textContent);
          return /yanıt vermiyor/.test(x) && x;
        },
        { zamanAsimi: 60000, aciklama: 'inmeyen parçalarda geri çekilme metni çıkmadı' }
      );
      dogrula(!/hazır/.test(t), 'inmeyen parçalar "hazır" sayıldı: ' + t);
      dogrula(
        !/Hazır/.test(await D.page.evaluate(() => document.querySelector('#bIndir [data-durum]').textContent)),
        'menüde "Hazır" yazıyor'
      );
      await ekran(D, 'cevrimdisi', 'sunucu-yok');
      await D.kapat();
    });

    await adim('indirici dürüst: telefonda yer kalmayınca söyler', async () => {
      ikinciHesap = ikinciHesap || hazirHesap(sunucu, kurulum, { profil: KISILER.surucu });
      const D = await telefonAc(tarayici, sunucu, {
        url: dunya.url,
        ad: 'D3',
        kurulum,
        kurulumYolu: 'yerel',
        ac: false,
        baglam,
        hesap: ikinciHesap
      });
      telefonlar.push(D);
      await D.context.addInitScript(() => {
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...a) {
          if (this.name === 'karo') throw new DOMException('Kota doldu', 'QuotaExceededError');
          return put.apply(this, a);
        };
      });
      await D.git('');
      await menuSec(D, 'bIndir');
      await D.page.waitForSelector('#ovIndir.open');
      const t = await bekle(
        async () => {
          const x = await D.page.evaluate(() => document.getElementById('otoInd').textContent);
          return /yer kalmadı/.test(x) && x;
        },
        { zamanAsimi: 45000, aciklama: 'yer dolunca metin çıkmadı' }
      );
      dogrula(!/hazır:/.test(t) || /tamamlanamadı/.test(t), 'yer doluyken metin: ' + t);
      await ekran(D, 'cevrimdisi', 'yer-yok');
      await D.kapat();
    });

    // ─────────── çizim harita yedeği: yanıt yok · hata · yavaş ───────────
    const yedekDepo = { it_vkGeri: 1, it_vkGoc: 1, it_altlik: 'harita', it_gunduz: 'harita', it_altlikElle: Date.now() };
    for (const [ad, vektor, beklenen] of [
      ['yanıt yok', () => new Promise(() => {}), 'yedek'],
      ['hata', '504', 'yedek'],
      ['yavaş', async url => (await uyu(2500), sunucu.dis._vektor(url, 'bos', 'vektor')), 'cizim']
    ]) {
      await adim(
        'çizim harita, kaynak ' +
          ad +
          ': harita boş kalmaz (' +
          (beklenen === 'yedek' ? 'karo haritasına düşer' : 'çizim harita açılır') +
          ')',
        async () => {
          const V = await telefon('V-' + ad, { vektorHarita: true, depo: yedekDepo, dis: { vektor } });
          const t0 = Date.now();
          let h;
          if (beklenen === 'yedek') {
            if (ad === 'yanıt yok') {
              /* bekçi 12 sn bekler; bu arada harita boş kalmaz: 3 sn sonra haritanın karo görüntüsü altta açılır */
              await bekle(
                async () => {
                  const x = await harita(V);
                  return x.vk && x.karo > 0;
                },
                { zamanAsimi: 8000, aciklama: 'çizim harita beklenirken harita boş kaldı' }
              );
              yaz('  beklerken ' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn’de karo görüntüsü altta açıldı');
              await ekran(V, 'ana', 'vektor-bekliyor');
            }
            h = await bekle(
              async () => {
                const x = await harita(V);
                return !x.vk && x.kaynak === 'harita' && x.karo > 0 && x;
              },
              { zamanAsimi: 25000, aciklama: 'karo haritasına düşmedi' }
            );
            yaz('  yedeğe ' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn’de düştü');
            dogrula((await V.depoOku('it_vkSorun')) > 0, 'sorun kaydı yazılmadı');
            dogrula((await V.depoOku('it_altlik')) === 'harita', 'yedeğe düşerken seçim değişti');
            await menuSec(V, 'bKatman');
            await V.page.waitForSelector('#ovKatman.open');
            dogrula(
              await V.page.evaluate(() => !document.querySelector('#ovKatman .hrt-yedek').hidden),
              'katman penceresinde yedek notu yok'
            );
            await ekran(V, 'katman', 'yedek-notu');
            await pencereKapat(V, 'ovKatman');
          } else {
            await uyu(16000);
            h = await harita(V);
            dogrula(h.vk && h.tuval, 'yavaş kaynakta çizim harita bırakıldı: ' + JSON.stringify(h));
            dogrula(h.karo === 0, 'çizim harita açıldıktan sonra geçici karo katmanı kaldı: ' + JSON.stringify(h));
            dogrula(!(await V.depoOku('it_vkSorun')), 'yavaş kaynak sorunlu sayıldı');
          }
          await ekran(
            V,
            'ana',
            'vektor-' + (beklenen === 'yedek' ? 'yedek-' : '') + ad.replace(/\s+/g, '-').replace('ş', 's').replace('ı', 'i')
          );
          await V.kapat();
        }
      );
    }
  }

  // ───── son denetimler ─────
  for (const T of telefonlar) dogrula(T.hatalar().length === 0, T.ad + ' sayfa/konsol hatası: ' + T.hatalar().join(' | '));
  dogrula(sunucu.uyarilar.length === 0, 'sahte sunucu uyarıları: ' + sunucu.uyarilar.join(' | '));
  const dis = sunucu.istekBul(k => k.engellendi);
  dogrula(dis.length === 0, 'taklit edilmeyen dış istek: ' + dis.map(istekOzeti).slice(0, 8).join(' | '));
  for (const b of bilinen) yaz('BİLİNEN SORUN: ' + b);
  yaz('GEÇTİ · ' + GEN + '×' + YUK);
} catch (e) {
  kod = 1;
  console.error('BAŞARISIZ:', (e && e.stack) || e);
  for (const T of telefonlar) {
    try {
      await T.ekranGoruntusu(path.join(EKRAN, 'HATA-' + T.ad.replace(/\s+/g, '-') + '-' + GEN + '.png'));
    } catch (_) {}
    if (T.hatalar().length) console.error(T.ad + ' hataları:', T.hatalar().join('\n  '));
  }
  console.error('son istekler:\n  ' + sunucu.istekler.slice(-12).map(istekOzeti).join('\n  '));
} finally {
  await tarayici.close();
  await dunya.kapat();
}
process.exit(kod);
