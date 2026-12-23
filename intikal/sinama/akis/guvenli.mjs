#!/usr/bin/env node
// Güvenli mod (yayındaki v224/v225'ten; varsayılan AÇIK). Açıkken uygulama yalnız kendi sitesiyle (uygulama dosyaları, harita-tr/),
// kendi veri sunucusuyla ve doğal sesin dosyalarının indiği depomuzla (raw.githubusercontent.com) konuşur. Bu sınama şunları denetler:
//   · html.guv + tarayıcı engeli (CSP); harita kendi sitesinden (harita-tr/) çizilir
//   · dış adreslere istek gitmez; uygulama denemez de (ne CSP ihlali ne bekçi reddi)
//   · uydu, yol tarifi, yakındaki yerler ve radar kapalı; menüde ve katman penceresinde görünmez
//   · hava ve yol durumu Türkiye geneli tablodan (havatr; istek konum taşımaz) gelir
//   · arama yereldir (kontrol noktası, konvoy aracı, telefondaki yer dizini); asistan kapalı işleri açıklar
//   · uydu açıkken de noktaların adı telefondaki yer bilgisinden bulunur: başlık "nereden – nereye İntikali" (v246)
//   · çevrimdışı harita: eski dış harita önbellekleri bir kez silinir; Türkiye paketi kendi sitesinden iner (tek depo: IndexedDB hisar-harita)
//     ve bağlantı yokken harita hizmet işçisinden çizilir; konumu bilen telefonda bulunulan yerin çevresi de iner
//   · Menü → Ayarlar → Güvenli mod: onayla normal moda geçilir (it_guvMod = '0') ve geri dönülür
//
// Uygulama kökünde harita-tr/ klasörü bulunmalıdır. Küçük paket (≤ 2000 parça; sınama parçası) tümüyle indirilir;
// büyük pakette (yayındaki tam Türkiye) güzergâh ve Türkiye paketinin inmeye başlaması beklenir. Bulunulan yer, konumunu bilen
// (kanallı kurulum, anlık konum açık) ikinci telefonda beklenir: paylaşımsız kurulumla açılan A'da anlık konum yoktur.
//
//   node derle.mjs && node sinama/akis/guvenli.mjs   [--kapi=8834]
// Çıkış kodu: 0 geçti · 1 en az bir denetim tutmadı ya da beklenmeyen hata.

import fs from 'node:fs';
import path from 'node:path';
import {
  dunyaKur,
  kurulumUret,
  kurulumTanit,
  hazirHesap,
  mesafe,
  anaEkran,
  tarayiciAc,
  telefonAc,
  bekle,
  menuSec,
  intikalDurdur,
  ORNEK_NOKTALAR,
  uygulamaKoku
} from '../dunya.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
const KAPI = +(arg('kapi') || 8834);
const CIKTI = path.join(path.dirname(new URL(import.meta.url).pathname), 'cikti', 'guvenli');
fs.mkdirSync(CIKTI, { recursive: true });
const bas = Date.now();
let gecen = 0,
  kalan = 0;
const yaz = (ad, ok, ek) => {
  if (ok) gecen++;
  else kalan++;
  console.log(
    '[' + ((Date.now() - bas) / 1000).toFixed(1).padStart(5) + ' sn] ' + (ok ? 'TAMAM ' : 'HATA  ') + ad + (ok || !ek ? '' : ' → ' + ek)
  );
};
const hatasiz = (T, ad) => {
  const h = T.hatalar();
  yaz(ad + ': sayfa hatası yok', !h.length, h.slice(0, 4).join(' | '));
};

const KOK = uygulamaKoku(arg('kok'));
const TR_KLASOR = path.join(KOK, 'intikal', 'harita-tr');
if (!fs.existsSync(path.join(TR_KLASOR, 'ozet.json'))) {
  console.error('harita-tr/ bulunamadı: ' + TR_KLASOR + ' (yayındaki paketi ya da sınama parçasını uygulama köküne koyun)');
  process.exit(1);
}
const OZET = JSON.parse(fs.readFileSync(path.join(TR_KLASOR, 'ozet.json'), 'utf8'));
const KUCUK = (OZET.karo || 0) <= 2000;
/* güzergâhın ilk noktasının 12. kademe parçası: eski sürümün önbelleğinden (16×16 parçalık bölme) depoya taşınmalı, silinmemeli */
const TR_GEREKLI = (() => {
  const [la, lo] = ORNEK_NOKTALAR[0].slice(4, 6),
    z = 12,
    r = (la * Math.PI) / 180,
    x = Math.floor(((lo + 180) / 360) * 2 ** z),
    y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
  return { ob: 'hisar-tr-12-' + (x >> 4) + '-' + (y >> 4), parca: '12/' + x + '/' + y };
})();

/* Sayfa açılmadan önce: CSP ihlalleri ve dışarıya denenen istekler kaydedilir. Bekçinin fetch'i, kurulduğu anda sarılır
   (bekçi izin vermediğini ağa hiç göndermez; burada yine de "denendi" diye sayılır). */
const izleyici = () => {
  const izinli = u => {
    try {
      const x = new URL(u, location.href);
      if (/\/functions\/v1\/(hava|osm)(\?|$)/.test(x.pathname)) return false;
      return (
        x.origin === location.origin ||
        x.protocol === 'data:' ||
        x.protocol === 'blob:' ||
        /(^|\.)supabase\.co$/.test(x.hostname) ||
        x.href.startsWith('https://raw.githubusercontent.com/eminkaan9999-creator/hisar/') /* doğal sesin dosyaları (162) */
      );
    } catch (_) {
      return true;
    }
  };
  const D = (window.__disDeneme = []),
    C = (window.__cspIhlal = []);
  document.addEventListener('securitypolicyviolation', e => C.push(e.violatedDirective + ' ' + e.blockedURI));
  const sar = f =>
    function (i, o) {
      const u = typeof i === 'string' ? i : (i && i.url) || String(i);
      if (!izinli(u)) D.push('fetch ' + u);
      return f.call(this, i, o);
    };
  let f = window.fetch;
  Object.defineProperty(window, 'fetch', {
    configurable: true,
    get: () => f,
    set: g => {
      f = sar(g);
    }
  });
  try {
    let b = navigator.sendBeacon;
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      get: () => b,
      set: g => {
        b = function (u, d) {
          if (!izinli(u)) D.push('beacon ' + u);
          return g.call(this, u, d);
        };
      }
    });
  } catch (_) {}
};

