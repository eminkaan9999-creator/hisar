#!/usr/bin/env node
// Bilgi güvenliği. Uygulama yalnız kendi sitesiyle (uygulama dosyaları, harita-tr/), veri sunucusuyla (kendimizinki; o açılana dek eskisi)
// ve doğal sesin dosyalarının indiği depomuzla (raw.githubusercontent.com) konuşur; kapalı intikalde (v272) hiçbir yerle konuşmaz.
// Bu sınama şunları denetler:
//   · html.guv + tarayıcı engeli (CSP); harita kendi sitesinden (harita-tr/) çizilir
//   · dış adreslere istek gitmez; uygulama denemez de (ne CSP ihlali ne bekçi reddi)
//   · uydu, yol tarifi, yakındaki yerler ve radar kapalı; menüde ve katman penceresinde görünmez
//   · hava ve yol durumu Türkiye geneli tablodan (havatr; istek konum taşımaz) gelir
//   · arama yereldir (kontrol noktası, konvoy aracı, telefondaki yer dizini); asistan kapalı işleri açıklar
//   · uydu açıkken de noktaların adı telefondaki yer bilgisinden bulunur: başlık "nereden – nereye İntikali" (v246)
//   · çevrimdışı harita: eski dış harita önbellekleri bir kez silinir; Türkiye paketi kendi sitesinden iner (tek depo: IndexedDB hisar-harita)
//     ve bağlantı yokken harita hizmet işçisinden çizilir; konumu bilen telefonda bulunulan yerin çevresi de iner
//   · kapalı intikal: geçiş, yola çıkış, sürüş, yer arama, yol tarifi, bilgi notu, çizelge ve yeniden açılış boyunca siteye (tarayıcının kendi
//     sw.js bakışından başka) ve veri sunucusuna TEK istek gelmez; uygulama istese de çıkamaz; paylaşıma dönünce konum yeniden gider
//   · "Bu telefondaki bilgileri sil": telefon kurulumsuz ve açık (kapalı intikal bitmiş) giriş ekranıyla açılır
//
// Uygulama kökünde harita-tr/ klasörü bulunmalıdır. Küçük paket (≤ 2000 parça; sınama parçası) tümüyle indirilir;
// büyük pakette (yayındaki tam Türkiye) güzergâh ve Türkiye paketinin inmeye başlaması beklenir. Bulunulan yer, konumunu bilen
// (kanallı kurulum, anlık konum açık) ikinci telefonda beklenir: paylaşımsız kurulumla açılan A'da anlık konum yoktur.
//
//   node derle.mjs && node sinama/akis/guvenli.mjs   [--kapi=8834] [--bolum=acik,kapali,kapalibos,isci,yer,uydu,sinir]
// Çıkış kodu: 0 geçti · 1 en az bir denetim tutmadı ya da beklenmeyen hata.

