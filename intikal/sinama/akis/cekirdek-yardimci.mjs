// Çekirdek alanının sınama yardımcıları: hızlandırılmış saatle konum yürütme, kısa deneme güzergahı, kayıttan durum okuma.
//
// Saat: her telefon kendi sahte saatiyle açılır (Playwright page.clock). Saat kendiliğinden akar; `ilerlet` onu ileri sarar ve
// aradaki bütün zamanlayıcıları (setInterval/setTimeout) çalıştırır. Böylece 15 dakikalık duruş ya da 6 saatlik intikal
// gerçekte saniyeler sürer; konumların zaman damgası da (sahte konum Date.now() kullanır) sahte saatten gelir.
import { telefonAc, bekle, mesafe } from '../dunya.mjs';

/** Kısa deneme güzergahı (uydurma yer adları): batıya doğru düz, noktalar arası ≈4 km, toplam ≈12 km. */
export const KISA_NOKTALAR = [
  ['YÇN', 'YBN', 'Kocapınar', '', 39.7, 34.5, 0],
  ['YKN-1', 'YKN-2', 'Dereköy', '', 39.7, 34.4533, 0],
  ['YKN-2', 'YKN-1', 'Ilıca', '', 39.7, 34.4066, 1],
  ['YBN', 'YÇN', 'Tepeören', '', 39.7, 34.3599, 0]
];

/** Güzergah çizgisi (noktaların [enlem, boylam] dizisi) ve her noktanın baştan uzaklığı (m). */
export function cizgi(noktalar) {
  const L = noktalar.map(p => [p[4], p[5]]),
    D = [0];
  for (let i = 1; i < L.length; i++) D.push(D[i - 1] + mesafe(L[i - 1], L[i]));
  return { L, D, top: D[D.length - 1] };
}

/** Güzergahın baştan `m` metre ötesindeki nokta (bacak içinde doğrusal) ve o bacağın yönü (derece). */
export function yolNoktasi(c, m) {
  m = Math.max(0, Math.min(c.top, m));
  let i = 1;
  while (i < c.D.length - 1 && c.D[i] < m) i++;
  const a = c.L[i - 1],
    b = c.L[i],
    o = (m - c.D[i - 1]) / (c.D[i] - c.D[i - 1] || 1);
  const r = Math.PI / 180,
    y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r),
    x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return { ll: [a[0] + (b[0] - a[0]) * o, a[1] + (b[1] - a[1]) * o], yon: Math.round((Math.atan2(y, x) / r + 360) % 360) };
}

/** Sayfada çalışır: canlı zamanlayıcıları sayar (6 saatlik sınamada birikme var mı diye) ve görünen her bildirim şeridi
 * (toast) metnini kaydeder (sahte saat sıçrarken kısa süreli şerit kaçmasın). */
function zamanlayiciSayaci() {
  window.__toastlar = [];
  // şeride (#toast) yazılan her metin (aynı anda art arda yazılan iki şerit de) yakalanır. Kanca belgeden önce kurulur:
  // açılıştaki şerit (uygulama betiği DOMContentLoaded'dan önce çalışabilir) de kaçmaz
  const d = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  if (d)
    Object.defineProperty(Node.prototype, 'textContent', {
      configurable: true,
      enumerable: d.enumerable,
      get() {
        return d.get.call(this);
      },
      set(v) {
        if (v && this.id === 'toast') window.__toastlar.push(String(v));
        d.set.call(this, v);
      }
    });
  const Z = (window.__zs = { aralik: new Set(), sure: new Set(), toplamAralik: 0 });
  const si = window.setInterval,
    ci = window.clearInterval,
    st = window.setTimeout,
    ct = window.clearTimeout;
  window.setInterval = function (...a) {
    const id = si.apply(this, a);
    Z.aralik.add(id);
    Z.toplamAralik++;
    return id;
  };
  window.clearInterval = function (id) {
    Z.aralik.delete(id);
    return ci.call(this, id);
  };
  window.setTimeout = function (f, ...a) {
    let id = 0;
    const sar = typeof f === 'function' ? (...b) => (Z.sure.delete(id), f(...b)) : f;
    id = st.call(this, sar, ...a);
    Z.sure.add(id);
    return id;
  };
  window.clearTimeout = function (id) {
    Z.sure.delete(id);
    return ct.call(this, id);
  };
}

/**
 * Sahte saatli telefon açar. `saat`: başlangıç zamanı (ms); `onceBetik`: uygulamadan önce sayfada çalışacak işlev.
 * Diğer seçenekler telefonAc ile aynı. Kısa link (`kurulumYolu: 'link'`) ve `linkEki` desteklenir.
 */
export async function saatliTelefon(tarayici, sunucu, sec) {
  const t = await telefonAc(tarayici, sunucu, { ...sec, ac: false });
  await t.page.clock.install({ time: sec.saat || Date.now() });
  await t.context.addInitScript(zamanlayiciSayaci);
  if (sec.onceBetik) await t.context.addInitScript(sec.onceBetik); // uygulamadan önce çalışacak ek betik (ör. izin durumu)
  const yol = sec.kurulumYolu || (sec.kurulum ? 'link' : 'yok');
  await t.git(sec.kurulum && yol === 'link' ? '#a=' + sec.kurulum.kisa.kod + (sec.linkEki || '') : '');
  return t;
}

/** Sahte saati `ms` ileri sarar. Kısa süre (≤2 sn) bütün zamanlayıcı ve karelerle işletilir (runFor); uzun süre en çok 30 sn'lik
 * sıçramalarla geçilir (fastForward: her zamanlayıcı sıçrama başına en çok bir kez çalışır, telefonun bir süre cebe konup
 * çıkarılması gibi). runFor, haritanın her karede çalışan gezinme döngüsü yüzünden 30 sn için ≈13 sn sürer; sıçrama ≈0,25 sn. */