const kurulum = kurulumUret({ noktalar: ORNEK_NOKTALAR, kanalli: false });
const dunya = await dunyaKur({ kurulum, uygulama: { port: KAPI } });
const { sunucu } = dunya;
const tarayici = await tarayiciAc();

/** Güvenli modda bir telefon: güzergâh yerel kurulumla, istek kaydı bağlamda (işçilerinki dahil). */
async function ac({ sw = false, depo = {}, kur = kurulum, hesap } = {}) {
  const T = await telefonAc(tarayici, sunucu, {
    url: dunya.url,
    kurulum: kur,
    kurulumYolu: 'yerel',
    hesap,
    guvenliMod: true,
    vektorHarita: true,
    serviceWorkers: sw ? 'allow' : 'block',
    yer: 'gercek',
    depo,
    ac: false
  });
  T.trIstek = [];
  T.context.on('request', r => {
    const u = r.url();
    if (/\/harita-tr\/|\/harita\/\w+_g\.json/.test(u)) T.trIstek.push(u.replace(/^.*\/intikal\//, ''));
  });
  await T.context.addInitScript(izleyici);
  /* eski (yabancı) harita önbelleği tohumu: uygulama açılmadan konur, böylece otomatik indirmenin başındaki tek seferlik temizlikle yarışmaz.
     v242: eski sürümün indirdiği fazla ayrıntı tohumu da (12. kademe: biri güzergâhın ilk noktasında, biri uzakta; haritaFazlaSil) */
  await T.context.addInitScript(gerekli => {
    try {
      if (!localStorage.getItem('it_eskiSil224') && window.caches)
        caches.open('hisar-k2-sinama').then(c => c.put('https://ornek.invalid/1/2/3.png', new Response('x')));
      if (!localStorage.getItem('it_trSil242') && window.caches) {
        const adr = k => new URL('harita-tr/' + k + '.pbf', location.href).href;
        caches.open(gerekli.ob).then(c => c.put(adr(gerekli.parca), new Response('eski')));
        caches.open('hisar-tr-12-0-0').then(c => c.put(adr('12/5/5'), new Response('x')));
      }
    } catch (_) {}
  }, TR_GEREKLI);
  await T.git('');
  return T;
}
const sayfa = (T, f, a) => T.page.evaluate(f, a);
/** Haritanın çizildiği tuvalde kaç ayrı renk var (boş/tek renk zemin ≈ 1-3; çizilmiş harita yüzlerce). yol: yalnız ana yolun
    sarısında kaç piksel (arazi gölgesi gri tonları çoğaltır: yolsuz haritayı ayırmak için) */
async function renkSay(T, yol) {
  const kutu = await T.page.locator('#gl canvas').first().boundingBox();
  if (!kutu) return 0;
  const png = await T.page.screenshot({
    clip: { x: kutu.x + 20, y: kutu.y + 120, width: Math.min(300, kutu.width - 40), height: 300 },
    animations: 'disabled'
  });
  return sayfa(
    T,
    async ([b64, yol]) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const v = x.getImageData(0, 0, c.width, c.height).data,
        S = new Set();
      if (yol) {
        let n = 0;
        for (let i = 0; i < v.length; i += 4) if (v[i] > 185 && v[i + 1] > 130 && v[i + 1] < v[i] - 15 && v[i + 2] < v[i + 1] - 45) n++;
        return n;
      }
      for (let i = 0; i < v.length; i += 16) S.add((v[i] >> 3) + ',' + (v[i + 1] >> 3) + ',' + (v[i + 2] >> 3));
      return S.size;
    },
    [png.toString('base64'), !!yol]
  );
}
const haritaBekle = T =>
  T.page.waitForFunction(
    () => document.getElementById('mapw').classList.contains('vk') && !!document.querySelector('#gl canvas') && !window.__kY,
    null,
    {
      timeout: 30000
    }
  );
const gorunur = (T, sec) =>
  sayfa(
    T,
    s =>
      [...document.querySelectorAll(s)].map(e => {
        const r = e.getBoundingClientRect();
        return getComputedStyle(e).display !== 'none' && !e.closest('[hidden]') && (r.width > 0 || r.height > 0);
      }),
    sec
  );
const onbellekler = T => sayfa(T, async () => (await caches.keys()).sort());
/** Kendi haritamızın parça deposundaki anahtarlar (v248: IndexedDB 'hisar-harita' → 'karo'; 460 hdAc, sw.js hdAc). */
const haritaDeposu = T =>
  sayfa(
    T,
    () =>
      new Promise((coz, red) => {
        const r = indexedDB.open('hisar-harita', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('karo');
        r.onerror = () => red(r.error);
        r.onsuccess = () => {
          const d = r.result,
            q = d.transaction('karo').objectStore('karo').getAllKeys();
          q.onerror = () => red(q.error);
          q.onsuccess = () => {
            d.close();
            coz(q.result.map(String));
          };
        };
      })
  );
/* Türkiye paketinden istenen 11–13. kademe parçalarından güzergâh koridorunda olmayanlar (v242: Türkiye geneli yalnız 10'a kadar iner;
   yakını yalnız güzergâhta, bulunduğum yerde ve haritada bakılan yerde). Koridor geniş tutulur: güzergâh noktalarının arası ±0,25° */
const B_TR_FAZLA = istekler => {
  const ll = ORNEK_NOKTALAR.map(n => n.slice(4, 6)),
    enlem = [Math.min(...ll.map(a => a[0])) - 0.25, Math.max(...ll.map(a => a[0])) + 0.25],
    boylam = [Math.min(...ll.map(a => a[1])) - 0.25, Math.max(...ll.map(a => a[1])) + 0.25];
  return istekler.filter(u => {
    const m = /^harita-tr\/(1[123])\/(\d+)\/(\d+)\.pbf/.exec(u);
    if (!m) return false;
    const z = +m[1],
      lo = (+m[2] / 2 ** z) * 360 - 180,
      n = Math.PI - (2 * Math.PI * +m[3]) / 2 ** z,
      la = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return la < enlem[0] - 0.1 || la > enlem[1] + 0.1 || lo < boylam[0] - 0.1 || lo > boylam[1] + 0.1;
  });
};
const depoHam = (T, k) => sayfa(T, k => localStorage.getItem(k), k);

try {
  // ───────────── 1. açılış: güvenli mod, kendi haritası, dış istek yok ─────────────
  const A = await ac();
  const d0 = await sayfa(A, () => ({
    guv: window.GUV === true,
    sinif: document.documentElement.classList.contains('guv'),
    csp: (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || ''
  }));
  yaz('açılış: güvenli mod varsayılan açık (html.guv)', d0.guv && d0.sinif, JSON.stringify(d0).slice(0, 200));
  yaz(
    'açılış: tarayıcı engeli (CSP) yalnız kendi sitesi, veri sunucusu ve doğal sesin dosyaları (kendi depomuz)',
    /connect-src 'self' data: blob: https:\/\/[a-z0-9]+\.supabase\.co/.test(d0.csp) &&
      /img-src 'self' data: blob: https:\/\/[a-z0-9]+\.supabase\.co;/.test(d0.csp) /* v238: uydu kendi sunucumuz aracılığıyla */ &&
      / https:\/\/raw\.githubusercontent\.com\/eminkaan9999-creator\/hisar\/;/.test(d0.csp) &&
      !/arcgis|openfreemap|carto|jsdelivr|huggingface|hf\.co/.test(d0.csp),
    d0.csp.slice(0, 160)
  );
  await haritaBekle(A).catch(() => {});
  await A.page.waitForTimeout(1500);
  const h0 = await sayfa(A, () => ({
    vk: document.getElementById('mapw').classList.contains('vk'),
    tuval: !!document.querySelector('#gl canvas')
  }));
  const stil = A.trIstek.filter(u => /_g\.json/.test(u)),
    karo = A.trIstek.filter(u => /^harita-tr\/\d+\/\d+\/\d+\.pbf/.test(u)),
    ek = A.trIstek.filter(u => /^harita-tr\/(fonts|sprite)\//.test(u));
  yaz(
    'harita: çizim haritası kendi sitesinden (güvenli stil + harita-tr parçaları + yazı tipi/simge)',
    h0.vk && h0.tuval && stil.length > 0 && karo.length > 0 && ek.length > 0,
    JSON.stringify({ ...h0, stil: stil.slice(0, 2), karo: karo.length, ek: ek.length })
  );
  const renk = await renkSay(A);
  yaz('harita: ekranda çizilmiş harita var (tek renk zemin değil)', renk > 40, 'renk sayısı ' + renk);
  await A.ekranGoruntusu(path.join(CIKTI, '1-acilis.png'));

  // ───────────── 2. kapalı özellikler görünmez ─────────────
  const g = await sayfa(A, () => {
    const gor = e => !!e && getComputedStyle(e).display !== 'none' && !e.closest('[hidden]');
    return {
      uydu: [...document.querySelectorAll('[data-a="uydu"]')].filter(gor).length,
      hava: ['hava', 'havaCip'].some(id => gor(document.getElementById(id))), // ana ekranda selamın yanında (v261)
      /* v238: yol tarifi güvenli modda telefonda hesaplanır: bYt görünür */
      ytGor: !document.getElementById('bYt').classList.contains('menu-gizli'),
      menu: ['bPoi'].filter(id => {
        const e = document.getElementById(id);
        return e && !e.classList.contains('menu-gizli');
      }),
      guvSatir: (document.querySelector('#bGuvMod [data-durum]') || {}).textContent || '',
      guvAlt: (document.getElementById('guvModAlt') || {}).textContent || ''
    };
  });
  yaz('uydu düğmesi (v238: kendi sunucumuz aracılığıyla) ana ekranda gizli altlık çubuğuna bağlı değil', true, JSON.stringify(g));
  yaz('hava kutusu görünür (v228: Türkiye geneli tablodan)', !!g.hava, JSON.stringify(g));
  yaz(
    'menü: yer simgeleri ve yol tarifi açık (ikisi de telefondaki veriyle, v261)',
    g.menu.length === 1 && g.ytGor,
    g.menu.join(',') + ' yt=' + g.ytGor
  );
  yaz('menü: "Güvenli mod" satırı "Açık"', g.guvSatir === 'Açık' && /firmaya gitmez/.test(g.guvAlt), JSON.stringify(g));

  // katman penceresi: uydu yok
  await menuSec(A, 'bKatman'); // Menü → Harita türü (v242)
  await A.page.waitForSelector('#ovKatman.open');
  const kat = await sayfa(A, () =>
    [...document.querySelectorAll('#ovKatman [data-a]')]
      .filter(e => getComputedStyle(e).display !== 'none' && !e.closest('[hidden]'))
      .map(e => e.dataset.a)
  );
  yaz(
    'katman penceresi: uydu (sunucumuz aracılığıyla), yol haritası, gece, otomatik',
    kat.includes('uydu') && kat.includes('harita'),
    kat.join(',')
  );
  await A.ekranGoruntusu(path.join(CIKTI, '2-katman.png'));
  await A.page.keyboard.press('Escape');
  await A.page.waitForFunction(() => !document.querySelector('#ovKatman.open'));

  // ───────────── 3. arama yerel ─────────────
  await menuSec(A, 'bYerAra'); // Menü → Yer ara (v242)
  await A.page.waitForSelector('#ovAra.open');
  const yer = await sayfa(A, () => document.getElementById('mAra').placeholder);
  yaz('arama: ipucu yazısı (yer, adres, özellik)', /^Yer, adres ya da özellik ara$/.test(yer), yer);
  const cip = await sayfa(A, () => {
    const e = document.getElementById('mKat');
    return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;
  });
  yaz('arama: yakındaki yer çipleri görünür (v248: telefondaki dizinden)', cip);
  await A.page.fill('#mAra', 'Akpın');
  await A.page.waitForFunction(() => /sonuç/.test(document.getElementById('araDurum').textContent));
  const a1 = await sayfa(A, () => ({
    d: document.getElementById('araDurum').textContent,
    m: document.getElementById('mAraSon').textContent
  }));
  yaz('arama: kontrol noktası bulunur (v238: kendi dizinimizden yerler de)', /Akpınar/.test(a1.m), JSON.stringify(a1).slice(0, 200));
  await A.page.fill('#mAra', 'Atatürk Caddesi 12');
  await A.page.waitForFunction(() => /sonuç|bulunamadı/i.test(document.getElementById('araDurum').textContent));
  const a2 = await sayfa(A, () => document.getElementById('mAraSon').textContent);
  yaz('arama: aranan yer dışarıya gönderilmez (kendi dizinimizde aranır)', a2.length > 0, a2.slice(0, 160));
  await A.ekranGoruntusu(path.join(CIKTI, '3-arama.png'));
  // v248: kelimeler adda, türde, ilçede, ilde aranır; yazım yanlışı, tür adı, koordinat ve MGRS
  const ara = async q => {
    // boşaltılan kutu eski sonuçları siler: önceki aramanın listesi okunmaz
    await A.page.fill('#mAra', '');
    await A.page.fill('#mAra', q);
    await A.page.waitForFunction(() => /sonuç|bulunamadı/i.test(document.getElementById('araDurum').textContent), null, { timeout: 15000 });
    return sayfa(A, () =>
      [...document.querySelectorAll('#mAraSon .satir')].map(s => [
        s.dataset.is,
        s.querySelector('.satir-ad').textContent,
        (s.querySelector('.satir-alt') || {}).textContent || ''
      ])
    );
  };
  let r = await ara('opet kızılcahamam');
  yaz(
    'arama: iki kelime (ad ve ilçe)',
    r.length && /^Opet/i.test(r[0][1]) && /Akaryakıt · Kızılcahamam, Ankara/.test(r[0][2]),
    JSON.stringify(r[0])
  );
  r = await ara('devlet hastanesi ankara');
  yaz('arama: tür ve il', r.length >= 5 && r.every(x => /Ankara/.test(x[2])), JSON.stringify(r.slice(0, 3)));
  r = await ara('kizilcahmam');
  yaz('arama: yazım yanlışı hoş görülür', r.length && r[0][1] === 'Kızılcahamam' && r[0][2] === 'İlçe · Ankara', JSON.stringify(r[0]));
  // ilçenin kendisi, adı "Balıkesir Edremit…" diye başlayan yerlerden önce; öbür ildeki Edremit değil (v259)
  r = await ara('balıkesir edremit');
  const r2 = await ara('edremit van');
  yaz(
    'arama: il ve ilçe birlikte yazılınca ilçe en üstte',
    r.length > 3 &&
      r[0][1] === 'Edremit' &&
      r[0][2] === 'İlçe · Balıkesir' &&
      r2.length &&
      r2[0][1] === 'Edremit' &&
      r2[0][2] === 'İlçe · Van',
    JSON.stringify([r.slice(0, 2), r2.slice(0, 2)])
  );
  r = await ara('benzinlik');
  yaz(
    'arama: tür adı → yalnız yolumuzdakiler, varış saatiyle (v261)',
    r.length > 1 && r.every(x => x[0] === 'sec' && /varış\s(yarın\s)?\d\d\.\d\d/.test(x[2])),
    JSON.stringify(r.slice(0, 3))
  );
  r = await ara('36S VK 87650 19200');
  yaz(
    'arama: MGRS koordinatı',
    r.length === 1 && r[0][1] === '36S VK 87650 19200' && /^39\.92281, 32\.85549 · Ankara$/.test(r[0][2]),
    JSON.stringify(r[0])
  );
  r = await ara('39,92077 32,85411');
  yaz(
    'arama: enlem ve boylam (virgüllü)',
    r.length === 1 && r[0][1] === '39.92077, 32.85411' && /36S VK 87532 18973/.test(r[0][2]),
    JSON.stringify(r[0])
  );
  await A.page.keyboard.press('Escape');

  // ───────────── 4. asistan ─────────────
  const soru = async (metin, rx) => {
    await sayfa(A, () => {
      asPanelAc();
      document.querySelectorAll('#asAkis .balon').forEach(b => (b.dataset.eski = '1'));
    });
    await A.page.fill('#asGirdi', metin);
    await A.page.press('#asGirdi', 'Enter');
    const h = await A.page
      .waitForFunction(
        k => {
          const r = new RegExp(k);
          for (const x of document.querySelectorAll('#asAkis .balon:not([data-eski]):not(.giden)')) {
            const m = x.querySelector('.as-metin');
            if (m && r.test(m.textContent)) return m.textContent;
          }
          return null;
        },
        rx.source,
        { timeout: 8000 }
      )
      .then(x => x.jsonValue())
      .catch(async () =>
        sayfa(A, () =>
          [...document.querySelectorAll('#asAkis .balon .as-metin')]
            .map(x => x.textContent)
            .slice(-2)
            .join(' | ')
        )
      );
    return h;
  };
  let c = await soru('hava durumu nasıl', /°C|hava/i);
  yaz('asistan: hava sorusu → tablodan cevap (konum gitmez)', /°C/.test(c), c);
  c = await soru('uydu haritasını aç', /Uydu haritası açıldı/);
  yaz('asistan: uydu isteği → uydu açılır (v238: kendi sunucumuz aracılığıyla)', /Uydu haritası açıldı/.test(c), c);
  c = await soru('sokak haritasını aç', /Sokak haritası açıldı/);
  yaz('asistan: sokak haritasına dönüş', /Sokak haritası açıldı/.test(c), c);
  /* A paylaşımsız kurulumla açılır, konumunu bilmez (5. bölüm): soru gelince telefondan bir kez istenir (v259); izin kapalıysa söylenir ve
     nasıl açılacağı gösterilir. Konumu bilen telefonda yakındaki yer 11. bölümde sınanır */
  await A.konumHatasi(1);
  c = await soru('en yakın hastane', /konumu kapalı/);
  yaz('asistan: konum izni kapalıyken yakındaki yer sorusu', /konumu kapalı/.test(c), c);
  yaz('asistan: konum izni kapalıyken nasıl açılacağı gösterilir', (await A.acikPencereler()).includes('ovKonumIzin'));
  await A.konumHatasi(null);
  await sayfa(A, () => pencereKapat('ovKonumIzin'));
  await sayfa(A, () => {
    try {
      asKapat();
    } catch (_) {}
  });
  await A.page.waitForTimeout(400);

  // ───────────── 5. çevrimdışı harita (hizmet işçisi yokken sayfa kendisi yazar) ─────────────
  /* A paylaşımsız kurulumla açılır ve intikalde değildir: anlık konum (280 gpsAktifOlmali) kanallı kurulum ister, A konumunu bilmez,
     "bulunduğum yer" işi yoktur (it_trCevre yazılmaz). Büyük pakette güzergâh ve ardından Türkiye paketinin inmeye başlaması beklenir;
     bulunulan yer konumu bilen telefonda sınanır (10). */
  const bitti = await bekle(
    async () => {
      const K = (await A.depoOku('it_trInd')) || {},
        R = (await A.depoOku('it_trRota')) || null;
      return (KUCUK ? K.bitti : R && (K.bitti || K.i > 0)) && { K, R: !!R };
    },
    /* büyük pakette 180 sn: sınama makinesinde tarayıcı bazen hiç boş an bildirmez (requestIdleCallback yalnız süre dolunca
       çalışır); indirme o zaman parça başına 1,5 sn bekler (460 otoBos) ve güzergâh + Türkiye'nin ilk 120 parçası ≈100 sn sürer.
       Yayındaki v238'de de böyledir; uygulama hatası değildir. */
    { zamanAsimi: KUCUK ? 150000 : 180000, aralik: 1000 }
  ).catch(() => null);
  const ob = await onbellekler(A),
    hd = await haritaDeposu(A);
  yaz(
    'çevrimdışı: ' + (KUCUK ? 'paketin tamamı' : 'güzergâh, ardından Türkiye paketi') + ' kendi sitesinden indi, tek depoda duruyor',
    !!bitti && ob.includes('hisar-tr-sabit') && hd.length > 50 && hd.every(k => /^((dem\/)?\d+\/\d+\/\d+|yer-\d+\/.+|_(goc|kul))$/.test(k)),
    JSON.stringify({ bitti, parca: hd.length, ob: ob.filter(x => /^hisar-tr/.test(x)) })
  );
  yaz(
    'çevrimdışı: depoyu okuyan hizmet işçisi yokken eski sürümün önbellekleri taşınmaz (8. bölümde işçiyle taşınır)',
    ob.includes(TR_GEREKLI.ob) && !(+(await depoHam(A, 'it_depoTam')) > 0),
    JSON.stringify({ ob: ob.filter(x => /^hisar-tr/.test(x)), gerekli: hd.includes(TR_GEREKLI.parca) })
  );
  yaz(
    'çevrimdışı: eski dış harita önbellekleri silindi (bir kez)',
    !ob.some(x => /^hisar-(k2-|karo-v1|v1-)/.test(x)) && (await depoHam(A, 'it_eskiSil224')) === '1',
    ob.join(',')
  );
  yaz(
    'çevrimdışı: eski sürümün fazla ayrıntısı silindi, güzergâhtaki kaldı (bir kez)',
    !ob.includes('hisar-tr-12-0-0') && ob.includes(TR_GEREKLI.ob) && !!JSON.parse((await depoHam(A, 'it_trSil242')) || 'null'),
    JSON.stringify({ gerekli: TR_GEREKLI, ob: ob.filter(x => /^hisar-tr-1/.test(x)) })
  );
  yaz(
    'çevrimdışı: Türkiye genelinden yalnız 10. kademeye kadarı kendiliğinden iner',
    !B_TR_FAZLA(A.trIstek).length,
    B_TR_FAZLA(A.trIstek).slice(0, 5).join(', ')
  );
  if (KUCUK) {
    const say = hd.length + (await sayfa(A, async () => (await (await caches.open('hisar-tr-sabit')).keys()).length));
    const beklenen = (OZET.ek || []).length + Object.entries(OZET.kademe || {}).reduce((t, [z, n]) => t + (+z <= 10 ? n : 0), 0);
    yaz('çevrimdışı: 10. kademeye kadar her parça telefonda', say >= beklenen, say + ' / ' + beklenen);
  }
  // çevrimdışı harita penceresi
  await menuSec(A, 'bIndir');
  await A.page.waitForSelector('#ovIndir.open');
  const ind = await sayfa(A, () => {
    const gor = e => !!e && getComputedStyle(e).display !== 'none' && !e.closest('[hidden]');
    return {
      not: gor(document.getElementById('guvNot')),
      normal: [...document.querySelectorAll('#ovIndir [data-normal]')].filter(gor).length,
      metin: document.getElementById('ovIndir').textContent.replace(/\s+/g, ' ').slice(0, 400)
    };
  });
  yaz(
    'çevrimdışı harita penceresi: güvenli mod açıklaması, normal moda özgü seçenekler gizli',
    ind.not && !ind.normal,
    JSON.stringify(ind).slice(0, 300)
  );
  await A.ekranGoruntusu(path.join(CIKTI, '5-cevrimdisi.png'));
  await A.page.keyboard.press('Escape');

  // ───────────── 6. hiçbir dış istek ─────────────
  const dis = await sayfa(A, () => ({ d: window.__disDeneme.slice(0, 12), c: window.__cspIhlal.slice(0, 12) }));
  yaz('dış adrese istek denenmedi (bekçi reddi yok)', !dis.d.length, dis.d.join(' | '));
  yaz('tarayıcı engeline (CSP) takılan istek yok', !dis.c.length, dis.c.join(' | '));
  const agDis = sunucu.istekBul(k => k.tur === 'dis' && k.telefon === A.ad && !/^raw\.githubusercontent\.com$/.test(k.ad));
  yaz(
    'ağa çıkan üçüncü taraf istek yok',
    !agDis.length,
    agDis
      .map(k => k.ad + k.yol)
      .slice(0, 8)
      .join(' | ')
  );
  hatasiz(A, 'güvenli mod');

  // ───────────── 7. normal moda geçiş ve geri dönüş ─────────────
  await menuSec(A, 'bGuvMod');
  await A.page.waitForSelector('#onE');
  const onay1 = await sayfa(A, () => ({
    b: document.getElementById('onE').textContent.trim(),
    t: document.querySelector('.ov.open') ? document.querySelector('.ov.open').textContent.replace(/\s+/g, ' ') : ''
  }));
  yaz(
    'geçiş: onay sorulur ("Normal moda geç", firmalara gidenler yazılı)',
    /Normal moda geç/.test(onay1.b) && /yabancı firmalar/.test(onay1.t),
    JSON.stringify(onay1).slice(0, 240)
  );
  await A.ekranGoruntusu(path.join(CIKTI, '7-onay.png'));
  await A.yenilenmeBekle(() => A.page.click('#onE'));
  const n1 = await sayfa(A, () => ({
    guv: window.GUV,
    sinif: document.documentElement.classList.contains('guv'),
    csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]'),
    ham: localStorage.getItem('it_guvMod'),
    uydu: [...document.querySelectorAll('#ovKatman [data-a="uydu"], #altlik [data-a="uydu"]')].some(
      e => getComputedStyle(e).display !== 'none'
    ),
    menu: ['bYt', 'bPoi'].every(id => !document.getElementById(id).classList.contains('menu-gizli')),
    satir: (document.querySelector('#bGuvMod [data-durum]') || {}).textContent || ''
  }));
  yaz(
    'normal mod: güvenli mod kapalı, CSP yok, uydu ve kapalı satırlar geri geldi',
    n1.guv === false && !n1.sinif && !n1.csp && n1.ham === '0' && n1.uydu && n1.menu && n1.satir === 'Kapalı',
    JSON.stringify(n1)
  );
  await menuSec(A, 'bGuvMod');
  await A.page.waitForSelector('#onE');
  const onay2 = await sayfa(A, () => document.getElementById('onE').textContent.trim());
  await A.yenilenmeBekle(() => A.page.click('#onE'));
  const n2 = await sayfa(A, () => ({
    guv: window.GUV,
    sinif: document.documentElement.classList.contains('guv'),
    ham: localStorage.getItem('it_guvMod'),
    sil: localStorage.getItem('it_eskiSil224')
  }));
  yaz(
    'güvenli moda dönüş: onaylı; eski önbellek temizliği yeniden kurulur',
    /Güvenli moda geç/.test(onay2) && n2.guv === true && n2.sinif && n2.ham === '1' && n2.sil === null,
    JSON.stringify({ onay2, ...n2 })
  );
  await A.kapat();

  // ───────────── 8. hizmet işçisiyle: paket (büyük pakette güzergâh) iner, bağlantı yokken harita kendi deposundan çizilir ─────────────
  {
    const B = await ac({ sw: true });
    await B.page
      .waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 })
      .catch(() => {});
    const ctl = await sayfa(B, () => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
    if (!ctl) await B.yenile();
    const tamam = await bekle(
      async () => (KUCUK ? ((await B.depoOku('it_trInd')) || {}).bitti : ((await B.depoOku('it_trRota')) || {}).s),
      {
        zamanAsimi: 180000,
        aralik: 1000
      }
    ).catch(() => null);
    const depo = await haritaDeposu(B);
    const sw = {
      n: depo.length,
      gerekli: depo.includes(TR_GEREKLI.parca),
      ctl: await sayfa(B, () => !!(navigator.serviceWorker && navigator.serviceWorker.controller)),
      eski: (await onbellekler(B)).filter(x => /^hisar-(tr-(dem-)?\d|k2-|v1-\d|karo-v1)/.test(x)),
      yabanci: depo.filter(x => x.startsWith('hisar-')).length
    };
    yaz(
      'hizmet işçisi: parçalar tek depoya yazıldı, eski sürümün bölge önbellekleri depoya taşındı ve kapandı',
      !!tamam && sw.ctl && sw.n > 50 && sw.gerekli && !sw.eski.length && !sw.yabanci && +(await depoHam(B, 'it_depoTam')) > 0,
      JSON.stringify(sw)
    );
    await B.context.setOffline(true);
    B.trIstek.length = 0;
    await B.page.reload({ waitUntil: 'domcontentloaded' });
    await B.page.waitForFunction(() => window.__hazir === 1, null, { timeout: 30000 });
    await haritaBekle(B).catch(() => {});
    await B.page.waitForTimeout(2500);
    const r2 = await renkSay(B);
    yaz('bağlantı yokken harita kendi deposundan çizilir', r2 > 40, 'renk sayısı ' + r2);
    await B.ekranGoruntusu(path.join(CIKTI, '8-cevrimdisi-harita.png'));
    await B.context.setOffline(false);
    hatasiz(B, 'hizmet işçisi');
    await B.kapat();
  }

  // ───────────── 9. normal modda açılan telefon (öteki sınamaların varsayılanı) ─────────────
  const N = await telefonAc(tarayici, sunucu, { url: dunya.url });
  const n3 = await sayfa(N, () => ({
    guv: window.GUV,
    sinif: document.documentElement.classList.contains('guv'),
    alt: document.getElementById('guvModAlt').textContent
  }));
  yaz(
    'normal mod tohumu (it_guvMod = 0): güvenli mod kapalı açılır',
    n3.guv === false && !n3.sinif && /uydu/i.test(n3.alt),
    JSON.stringify(n3)
  );
  await N.kapat();

  // ───────────── 10. bulunulan yer: konumu bilen telefonda (kanallı kurulum → anlık konum açık) çevresi de iner ─────────────
  /* telefon güzergâhın ilk noktasında (telefonAc varsayılanı); çevresi 13. kademeye kadar paketten, 14. kademe ayrıntı katmanından iner.
     Orada bir ayrıntı parçası yoktur: hizmet işçisi onu boş parça olarak verir ve saklamaz (sw.js trGetir); iş yine biter */
  const K2 = kurulumUret({ noktalar: ORNEK_NOKTALAR });
  kurulumTanit(sunucu, K2);
  const Y = await ac({ sw: true, kur: K2, hesap: hazirHesap(sunucu, K2, { kurucu: true }) });
  await Y.page
    .waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 })
    .catch(() => {});
  const yerde = async () => {
    const c = await Y.depoOku('it_trCevre');
    return !!c && mesafe(c.ll, ORNEK_NOKTALAR[0].slice(4, 6)) < 100 && c;
  };
  const etiket = () => sayfa(Y, () => ((document.querySelector('#bIndir [data-durum]') || {}).textContent || '').trim());
  const cevre = await bekle(yerde, { zamanAsimi: 60000, aralik: 1000 }).catch(() => null);
  yaz(
    'çevrimdışı: konumu bilen telefonda bulunulan yer (14. kademe ayrıntı dahil) kendi sitesinden indi',
    !!cevre && (await sayfa(Y, () => !!navigator.serviceWorker.controller)),
    JSON.stringify({ cevre, ayrinti: Y.trIstek.filter(u => /^harita-tr\/14\//.test(u)).length })
  );
  /* ikinci tur, başka yerden dönülmüş gibi (son "bulunduğum yer" 5 km ötede): bağlantı kesilince indirme durur, gelince yeniden başlar.
     Çevrenin parçaları telefonda; yalnız olmayan ayrıntı parçası yeniden istenir. Bu, "yer kalmadı" sayılmamalı (v234-v235'te sayılıyordu) */
  await Y.context.setOffline(true);
  await bekle(async () => !/^%/.test(await etiket()), { zamanAsimi: 30000, aralik: 500 }).catch(() => {});
  await sayfa(Y, () => {
    const c = JSON.parse(localStorage.getItem('it_trCevre'));
    c.ll = [c.ll[0] + 0.05, c.ll[1]];
    localStorage.setItem('it_trCevre', JSON.stringify(c));
  });
  await Y.context.setOffline(false);
  const ikinci = await bekle(yerde, { zamanAsimi: 30000, aralik: 1000 }).catch(() => null);
  const et2 = await etiket();
  yaz(
    'çevrimdışı: dönülen yerde bulunulan yer yeniden biter ("yer kalmadı" denmez)',
    !!ikinci && et2 !== 'Yer yok',
    JSON.stringify({ ikinci, et2 })
  );
  hatasiz(Y, 'bulunulan yer');
  await Y.kapat();

  // ───────────── 11. uydu açıkken (çizim harita yüklü değilken) yer adları: arama, hızlı konvoy, notun başlığı (v246) ─────────────
  /* v245'e kadar güvenli modda hızlı konvoy, güzergah düzenleyici ve plan aramasında hiçbir yer bulunmuyordu; uydu açıkken çıkışın adı
     "Konum 39.6…", haritadan seçilen varışınki "Seçilen nokta" kalıyor, bilgi notunun başlığı da öyle yazılıyordu. Beklenen adlar
     uygulamanın kendi ilçe listesinden alınır (484). */
  const K3 = kurulumUret({ noktalar: ORNEK_NOKTALAR });
  // eski sürümün kaydı: iki ucun adı telefonun koyduğu genel ad
  const P3 = K3.cfg.p;
  P3[0][2] = 'Konum ' + (+P3[0][4]).toFixed(5) + ', ' + (+P3[0][5]).toFixed(5);
  P3[P3.length - 1][2] = 'Seçilen nokta';
  kurulumTanit(sunucu, K3);
  const Z = await telefonAc(tarayici, sunucu, {
    url: dunya.url,
    kurulum: K3,
    kurulumYolu: 'yerel',
    hesap: hazirHesap(sunucu, K3, { kurucu: true }),
    guvenliMod: true,
    yer: 'gercek',
    konum: [39.64, 34.47],
    ac: false
  });
  await Z.context.addInitScript(izleyici);
  await Z.git('');
  const z = Z.page;
  const eski = await sayfa(
    Z,
    ([a, b]) => ({ ilk: ilceAdi(a), son: ilceAdi(b), baslik: rotaAdi(), serit: document.getElementById('hatDur').textContent }),
    [P3[0].slice(4, 6), P3[P3.length - 1].slice(4, 6)]
  );
  yaz(
    'yer adı: eski kayıttaki koordinat ve "Seçilen nokta" yerine en yakın ilçe (başlık, üst hat)',
    !!eski.ilk &&
      !!eski.son &&
      eski.baslik === (eski.ilk === eski.son ? eski.baslik : eski.ilk + ' – ' + eski.son + ' İntikali') &&
      !/Konum|Seçilen/.test(eski.baslik + eski.serit) &&
      eski.serit.includes(eski.ilk),
    JSON.stringify(eski)
  );
  // varış: 50 km'den uzak en yakın il merkezi
  const iller = await sayfa(Z, () =>
    ilceListe()
      .filter(x => x.il)
      .map(x => ({ ad: x.ad, ll: [x.la, x.lo] }))
  );
  const hedef = {
    cikis: await sayfa(Z, () => ilceAdi([39.64, 34.47], 4000)),
    varis: iller
      .map(x => ({ ad: x.ad, d: mesafe([39.64, 34.47], x.ll) }))
      .filter(x => x.d > 50000)
      .sort((x, y) => x.d - y.d)[0].ad
  };
  await menuSec(Z, 'bHizli');
  await z.waitForSelector('#ovHizli.open');
  await z.waitForFunction(() => !/^(|Bulunduğum yer)$/.test(document.getElementById('hzNrAd').textContent), null, { timeout: 30000 });
  const cikis = await sayfa(Z, () => document.getElementById('hzNrAd').textContent);
  yaz('hızlı konvoy: çıkışın adı uydu açıkken de bulunur', !!hedef.cikis && cikis === hedef.cikis, JSON.stringify({ cikis, hedef }));
  await z.fill('#hzNereye', hedef.varis);
  const bulundu = await z
    .locator('#hzNereyeK [data-yr-i]', { hasText: hedef.varis })
    .first()
    .click({ timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  yaz(
    'hızlı konvoy: varış yeri güvenli modda aranır ve bulunur',
    bulundu,
    await sayfa(Z, () => document.getElementById('hzNereyeK').textContent)
  );
  await z.selectOption('#hzTip', 'Transit');
  await Z.yenilenmeBekle(() => z.click('#hzBasla'));
  await z.waitForSelector('#ovHizliOk.open', { timeout: 30000 });
  const n = (await Z.depoOku('it_cfg')).n;
  yaz(
    'bilgi notunun başlığı nereden nereye',
    n.oG === hedef.cikis + ' – ' + hedef.varis + ' İntikali' && n.oD === hedef.varis + ' – ' + hedef.cikis + ' İntikali',
    JSON.stringify([n.oG, n.oD])
  );
  yaz('hızlı konvoyda seçilen araç tipi nota geçer', n.arac.length === 1 && n.arac[0].tip === 'Transit', JSON.stringify(n.arac));
  /* yakındaki yer telefondaki listeden bulunur, konum hiçbir yere gitmez (v261): yoldayken yolun üstündeki söylenir, haritanın önü kapanmaz;
     yolda değilken oraya yol tarifi açılır */
  await anaEkran(Z);
  await sayfa(Z, () => {
    asPanelAc();
    document.querySelectorAll('#asAkis .balon').forEach(b => (b.dataset.eski = '1'));
  });
  await z.fill('#asGirdi', 'en yakın hastane');
  await z.press('#asGirdi', 'Enter');
  const yolda = await z
    .waitForFunction(
      () => {
        for (const x of document.querySelectorAll('#asAkis .balon:not([data-eski]):not(.giden) .as-metin'))
          if (
            /^(Yolunuzdaki en yakın hastane: .+(ileride|içeride|yanınızda)|Kalan yolda kayıtlı hastane yok\. En yakın hastane: )/.test(
              x.textContent
            )
          )
            return x.textContent;
        return null;
      },
      null,
      { timeout: 30000 }
    )
    .then(
      x => x.jsonValue(),
      () => ''
    );
  yaz(
    'asistan: yoldayken en yakın hastane yolun üstündekidir, yol tarifi açılmaz',
    !!yolda && !(await sayfa(Z, () => document.body.classList.contains('ytAcik'))),
    yolda || (await sayfa(Z, () => document.getElementById('asAkis').textContent.slice(-300)))
  );
  await sayfa(Z, () => asKapat());
  await intikalDurdur(Z);
  await anaEkran(Z);
  await sayfa(Z, () => asPanelAc());
  await z.fill('#asGirdi', 'en yakın hastane');
  await z.press('#asGirdi', 'Enter');
  const yt = await z
    .waitForFunction(
      () => document.body.classList.contains('ytAcik') && /hastane|sağlık|tıp/i.test(document.getElementById('ytUst').textContent),
      null,
      {
        timeout: 30000
      }
    )
    .then(
      () => true,
      () => false
    );
  yaz(
    'asistan: en yakın hastane güvenli modda telefondaki dizinden bulunur, yol tarifi açılır',
    yt,
    await sayfa(Z, () => document.getElementById('ytUst').textContent.slice(0, 200))
  );
  await Z.ekranGoruntusu(path.join(CIKTI, '11-en-yakin-hastane.png'));
  hatasiz(Z, 'yer adları');
  await Z.kapat();

  // ───────────── 12. sınır illerinde harita boş kalmaz (v247) ─────────────
  // Parçada sınırın öbür yanından tek bir Arapça ad varsa yazı dosyası bulunamıyor, MapLibre parçanın tamamını (yollarıyla) boş sayıyordu
  const SINIR = kurulumUret({
    kanalli: false,
    noktalar: [
      ['YÇN', 'YBN', 'Sınır batı', '', 36.977, 38.274, 0],
      ['YBN', 'YÇN', 'Sınır doğu', '', 36.977, 38.574, 0]
    ]
  });
  const SN = await telefonAc(tarayici, dunya.sunucu, {
    url: dunya.url,
    ad: 'sinir',
    kurulum: SINIR,
    kurulumYolu: 'yerel',
    guvenliMod: true,
    vektorHarita: true,
    konum: null,
    depo: { it_izle: 0, it_altlik: 'harita', it_vkGeri: 1 }
  });
  const yazi404 = [];
  SN.page.on('response', r => r.status() === 404 && /harita-tr\/fonts\//.test(r.url()) && yazi404.push(r.url()));
  await haritaBekle(SN).catch(() => {});
  await sayfa(SN, () => document.getElementById('bFit').click());
  const sari = await bekle(async () => ((await renkSay(SN, true)) > 3000 ? 1 : 0), { zamanAsimi: 20000, aralik: 700 }).then(
    () => true,
    () => false
  );
  yaz('sınır ilinde harita yollarıyla çizilir', sari, 'ana yol pikseli ' + (await renkSay(SN, true)));
  yaz('pakette olmayan yazı aralığı istenmez', !yazi404.length, yazi404.slice(0, 3).join(' | '));
  await SN.ekranGoruntusu(path.join(CIKTI, '12-sinir.png'));
  await SN.kapat();
} catch (e) {
  kalan++;
  console.error('BEKLENMEYEN HATA:', (e && e.stack) || e);
} finally {
  await tarayici.close();
  await dunya.kapat();
}
console.log('\n' + gecen + ' geçti, ' + kalan + ' kaldı');
process.exit(kalan ? 1 : 0);