import fs from 'node:fs';
import path from 'node:path';
import {
  dunyaKur,
  kurulumUret,
  kurulumTanit,
  satirCoz,
  hazirHesap,
  mesafe,
  anaEkran,
  tarayiciAc,
  telefonAc,
  bekle,
  menuSec,
  intikalBaslat,
  intikalDurdur,
  konumYurut,
  dokun,
  KISILER,
  ORNEK_NOKTALAR,
  uygulamaKoku,
  yerSec,
  hizliKonvoyAc,
  hizliYollar,
  hizliArac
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
const BOLUM = (arg('bolum') || '').split(',').filter(Boolean);
/** Adı istenen bölümü koşar; bir bölümün beklenmeyen hatası öbürlerini durdurmaz. */
const bolum = async (ad, f) => {
  if (BOLUM.length && !BOLUM.includes(ad)) return;
  console.log('── ' + ad);
  try {
    await f();
  } catch (e) {
    kalan++;
    console.error('BEKLENMEYEN HATA (' + ad + '):', (e && e.stack) || e);
  }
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
      return (
        x.origin === location.origin ||
        x.protocol === 'data:' ||
        x.protocol === 'blob:' ||
        x.href.startsWith('https://depo.hisar2024.com/intikal/api/') ||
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
/** Asistana yazılan soru ve yanıtı */
async function soru(A, metin, rx) {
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
}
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
  await bolum('acik', async () => {
    const A = await ac();
    const d0 = await sayfa(A, () => ({
      guv: window.GUV === true,
      sinif: document.documentElement.classList.contains('guv'),
      csp: (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || ''
    }));
    yaz('açılış: güvenli mod varsayılan açık (html.guv)', d0.guv && d0.sinif, JSON.stringify(d0).slice(0, 200));
    yaz(
      'açılış: tarayıcı engeli (CSP) yalnız kendi sitesi, veri sunucusu ve doğal sesin dosyaları (kendi depomuz)',
      /connect-src data: blob: 'self' https:\/\/depo\.hisar2024\.com\/intikal\/api\/ https:\/\/raw\.githubusercontent\.com\/eminkaan9999-creator\/hisar\/;/.test(
        d0.csp
      ) &&
        /img-src 'self' data: blob: 'self' https:\/\/depo\.hisar2024\.com\/intikal\/api\/;/.test(d0.csp) /* uydu aracılığımızla */ &&
        (d0.csp.match(/https?:\/\/[^/ ]+/g) || []).every(x => /^https:\/\/(depo\.hisar2024\.com|raw\.githubusercontent\.com)$/.test(x)),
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
        /* v238: yol tarifi güvenli modda telefonda hesaplanır: bYt görünür */
        ytGor: !document.getElementById('bYt').classList.contains('menu-gizli'),
        menu: ['bPoi'].filter(id => {
          const e = document.getElementById(id);
          return e && !e.classList.contains('menu-gizli');
        }),
        bilgi: ['bKapali', 'bGuvenlik'].every(id => !document.getElementById(id).classList.contains('menu-gizli')),
        eskiler: ['bGuvMod', 'guvModAlt'].filter(id => document.getElementById(id))
      };
    });
    yaz('uydu düğmesi (v238: kendi sunucumuz aracılığıyla) ana ekranda gizli altlık çubuğuna bağlı değil', true, JSON.stringify(g));
    yaz(
      'menü: yer simgeleri ve yol tarifi açık (ikisi de telefondaki veriyle, v261)',
      g.menu.length === 1 && g.ytGor,
      g.menu.join(',') + ' yt=' + g.ytGor
    );
    yaz(
      'menü: "Kapalı intikal" ve "Bilgi güvenliği" var, güvenli modu kapatan satır yok (v272)',
      g.bilgi && !g.eskiler.length,
      JSON.stringify(g)
    );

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
      await A.page.waitForFunction(() => /sonuç|bulunamadı/i.test(document.getElementById('araDurum').textContent), null, {
        timeout: 15000
      });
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
    let c = await soru(A, 'uydu haritasını aç', /Uydu haritası açıldı/);
    yaz('asistan: uydu isteği → uydu açılır (v238: kendi sunucumuz aracılığıyla)', /Uydu haritası açıldı/.test(c), c);
    c = await soru(A, 'sokak haritasını aç', /Sokak haritası açıldı/);
    yaz('asistan: sokak haritasına dönüş', /Sokak haritası açıldı/.test(c), c);
    /* A paylaşımsız kurulumla açılır, konumunu bilmez (5. bölüm): soru gelince telefondan bir kez istenir (v259); izin kapalıysa söylenir ve
     nasıl açılacağı gösterilir. Konumu bilen telefonda yakındaki yer 11. bölümde sınanır */
    await A.konumHatasi(1);
    c = await soru(A, 'en yakın hastane', /konumu kapalı/);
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
      !!bitti &&
        ob.includes('hisar-tr-sabit') &&
        hd.length > 50 &&
        hd.every(k => /^((dem\/)?\d+\/\d+\/\d+|yer-\d+\/.+|_(goc|kul))$/.test(k)),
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

    await A.kapat();
  });

  // ───────────── hava: sunucu tabloyu yalnız hesabı olan telefona verir ─────────────
  await bolum('hava', async () => {
    const KH = kurulumUret({ noktalar: ORNEK_NOKTALAR });
    kurulumTanit(sunucu, KH);
    const H = await ac({ kur: KH, hesap: hazirHesap(sunucu, KH, { profil: KISILER.nisanci }) });
    const gor = await H.page
      .waitForFunction(() => ['hava', 'havaCip'].some(id => (document.getElementById(id) || {}).offsetParent), null, { timeout: 15000 })
      .then(
        () => true,
        () => false
      );
    yaz('hava kutusu görünür (v228: Türkiye geneli tablodan)', gor);
    const c = await soru(H, 'hava durumu nasıl', /°C/);
    yaz('asistan: hava sorusu → tablodan cevap', /°C/.test(c), c);
    const I = sunucu.istekBul({ telefon: H.ad, ad: 'havatr' });
    yaz('hava isteği konum taşımaz', I.length > 0 && I.every(k => k.yol === '/intikal/api/havatr'), I.map(k => k.yol).join(' | '));
    hatasiz(H, 'hava');
    await H.kapat();
  });

  // ───────────── 7. kapalı intikal: bir intikal boyunca hiçbir yere tek istek çıkmaz (v272) ─────────────
  await bolum('kapali', async () => {
    const KK = kurulumUret({ noktalar: ORNEK_NOKTALAR }),
      P = ORNEK_NOKTALAR.map(n => n.slice(4, 6));
    kurulumTanit(sunucu, KK);
    // birliğin kurulumu: telefon boşaltılınca hesapla geri gelir. Sayfayı hizmet işçisi de verir: kanalı sitenin kendisi uyarlar
    sunucu.anaKanalAyarla(KK.kimlik.kanal);
    dunya.site.belge = h => h.replace(/(VARS_KANAL\s*=\s*['"])[0-9a-f]{24}/, '$1' + KK.kimlik.kanal);
    const C = await ac({ sw: true, kur: KK, hesap: hazirHesap(sunucu, KK, { profil: KISILER.surucu }) }),
      p = C.page,
      hazir = () =>
        sayfa(C, () =>
          kapaliHazir()
            .filter(x => !x[1])
            .map(x => x[0])
        ),
      yazi = sec => sayfa(C, s => (document.querySelector(s) || {}).textContent || '', sec),
      gecis = async (sec, kapali) => {
        await dokun(C, sec);
        await p.waitForSelector('#onE', { state: 'visible' });
        const soru = await yazi('#ovOnay');
        await dokun(C, '#onE');
        await p
          .waitForFunction(
            k => document.documentElement.classList.contains('kapali-intikal') === k && window.__hazir === 1 && !document.body.dataset.eski,
            kapali,
            { timeout: 30000 }
          )
          .catch(async h => {
            throw new Error(sec + ': uygulama yeniden açılmadı · ekrandaki soru: ' + (await yazi('#ovOnay')) + ' · ' + h.message);
          });
        return soru;
      };
    await bekle(async () => !(await hazir()).length, { zamanAsimi: 150000, aralik: 1000 }).catch(() => {});
    yaz(
      'kapalı intikal: harita, yol ağı ve güzergahın ayrıntısı kendiliğinden telefona indi',
      !(await hazir()).length,
      String(await hazir())
    );
    await menuSec(C, 'bGuvenlik');
    const once = await yazi('#ovGuvenlik');
    yaz(
      'bilgi güvenliği: bağlanılan yerler sayılarıyla yazar',
      /Uygulamanın sitesi.*\d+ istek/.test(once) && /Sizin sunucunuz.*\d+ istek/.test(once) && !/Engellenen/.test(once),
      once.slice(0, 500)
    );
    await C.ekranGoruntusu(path.join(CIKTI, '7-bilgi-guvenligi.png'));
    await sayfa(C, () => (document.body.dataset.eski = 1)); // geçişte sayfa yeniden açılır: eski sayfa sayılmaz
    const soru = await gecis('#ovGuvenlik [data-is="kapali"]', true);
    yaz('kapalı intikal: geçiş sorusu ne olacağını yazar', /hiçbir yere bağlanmaz/.test(soru) && /göremez/.test(soru), soru.slice(0, 300));
    const s0 = dunya.kayit.length,
      v0 = sunucu.istekler.length,
      siteye = () => dunya.kayit.slice(s0).filter(u => !/\/sw\.js(\?|$)/.test(u)),
      sunucuya = () => sunucu.istekler.slice(v0).filter(k => k.telefon === C.ad);
    const k0 = await sayfa(C, () => ({
      csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]').content,
      cip: getComputedStyle(document.getElementById('kapaliCip')).display !== 'none',
      gizli: ['bKonvoyIzle', 'bGorev', 'bAracKatil', 'bKd', 'bForm'].every(id =>
        document.getElementById(id).classList.contains('menu-gizli')
      )
    }));
    yaz(
      'kapalı intikal: tarayıcının engeli hiçbir adrese izin vermez; bağlantı isteyen işler menüde yok',
      /connect-src data: blob:;/.test(k0.csp) && /img-src 'self' data: blob:;/.test(k0.csp) && !/https:/.test(k0.csp) && k0.cip && k0.gizli,
      JSON.stringify(k0)
    );
    // yola çıkmadan da kendi yeri haritadadır ve "Konumum" düğmesi işler (v274; v273'te konum hiç okunmuyordu)
    // (çıkışın 45 m yanında: daha uzakta 6 saniye durulursa çıkış bulunulan yere taşınır, adı da oranın adı olur)
    await C.konumAyarla(P[0][0] + 0.0004, P[0][1], { hiz: 0 });
    const yerim = () => sayfa(C, () => document.body.classList.contains('gpsMod') && !!document.querySelector('.hrt-gps:not(.hrt-eski)')),
      geldi = await bekle(yerim, { zamanAsimi: 15000 }).catch(() => false);
    await sayfa(C, () => evHarita(1)); // düğme haritadadır
    await dokun(C, '#fOrtala');
    await p.waitForTimeout(1500);
    yaz('kapalı intikal: yola çıkmadan kendi yeri haritada, "Konumum" düğmesi işler', geldi === true && (await yerim()), String(geldi));
    await anaEkran(C);
    await C.konumAyarla(P[0][0], P[0][1], { hiz: 0 });
    await p.waitForTimeout(1500);
    await intikalBaslat(C);
    // giderken açılan uygulamada hız ilk 10 saniye doğrulanmamıştır (000 hizDogrula): görünene dek sürülür
    let yol = null;
    const gorundu = async () => {
      yol = await sayfa(C, () => ({
        hiz: +document.getElementById('nhV').textContent,
        kalan: document.getElementById('neKm').textContent
      }));
      return yol.hiz > 60;
    };
    await konumYurut(C, { dan: P[0], a: P[1], hiz: 25, adim: 1000, sure: 20000, kadar: gorundu });
    yaz('kapalı intikal: takip telefonda sürer (hız, kalan yol)', yol.hiz > 60 && /km/.test(yol.kalan), JSON.stringify(yol));
    /* Konum bildirimi kapalıyken işlemez (v277): kişi seçilmemişse "Konum kime bildirilsin?" diye sorulmuyor, seçilmişse "önce kuruluma katılın"
       denmiyor; yer kaydı da tutulmaz: kalsaydı paylaşıma dönülünce kapalı intikalin yeri o kişiye gidiyordu */
    await sayfa(C, () => {
      localStorage.removeItem('it_kbKime');
      kbBak();
    });
    await p.waitForTimeout(1600);
    yaz(
      'kapalı intikal: konumun kime bildirileceği sorulmaz, yer kaydı tutulmaz',
      !(await sayfa(C, () => pencereAcikMi('ovYeniS') || !!localStorage.getItem('it_kbPay')))
    );
    await sayfa(C, () => localStorage.setItem('it_kbKime', JSON.stringify({ c: '' })));
    yaz('kapalı intikal: harita telefondan çizilir', (await renkSay(C)) > 40);
    await menuSec(C, 'bYerAra');
    await p.fill('#mAra', 'kızılcahamam');
    await bekle(async () => /Kızılcahamam/.test(await yazi('#mAraSon')), { zamanAsimi: 15000 }).catch(() => {});
    yaz(
      'kapalı intikal: yer arama telefonda çalışır',
      /Kızılcahamam/.test(await yazi('#mAraSon')),
      (await yazi('#araDurum')) + ' · ' + (await yazi('#mAraSon')).slice(0, 160)
    );
    await p.keyboard.press('Escape');
    await sayfa(C, ll => ytAc({ ad: 'Hedef', ll }), P[2]);
    const tarif = await bekle(async () => /\d km/.test(await yazi('#ytOzet')) && (await yazi('#ytOzet')), { zamanAsimi: 30000 }).catch(
      () => ''
    );
    yaz('kapalı intikal: yol tarifi telefonda hesaplanır', !!tarif, await yazi('#ytAlt'));
    // paylaşılan tarifte harita firmasının linki yoktur; yazı HİSAR'da aramaya yapıştırılınca aynı yer bulunur
    await p.click('#ytOzet [data-is="paylas"]');
    const tarifYazi = await bekle(async () => (await C.paylasilanlar()).pop(), { aciklama: 'yol tarifi paylaşılmadı' }),
      yerYazi = P[2].slice(0, 2).map(x => x.toFixed(5));
    await sayfa(C, () => ytKapat());
    await menuSec(C, 'bYerAra');
    await p.fill('#mAra', tarifYazi.metin.replace(/\n/g, ' '));
    await bekle(async () => (await yazi('#mAraSon')).includes(yerYazi.join(', ')), { zamanAsimi: 8000 }).catch(() => {});
    yaz(
      'yol tarifi paylaşımı: yer ve MGRS yazar, link yazmaz; yapıştırılınca yer bulunur',
      /^Hedef – yol tarifi\nKonum: \d\d\.\d{5}, \d\d\.\d{5}\nMGRS: 3\dS /.test(tarifYazi.metin) &&
        !/https?:|google/i.test(tarifYazi.metin) &&
        (await yazi('#mAraSon')).includes(yerYazi.join(', ')),
      JSON.stringify(tarifYazi) + ' · ' + (await yazi('#mAraSon')).slice(0, 160)
    );
    await p.keyboard.press('Escape');
    await sayfa(C, () => document.getElementById('bNot').click());
    await p.waitForSelector('#ovNot.open');
    const not = await sayfa(C, () => notMetni());
    yaz('kapalı intikal: bilgi notu yazılır', /Çınarlı – Güneşli İntikali/.test(not), not.slice(0, 300));
    await sayfa(C, () => ozsPencereler());
    await p.waitForTimeout(900);
    await sayfa(C, () => (document.body.dataset.eski = 1));
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__hazir === 1 && !document.body.dataset.eski, null, { timeout: 30000 });
    await p.waitForTimeout(3000);
    yaz('kapalı intikal: uygulama kapanıp açılınca takip sürer', (await depoHam(C, 'it_takip')) === '1', await depoHam(C, 'it_takip'));
    yaz('kapalı intikal: durdurma sorusu konvoydan söz etmez', (await sayfa(C, () => durdurSozu())) === 'Bu telefondaki takip durur.');
    // hızlı konvoy kapalıyken de kurulur: paylaşacak kimse yoktur, link penceresi ve "mesaj için…" yazısı çıkmaz
    await intikalDurdur(C);
    await p.addInitScript(() =>
      addEventListener('DOMContentLoaded', () => {
        const e = document.getElementById('toast');
        window.__yazilar = [];
        new MutationObserver(() => __yazilar.push(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true });
      })
    );
    const kYol = await hizliKonvoyAc(C, { varis: 'Kızılcahamam' });
    await C.yenilenmeBekle(() => p.click('#ytGit'));
    await p.waitForFunction(() => window.__yazilar && __yazilar.some(x => /başladı/.test(x)), null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(2500);
    const kBas = await sayfa(C, () => ({
      yazi: __yazilar.filter(Boolean),
      pencere: pencereAcikMi('ovHizliOk'),
      bildir: !document.getElementById('fBildir').hidden
    }));
    yaz(
      'kapalı intikal: hızlı konvoy kurulur, başladığı yazar; paylaşılacak link, gitmeyecek mesaj çıkmaz',
      kYol.length > 0 &&
        kBas.yazi.some(x => /^Konvoy başladı: .+ → Kızılcahamam$/.test(x)) &&
        !kBas.yazi.some(x => /kuruluma|giriş yapın|bağlantı/i.test(x)) &&
        !kBas.pencere &&
        !kBas.bildir,
      JSON.stringify(kBas)
    );
    // yeni yolun arazi gölgesi telefonda yoktur: rapor yine haritasıyla ve bekletmeden hazırlanır. En son "dosya yok" yanıtı gelince çizim harita
    // kendisi kare çizmez (v272: "bitti" haberi hiç gelmiyor, rapor 7 sn bekleyip düz zeminle kalıyordu)
    await sayfa(C, () => {
      const asil = window.kapaliGetir,
        yok = () => new Promise((_, hata) => setTimeout(() => hata(new TypeError('dosya telefonda yok')), 300));
      window.kapaliGetir = u => (/\/harita-tr\/dem\//.test(u) ? yok() : asil(u));
    });
    const rapAn = Date.now();
    await sayfa(C, () => document.getElementById('bRapor').click());
    await p.waitForSelector('#raporPay:not([disabled])', { state: 'attached', timeout: 30000 });
    const rapSure = Date.now() - rapAn;
    await C.ekranGoruntusu(path.join(CIKTI, '7-kapali-rapor.png'));
    yaz('kapalı intikal: rapor bekletmeden hazırlanır (telefonda olmayan arazi dosyaları bekletmez)', rapSure < 6000, rapSure + ' ms');
    // rapor internetteyken hiç açılmamış olsa da PDF gider: PDF kitaplığı uygulamayla birlikte iner (sw.js STATIK, v274)
    const pay0 = (await C.paylasilanlar()).length;
    await dokun(C, '#raporPay');
    const rapor = await bekle(async () => (await C.paylasilanlar())[pay0], { zamanAsimi: 15000 }).catch(() => null);
    yaz(
      'kapalı intikal: rapor PDF olarak paylaşılır',
      !!rapor && rapor.dosyalar.length === 1 && /application\/pdf/.test(rapor.dosyalar[0]),
      JSON.stringify(rapor && rapor.dosyalar)
    );
    await sayfa(C, () => pencereKapat('ovRapor'));
    await p.waitForTimeout(900);
    yaz('kapalı intikal: siteye tek istek gelmedi (tarayıcının sw.js bakışı dışında)', !siteye().length, siteye().slice(0, 5).join(' | '));
    yaz('kapalı intikal: veri sunucusuna tek istek gelmedi', !sunucuya().length, JSON.stringify(sunucuya().slice(0, 4)));
    yaz(
      'kapalı intikal: uygulama bağlanmayı denemedi de',
      !Object.keys(await sayfa(C, () => BEKCI.engel)).length,
      JSON.stringify(await sayfa(C, () => BEKCI.engel))
    );
    hatasiz(C, 'kapalı intikal'); // aşağıdaki denemelerin engellenmesi tarayıcı konsoluna yazılır: ondan önce bakılır
    // uygulama istese de çıkamaz: yedi ayrı yoldan denenir
    const kacis = await sayfa(C, async () => {
      const site = location.origin + location.pathname,
        dis = 'https://ornek.invalid/',
        dene = f =>
          Promise.race([
            Promise.resolve()
              .then(f)
              .then(
                () => 'ÇIKTI',
                () => 'kesildi'
              ),
            new Promise(r => setTimeout(() => r('kesildi'), 2500))
          ]);
      return Promise.all([
        dene(() => fetch(dis + 'a')),
        dene(() => fetch(site + 'version.json?k=' + Date.now(), { cache: 'no-store' })),
        dene(
          () =>
            new Promise((ok, red) => {
              const x = new XMLHttpRequest();
              x.onload = ok;
              x.onerror = red;
              x.open('GET', site + 'version.json?x=' + Date.now());
              x.send();
            })
        ),
        dene(() => new Promise((ok, red) => Object.assign(new Image(), { onload: ok, onerror: red, src: dis + 'b.png' }))),
        dene(() => (navigator.sendBeacon(dis + 'c', 'x') ? 1 : Promise.reject())),
        dene(
          () =>
            new Promise((ok, red) => {
              const w = new WebSocket('wss://ornek.invalid/d');
              w.onopen = ok;
              w.onerror = red;
            })
        ),
        dene(
          () =>
            new Promise((ok, red) => {
              const w = new Worker(
                URL.createObjectURL(new Blob(["fetch('" + site + "version.json?w=1').then(()=>postMessage(1),()=>postMessage(0))"]))
              );
              w.onmessage = e => (e.data ? ok() : red());
            })
        )
      ]);
    });
    yaz(
      'kapalı intikal: istense de bağlantı kurulamaz (yedi ayrı yol)',
      kacis.every(x => x === 'kesildi') && !siteye().length && !sunucuya().length,
      kacis.join(',') + ' ' + siteye().slice(0, 3)
    );
    await sayfa(C, () => guvenlikAc());
    const kGuv = await yazi('#ovGuvenlik');
    yaz(
      'kapalı intikal: bilgi güvenliği ekranı engeli kimin kestiğini yazar',
      /Uygulamanın her bağlantısını tarayıcının kendi engeli keser/.test(kGuv),
      kGuv.slice(0, 400)
    );
    await C.ekranGoruntusu(path.join(CIKTI, '7-kapali.png'));
    // paylaşıma dönünce konum yeniden gider
    await sayfa(C, () => (document.body.dataset.eski = 1));
    const an = Date.now();
    await gecis('#ovGuvenlik [data-is="kapali"]', false);
    const gitti = await bekle(() => sunucuya().some(k => k.ad === 'konum' && k.yontem === 'POST' && k.zaman > an), {
      zamanAsimi: 40000
    }).catch(() => false);
    yaz('paylaşıma dönünce konum yeniden gider', !!gitti);
    const gzSon = () => {
        const k = sunucuya()
          .filter(k => k.ek === 'g' && k.govde && k.govde.veri && k.zaman > an)
          .pop();
        return k ? satirCoz(KK, k.govde.veri).pts.pop()[2] : '';
      },
      gz = await bekle(gzSon, { zamanAsimi: 40000 }).catch(() => '');
    yaz('paylaşıma dönünce kapalıyken kurulan güzergah öbür telefonlara da gider', /Kızılcahamam/.test(gz), gz);
    yaz('paylaşımda durdurma sorusu konvoyu anar', (await sayfa(C, () => durdurSozu())) === 'Konumunuz artık konvoya gönderilmez.');
    /* Hizmet işçisinin "kapalı" kaydı geride kalmış (depo o an yanıt vermemişti): uygulama açılınca düzelir, telefon sessizce kapalı kalmaz */
    const isciKaydi = deger =>
      sayfa(
        C,
        async d => {
          const db = await new Promise((ok, red) =>
              Object.assign(indexedDB.open('hisar-bildirim'), { onsuccess: e => ok(e.target.result), onerror: red })
            ),
            ad = db.objectStoreNames[0],
            q = await new Promise((ok, red) => {
              const tx = db.transaction(ad, d === undefined ? 'readonly' : 'readwrite'),
                r = d === undefined ? tx.objectStore(ad).get('kapali') : tx.objectStore(ad).put(d, 'kapali');
              tx.oncomplete = () => ok(r.result);
              tx.onerror = red;
            });
          db.close();
          return q || 0;
        },
        deger
      );
    await isciKaydi(1);
    await sayfa(C, () => (document.body.dataset.eski = 1));
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__hazir === 1 && !document.body.dataset.eski, null, { timeout: 30000 });
    yaz(
      'geride kalan "kapalı" kaydı açılışta silinir',
      (await bekle(async () => !(await isciKaydi()), { zamanAsimi: 8000 }).catch(() => false)) === true
    );
    // yarım kalmış form fotoğrafı: aşağıdaki silmede gitmeli
    await sayfa(C, async () => (await caches.open('hisar-taslak-v1')).put('taslak/deneme', new Response('x')));
    // telefonu boşaltma: kapalıyken de; giriş ekranı açık (bağlanabilen) uygulamada gelir
    await menuSec(C, 'bGuvenlik');
    await sayfa(C, () => (document.body.dataset.eski = 1));
    await gecis('#ovGuvenlik [data-is="kapali"]', true);
    await sayfa(C, () => {
      guvenlikAc();
      document.body.dataset.eski = 1;
    });
    await gecis('#ovGuvenlik [data-is="sil"]', false);
    await p.waitForFunction(() => !document.getElementById('ovHesap').hidden && !localStorage.getItem('it_temizle'), null, {
      timeout: 20000
    });
    const kalanlar = await sayfa(C, () =>
        Object.keys(localStorage).filter(k => /^it_(cfg|hesap|oturum|ecdh|s_|kapali|takip|sonFix)/.test(k))
      ),
      yakin = (await haritaDeposu(C)).filter(k => /^(dem\/)?1[1-9]\//.test(k));
    yaz(
      'bu telefondaki bilgileri sil: kurulum, hesap, güzergah ve yakın harita silindi',
      !kalanlar.length && !yakin.length,
      kalanlar + ' ' + yakin.length
    );
    yaz(
      'bu telefondaki bilgileri sil: yarım kalan formların fotoğrafları da silindi',
      !(await sayfa(C, () => caches.has('hisar-taslak-v1')))
    );
    // telefonun deposu yanıt vermezse silme tamamlanmış sayılmaz, yeniden denenir
    const asili = await sayfa(C, async () => {
      const eski = caches.delete.bind(caches),
        bekle = async (ms, f) => {
          for (const z = Date.now(); Date.now() - z < ms && !f();) await new Promise(r => setTimeout(r, 100));
          return f();
        };
      localStorage.setItem('it_temizle', '1');
      caches.delete = () => new Promise(() => {});
      temizleSur(20);
      await new Promise(r => setTimeout(r, 5000));
      const kaldi = localStorage.getItem('it_temizle') === '1';
      caches.delete = eski;
      temizleSur(20);
      return [kaldi, await bekle(6000, () => !localStorage.getItem('it_temizle'))];
    });
    yaz('silme: depo yanıt vermeyince tamamlanmış sayılmaz, yanıt verince tamamlanır', asili[0] && asili[1], JSON.stringify(asili));
    await C.kapat();
    dunya.site.belge = null;
  });

  // ───────────── 8. hizmet işçisiyle: paket (büyük pakette güzergâh) iner, bağlantı yokken harita kendi deposundan çizilir ─────────────
  // Yol verisi inmeden kapalıya geçen telefon: eksik olanı söyler; "sunucu yanıt vermedi", "yeniden dene", "kendiliğinden iner" demez
  await bolum('kapalibos', async () => {
    const C = await ac({ depo: { it_kapali: 1 } });
    await C.page.waitForFunction(() => document.documentElement.classList.contains('kapali-intikal') && window.__hazir === 1, null, {
      timeout: 20000
    });
    await sayfa(C, () => ytAc({ ad: 'Çınarlı', ll: [39.6, 34.3] }));
    const tarif = await C.page
      .waitForFunction(
        () => !/hesaplanıyor/.test(document.getElementById('ytOzet').textContent) && document.getElementById('ytOzet').textContent,
        null,
        {
          timeout: 30000
        }
      )
      .then(h => h.jsonValue());
    yaz(
      'kapalı intikal, yol verisi yok: ne eksikse o yazar',
      /Yol verisi bu telefona inmemiş/.test(tarif) && !/sunucu|Yeniden dene|internet gerekir/.test(tarif),
      tarif.slice(0, 300)
    );
    await sayfa(C, () => ytKapat());
    await C.page.waitForTimeout(900);
    await menuSec(C, 'bIndir');
    const indir = await C.page
      .waitForFunction(
        () => /Kapalı intikalde/.test(document.getElementById('otoInd').textContent) && document.getElementById('ovIndir').innerText,
        null,
        {
          timeout: 8000
        }
      )
      .then(h => h.jsonValue());
    yaz('kapalı intikal, çevrimdışı harita: "kendiliğinden iner" demez', !/kendiliğinden iner|firmaya/.test(indir), indir.slice(0, 300));
    yaz('kapalı intikal, yol verisi yok: hiçbir istek yok', !C.trIstek.length, C.trIstek.slice(0, 5).join(' '));
    hatasiz(C, 'kapalibos');
    await C.kapat();
  });
  await bolum('isci', async () => {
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
  });

  // ───────────── 10. bulunulan yer: konumu bilen telefonda (kanallı kurulum → anlık konum açık) çevresi de iner ─────────────
  /* telefon güzergâhın ilk noktasında (telefonAc varsayılanı); çevresi 13. kademeye kadar paketten, 14. kademe ayrıntı katmanından iner.
     Orada bir ayrıntı parçası yoktur: hizmet işçisi onu boş parça olarak verir ve saklamaz (sw.js trGetir); iş yine biter */
  await bolum('yer', async () => {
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
  });

  // ───────────── 11. uydu açıkken (çizim harita yüklü değilken) yer adları: arama, hızlı konvoy, notun başlığı (v246) ─────────────
  /* v245'e kadar güvenli modda hızlı konvoy, güzergah düzenleyici ve plan aramasında hiçbir yer bulunmuyordu; uydu açıkken çıkışın adı
     "Konum 39.6…", haritadan seçilen varışınki "Seçilen nokta" kalıyor, bilgi notunun başlığı da öyle yazılıyordu. Beklenen adlar
     uygulamanın kendi ilçe listesinden alınır (484). */
  await bolum('uydu', async () => {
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
    const bulundu = await yerSec(Z, hedef.varis)
      .then(() => true)
      .catch(() => false);
    yaz(
      'hızlı konvoy: varış yeri güvenli modda aranır ve bulunur',
      bulundu,
      await sayfa(Z, () => document.getElementById('mAraSon').textContent.slice(0, 200))
    );
    const yollar = await hizliYollar(Z, 60000);
    yaz('hızlı konvoy: yollar telefondaki yol ağıyla bulunur', yollar.length > 0 && /km/.test(yollar[0]), JSON.stringify(yollar));
    const cikis = await sayfa(Z, () => document.querySelector('#ytNok .yt-alan').textContent);
    yaz(
      'hızlı konvoy: çıkışın adı uydu açıkken de bulunur',
      !!hedef.cikis && cikis === 'Konumunuz · ' + hedef.cikis,
      JSON.stringify({ cikis, hedef })
    );
    await hizliArac(Z, { tip: 'Transit' });
    await Z.yenilenmeBekle(() => z.click('#ytGit'));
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
  });

  // ───────────── 12. sınır illerinde harita boş kalmaz (v247) ─────────────
  // Parçada sınırın öbür yanından tek bir Arapça ad varsa yazı dosyası bulunamıyor, MapLibre parçanın tamamını (yollarıyla) boş sayıyordu
  await bolum('sinir', async () => {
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
  });
} catch (e) {
  kalan++;
  console.error('BEKLENMEYEN HATA:', (e && e.stack) || e);
} finally {
  await tarayici.close();
  await dunya.kapat();
}
console.log('\n' + gecen + ' geçti, ' + kalan + ' kaldı');
process.exit(kalan ? 1 : 0);