export async function ilerlet(t, ms, parca = 30000) {
  if (ms <= 2000) return t.page.clock.runFor(ms);
  for (let kalan = ms; kalan > 0; kalan -= parca) await t.page.clock.fastForward(Math.min(parca, kalan));
}

/** Sayfanın sahte saati (ms). */
export const sayfaSaati = t => t.page.evaluate(() => Date.now());

/**
 * Güzergah boyunca sürüş: `dan` metreden `a` metreye `hiz` m/sn ile, her `adimSn` saniyede bir konum bildirerek.
 * Her adımda sahte saat adim kadar ilerler. `kadar` (async) doğru dönerse durur. Dönüş: { m, iz: [{ m, t }] } (t: sayfa saati).
 */
export async function surus(t, c, { dan, a, hiz = 25, adimSn = 10, dogruluk = 8, kadar = null } = {}) {
  const iz = [],
    adim = hiz * adimSn * (a >= dan ? 1 : -1);
  let m = dan;
  for (;;) {
    const n = yolNoktasi(c, m);
    const son = (adim > 0 && m >= a) || (adim < 0 && m <= a);
    await t.konumAyarla(n.ll[0], n.ll[1], { hiz: son ? 0 : hiz, yon: adim > 0 ? n.yon : (n.yon + 180) % 360, dogruluk });
    iz.push({ m, t: await sayfaSaati(t) });
    if (kadar && (await kadar(m))) break;
    if (son) break;
    await ilerlet(t, adimSn * 1000);
    m = adim > 0 ? Math.min(a, m + adim) : Math.max(a, m + adim);
  }
  return { m, iz };
}

/** Aynı yerde bekleyiş: `dk` dakika boyunca her `adimSn` saniyede bir durağan konum (hız 0). */
export async function bekleyis(t, ll, { dk, adimSn = 30, dogruluk = 8 } = {}) {
  const son = (await sayfaSaati(t)) + dk * 60000;
  for (;;) {
    await t.konumAyarla(ll[0], ll[1], { hiz: 0, yon: null, dogruluk });
    if ((await sayfaSaati(t)) >= son) break;
    await ilerlet(t, adimSn * 1000);
  }
}

/** Kayıttaki intikal durumu (yan etkisiz: yalnız yerel depo okunur). */
export async function kayit(t, yon) {
  return t.page.evaluate(y => {
    const j = k => {
      try {
        return JSON.parse(localStorage.getItem(k));
      } catch (_) {
        return null;
      }
    };
    const yn = y || j('it_yon') || 'G';
    return {
      yon: yn,
      s: j('it_s_' + yn) || {},
      takip: j('it_takip'),
      arsiv: j('it_arsiv'),
      son: j('it_son_' + yn),
      basT: j('it_basT'),
      dugme: (document.querySelector('#bStart span') || {}).textContent || '',
      durdur: document.getElementById('bStart').classList.contains('stop')
    };
  }, yon || null);
}

/** Uygulamanın kendi onay penceresinde (#ovOnay) "Evet" ya da "Vazgeç"e basar; sorunun başlığını döndürür. */
export async function onayYanit(t, evet = true) {
  await t.page.waitForSelector('#ovOnay.open #onE', { state: 'visible' });
  const baslik = await t.page.textContent('#onT');
  await t.page.click(evet ? '#onE' : '#onH');
  await t.page.waitForSelector('#ovOnay:not(.open)', { state: 'attached' });
  return baslik;
}

/** Uygulamanın kendi yenilemesini (location.replace/reload) bekler: eylemden sonra YENİ belge hazır olmalı. Sahte saatli
 * telefonda performance.timeOrigin yenilemede değişmeyebildiği için eski belge bir işaretle ayırt edilir. */
export async function yenilenmeBekle(t, eylem, { zamanAsimi = 30000 } = {}) {
  await t.page.evaluate(() => (window.__eskiBelge = 1));
  await eylem();
  await t.page.waitForFunction(() => !window.__eskiBelge && window.__hazir === 1 && !document.getElementById('acilis'), null, {
    timeout: zamanAsimi,
    polling: 100
  });
  return t;
}

/** Bildirim şeridinde (toast) metin görünene dek bekler; sayfa açıldığından beri görünmüş şeritlere de bakar. */
export async function toastBekle(t, desen, { zamanAsimi = 15000 } = {}) {
  return bekle(
    async () => {
      const L = await t.page.evaluate(() => window.__toastlar || []);
      return L.find(m => desen.test(m)) || null;
    },
    { zamanAsimi, aciklama: 'toast gelmedi: ' + desen }
  );
}

/** Sayfadaki canlı zamanlayıcı sayısı, yerel depo boyu (karakter), DOM düğümü ve (çöp toplandıktan sonra) JS yığını. */
export async function olcum(t) {
  const cdp = await t.context.newCDPSession(t.page);
  try {
    await cdp.send('HeapProfiler.collectGarbage');
    const h = await cdp.send('Runtime.getHeapUsage');
    const s = await t.page.evaluate(() => {
      let ls = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        ls += k.length + (localStorage.getItem(k) || '').length;
      }
      const Z = window.__zs || { aralik: new Set(), sure: new Set(), toplamAralik: 0 };
      return {
        aralik: Z.aralik.size,
        toplamAralik: Z.toplamAralik,
        sure: Z.sure.size,
        depo: ls,
        dom: document.getElementsByTagName('*').length
      };
    });
    return { ...s, yigin: Math.round(h.usedSize / 1048576) };
  } finally {
    await cdp.detach().catch(() => {});
  }
}
