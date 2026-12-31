// sinama/akis/cekirdek.mjs — çekirdek alanının kalıcı sınaması (takip, ilerleme, otomasyon, arşiv, eşitleme, devralma,
// canlı konum, bildirim, arka plan takibi, izleme linki, v220 uyumu, 6 saatlik hızlandırılmış intikal).
//
//   node sinama/akis/cekirdek.mjs                  bütün bölümler (≈10-11 dk)
//   node sinama/akis/cekirdek.mjs ilerleme devralma  yalnız verilen bölümler (liste: --liste)
//   --ekran=<klasör>    ekran görüntülerinin yeri (varsayılan sinama/cikti/cekirdek); ad: <ekran>-<durum>-<genişlik>.png
//   --v220=<kök>        v220 kopyası (içinde intikal/index.html olan klasör); "surum" bölümü için (ya da HISAR_V220)
//   --kapi=<n>          uygulama sunucusunun kapısı (verilmezse işletim sistemi boş bir kapı seçer); v220 sunucusu n+1
//
// Konum sınamaları sahte saatle çalışır (bkz. cekirdek-yardimci.mjs): 17 dakikalık duruş ya da 6 saatlik intikal saniyeler sürer.
// Doğrulamalar ekranla yetinmez: yerel depo (it_s_<yön>, it_takip, it_arsiv …) ve sahte sunucuya giden satırlar da denetlenir.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur,
  tarayiciAc,
  hazirHesap,
  menuSec,
  MENU,
  KISILER,
  dogrula,
  bekle,
  kurulumUret,
  kurulumTanit,
  satirCoz,
  ORNEK_NOKTALAR,
  izlemeDurumu,
  izlemedenCik,
  intikalBaslat,
  intikalDurdur,
  menuSayfaAc,
  anaEkran,
  haritaAc,
  panelAc,
  pencereKapat,
  uygulamaSun
} from '../dunya.mjs';
import {
  KISA_NOKTALAR,
  cizgi,
  yolNoktasi,
  saatliTelefon,
  ilerlet,
  sayfaSaati,
  surus,
  bekleyis,
  kayit,
  onayYanit,
  toastBekle,
  yenilenmeBekle,
  olcum
} from './cekirdek-yardimci.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.slice(ad.length + 3) : null;
};
const EKRAN = path.resolve(arg('ekran') || path.join(BURASI, '..', 'cikti', 'cekirdek'));
const KAPI = +(arg('kapi') || 0);
const yaz = (...a) => console.log(...a);
const DK = 60000;
/* Başka alanın kodundan gelen bilinen hata: 030 (harita) karo hatasında (dış karo sunucusu sınamada yok) katmanı hemen
   kaldırıyor; Leaflet o anda yüklenmekte olan karoyu işlerken haritasız kalıyor (TypeError … '_fadeAnimated'). Düzeltme isteği
   raporda (harita); burada başarısızlık sayılmaz, "(bilgi)" satırında ayrıca yazılır. */
const BILINEN_HATA = /reading '_fadeAnimated'/;
// sayfanın saat dilimiyle (telefonlar Europe/Istanbul) "SS.DD"
const hm = t =>
  new Date(t).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' }).replace(':', '.');

/** Ekran görüntüsü: iki telefon boyunda (390×844 ve 360×640) <ekran>-<durum>-<genişlik>.png. Not alanının üstteki
 * "… geçilmiştir / Notu aç" bandı açıksa önce kapatılır (bant hattı örter; bandın kendisi not alanının ekranıdır).
 * `hazirla(t)`: her boyutta çekimden önce çalışır (ör. gösterilecek öğeyi kaydırıp görünür kılmak). */
async function cek(
  t,
  ekran,
  durum,
  boyutlar = [
    [390, 844],
    [360, 640]
  ],
  hazirla = null
) {
  await t.page.evaluate(() => {
    const b = document.getElementById('banner');
    if (b && b.classList.contains('acik')) document.getElementById('bnKapat').click();
  });
  for (const [w, h] of boyutlar) {
    await t.page.setViewportSize({ width: w, height: h });
    await ilerlet(t, 700);
    if (hazirla) await hazirla(t);
    await t.ekranGoruntusu(path.join(EKRAN, ekran + '-' + durum + '-' + w + '.png'));
  }
  await t.page.setViewportSize({ width: 390, height: 844 });
  await ilerlet(t, 300);
}
/** Sunucudaki şifreli satırı çözer (yalnız doğrulama için). */
const satirIcerik = (o, ek = '', K = o.K) => {
  const s = o.sunucu.satir(K.kimlik.kanal, ek);
  return s ? satirCoz(K, s.veri) : null;
};
const olay = (s, k, t) => (s.e || []).find(e => e.k === k && e.t === t);
/** iz kaydından (surus dönüşü) güzergah metresine varılan anın sayfa saati (doğrusal ara değer) */
function izZamani(iz, m) {
  for (let i = 1; i < iz.length; i++)
    if (iz[i - 1].m <= m && iz[i].m >= m)
      return iz[i - 1].t + ((iz[i].t - iz[i - 1].t) * (m - iz[i - 1].m)) / Math.max(1, iz[i].m - iz[i - 1].m);
  return null;
}
/* Haritadaki işaretler: eski işaretleme (280 .gpsNok, 040 .bmk) ya da harita alanının yenisi (.hrt-gps, .hrt-arac) */
const GPS_SEC = '.gpsNok, .hrt-gps',
  ARAC_SEC = '.bmk, .hrt-arac';
/** Haritadaki işaretin (sec: GPS_SEC mavi nokta, ARAC_SEC araç) ekrandaki yeri ile haritanın görünen kısmı: harita kutusu
 * (#mapw), üstünü örten güzergah şeridi (#hat) ve altını örten panel / alt çubuk dışarıda. Uygulamanın ölçümünden bağımsız
 * hesaplanır. oran: işaretin görünen yükseklikte beklenen yeri (0,5 orta; takipte gidiş yönü yukarıyken 0,6). */
const aracOlc = (t, sec, oran = 0.5) =>
  t.page.evaluate(
    ([sec, oran]) => {
      const kutu = el => (el && el.getClientRects().length ? el.getBoundingClientRect() : null);
      const m = kutu(document.getElementById('mapw'));
      const ortu = r => r && r.width > 0 && r.height > 0 && r.left < m.right - 1 && r.right > m.left + 1;
      let ust = m.top,
        alt = m.bottom;
      const hat = kutu(document.getElementById('ustKap')); // arama çubuğu ve çipler ya da sürüş bandı (v248)
      if (ortu(hat) && hat.bottom > ust) ust = Math.min(hat.bottom, m.bottom);
      for (const id of ['panel', 'altNav']) {
        const r = kutu(document.getElementById(id));
        if (ortu(r) && r.top < alt) alt = Math.max(r.top, ust);
      }
      const el = document.querySelector(sec),
        ik = el && el.closest('.leaflet-marker-icon');
      if (!ik) return { yok: true };
      const a = ik.getBoundingClientRect(),
        h = alt - ust,
        w = m.right - m.left;
      return {
        x: Math.round(a.left),
        y: Math.round(a.top),
        ust: Math.round(ust),
        alt: Math.round(alt),
        h: Math.round(h),
        w: Math.round(w),
        dx: Math.round(a.left - (m.left + w / 2)),
        dy: Math.round(a.top - (ust + Math.max(120, h) * oran)),
        ic: a.left > m.left + 4 && a.left < m.right - 4 && a.top > ust + 4 && a.top < alt - 4
      };
    },
    [sec, oran]
  );
/** Büyük yazı benzetimi (çatı sınamasındaki gibi): :root'taki --y<n> yazı boyu değişkenleri kat ile çarpılır; 1 eski hâline döndürür. */
const buyukYazi = (t, kat) =>
  t.page.evaluate(kat => {
    const ad = new Set();
    for (const ss of document.styleSheets) {
      let kurallar;
      try {
        kurallar = ss.cssRules;
      } catch (_) {
        continue;
      }
      for (const k of kurallar) if (k.selectorText === ':root' && k.style) for (const pr of k.style) if (/^--y\d+$/.test(pr)) ad.add(pr);
    }
    const st = document.documentElement.style;
    for (const pr of ad) {
      st.removeProperty(pr);
      if (kat !== 1)
        st.setProperty(pr, 'calc(' + getComputedStyle(document.documentElement).getPropertyValue(pr).trim() + ' * ' + kat + ')');
    }
    return ad.size;
  }, kat);

// Yoldaki göstergelerin sığmayan yazıları: alttaki süre, yol ve varış; sürüş bandındaki yol ve saat (v248)
const kesikGosterge = t =>
  t.page.evaluate(() =>
    [...document.querySelectorAll('#neSure, #navEta .ana-eta-alt, #ybKm, #ybSaat')]
      .filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1)
      .map(e => e.textContent)
  );

/** Uygulamadan önce sayfada çalışır: Leaflet yüklenirken (window.L atanırken) Map.fitBounds sarılır. Her sığdırmada pay, harita
 * boyu, o anda şeridin ve panelin harita kutusunu gerçekten ne kadar örttüğü (uygulamanın ölçümünden bağımsız; panelin kayma
 * dönüşümü düşülür, her biri en çok harita boyunun yarısı) ve sığdırmanın varacağı yakınlık window.__sig'e yazılır. */
function sigdirmaKaydi() {
  const kutu = el => (el && el.getClientRects().length ? el.getBoundingClientRect() : null);
  const kayma = el => {
    try {
      const tf = getComputedStyle(el).transform;
      return tf && tf !== 'none' ? new DOMMatrixReadOnly(tf).m42 : 0;
    } catch (_) {
      return 0;
    }
  };
  // haritanın görünen kısmı: harita kutusunun üstünü örten üst kap (#ustKap), altını örten panel ya da alt çubuk
  const ortu = () => {
    const m = kutu(document.getElementById('mapw'));
    if (!m || !m.height) return null;
    const yatay = r => r && r.width > 0 && r.height > 0 && r.left < m.right - 1 && r.right > m.left + 1;
    let ust = 0,
      alt = 0;
    const hat = document.getElementById('ustKap'),
      rh = kutu(hat);
    if (yatay(rh)) ust = Math.max(0, rh.bottom - kayma(hat) - m.top);
    for (const id of ['panel', 'altNav']) {
      const el = document.getElementById(id),
        r = kutu(el);
      if (yatay(r)) alt = Math.max(alt, m.bottom - (r.top - kayma(el)));
    }
    // ölçüm (370) gibi: haritada en az 120 px kalmış sayılır
    ust = Math.min(ust, m.height / 2);
    return { ust: Math.round(ust), alt: Math.round(Math.min(alt, m.height - ust - 120)), h: m.height, w: m.width };
  };
  window.__ortu = ortu;
  window.__sig = [];
  let _L;
  Object.defineProperty(window, 'L', {
    configurable: true,
    get: () => _L,
    set(v) {
      _L = v;
      try {
        const fb = v.Map.prototype.fitBounds;
        v.Map.prototype.fitBounds = function (b, sec) {
          window.__harita = this;
          const bb = v.latLngBounds(b),
            sz = this.getSize(),
            k = {
              t: Date.now(),
              kart: document.body.classList.contains('ev'), // ana ekrandaki kartta kenar payları başkadır (390 render)
              hepsi: !(sec && sec.maxZoom) || document.body.classList.contains('ev'),
              tl: sec && sec.paddingTopLeft ? [...sec.paddingTopLeft] : [0, 0],
              br: sec && sec.paddingBottomRight ? [...sec.paddingBottomRight] : [0, 0],
              sz: { x: sz.x, y: sz.y },
              ortu: ortu(),
              b: { g: bb.getSouth(), b: bb.getWest(), k: bb.getNorth(), d: bb.getEast() }
            };
          // fitBounds'un varacağı yakınlık (kendi hesabıyla aynı; canlandırmalı sığdırmada yakınlık sonradan değişir)
          k.z = Math.min(
            sec && sec.maxZoom != null ? sec.maxZoom : Infinity,
            this.getBoundsZoom(bb, false, v.point(k.tl).add(v.point(k.br)))
          );
          window.__sig.push(k);
          return fb.call(this, b, sec);
        };
      } catch (_) {}
    }
  });
}

// ─────────────────────────────────────────── bölümler ───────────────────────────────────────────

const BOLUMLER = {
  ilerleme: {
    aciklama: 'başlat → çıkışta bekleyiş (mola yok) → noktalar → otomatik duraklama → varış → kendiliğinden bitiş → arşiv → dönüş',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR);
      const A = await o.telefon('A-ilerleme', { hesap: o.hesapA, konum: c.L[0] });
      await bekle(() => A.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('it_rb_')).length >= 3), {
        aciklama: 'yol verisi (3 bacak) önbelleğe gelmedi',
        zamanAsimi: 20000
      });
      await ilerlet(A, 3000);
      await cek(A, 'ana', 'hazir');
      await intikalBaslat(A);
      let s = await kayit(A);
      dogrula(s.takip === 1 && s.durdur && s.dugme === 'İntikali durdur', 'takip başlamadı: ' + JSON.stringify(s));

      // R2-06: çıkış noktasında 17 dk bekleyiş "mola" sayılmaz, hareket yazılmaz
      await bekleyis(A, c.L[0], { dk: 17 });
      s = await kayit(A);
      dogrula(
        !(s.s.g || []).includes(0) && !(s.s.e || []).some(e => e.t === 'mx'),
        'çıkışta bekleyiş mola/hareket yazdı: ' + JSON.stringify(s.s.e)
      );
      o.not('çıkışta 17 dk bekleyiş: mola ve hareket yazılmadı (R2-06)');

      // çıkış ve 1. nokta: geçiş saati noktanın hizasından geçilen an (R2-12)
      const s1 = await surus(A, c, { dan: 0, a: 6000 });
      await cek(A, 'ana', 'takip');
      s = await kayit(A);
      const e0 = olay(s.s, 0, 'gec'),
        e1 = olay(s.s, 1, 'gec');
      dogrula(e0 && e1, 'çıkış ya da 1. nokta geçilmedi: ' + JSON.stringify(s.s.g));
      const b0 = izZamani(s1.iz, 150),
        b1 = izZamani(s1.iz, c.D[1]);
      dogrula(Math.abs(e0.ts - b0) < 20000, 'hareket saati 150 m hizasında değil: ' + (e0.ts - b0) / 1000 + ' sn');
      dogrula(Math.abs(e1.ts - b1) < 20000, '1. nokta saati nokta hizasında değil: ' + (e1.ts - b1) / 1000 + ' sn');
      o.not(
        'hareket ve YKN-1 geçiş saatleri hizadan geçiş anında (fark ' +
          Math.round((e0.ts - b0) / 1000) +
          ' / ' +
          Math.round((e1.ts - b1) / 1000) +
          ' sn) (R2-12)'
      );
      const y1 = satirIcerik(o);
      dogrula(
        y1 && y1.p > 4000 && y1.cid && y1.sb > 0 && Array.isArray(y1.e),
        'sunucudaki konum satırı eksik: ' + JSON.stringify(y1 && { p: y1.p, cid: y1.cid, sb: y1.sb })
      );

      // otomatik duraklama: 17 dk aynı yerde → "duraklama" (R2-26); kalkışta bitiş saati 150 m'yi aşılan an
      const molaLL = yolNoktasi(c, 6000).ll;
      await bekleyis(A, molaLL, { dk: 17 });
      s = await kayit(A);
      const mx = (s.s.e || []).find(e => e.t === 'mx');
      dogrula(mx && mx.oto === 1 && !mx.bit, 'otomatik mola başlamadı: ' + JSON.stringify(s.s.e));
      dogrula(
        (s.s.it || []).some(i => /duraklama yapılmıştır/.test(i.txt)),
        'mola maddesi nötr "duraklama" değil: ' + JSON.stringify(s.s.it)
      );
      await bekle(() => A.page.evaluate(() => /Mola bitti/.test(document.getElementById('bNokta').textContent)), {
        aciklama: 'mola düğmesi yok'
      });
      dogrula(await A.page.evaluate(() => document.getElementById('bNokta').classList.contains('tkp-mola')), 'mola düğmesi biçimi yok');
      await cek(A, 'ana', 'mola');
      const s2 = await surus(A, c, { dan: 6000, a: 9800 });
      s = await kayit(A);
      const mx2 = (s.s.e || []).find(e => e.t === 'mx');
      dogrula(mx2 && mx2.bit, 'mola bitmedi');
      const cikis = s2.iz.find(x => x.m - 6000 > 150);
      // dururken konum 15 sn'de bir alınır (şarj, v248): bitiş saati en çok o kadar geç yazılır
      dogrula(
        mx2.bit - cikis.t > -2000 && mx2.bit - cikis.t < 17000,
        'mola bitişi 150 m eşiğinde değil: ' + (mx2.bit - cikis.t) / 1000 + ' sn'
      );
      dogrula(
        (s.s.it || []).some(i => /duraklama sona ermiştir/.test(i.txt)),
        'mola bitiş maddesi yok'
      );
      dogrula((s.s.g || []).includes(2), '2. nokta geçilmedi');
      o.not('otomatik duraklama 17 dk sonra yazıldı, "duraklama" cümlesiyle; bitiş saati 150 m eşiği (R2-26)');

      // varış: bitişe 1 km kala yazılmaz (v220 1,5 km önce "giriş yapıldı" yazıyordu: R2-11); bitişte yazılır
      await surus(A, c, { dan: 9800, a: c.top - 1000 });
      s = await kayit(A);
      dogrula(!olay(s.s, 3, 'var'), 'varış bitişe 1 km kala yazıldı (R2-11)');
      await surus(A, c, { dan: c.top - 1000, a: c.top });
      s = await kayit(A);
      dogrula(olay(s.s, 3, 'var'), 'varış yazılmadı');
      o.not('bitişe 1 km kala varış yazılmadı, bitişte yazıldı (R2-11)');
      // bitişte 2 dk duruş → takip kendiliğinden kapanır, son durum yayınlanır, arşiv (R2-05)
      await bekleyis(A, c.L[3], { dk: 3, adimSn: 20 });
      await bekle(async () => (await kayit(A)).takip === 0, { aciklama: 'varıştan sonra takip kapanmadı' });
      s = await kayit(A);
      dogrula(
        s.arsiv && !s.durdur && !s.son,
        'arşiv/düğme/son konum kaydı: ' + JSON.stringify({ arsiv: s.arsiv, durdur: s.durdur, son: s.son })
      );
      await bekle(
        () =>
          A.page.evaluate(
            () =>
              !document.getElementById('arsivKart').hidden && /İntikal tamamlandı/.test(document.getElementById('arsivKart').textContent)
          ),
        {
          aciklama: 'arşiv kartı görünmedi'
        }
      );
      await o.sunucu.bekle(() => olay(satirIcerik(o) || {}, 3, 'var'), { aciklama: 'son durum (varış) sunucuya yazılmadı' });
      dogrula(await A.page.evaluate(() => document.body.classList.contains('arsiv')), 'ana ekran arşiv görünümüne geçmedi');
      await cek(A, 'ana', 'arsiv');
      // biten intikalin güzergahı Planlar'a bir kez, kendiliğinden kaydedilir (370 bitenRotaKaydet; uygulama açıkken 5 dk'da bir denetler).
      // Kart "Planlar'a kaydedildi" demeden önce gerçekten kaydedilmiş olmalı
      const kartAlt = () =>
        A.page.evaluate(() => [!!localStorage.getItem('it_bitenPlan'), document.getElementById('arsivAlt').textContent]);
      const [kaydedildiMi, altOnce] = await kartAlt();
      dogrula(kaydedildiMi || !/Planlar'a kaydedildi/.test(altOnce), 'plan kaydedilmeden kart "kaydedildi" dedi: ' + altOnce);
      await ilerlet(A, 5 * 60000 + 5000);
      await bekle(() => A.page.evaluate(() => !!localStorage.getItem('it_bitenPlan')), {
        aciklama: "biten intikalin güzergahı Planlar'a kaydedilmedi (it_bitenPlan yok)",
        zamanAsimi: 20000
      });
      const planlar = o.sunucu
        .satirlar(o.K.kimlik.kanal, 'p')
        .map(x => {
          try {
            return satirCoz(o.K, x.veri);
          } catch (_) {
            return null;
          }
        })
        .filter(p => p && /^Kocapınar → Tepeören \(/.test(p.ad || ''));
      dogrula(
        planlar.length === 1 && planlar[0].n.length === 4 && !(planlar[0].a || []).length,
        'biten intikalin planı eksik ya da yinelenmiş: ' +
          JSON.stringify(planlar.map(p => ({ ad: p.ad, n: (p.n || []).length, a: (p.a || []).length })))
      );
      await bekle(async () => /Planlar'a kaydedildi/.test((await kartAlt())[1]), { aciklama: 'kaydedilen plan arşiv kartında yazmadı' });
      o.not(
        'biten intikalin güzergahı Planlar\'a bir kez kaydedildi: "' +
          planlar[0].ad +
          '" (4 nokta, araç bilgisi taşımadan); kart ancak o zaman "kaydedildi" dedi'
      );
      // arşiv kartı ana ekrandaki güzergah satırına dokununca açılır ("Tümü"ndeki satır v268'de Geçmiş intikaller oldu)
      await A.page.click('#anaGuz');
      await A.page.waitForSelector('#akDonus', { state: 'visible' });
      await cek(A, 'ana', 'arsiv-kart');
      o.not('varış → 2 dk duruşta takip kapandı, son durum yayınlandı, arşiv kartı çıktı, it_son silindi (R2-05, R2-13)');

      // dönüş: arşivden "Dönüş" → yön D, arşiv kalkar, hat ters
      await A.page.click('#akDonus');
      await bekle(async () => (await kayit(A)).yon === 'D', { aciklama: 'dönüşe geçilmedi' });
      s = await kayit(A);
      dogrula(!s.arsiv, 'dönüşte arşiv kalmadı olmalı');
      await bekle(() => A.page.evaluate(() => /Tepeören/.test((document.querySelector('#hatDur b') || {}).textContent || '')), {
        aciklama: 'dönüş hattı ters değil'
      });
      await cek(A, 'ana', 'donus');
      o.not('arşivden dönüş açıldı: yön D, hat Tepeören → Kocapınar');
    }
  },

  bant: {
    aciklama: 'ağır ağır çıkarken açılan "intikal başladı" bandı, araç hızlanınca haritanın üstünden kalkar',
    async kos(o) {
      const K = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' }); // kendi kanalı: öbür bölümlerin intikaline karışmaz
      kurulumTanit(o.sunucu, K);
      const c = cizgi(KISA_NOKTALAR),
        hs = hazirHesap(o.sunucu, K, { profil: KISILER.kurucu, kurucu: true }),
        T = await o.telefon('B-bant', { kurulum: K, hesap: hs, konum: c.L[0] }),
        acik = () => T.page.evaluate(() => document.getElementById('banner').classList.contains('acik'));
      await ilerlet(T, 3000);
      await intikalBaslat(T);
      await bekleyis(T, c.L[0], { dk: 1, adimSn: 10 });
      // kavşağa ağır ağır yanaşırken hareket yazılır, bant açılır
      const y = await surus(T, c, { dan: 0, a: 3000, hiz: 3.5, adimSn: 4, kadar: acik });
      dogrula(await acik(), 'çıkışta "intikal başladı" bandı açılmadı');
      await surus(T, c, { dan: y.m + 15, a: y.m + 500, hiz: 15, adimSn: 2 });
      dogrula(!(await acik()), 'araç yarım dakikadır yolda, bant hâlâ haritanın üstünde');
      o.not('bant araç yola koyulunca kalktı');
      await intikalDurdur(T);
      await T.kapat();
    }
  },
  sifirla: {
    aciklama: 'sonraki nokta geçilince öncekiler geçilmiş sayılır · takipte yön değişmez · sıfırlama onayı · biten intikalin üstüne yenisi',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR),
        T = Date.now();
      const B = await o.telefon('B-sifirla', {
        hesap: o.hesapA,
        konum: yolNoktasi(c, 9600).ll,
        depo: {
          it_s_G: {
            p: 9600,
            g: [0, 2],
            e: [
              { k: 0, t: 'gec', ts: T - 30 * DK },
              { k: 2, t: 'gec', ts: T - 5 * DK }
            ]
          },
          it_son_G: { p: 9600, t: T - DK }
        }
      });
      const [s1, n1] = await B.page.evaluate(() => [st(1), nextIdx()]);
      dogrula(s1 === 'gec' && n1 === 3, 'geçilmiş noktanın öncesi geçilmiş sayılmadı: st(1)=' + s1 + ' nextIdx=' + n1);
      o.not('2. nokta geçilmişken 1. nokta "geçildi" sayılıyor, sıradaki 3 (ses isteği)');
      await intikalBaslat(B);
      /* 1. nokta kayıtta geçilmemiş (v220'nin atladığı nokta): takip başlayınca ilk eşleşmede geçilmiş yazılır. Saati 2. noktanın
         yazılı saatini aşmamalı ve tahmini işaretli olmalı (v220'de "şimdi" ve kesin yazılıyordu: bilgi notunda sıra bozuluyordu) */
      await bekle(async () => ((await kayit(B)).s.e || []).some(e => e.k === 1), {
        aciklama: 'ilk eşleşmede 1. noktanın geçişi yazılmadı'
      });
      const e1 = (await kayit(B)).s.e.find(e => e.k === 1);
      dogrula(
        e1.ts <= T - 5 * DK && e1.yk === 1,
        'atlanmış noktanın saati sonraki noktadan sonra ya da kesin yazıldı: ' + JSON.stringify(e1)
      );
      o.not('atlanmış 1. nokta ilk eşleşmede 2. noktanın saatini aşmadan, "tahmini saat" olarak yazıldı');
      await menuSec(B, 'bYonDegis'); // Menü → Gidiş / Dönüş (v242: başlıktaki düğme kalktı)
      await toastBekle(B, /yön değiştirilemez/);
      dogrula((await kayit(B)).yon === 'G', 'takipte yön değişti');
      o.not('takip sürerken Dönüş düğmesi reddedildi (R2-10)');
      await menuSec(B, 'bReset');
      await B.page.waitForSelector('#ovOnay.open');
      await cek(B, 'onay', 'sifirla');
      const bas = await onayYanit(B, true);
      dogrula(/ilerlemesi sıfırlansın mı/.test(bas), 'sıfırlama sorusu: ' + bas);
      await bekle(
        async () => {
          const s = await kayit(B);
          return s.s.p === 0 && !(s.s.g || []).length && !s.son && !s.arsiv;
        },
        { aciklama: 'sıfırlama ilerlemeyi/son konumu silmedi' }
      );
      o.not('sıfırla → onay → ilerleme, olaylar, it_son_G ve arşiv işareti silindi (R2-08, R2-13, R2-20)');
      await anaEkran(B);
      await intikalDurdur(B);

      // biten intikalin üstüne yeni intikal (R2-08)
      const C = await o.telefon('C-yeniden', {
        hesap: o.hesapA,
        konum: c.L[0],
        depo: {
          // varış yazılmış ama ilerleme bitişin 2,5 km gerisinde (elle "Varıldı"): arşive alınmaz, "Başlat" görünür
          it_s_G: {
            p: c.top - 2500,
            g: [0, 1, 2, 3],
            e: [
              { k: 0, t: 'gec', ts: T - 90 * DK },
              { k: 1, t: 'gec', ts: T - 80 * DK },
              { k: 2, t: 'gec', ts: T - 70 * DK },
              { k: 3, t: 'var', ts: T - 60 * DK }
            ]
          }
        }
      });
      dogrula(!(await C.page.evaluate(() => arsivMi())), 'ilerlemesi bitişe varmamış intikal arşive alındı');
      await C.page.click('#anaYol');
      const b2 = await onayYanit(C, true);
      dogrula(/Önceki intikal tamamlanmış/.test(b2), 'yeniden başlatma sorusu: ' + b2);
      await bekle(async () => (await kayit(C)).takip === 1, { aciklama: 'yeni intikal başlamadı' });
      const s = await kayit(C);
      dogrula(!(s.s.g || []).length && !(s.s.e || []).length && !s.arsiv, 'yeni intikal eski durumla başladı: ' + JSON.stringify(s.s));
      o.not('biten intikalin üstüne "Başlat" → onay → temiz yeni intikal (R2-08)');
      await intikalDurdur(C);
    }
  },

  acilis: {
    aciklama: 'yarıda kapanıp açılınca takip sürer · bayat (13 sa) takip kendiliğinden başlamaz · konum izni yok · kaba konum',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR),
        T = Date.now();
      /* önceki bölümün telefonu bu kanalda sonradan başka bir takip başlatmıştı: satır dururken açılan telefon, takibin devralındığını görür ve
         sürdürmez (v259, 090 acilisOku; devralma bölümü sınar) */
      o.sunucu.tablo.konum.delete(o.K.kimlik.kanal);
      const gecmis = {
        p: 5000,
        g: [0, 1],
        e: [
          { k: 0, t: 'gec', ts: T - 25 * DK },
          { k: 1, t: 'gec', ts: T - 15 * DK }
        ]
      };
      const D = await o.telefon('D-acilis', {
        hesap: o.hesapA,
        konum: yolNoktasi(c, 5000).ll,
        depo: { it_takip: 1, it_basT: T - 30 * DK, it_s_G: gecmis }
      });
      await bekle(async () => (await kayit(D)).durdur, { aciklama: 'yarım kalan takip açılışta sürmedi' });
      dogrula((await kayit(D)).s.p >= 4900, 'açılışta ilerleme kayboldu');
      await D.yenile();
      await bekle(async () => (await kayit(D)).durdur, { aciklama: 'yenilemeden sonra takip sürmedi' });
      let s = await kayit(D);
      dogrula(s.s.p >= 4900 && (s.s.g || []).includes(1), 'yenilemede ilerleme kayboldu: ' + JSON.stringify(s.s));
      o.not('takip sürerken sayfa kapanıp açıldı: takip kendiliğinden sürdü, ilerleme korundu');
      // kaba konum (900 m) ilerlemeyi ileri atmaz (R2-32); doğru konum atar
      await ilerlet(D, 10000);
      const ileri = yolNoktasi(c, 8000);
      await D.konumAyarla(ileri.ll[0], ileri.ll[1], { dogruluk: 900, hiz: 20, yon: ileri.yon });
      await ilerlet(D, 10000);
      s = await kayit(D);
      dogrula(s.s.p < 6000, 'kaba konum ilerlemeyi attı: ' + s.s.p);
      await surus(D, c, { dan: 5100, a: 5600 });
      s = await kayit(D);
      dogrula(s.s.p >= 5400, 'doğru konum ilerlemeyi güncellemedi: ' + s.s.p);
      o.not('900 m doğruluklu konum ilerlemeyi atmadı, doğru konum işledi (R2-32)');
      await intikalDurdur(D);

      // 13 saat önce kalmış takip açılışta başlamaz (R2-05)
      const E = await o.telefon('E-bayat', {
        hesap: o.hesapA,
        konum: yolNoktasi(c, 5000).ll,
        depo: {
          it_takip: 1,
          it_basT: T - 14 * 60 * DK,
          it_sonFix: { ll: yolNoktasi(c, 5000).ll, t: T - 13 * 60 * DK, sp: 0 },
          it_s_G: { ...gecmis, e: gecmis.e.map(e => ({ ...e, ts: e.ts - 13 * 60 * DK })) }
        }
      });
      await toastBekle(E, /uzun süredir durmuştu/);
      s = await kayit(E);
      dogrula(s.takip === 0 && !s.durdur, 'bayat takip başladı');
      o.not('13 saattir izi olmayan takip açılışta başlamadı, uyarı gösterildi (R2-05)');

      // konum izni yok: takip başlamaz, "Konum kapalı" penceresi telefona göre adımları yazar (302)
      const F = await o.telefon('F-izinsiz', { hesap: o.hesapA, konumIzni: false, konum: c.L[0] });
      await F.page.click('#anaYol');
      await F.page.waitForSelector('#ovKonumIzin.open');
      dogrula(
        /Konum Servisleri|İzinler|Adres çubuğunun/.test(await F.page.textContent('#ovKonumIzin')),
        'konum penceresinde ayar adımları yok: ' + (await F.page.textContent('#ovKonumIzin'))
      );
      await ilerlet(F, 1000);
      s = await kayit(F);
      dogrula(s.takip !== 1 && !s.durdur, 'izinsiz takip açık kaldı');
      await cek(F, 'ana', 'konum-izni-yok');
      // pencere kapanınca haritada kırmızı "Konum kapalı" şeridi kalır (v242'de şerit başka zaman gizli); dokununca pencere yeniden açılır
      await F.page.click('#ovKonumIzin .p-alt [data-kapat]');
      await F.page.waitForSelector('#gpsSerit', { state: 'visible' });
      dogrula(/Konum kapalı/.test(await F.page.textContent('#gpsYer')), 'şeritte uyarı yok: ' + (await F.page.textContent('#gpsYer')));
      await cek(F, 'ana', 'konum-kapali-serit');
      await F.page.click('#gpsSerit');
      await F.page.waitForSelector('#ovKonumIzin.open');
      // izin ayardan açıldı (tarayıcının izin kaydı da "verildi" olur): "Yeniden dene" konumu alır, pencere ve şerit kalkar.
      // İzin kaydı değişince uygulama kendisi de bakar (302 onchange); pencere ondan önce kapandıysa düğmeye basılmaz
      await F.context.grantPermissions(['geolocation']);
      await F.page.evaluate(() => {
        window.__sinamaKonum.hata = null;
      });
      if (await F.page.isVisible('#ovKonumIzin [data-is="konumDene"]'))
        await F.page.click('#ovKonumIzin [data-is="konumDene"]', { timeout: 3000 }).catch(() => {});
      await ilerlet(F, 1000); // sahte saat: konum yanıtı zamanlayıcıyla gelir
      await F.page.waitForFunction(
        () => !document.body.classList.contains('konumKapali') && !document.getElementById('ovKonumIzin').classList.contains('open')
      );
      await F.page.waitForSelector('#gpsSerit', { state: 'hidden' });
      o.not(
        'konum izni yokken takip açık kalmadı; "Konum kapalı" penceresi adımları gösterdi, haritada kırmızı şerit kaldı, izin gelince ikisi de kalktı (R2-21)'
      );

      // iPhone, ana ekrandaki uygulama: iOS 26'dan beri bazı iPhone'lar bu uygulamalara konumu sormadan reddediyor (Safari'de çalışır,
      // silip yeniden eklemek düzeltmiyor). Adımlar telefonun konumunu, "Konum ve Gizliliği Sıfırla"yı ve Safari'de kullanmayı (adresi
      // kopyalama, hesapla giriş) söyler; silip yeniden eklemeyi söylemez (v243)
      const IPHONE_UA =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
      const G = await o.telefon('G-iphone', {
        hesap: o.hesapA,
        konumIzni: false,
        konum: c.L[0],
        bagimsiz: true,
        baglam: { userAgent: IPHONE_UA, permissions: ['clipboard-read', 'clipboard-write'] }
      });
      await G.page.waitForSelector('#gpsSerit', { state: 'visible' });
      await G.page.click('#gpsSerit');
      await G.page.waitForSelector('#ovKonumIzin.open');
      const iMetin = await G.page.textContent('#ovKonumIzin');
      dogrula(
        /Safari Web Siteleri/.test(iMetin) &&
          /Konum ve Gizliliği Sıfırla/.test(iMetin) &&
          /Safari'de kullanın/.test(iMetin) &&
          /Giriş yap/.test(iMetin) &&
          /Ayarlar'ı kendisi açamaz/.test(iMetin) &&
          !/Uygulamayı Sil|Ana Ekrana Ekle|Chrome/.test(iMetin),
        'iPhone (ana ekran) adımları eksik: ' + iMetin
      );
      await cek(G, 'ana', 'konum-izni-yok-iphone');
      await G.page.click('#ovKonumIzin [data-is="adresKopyala"]');
      await toastBekle(G, /Adres kopyalandı/);
      const pano = await G.page.evaluate(() => navigator.clipboard.readText());
      dogrula(/\/intikal\/$/.test(pano) && !/index\.html|#|\?/.test(pano), 'kopyalanan adres yanlış: ' + pano);
      o.not(
        'iPhone\'da (ana ekran) adımlar "Konum ve Gizliliği Sıfırla"yı ve Safari\'de kullanmayı söyledi; "Adresi kopyala" uygulamanın adresini kopyaladı'
      );

      // iPhone, Safari sekmesi: sayfayı yenileme ve Safari ayarları; ana ekrana özgü adımlar yazılmaz
      const G2 = await o.telefon('G-iphone-safari', { hesap: o.hesapA, konumIzni: false, konum: c.L[0], baglam: { userAgent: IPHONE_UA } });
      await G2.page.waitForSelector('#gpsSerit', { state: 'visible' });
      await G2.page.click('#gpsSerit');
      await G2.page.waitForSelector('#ovKonumIzin.open');
      const sMetin = await G2.page.textContent('#ovKonumIzin');
      dogrula(
        /Sayfayı yenileyin/.test(sMetin) && /Safari Web Siteleri/.test(sMetin) && !/Sıfırla|Adresi kopyala|Chrome/.test(sMetin),
        'iPhone (Safari) adımları yanlış: ' + sMetin
      );
      o.not("iPhone'da (Safari) adımlar sayfayı yenilemeyi ve Safari ayarlarını söyledi");

      // izin hiç sorulmamış ilk açılış: telefon sormadan önce bir kez "Birazdan telefon soracak" açıklaması çıkar; açıklama açıkken
      // konum istenmez, "Tamam"la istenir ve GPS kipi kurulur; açıklama bir daha çıkmaz (v243)
      // (sürücünün telefonu: komutanınki az önceki intikali kendiliğinden izlemeye geçer, GPS kipi kapanır)
      const H = await o.telefon('H-ilk-izin', { hesap: o.hesapS, konumIzni: 'sor', konum: c.L[0] });
      const hDurum = () =>
        H.page.evaluate(() => ({
          on: document.getElementById('ovKonumOn') ? document.getElementById('ovKonumOn').classList.contains('open') : false,
          istek: window.__sinamaKonum.istek,
          izin: localStorage.getItem('it_konumIzin'),
          gps: document.body.classList.contains('gpsMod'),
          kapali: document.body.classList.contains('konumKapali')
        }));
      let hd = await hDurum();
      for (let i = 0; i < 12 && !hd.on; i++) {
        await ilerlet(H, 1000);
        hd = await hDurum();
      }
      dogrula(hd.on, 'ilk açılışta konum izni açıklaması çıkmadı: ' + JSON.stringify(hd));
      dogrula(hd.istek === 0, 'açıklama kapanmadan konum istendi: ' + JSON.stringify(hd));
      const onMetin = await H.page.textContent('#ovKonumOn');
      dogrula(
        /Birazdan telefon/.test(onMetin) && /izin verin/.test(onMetin) && !/iPhone/.test(onMetin),
        'açıklama metni yanlış: ' + onMetin
      );
      await ilerlet(H, 9000);
      hd = await hDurum();
      dogrula(hd.on && hd.istek === 0, 'açıklama açıkken GPS kipi konum istedi: ' + JSON.stringify(hd));
      await cek(H, 'ana', 'konum-izni-once');
      await H.page.click('#ovKonumOn .p-alt [data-kapat]');
      for (let i = 0; i < 8 && !(hd.gps && hd.izin); i++) {
        await ilerlet(H, 1000);
        hd = await hDurum();
      }
      dogrula(!hd.on && hd.istek >= 1 && hd.izin === '1' && hd.gps && !hd.kapali, '"Tamam"dan sonra konum gelmedi: ' + JSON.stringify(hd));
      await ilerlet(H, 9000);
      hd = await hDurum();
      dogrula(!hd.on, 'açıklama ikinci kez çıktı: ' + JSON.stringify(hd));
      o.not(
        'ilk açılışta telefon sormadan önce "Birazdan telefon konum izni soracak: izin verin" açıklaması çıktı; açıkken konum istenmedi, "Tamam"la istendi, bir daha çıkmadı'
      );
    }
  },

  kurulum: {
    aciklama:
      'yeni kurulum bağlantısı: güzergah aynıysa (300 m içinde düzeltme) ilerleme korunur; farklıysa önceki intikalin ilerlemesi yeni noktalara yazılmaz, takip kendiliğinden sürmez (R2-07)',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR);
      const A = await o.telefon('A-kurulum', { hesap: o.hesapA, konum: c.L[0] });
      await intikalBaslat(A);
      // sonraki noktaya 2 km'den uzakta kalınır: açılışta (dokunuşsuz) yaklaşma titreşimi tarayıcı uyarısı vermesin
      await surus(A, c, { dan: 0, a: 5500 });
      // son konum hareket hâlinde (72 km/sa): durdurunca panelde bu hız kalmamalı
      const yer = yolNoktasi(c, 5520);
      await A.konumAyarla(yer.ll[0], yer.ll[1], { hiz: 20, yon: yer.yon, dogruluk: 8 });
      await ilerlet(A, 1500);
      await panelAc(A); // yaprak küçük başlar
      dogrula(await A.page.isVisible('#bNokta'), 'takipte "Geçildi" düğmesi görünmüyor');
      dogrula(/72/.test(await A.page.textContent('#kHiz')), 'takipte hız yazılmadı: ' + (await A.page.textContent('#kHiz')));
      await intikalDurdur(A);
      await ilerlet(A, 1500);
      // durunca panel hemen takip dışı hâline döner: "Geçildi" / "Mola ver" kalmaz, son hız yerine "–" (R5 C1.8)
      const durPanel = await A.page.evaluate(() => [
        document.getElementById('bNokta').hidden,
        document.getElementById('bMolaVer').hidden,
        document.getElementById('kHiz').textContent.trim()
      ]);
      dogrula(durPanel[0] && durPanel[1] && durPanel[2] === '–', 'durdurunca panel bayat kaldı: ' + JSON.stringify(durPanel));
      o.not('durdurunca "Geçildi"/"Mola ver" gizlendi, hız "–" (R5 C1.8)');
      let s = await kayit(A);
      dogrula(
        (s.s.g || []).includes(1) && Array.isArray(s.s.gz) && s.s.gz.length === KISA_NOKTALAR.length,
        'ilerleme kaydında güzergah imzası (gz) yok: ' + JSON.stringify(s.s).slice(0, 300)
      );
      const p0 = s.s.p;
      dogrula(
        await A.page.evaluate(() => typeof window.ilerlemeYenidenKur === 'function'),
        'ilerlemeYenidenKur pencereden erişilemiyor (güzergah düzenleyici window.ilerlemeYenidenKur ile çağırıyor)'
      );
      const kurulumDegistir = async kod => {
        await A.git('#k=' + kod);
        await A.page.waitForSelector('#ovOnay.open');
        dogrula(/değiştirilsin/.test(await A.page.textContent('#onT')), 'kurulum değişikliği sorulmadı');
        await yenilenmeBekle(A, () => A.page.click('#onE'));
      };
      // 1) aynı güzergahın küçük düzeltmesi (YKN-2 ≈100 m kuzeye) başka bir kurulum olarak geldi: ilerleme korunur
      const N2 = KISA_NOKTALAR.map((p, i) => (i === 2 ? [p[0], p[1], p[2], p[3], p[4] + 0.0009, p[5], p[6]] : [...p]));
      const K2 = kurulumUret({ noktalar: N2, birlik: 'Sınama Taburu', kanalli: false });
      await kurulumDegistir(K2.tamKod);
      await ilerlet(A, 3000);
      s = await kayit(A);
      dogrula(
        Math.abs(s.s.p - p0) < 300 && [0, 1].every(k => (s.s.g || []).includes(k)),
        'küçük düzeltmede ilerleme kayboldu: ' + JSON.stringify({ p0, p: s.s.p, g: s.s.g })
      );
      dogrula(
        !(await A.page.evaluate(() => (window.__toastlar || []).some(m => /Güzergah değişti/.test(m)))),
        'küçük düzeltmede "güzergah değişti" dendi'
      );
      o.not('aynı güzergahın küçük düzeltmesi (bir nokta ≈100 m) bağlantıyla yüklendi: ilerleme (p ' + s.s.p + ', geçilen 0,1) korundu');

      // 2) farklı güzergah (noktalar ≈5,5 km kuzeyde), takip sürerken: önceki ilerleme yeni noktalara yazılmaz, takip sürmez
      await intikalBaslat(A);
      await surus(A, c, { dan: 5500, a: 5800 });
      s = await kayit(A);
      dogrula(s.takip === 1 && s.durdur, 'ikinci kurulumda takip başlamadı');
      const N3 = KISA_NOKTALAR.map(p => [p[0], p[1], p[2] + ' Kuzey', p[3], p[4] + 0.05, p[5], p[6]]);
      /* iletişim bilgisi de farklı: 010 işlenen bağlantıyı kodun son 80 karakteriyle tanıyor; kanalsız iki kodun sonu (aynı
         iletişim bilgisi) çakışınca yeni bağlantı sessizce yok sayılıyor (çatıya bildirildi) */
      const K3 = kurulumUret({
        noktalar: N3,
        birlik: 'Kuzey Taburu',
        kanalli: false,
        iletisim: { kk: 'Kuzey Konvoy Komutanı', ak: 'Kuzey Artçı Komutanı', tel: '0500 000 00 01' }
      });
      await kurulumDegistir(K3.tamKod);
      await toastBekle(A, /Güzergah değişti/);
      await ilerlet(A, 5000);
      s = await kayit(A);
      const onceki = await A.page.evaluate(() => JSON.parse(localStorage.getItem('it_s_G_onceki') || 'null'));
      const gecGorunen = await A.page.evaluate(() => document.querySelectorAll('#hatDur .durak.gec').length);
      dogrula(
        !(s.s.p > 0) && !(s.s.g || []).length && !(s.s.e || []).length && gecGorunen === 0,
        'farklı güzergahta önceki ilerleme kaldı: ' + JSON.stringify(s.s).slice(0, 300) + ' · geçilmiş görünen ' + gecGorunen
      );
      dogrula(s.takip !== 1 && !s.durdur, 'önceki intikalin takibi yeni güzergahta kendiliğinden sürdü');
      dogrula(onceki && (onceki.g || []).includes(1), 'önceki ilerleme yanına saklanmadı (it_s_G_onceki)');
      dogrula(!s.arsiv, 'önceki intikalin arşiv işareti kaldı');
      dogrula(
        !(await A.page.evaluate(() => (window.__toastlar || []).some(m => /uzun süredir durmuştu/.test(m)))),
        'yeni güzergahta "takip durmuştu" uyarısı çıktı'
      );
      await cek(A, 'ana', 'yeni-kurulum');
      o.not(
        'güzergahı farklı kurulum takip sürerken yüklendi: ilerleme ve olaylar yeni noktalara yazılmadı, takip sürmedi, önceki kayıt it_s_G_onceki’de, uyarı gösterildi (R2-07)'
      );
    }
  },

  mantik: {
    aciklama:
      'takip mantığının kenar durumları: çıkışı bitişine yakın git-dön güzergahı (R2-01, R2-25) · çok kısa güzergah (R2-27) · bozuk kayıt (R2-34) · dolu depo (R2-19) · reddedilen konumdan sonra takılma (R2-02)',
    async kos(o) {
      const yolBekle = (t, n) =>
        bekle(() => t.page.evaluate(n => Object.keys(localStorage).filter(k => k.startsWith('it_rb_')).length >= n, n), {
          aciklama: 'yol verisi önbelleğe gelmedi',
          zamanAsimi: 20000
        });
      const kendiKurulum = noktalar => {
        const K = kurulumUret({ noktalar, birlik: 'Sınama Taburu' });
        kurulumTanit(o.sunucu, K);
        return { K, h: hazirHesap(o.sunucu, K, { profil: KISILER.kurucu, kurucu: true }) };
      };
      const takiptenCik = async t => {
        if ((await kayit(t)).takip === 1) await intikalDurdur(t);
      };

      /* 1) Git-dön: batıya 5 km gidip aynı yoldan dönülür; YKN-2 dönüş bacağında, bitiş çıkışın 40 m yanında. v220'de çıkışta
         duran aracın konumu bitiş parçasına oturuyordu (sahte geçiş ve varış), gidişte dönüş bacağındaki nokta geçilmiş sayılıyordu */
      const GD = [
        ['YÇN', 'YBN', 'Kocapınar', '', 39.7, 34.5, 0],
        ['YKN-1', 'YKN-2', 'Dönemeç', '', 39.7, 34.44, 0],
        ['YKN-2', 'YKN-1', 'Köprübaşı', '', 39.7, 34.47, 0],
        ['YBN', 'YÇN', 'Kocapınar Kışla', '', 39.7003, 34.4997, 0]
      ];
      const cg = cizgi(GD),
        g1 = kendiKurulum(GD);
      const A = await o.telefon('A-gitdon', { kurulum: g1.K, hesap: g1.h, konum: cg.L[0] });
      await yolBekle(A, 3);
      await ilerlet(A, 3000);
      await intikalBaslat(A);
      // çıkışta 4 dk bekleyiş; konum her iki ölçümde bir 30 m kuzeye (bitiş parçasına çıkıştan daha yakın) kayıyor
      const kuzey = [39.7003, 34.4999];
      for (let i = 0; i < 12; i++) {
        const ll = i % 2 ? kuzey : cg.L[0];
        await A.konumAyarla(ll[0], ll[1], { hiz: 0, yon: null, dogruluk: 15 });
        await ilerlet(A, 20000);
      }
      let s = await kayit(A);
      dogrula(
        s.takip === 1 && s.s.p < 300 && !(s.s.g || []).length && !olay(s.s, 3, 'var'),
        'çıkışta duran araç bitiş parçasına oturdu: ' + JSON.stringify({ p: s.s.p, g: s.s.g, e: s.s.e })
      );
      // gidiş: dönüş bacağındaki YKN-2'nin hizasından (2,6 km) geçerken o nokta geçilmiş sayılmaz, ilerleme sıçramaz
      await surus(A, cg, { dan: 0, a: 3500, hiz: 20 });
      s = await kayit(A);
      dogrula(
        (s.s.g || []).includes(0) && !(s.s.g || []).includes(2) && s.s.p < 4000,
        'gidişte dönüş bacağındaki nokta geçildi ya da ilerleme sıçradı: ' + JSON.stringify({ p: s.s.p, g: s.s.g })
      );
      await surus(A, cg, { dan: 3500, a: cg.top, hiz: 20 });
      await bekle(async () => !!olay((await kayit(A)).s, 3, 'var'), { aciklama: 'git-dön güzergahında varış yazılmadı' });
      s = await kayit(A);
      const [e1, e2, ev] = [olay(s.s, 1, 'gec'), olay(s.s, 2, 'gec'), olay(s.s, 3, 'var')];
      dogrula(e1 && e2 && ev && e1.ts < e2.ts && e2.ts <= ev.ts, 'git-dön geçiş sırası yanlış: ' + JSON.stringify(s.s.e));
      o.not(
        'git-dön (çıkış≈bitiş): çıkışta 4 dk duran araç bitişe oturmadı (p ' +
          Math.round(s.s.p) +
          ' sonda); dönüş bacağındaki YKN-2 gidişte değil dönüşte geçildi, varış en sonda (R2-01, R2-25)'
      );
      await takiptenCik(A);

      /* 2) Çok kısa güzergah (600 m): v220'de varış bölgesi (1,5 km) bütün güzergahı kaplıyor, takip başlar başlamaz
         "intikal tamamlanmıştır" yazılıyordu. Bölge güzergahın dörtte biri (en az 150 m) ve hareket yazılmadan varış yok */
      const KS = [
        ['YÇN', 'YBN', 'Çarşı', '', 39.7, 34.5, 0],
        ['YKN-1', 'YKN-1', 'Kavşak', '', 39.7, 34.4965, 0],
        ['YBN', 'YÇN', 'Garaj', '', 39.7, 34.493, 0]
      ];
      const ck = cizgi(KS),
        g2 = kendiKurulum(KS);
      const B = await o.telefon('B-kisa', { kurulum: g2.K, hesap: g2.h, konum: ck.L[0] });
      await yolBekle(B, 2);
      await ilerlet(B, 3000);
      await intikalBaslat(B);
      await bekleyis(B, ck.L[0], { dk: 3, adimSn: 20 });
      s = await kayit(B);
      dogrula(s.takip === 1 && !(s.s.e || []).length, 'çok kısa güzergahta takip başlar başlamaz olay yazıldı: ' + JSON.stringify(s.s.e));
      await surus(B, ck, { dan: 0, a: ck.top, hiz: 8, adimSn: 5 });
      await bekle(async () => !!olay((await kayit(B)).s, 2, 'var'), { aciklama: 'kısa güzergahta varış yazılmadı' });
      s = await kayit(B);
      dogrula(olay(s.s, 0, 'gec') && olay(s.s, 1, 'gec'), 'kısa güzergahta geçişler eksik: ' + JSON.stringify(s.s.e));
      o.not('600 m güzergah: 3 dk beklerken varış/geçiş yazılmadı; sürüşte çıkış, YKN-1 ve varış sırayla yazıldı (R2-27)');
      await takiptenCik(B);

      /* 3) Bozuk kayıt: gidiş kaydı JSON değil, dönüş kaydının alan türleri yanlış. Sessizce silinmez: yanına (_bozuk) saklanır,
         bir kez bildirilir, ilerleme sıfırdan başlar */
      const c = cizgi(KISA_NOKTALAR),
        BOZUK = '{"p":5000,"g":[0,1';
      const C = await o.telefon('C-bozuk', {
        hesap: o.hesapA,
        konum: c.L[0],
        depo: { it_s_D: { p: 900, g: 'bozuk', e: 3 } },
        once: () => {
          if (!localStorage.getItem('__bozukYazildi')) {
            localStorage.setItem('__bozukYazildi', '1');
            localStorage.setItem('it_s_G', '{"p":5000,"g":[0,1');
          }
        }
      });
      await toastBekle(C, /İlerleme kaydı okunamadı/);
      dogrula((await C.page.evaluate(() => localStorage.getItem('it_s_G_bozuk'))) === BOZUK, 'bozuk gidiş kaydı yanına saklanmadı');
      dogrula((await C.page.evaluate(() => nextIdx())) === 1, 'bozuk kayıttan sonra ilerleme sıfırdan başlamadı');
      await menuSec(C, 'bYonDegis');
      await bekle(async () => (await kayit(C)).yon === 'D', { aciklama: 'dönüşe geçilmedi' });
      const bd = await C.page.evaluate(() => localStorage.getItem('it_s_D_bozuk'));
      dogrula(bd && /"g":"bozuk"/.test(bd), 'türü bozuk dönüş kaydı yanına saklanmadı: ' + bd);
      dogrula(
        (await C.page.evaluate(() => (window.__toastlar || []).filter(x => /İlerleme kaydı okunamadı/.test(x)).length)) === 1,
        'bozuk kayıt uyarısı birden çok kez gösterildi'
      );
      o.not('bozuk kayıt (JSON değil / alan türü yanlış) it_s_*_bozuk olarak saklandı, bir kez bildirildi, ilerleme sıfırdan (R2-34)');

      /* 4) Dolu depo: geçişler diske yazılamazsa bir kez uyarılır, bellekteki ilerleme sürer; yer açılınca ilk konumda yazılır */
      const D = await o.telefon('D-dolu', { hesap: o.hesapA, konum: c.L[0] });
      await yolBekle(D, 3);
      await intikalBaslat(D);
      await surus(D, c, { dan: 0, a: 2000 });
      const doldu = await D.page.evaluate(() => {
        // önbellekler (yol, iz) önce boşaltılır: uygulamanın kendi boşaltacağı yer kalmasın
        Object.keys(localStorage)
          .filter(k => /^it_(rb_|rbM$|osm2_|r[0-9]_|iz_)/.test(k))
          .forEach(k => localStorage.removeItem(k));
        let n = 0,
          boy = 256 * 1024;
        while (boy >= 16)
          try {
            localStorage.setItem('sinama_dolgu_' + n, 'x'.repeat(boy));
            n++;
          } catch (_) {
            boy = boy >> 1;
          }
        return n;
      });
      dogrula(doldu > 5, 'depo doldurulamadı');
      await surus(D, c, { dan: 2000, a: 6000 });
      await toastBekle(D, /depolaması dolu/);
      s = await kayit(D);
      dogrula(!(s.s.g || []).includes(1), 'dolu depoda kayıt yazıldı (sınama depoyu dolduramadı)');
      dogrula((await D.page.evaluate(() => st(1))) === 'gec', 'dolu depoda bellekteki ilerleme sürmedi');
      await D.page.evaluate(() =>
        Object.keys(localStorage)
          .filter(k => k.startsWith('sinama_dolgu_'))
          .forEach(k => localStorage.removeItem(k))
      );
      await surus(D, c, { dan: 6000, a: 6400 });
      s = await kayit(D);
      dogrula((s.s.g || []).includes(1), 'yer açılınca dolu depoda geçilen nokta kayda yazılmadı: ' + JSON.stringify(s.s.g));
      dogrula(
        (await D.page.evaluate(() => (window.__toastlar || []).filter(x => /depolaması dolu/.test(x)).length)) === 1,
        'dolu depo uyarısı birden çok kez gösterildi'
      );
      o.not('dolu depo: bir kez uyarıldı, takip bellekte sürdü (YKN-1 geçildi), yer açılınca kayda yazıldı (R2-19)');
      await takiptenCik(D);

      /* 5) Reddedilen konumdan sonra takılma (R2-02): iki noktalı 20 km'lik güzergahta (araya düşen nokta yok: ara noktadan
         yedek geçiş kurtaramaz) araç 2 km'de iken konum 7 km ileriden gelmeye başlar (uygulama arka plandaydı). İlk konumlar
         sıçrama sayılıp reddedilir; v220'de sıçrama bütçesi reddedilen konumun saatinden ölçüldüğü için açık hiç kapanmıyor,
         varış hiç yazılmıyordu. Bütçe son kabul edilen konumdan ölçülünce birkaç dakikada yakalar. Ardından takip açıkken
         "Sıfırla": ilerleme 0'a iner, takip güncel konuma yeniden oturur ve varış yazılır (v220'de 0'da kalıyordu). */
      const IKI = [
          ['YÇN', 'YBN', 'Kocapınar', '', 39.7, 34.5, 0],
          ['YBN', 'YÇN', 'Tepeören', '', 39.7, 34.2665, 0]
        ],
        c2 = cizgi(IKI);
      const { K: KR, h: hR } = kendiKurulum(IKI);
      const RT = await o.telefon('R-sicrama', { kurulum: KR, hesap: hR, konum: c2.L[0] });
      await yolBekle(RT, 1);
      await intikalBaslat(RT);
      await surus(RT, c2, { dan: 0, a: 2000 });
      await surus(RT, c2, { dan: 9000, a: 12000, hiz: 10 });
      s = await kayit(RT);
      dogrula(s.s.p > 11000, 'ileriden gelen konumlar reddedildikten sonra takip yakalamadı (R2-02): p ' + Math.round(s.s.p));
      const yakaladi = Math.round(s.s.p);
      await menuSec(RT, 'bReset');
      await onayYanit(RT, true);
      await bekle(async () => (await kayit(RT)).s.p === 0, { aciklama: 'takip açıkken sıfırlama ilerlemeyi silmedi' });
      await surus(RT, c2, { dan: 12100, a: c2.top });
      await bekle(async () => !!olay((await kayit(RT)).s, 1, 'var'), {
        aciklama: 'takip açıkken sıfırlamadan sonra varış yazılmadı (R2-02)'
      });
      s = await kayit(RT);
      dogrula(s.s.p > c2.top - 300, 'sıfırlamadan sonra ilerleme güncel konuma oturmadı: p ' + s.s.p);
      o.not(
        'iki noktalı güzergahta 7 km ileriden gelen konumlar önce reddedildi, sonra takip yakaladı (p ' +
          yakaladi +
          '); takip açıkken sıfırlamadan sonra ilerleme güncel konuma oturdu, varış yazıldı (R2-02)'
      );
      await takiptenCik(RT);
    }
  },
  izleme: {
    aciklama: 'izleme linki: komutan telefonu konvoyun konumunu, hızını, kalan yolu görür; yayın kesilince tahmin sürer',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR);
      const A = await o.telefon('A-yayinci', { hesap: o.hesapA, konum: yolNoktasi(c, 2000).ll });
      await intikalBaslat(A);
      await surus(A, c, { dan: 2000, a: 4000, kadar: m => m >= 2400 });
      const B = await o.telefon('B-komutan', { kurulumYolu: 'link', hesap: o.hesapS, depo: {} });
      await bekle(
        async () => {
          await ilerlet(B, 6000);
          const d = await izlemeDurumu(B);
          return d.izliyor && /Son konum: saat \d\d\.\d\d/.test(d.sonKonum || '') && /km/.test(d.kalan || '') ? d : null;
        },
        { aciklama: 'komutan ekranı konvoyu göstermedi', zamanAsimi: 40000, aralik: 200 }
      );
      const d = await izlemeDurumu(B);
      o.not('komutan ekranı: ' + d.sonKonum + ' · kalan ' + d.kalan + ' · hız ' + d.hiz);
      await cek(B, 'izleme', 'komutan');
      // sürerken mola verilir: komutanda son hızı sürmez, araç tahminle yürütülmez
      const yavas = async () => (await ilerlet(B, 3000), !/^[1-9]\d/.test(await B.page.textContent('#nhV')));
      // (yayın 12, okuma 9 saniyede bir: komutanın saati araçla birlikte ilerler)
      await surus(A, c, {
        dan: 2400,
        a: 4000,
        hiz: 15,
        adimSn: 3,
        kadar: async m => {
          const y = await yavas();
          return m >= 2800 && (m >= 3100 || !y);
        }
      });
      dogrula(!(await yavas()), 'giden aracın hızı komutanda: ' + (await B.page.textContent('#nhV')));
      const molaYeri = await A.page.evaluate(() => durumYuku(true).ll);
      await panelAc(A);
      await A.page.click('#bMolaVer');
      await A.page.waitForSelector('#ovMola.open');
      await A.page.click('#molaBasla');
      await A.page.waitForSelector('#ovMola:not(.open)', { state: 'attached' });
      await ilerlet(A, 2000);
      await bekle(async () => (await ilerlet(B, 6000), B.page.evaluate(() => !!yolMola())), {
        aciklama: 'mola komutanda görünmedi',
        zamanAsimi: 30000
      });
      await ilerlet(B, 20000);
      const mo = [
        await B.page.textContent('#nhV'),
        await B.page.evaluate(() => durumYuku(true).p),
        await A.page.evaluate(() => durumYuku(true).p)
      ];
      dogrula(mo[0] === '0' && Math.abs(mo[1] - mo[2]) < 100, 'moladaki araç komutanda gidiyor: ' + JSON.stringify(mo));
      // araç durur, sonra yola devam eder: mola kendiliğinden biter
      await bekleyis(A, molaYeri, { dk: 1.5, adimSn: 15 });
      await surus(A, c, { dan: 3100, a: 4000, adimSn: 2, kadar: m => m >= 3750 });
      dogrula(!(await A.page.evaluate(() => !!yolMola())), 'yola devam eden aracın molası bitmedi');
      await bekle(async () => (await ilerlet(B, 6000), !(await B.page.evaluate(() => !!yolMola()))), {
        aciklama: 'molanın bitişi komutanda görünmedi',
        zamanAsimi: 30000
      });
      // telefonun bağlantısı kesildikten sonra 15 dk: "Son konum" eski diye işaretlenir
      await A.context.setOffline(true);
      await ilerlet(B, 16 * DK);
      await bekle(() => B.page.evaluate(() => document.getElementById('kmtSon').classList.contains('izle-eski')), {
        aciklama: 'eski konum işaretlenmedi'
      });
      await cek(B, 'izleme', 'eski-konum');
      o.not('yayın 15 dk gelmeyince son konum yazısı uyarı rengine döndü');
      // bunu yalnız üstteki bant yazar: şerit çıkmaz, kart yinelemez, çubukta "şimdi" ve tahmini saat kalmaz (v256)
      const k = await B.page.evaluate(() => ({
        bant: document.getElementById('ybKm').textContent + ' | ' + document.getElementById('ybAd').textContent,
        cubuk: document.getElementById('hatSaat').textContent,
        gorunen: ['kdUy', 'kmtSon', 'hvYol', 'navEta', 'navHiz', 'kHiz'].filter(
          i => (document.getElementById(i)?.getClientRects() || []).length
        ),
        kirpik: (e => e.scrollWidth - e.clientWidth)(document.getElementById('ybAd')),
        // bilgi notunun fotoğrafı da eski konuma "şimdi" demez
        foto: (V => [V.durumEk, ...V.G.map(g => g[2]), ...V.N.map(n => n.saat)].join(' | '))(gorselVeri())
      }));
      dogrula(
        /^Konum yok \| Son konum \d\d\.\d\d · 1\d dk önce$/.test(k.bant) &&
          !/şimdi|~/.test(k.cubuk) &&
          !k.gorunen.length &&
          k.kirpik < 1 &&
          /^Son konum \d\d\.\d\d \| – \| – \| /.test(k.foto) &&
          !/şimdi|~|km\/sa/.test(k.foto),
        'konum kesilince ekranda yazanlar: ' + JSON.stringify(k)
      );
      // son yayın YKN-1'in "noktadayız" bölgesindeydi (≈3,75 km, nokta 4 km): tahmin geçildi denmemiş noktayı aşmaz
      const e = await B.page.evaluate(() => ({
        st1: st(1),
        sir: nextIdx(),
        alt: document.getElementById('alt').textContent,
        kalan: parseFloat((document.getElementById('neKm') || {}).textContent)
      }));
      dogrula(
        e.st1 === 'bur' && e.sir === 2 && /Sıradaki: YKN-2/.test(e.alt) && e.kalan >= 8,
        'izleyen telefonun tahmini geçilmemiş noktayı aştı: ' + JSON.stringify(e)
      );
      o.not('yayın kesilince tahmin, geçildi denmemiş YKN-1’i aşmadı: "' + e.alt + '", kalan ' + e.kalan + ' km');
      // bağlantı gelir, "Durdur"a basılır: konum gelmemesi artık arıza değildir
      await A.context.setOffline(false);
      await intikalDurdur(A);
      const bant = () => B.page.evaluate(() => document.getElementById('ybKm').textContent);
      await bekle(async () => (await ilerlet(B, 6000), /^Durduruldu/.test(await bant())), {
        aciklama: '"Durdur"dan sonra komutanda "Durduruldu" yazmadı',
        zamanAsimi: 30000
      });
      /* İzleme bırakılınca konvoyun ilerlemesi ekranda kalmaz (v261): "Kalan 8 km" ve araç, bırakılan yerde takılı kalıyordu; uygulama yeniden
         açılınca da. Bilgi notu için kayıt durur; yeniden izlenince ilerleme geri gelir. Bütün yol 10 km'dir: araç 2. kilometreden çıktı, YÇN
         oraya geldi */
      const kart = () =>
          B.page.evaluate(() => ({
            alt: document.getElementById('agAlt').textContent,
            arac: document.querySelectorAll('#map .hrt-arac').length,
            p: durumYuku(true).p
          })),
        once = await kart(),
        birakilmis = async ne => {
          await ilerlet(B, 3000);
          const z = await kart();
          dogrula(/^10 km · \d+ dk$/.test(z.alt) && !z.arac && z.p > 1500, ne + ': ' + JSON.stringify(z));
        };
      dogrula(once.arac === 1, 'izlerken araç haritada olmalı: ' + JSON.stringify(once));
      await izlemedenCik(B);
      await birakilmis('izleme bırakılınca');
      await B.yenile();
      await birakilmis('bırakıldıktan sonra uygulama yeniden açılınca');
      await B.page.evaluate(() => document.getElementById('bIzle').click());
      let son = null;
      await bekle(async () => (await ilerlet(B, 3000), (son = await kart()), son.arac === 1 && !/^10 km · /.test(son.alt)), {
        aciklama: 'yeniden izleyince konvoyun yeri ve ilerlemesi gelmedi',
        zamanAsimi: 30000
      }).catch(e => {
        throw new Error(e.message + ' ' + JSON.stringify(son));
      });
      o.not('izleme bırakılınca ana satır bütün yolu yazdı, araç kalktı; yeniden izleyince geldi');
    }
  },

  devralma: {
    aciklama:
      'aynı hesabın ikinci telefonu takibi başlatınca birincisi bırakır ve izlemeye geçer (cid) · saati 15 dk ileri ve 15 dk geri telefonlarla devralma (R3-06)',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR);
      /* Eski ve yeni takip telefonunun saatleri birlikte ilerletilir: ikisi de gerçekteki gibi sırayla yazar ve okur (yalnız
         birinin saati hızlandırılırsa satıra hep o yazar, öbürünün yayını hiç görülmez). Sonra başlatan bırakırsa sınama düşer. */
      const devirBekle = async (eski, yeni, aciklama) => {
        let yeniBirakti = false;
        await bekle(
          async () => {
            await Promise.all([ilerlet(eski, 5000), ilerlet(yeni, 5000)]);
            const [a, b] = await Promise.all([kayit(eski), kayit(yeni)]);
            if (b.takip !== 1) yeniBirakti = true;
            return a.takip === 0 || yeniBirakti;
          },
          { aciklama, zamanAsimi: 60000, aralik: 100 }
        );
        if (yeniBirakti) {
          const iz = await Promise.all(
            [eski, yeni].map(
              async x =>
                x.ad +
                ' basT ' +
                (await kayit(x)).basT +
                ' ' +
                JSON.stringify(await x.page.evaluate(() => (window.__toastlar || []).slice(-4)))
            )
          );
          dogrula(false, 'takibi sonra başlatan telefon (' + yeni.ad + ') bıraktı, ' + eski.ad + ' sürdü: ' + iz.join(' | '));
        }
        await toastBekle(eski, /devralındı/).catch(async h => {
          throw new Error(h.message + ' · ' + eski.ad + ' şeritleri ' + JSON.stringify(await eski.page.evaluate(() => window.__toastlar)));
        });
        await bekle(() => eski.page.evaluate(() => document.getElementById('bIzle').classList.contains('on')), {
          aciklama: eski.ad + ' izlemeye geçmedi'
        });
      };
      // yol ortasında başlatır; geride kalan noktalar ikinci konumla doğrulanıp geçilmiş sayılır (ilkEslesme)
      const baslatSur = async (t, m) => {
        await intikalBaslat(t);
        await surus(t, c, { dan: m, a: m + 100, adimSn: 5, hiz: 20 });
        const cid = await o.cidOku(t);
        await o.sunucu.bekle(() => (satirIcerik(o) || {}).cid === cid, { aciklama: t.ad + ' yayını sunucuya gitmedi' });
      };
      // çıkıştan 5 km'den uzakta: YÇN bulunulan yere sorulmadan taşınmaz (392), yol ortasında başlanmış olur
      const A1 = await o.telefon('A1-devreden', { hesap: o.hesapA, konum: yolNoktasi(c, 5600).ll });
      await intikalBaslat(A1);
      await surus(A1, c, { dan: 5600, a: 6100 });
      const A2 = await o.telefon('A2-devralan', { hesap: o.hesapA, konum: yolNoktasi(c, 6100).ll });
      await baslatSur(A2, 6100);
      dogrula(/bu intikali yürütüyor/.test(A2.sonDevral || ''), 'yürüyen konvoy sorulmadan devralındı');
      await devirBekle(A1, A2, 'birinci telefon takibi bırakmadı');
      await cek(A1, 'devralma', 'devredildi');
      const s2 = await kayit(A2);
      dogrula((s2.s.g || []).includes(0), 'yol ortasında başlayan telefon çıkış noktasını geçilmiş saymadı: ' + JSON.stringify(s2.s.g));
      o.not('aynı hesabın ikinci telefonu başlatınca birincisi bıraktı, izlemeye geçti; ikincisi sürdü (R3-06)');

      /* uygulaması kapalıyken takibi devralınan telefon yeniden açılır: takibi açılışta sürdürür ama eski damgasıyla; ilk
         okumada devralındığını görüp bırakmalı, devralanı düşürmemeli. İkinci telefonun bütün yerel deposu (cihaz kimliği
         dahil) alınır, sayfası kapatılır; birinci telefon takibi yeniden başlatır; aynı depoyla ve 2 dk sonraki saatle
         açılan telefon "yeniden açılmış ikinci telefon"dur */
      const depo2 = await A2.page.evaluate(() => {
        const d = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k.startsWith('__sinama'))
            try {
              d[k] = JSON.parse(localStorage.getItem(k));
            } catch (_) {}
        }
        return d;
      });
      dogrula(depo2.it_takip === 1 && depo2.it_cid && depo2.it_basT, 'ikinci telefonun deposu eksik: ' + Object.keys(depo2).join(','));
      const saat2 = await sayfaSaati(A2);
      await A2.page.close();
      await baslatSur(A1, 6200);
      const A2b = await o.telefon('A2-yeniden-acilan', {
        hesap: o.hesapA,
        kurulumYolu: 'yok', // kurulumu da kendi deposundadır: önceki bölümde çıkışı taşınan güzergahın son hâli
        depo: depo2,
        konum: yolNoktasi(c, 6200).ll,
        saat: Math.max(saat2, await sayfaSaati(A1)) + 2 * DK
      });
      // yavaş makinede takibi sürdürüp daha bakılmadan bırakmış (izlemeye geçmiş) olabilir
      await bekle(
        async () =>
          ((await kayit(A2b)).takip === 1 || (await A2b.page.evaluate(() => document.getElementById('bIzle').classList.contains('on')))) &&
          (await o.cidOku(A2b)) === depo2.it_cid,
        { aciklama: 'yeniden açılan telefon takibi sürdürmedi' }
      );
      await devirBekle(A2b, A1, 'yeniden açılan telefon, kapalıyken devralınan takibi bırakmadı');
      dogrula((await kayit(A2b)).basT === depo2.it_basT, 'yeniden açılan telefonun başlangıç damgası değişti');
      o.not('kapalıyken takibi devralınan telefon yeniden açılınca eski damgasıyla sürdürdü, ilk okumada bıraktı; devralan sürdü');

      /* saat kayması: saati 15 dk ileri telefon devralır; sonra saati 15 dk geri olan ve kanalı hiç izlememiş telefon, saati
         ileri olandan devralır. Geri saatli telefonun damgası kanaldaki yayına göre düzeltilmeli; ileri saatli telefon yeni
         yayının tazeliğini sunucu saatine göre (kendi satırından ölçtüğü farkla) görmeli */
      // devralınanın yoldaki son yayını, devralanınkinin üstüne yazmış olabilir: sıradaki telefon açılmadan kanalda onunki görünmeli
      const kanalda = async t => {
        const cid = await o.cidOku(t);
        await bekle(
          async () => {
            if ((satirIcerik(o) || {}).cid === cid) return true;
            await ilerlet(t, 5000);
            return false;
          },
          { aciklama: t.ad + ' yayını kanalda değil', zamanAsimi: 20000, aralik: 100 }
        );
      };
      const A3 = await o.telefon('A3-saat-ileri', { hesap: o.hesapA, konum: yolNoktasi(c, 6300).ll, saat: Date.now() + 15 * DK });
      await baslatSur(A3, 6300);
      await devirBekle(A1, A3, 'saati ileri telefon başlatınca önceki telefon bırakmadı');
      await kanalda(A3);
      const A4 = await o.telefon('A4-saat-geri', { hesap: o.hesapA, konum: yolNoktasi(c, 6400).ll, saat: Date.now() - 15 * DK });
      const saat4 = await sayfaSaati(A4);
      await baslatSur(A4, 6400);
      await devirBekle(A3, A4, 'saati geri telefon başlatınca saati ileri telefon bırakmadı');
      const sb3 = (await kayit(A3)).basT,
        sb4 = (await kayit(A4)).basT;
      dogrula(
        sb4 > sb3 && sb4 > saat4 + 20 * DK,
        'geri saatli telefonun başlangıç damgası düzeltilmedi: ' + JSON.stringify({ sb3, sb4, saat4 })
      );
      o.not(
        'saat kayması (R3-06): 15 dk ileri saatli telefon devraldı; 15 dk geri saatli, kanalı izlememiş telefon damgasını kanaldaki ' +
          'yayına göre düzeltip (' +
          Math.round((sb4 - saat4) / DK) +
          ' dk ileri) ondan devraldı, ileri saatli telefon bıraktı'
      );

      // çekim yokken (kanal okunamadan) başlayan, saati geri telefon: ilk yayınından önce sorar; ilk okumada kendi takibini bırakmaz
      await kanalda(A4);
      const A5 = await o.telefon('A5-cekimsiz', { hesap: o.hesapA, konum: yolNoktasi(c, 6500).ll, saat: Date.now() - 15 * DK }),
        okuma = /\/rest\/v1\/konum\?select=veri,t&kanal=eq\.[0-9a-f]{24}$/,
        kes = r => r.abort();
      await A5.page.route(okuma, kes);
      await intikalBaslat(A5);
      dogrula(!A5.sonDevral, 'kanal okunamadan sorulmamalı');
      await A5.page.unroute(okuma, kes);
      let m5 = 6500;
      await bekle(
        async () => {
          if (await A5.page.locator('#ovOnay.open').count()) return true;
          await surus(A5, c, { dan: m5, a: (m5 += 40), adimSn: 2, hiz: 20 });
          return false;
        },
        { aciklama: 'kanal okununca "Konvoyu başka telefon yürütüyor" sorulmadı', zamanAsimi: 40000, aralik: 100 }
      );
      dogrula(/bu intikali yürütüyor/.test(await A5.page.textContent('#onP')), 'soru metni: ' + (await A5.page.textContent('#onP')));
      dogrula((await kayit(A5)).takip === 1 && (await kayit(A4)).takip === 1, 'soru yanıtlanmadan iki takip de sürmeli');
      const E4 = (await kayit(A4)).s.e || [];
      dogrula(
        E4.some(e => e.k === 0 && e.t === 'gec'),
        'önceki yürütenin hareketi yazılı olmalı: ' + JSON.stringify(E4)
      );
      await A5.page.click('#onE');
      await devirBekle(A4, A5, 'çekimsiz başlayan telefon onaylanınca önceki bırakmadı');
      const E5 = (await kayit(A5)).s.e || [];
      dogrula(
        E4.every(e => E5.some(x => x.k === e.k && x.t === e.t && x.ts === e.ts)),
        'geç devralan telefonda önceki saatler kayboldu: ' + JSON.stringify([E4, E5])
      );
      o.not('kanal okunamadan başlayan, saati geri telefon: çekim gelince sordu, onaylanınca devraldı, kendi takibini bırakmadı');
      await intikalDurdur(A5);
    }
  },

  canli: {
    aciklama: 'canlı konum: paylaşım, şerit, ikinci cihaza devir; izleme linkiyle açılan telefonda kişinin kartı',
    async kos(o) {
      const ll = [39.71, 34.47];
      const C1 = await o.telefon('C1-canli', { hesap: o.hesapS, konum: ll });
      await menuSec(C1, MENU.canliKonum);
      await bekle(() => C1.page.evaluate(() => !!document.getElementById('canliSerit')), { aciklama: 'canlı konum şeridi çıkmadı' });
      await o.sunucu.bekle(() => satirIcerik(o, 'v' + o.hesapS.c), { aciklama: 'canlı konum satırı yazılmadı' });
      const v1 = satirIcerik(o, 'v' + o.hesapS.c);
      dogrula(v1.cid === (await o.cidOku(C1)) && v1.bas > 0 && !v1.ayril, 'canlı konum satırı: ' + JSON.stringify(v1));
      await cek(C1, 'canli', 'serit');
      dogrula(
        (await C1.page.evaluate(() => document.querySelector('#bCanli [data-durum]')?.textContent)) === 'Açık',
        'menü durumu Açık değil'
      );
      const C2 = await o.telefon('C2-canli', { hesap: o.hesapS, konum: [39.712, 34.471] });
      await menuSec(C2, MENU.canliKonum);
      const b = await onayYanit(C2, true);
      dogrula(/diğer cihazınızda açık/.test(b), 'ikinci cihaz sorusu: ' + b);
      const cidC1 = await o.cidOku(C1);
      await o.sunucu.bekle(() => ((satirIcerik(o, 'v' + o.hesapS.c) || {}).cid || cidC1) !== cidC1, { aciklama: 'ikinci cihaz yazmadı' });
      const cidC2 = await o.cidOku(C2);
      await bekle(
        async () => {
          await ilerlet(C1, 10000);
          return C1.page.evaluate(() => !document.getElementById('canliSerit'));
        },
        { aciklama: 'birinci cihaz paylaşımı bırakmadı', zamanAsimi: 30000 }
      );
      await toastBekle(C1, /diğer cihazınıza geçti/);
      await ilerlet(C1, 30000);
      dogrula((satirIcerik(o, 'v' + o.hesapS.c) || {}).cid === cidC2, 'birinci cihaz bıraktıktan sonra yine yazdı');
      o.not('aynı hesabın ikinci cihazı canlı konumu aldı; birincisi yazmadan önce görüp bıraktı (R3-24)');

      // kişinin izleme linki: komutan telefonunda kartı
      const W = await o.telefon('W-hedef', { kurulumYolu: 'link', linkEki: '.izle-' + o.hesapS.c, hesap: o.hesapA, depo: {} });
      await bekle(
        async () => {
          await ilerlet(W, 5000);
          return W.page.evaluate(() => /Murat|Demir/.test((document.getElementById('hedefKart') || {}).textContent || ''));
        },
        { aciklama: 'izlenen kişinin kartı çıkmadı', zamanAsimi: 40000 }
      );
      await cek(W, 'izle', 'hedef');
      o.not('kişi izleme linkiyle açılan telefonda haritanın üstünde kişinin kartı');
      // durumu güzergah satırı yazar, durdurma tek yerdedir: ana düğme (v257; önceden haritanın üstündeki şeritte de vardı)
      dogrula(
        /^Canlı konum açık/.test(await C2.page.textContent('#agAd')) && /Konumunuz gidiyor/.test(await C2.page.textContent('#agAlt')),
        'güzergah satırı canlı konumu yazmalı: ' + (await C2.page.textContent('#anaGuz'))
      );
      await C2.page.click('#anaYol');
      dogrula(/Canlı konum durdurulsun mu/.test(await onayYanit(C2, true)), 'durdurma sorusu');
      await bekle(() => C2.page.evaluate(() => !document.getElementById('canliSerit')), { aciklama: 'ana düğme canlı konumu durdurmadı' });
      await o.sunucu.bekle(() => (satirIcerik(o, 'v' + o.hesapS.c) || {}).ayril === true, { aciklama: 'ayrılış yazılmadı' });
    }
  },

  bildirim: {
    aciklama: 'bildirim izni açık / kapalı / sorulmadı: menü etiketi ve yönlendirme · 2 MB üstü base64 (R3-01)',
    async kos(o) {
      // başsız tarayıcı bildirim iznini hep "denied" bildirir: izin durumları sayfaya önceden verilir
      const N1 = await o.telefon('N1-izinli', {
        hesap: o.hesapA,
        depo: { it_push: o.K.cfg.c.t },
        once: () => Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' })
      });
      dogrula(
        (await o.menuEtiketi(N1, 'bBildM')) === 'Açık',
        'izinli ve abone telefonda etiket Açık değil: ' + (await o.menuEtiketi(N1, 'bBildM'))
      );
      // R3-01: büyük ikili veri parça parça base64'e çevrilir (yığın taşmaz) ve geri çözülür
      const b64 = await N1.page.evaluate(() => {
        const u = new Uint8Array(2.5 * 1048576);
        for (let i = 0; i < u.length; i++) u[i] = (i * 2654435761) >>> 24;
        const s = b64(u),
          g = atob(s);
        let ayni = g.length === u.length;
        for (let i = 0; ayni && i < u.length; i += 997) ayni = g.charCodeAt(i) === u[i];
        return { uz: s.length, ayni };
      });
      dogrula(b64.ayni, '2,5 MB base64 bozuk');
      o.not('2,5 MB veri base64 (' + Math.round(b64.uz / 1048576) + ' MB) yığın taşmadan çevrildi ve aynı çözüldü (R3-01)');

      const N2 = await o.telefon('N2-izinsiz', {
        hesap: o.hesapA,
        once: () => Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'denied' })
      });
      dogrula((await o.menuEtiketi(N2, 'bBildM')) === 'İzin kapalı', 'izin kapalı etiketi yok');
      await menuSayfaAc(N2, 'ayar');
      await cek(N2, 'menu', 'bildirim-izin-kapali', undefined, t =>
        t.page.evaluate(() => document.getElementById('bBildM').scrollIntoView({ block: 'center' }))
      );
      await N2.page.click('#bBildM');
      await toastBekle(N2, /Bildirim izni kapalı/);
      const N3 = await o.telefon('N3-sorulmadi', {
        hesap: o.hesapA,
        once: () => Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' })
      });
      dogrula((await o.menuEtiketi(N3, 'bBildM')) === 'Kapalı', 'sorulmamış izin etiketi Kapalı değil');
      o.not('bildirim etiketi: abone → Açık · izin reddedildi → İzin kapalı (dokununca ayar yolu) · sorulmadı → Kapalı');
    }
  },

  arkaplan: {
    aciklama:
      'takip telefonu arka plana alınınca izleyenlere haber: hareketten önce yok, 10 dk’da en çok bir; "yeniden başladı" yalnız eşi gittiyse (R2-22)',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR);
      const A = await o.telefon('A-arkaplan', { hesap: o.hesapA, konum: c.L[0] });
      // ekran kilidi / başka uygulamaya geçiş: belge gizli görünür ve görünürlük olayı gelir
      const gizli = g =>
        A.page.evaluate(g => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
          document.dispatchEvent(new Event('visibilitychange'));
        }, g);
      const n0 = o.sunucu.bildirimler.length,
        say = re => o.sunucu.bildirimler.slice(n0).filter(b => re.test(b.metin || '')).length,
        DUR = /arka plana alındı/,
        YEN = /yeniden başladı/;
      const tur = async sn => {
        await gizli(true);
        await ilerlet(A, sn * 1000);
        await gizli(false);
        await ilerlet(A, 1000);
        await new Promise(r => setTimeout(r, 1500)); // bildirim isteği sunucuya ulaşsın
      };
      await intikalBaslat(A);
      await tur(61);
      dogrula(say(DUR) === 0 && say(YEN) === 0, 'hareketten önce arka plan bildirimi gitti');
      await surus(A, c, { dan: 0, a: 1900 }); // çıkıştan 1,5 km uzaklaşınca "hareket etti" sayılır
      await tur(61);
      dogrula(say(DUR) === 1 && say(YEN) === 1, 'ilk arka plan turunda bildirim sayısı ' + say(DUR) + '/' + say(YEN) + ' (1/1 olmalı)');
      await tur(61);
      dogrula(say(DUR) === 1 && say(YEN) === 1, '10 dk içinde ikinci tur da bildirdi: ' + say(DUR) + '/' + say(YEN));
      await ilerlet(A, 9 * DK);
      await tur(5);
      dogrula(
        say(DUR) === 2 && say(YEN) === 1,
        '10 dk sonra kısa tur: ' + say(DUR) + '/' + say(YEN) + ' (2/1 olmalı: 1 dk’dan kısa arada "yeniden başladı" yok)'
      );
      o.not(
        'arka plana alınma: hareketten önce bildirim yok; ilk turda "duraklatıldı" + "yeniden başladı"; 10 dk içindeki tur sessiz; 10 dk sonra yeniden, 1 dk’dan kısa arada eşsiz (R2-22)'
      );
      await intikalDurdur(A);
    }
  },

  izci: {
    aciklama:
      'arka plan takibi penceresi (Traccar kimliği, adres, mağaza bağlantısı) · izleyen telefonda arka plan konumu · GPS susunca takipte arka plan konumu (R3-17) ve hız "–"',
    async kos(o) {
      const I = await o.telefon('I-izci', { hesap: o.hesapA });
      await menuSec(I, MENU.arkaPlanKonumu);
      await I.page.waitForSelector('#ovIzci.open');
      // hesaplı telefonda pencere hesabın kendi kimliğini gösterir (kurulumun kimliği + hesap kodu); hava bildirimi notu gizli
      const kimlik = 'hisar-' + o.K.kimlik.jeton.slice(0, 24) + '-' + o.hesapA.c;
      await bekle(() => I.page.evaluate(k => document.getElementById('izId').textContent === k, kimlik), {
        aciklama: 'izci kimliği yazılmadı'
      });
      const p = await I.page.evaluate(() => ({
        url: document.getElementById('izUrl').textContent,
        oto: document.getElementById('izOto').getAttribute('href'),
        ios: document.getElementById('izMagIos').hidden,
        and: document.getElementById('izMagAnd').hidden,
        hava: document.getElementById('izHava').hidden
      }));
      dogrula(
        /\/functions\/v1\/izci$/.test(p.url) &&
          /^org\.traccar\.client:\/\/config\?url=/.test(p.oto) &&
          p.oto.includes('&id=' + encodeURIComponent(kimlik) + '&') &&
          p.ios &&
          !p.and &&
          p.hava,
        'izci penceresi: ' + JSON.stringify(p)
      );
      await cek(I, 'izci', 'pencere');
      await I.page.click('#ovIzci [data-kapat]');
      await I.page.waitForSelector('#ovIzci:not(.open)', { state: 'attached' });
      o.not('arka plan takibi penceresi: hesabın kendi kimliği, adres, Traccar bağlantısı; Android’de Google Play bağlantısı');

      /* izleyen telefon kendi kanalında: önceki bölümlerin canlı yayını (başka telefonun saatiyle, ileride olabilir) "yayın yok"
         koşulunu bozmasın */
      const K7 = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(o.sunucu, K7);
      const Z = await o.telefon('Z-izleyen', {
        kurulum: K7,
        kurulumYolu: 'link',
        hesap: hazirHesap(o.sunucu, K7, { profil: KISILER.surucu }),
        depo: {}
      });
      const zt = (await sayfaSaati(Z)) - 30000,
        n = yolNoktasi(cizgi(KISA_NOKTALAR), 7000).ll;
      o.sunucu.izciKonumYaz('hisar-' + K7.kimlik.jeton.slice(0, 24), { lat: n[0], lon: n[1], hiz: 18, zaman: zt });
      await bekle(
        async () => {
          await ilerlet(Z, 15000);
          const d = await izlemeDurumu(Z);
          return new RegExp('saat ' + hm(zt).replace('.', '\\.')).test(d.sonKonum || '') ? d : null;
        },
        { aciklama: 'izleyen telefon arka plan konumunu göstermedi', zamanAsimi: 40000 }
      );
      // yola çıkan yok: yalnız aracın yeri gösterilir, geçiş ve geçilen yol yazılmaz (v260)
      const bos = await Z.page.evaluate(() => {
        const { p, g } = durumYuku(true);
        return { p, g, iz: JSON.parse(localStorage.getItem('it_iz_G') || '[]').length };
      });
      dogrula(bos.p < 100 && !bos.g.length && !bos.iz, 'yayın yokken gelen konum intikal sayıldı: ' + JSON.stringify(bos));
      o.not('yayın yokken izleyen telefon arka plan (Traccar) konumunu gösterdi; intikal saymadı');

      /* takip telefonu (kendi kanalı): kendi GPS'i susunca arka plan konumu takibe girer; saati ileride konum girmez (R3-17).
         (Kendi son konumundan eski arka plan konumu zaten alınmaz.) GPS'in susması konum zaman aşımıyla benzetilir: sahte konum,
         GPS bekçisi izlemeyi yeniden kurunca son konumu yeni saatle yinelediği için başka türlü kendi konumu hep taze görünür. */
      const K6 = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(o.sunucu, K6);
      const c = cizgi(KISA_NOKTALAR),
        hs = hazirHesap(o.sunucu, K6, { profil: KISILER.kurucu, kurucu: true }),
        ortak6 = 'hisar-' + K6.kimlik.jeton.slice(0, 24),
        k6 = ortak6 + '-' + hs.c; // hesabın kendi kimliği
      const T = await o.telefon('T-izci-takip', { kurulum: K6, hesap: hs, konum: c.L[0] });
      await intikalBaslat(T);
      await surus(T, c, { dan: 0, a: 2000 });
      await T.konumHatasi(3);
      const izYaz = async (m, dk, kimlik = k6) => {
        const ll = yolNoktasi(c, m).ll;
        o.sunucu.izciKonumYaz(kimlik, { lat: ll[0], lon: ll[1], hiz: 20, zaman: (await sayfaSaati(T)) + dk * DK });
      };
      // bir arka plan okuması daha tamamlanana dek saati ilerletir (okuma aralığı: kendi konumu tazeyken 5 dk, 30 sn'dir yoksa 15 sn)
      const okumaSay = () => o.sunucu.istekSay({ telefon: T.ad, ad: 'izci', islem: 'oku' });
      const izciOkundu = async () => {
        const n0 = okumaSay();
        await bekle(
          async () => {
            await ilerlet(T, 15000);
            return okumaSay() > n0;
          },
          { aciklama: 'takip telefonu arka plan konumunu okumadı', zamanAsimi: 60000 }
        );
        await new Promise(r => setTimeout(r, 500));
        await ilerlet(T, 1000);
      };
      // saati 30 dk ileride konum: iki okumada da (en çok 5 dk + 15 sn sonra) hâlâ 25 dk'dan çok ileride
      await izYaz(4000, 30);
      await izciOkundu();
      await izciOkundu();
      dogrula((await kayit(T)).s.p < 2500, 'saati ileride arka plan konumu takibe girdi: p ' + (await kayit(T)).s.p);
      /* kurulumun ortak kimliği başka bir telefonda da kurulu olabilir (dünkü yürütücü): bu telefonun gittiği yerlerle örtüşmeyen konum
         takibe girmez (v259, 230 izciBenim) */
      await izYaz(4000, -0.1, ortak6);
      await izciOkundu();
      await izciOkundu();
      dogrula((await kayit(T)).s.p < 2500, 'başka telefonun arka plan konumu takibe girdi: p ' + (await kayit(T)).s.p);
      // konum 30 sn'den uzun kesik: hız göstergesi son hızı göstermez, "–" yazar (370 hudYaz; GPS kipindeki kural)
      const hizYazi = () => T.page.evaluate(() => document.getElementById('nhV').textContent);
      dogrula((await hizYazi()) === '–', 'konum kesikken hız göstergesi "–" değil: ' + (await hizYazi()));
      await izYaz(4000, -0.1);
      await bekle(
        async () => {
          await izciOkundu();
          return (await kayit(T)).s.p > 3500;
        },
        { aciklama: 'taze arka plan konumu takibe girmedi', zamanAsimi: 60000 }
      );
      o.not('takip telefonunun GPS’i susunca taze arka plan konumu takibe girdi; saati 30 dk ileride konum girmedi (R3-17)');
      await T.konumHatasi(null);
      await bekle(
        async () => {
          await ilerlet(T, 5000);
          return /^\d+$/.test(await hizYazi());
        },
        { aciklama: 'konum geri gelince hız göstergesi sayıya dönmedi', zamanAsimi: 60000 }
      );
      o.not('konum kesikken hız göstergesi "–" yazdı, konum gelince sayıya döndü (370 hudYaz)');
      await intikalDurdur(T);
    }
  },

  hesapsoru: {
    aciklama:
      'kurulumlu ama hesapsız telefon: açılışta pencere açıksa hesap sorulmaz, pencere kapanınca bir kez sorulur; kapatılınca yeniden sorulmaz, sonra açılan pencere kapanmaz (mesaj raporu İstek 5)',
    async kos(o) {
      const acik = (t, id) => t.page.evaluate(i => document.getElementById(i).classList.contains('open'), id);
      const acikPencereler = t => t.page.evaluate(() => [...document.querySelectorAll('.ov.open')].map(e => e.id).join(',') || 'yok');
      // açılışta bir pencere açık (ör. kurulum penceresi): arka plan takibi penceresi belge okunurken açık işaretlenir
      const H = await o.telefon('H-hesapsiz', {
        once: () => {
          const ac = () => {
            const e = document.getElementById('ovIzci');
            if (e) e.classList.add('open');
            return !!e;
          };
          const g = new MutationObserver(() => ac() && g.disconnect());
          g.observe(document, { childList: true, subtree: true });
        }
      });
      await ilerlet(H, 12000);
      dogrula(
        (await acik(H, 'ovIzci')) && !(await acik(H, 'ovHesap')),
        'açık pencere varken hesap penceresi açıldı ya da o pencereyi kapattı; açık: ' + (await acikPencereler(H))
      );
      await pencereKapat(H, 'ovIzci');
      await bekle(
        async () => {
          await ilerlet(H, 500);
          return acik(H, 'ovHesap');
        },
        { aciklama: 'pencere kapanınca hesap penceresi açılmadı', zamanAsimi: 20000 }
      );
      await pencereKapat(H, 'ovHesap');
      await ilerlet(H, 20000);
      dogrula(!(await acik(H, 'ovHesap')), 'kapatılan hesap penceresi yeniden açıldı; açık: ' + (await acikPencereler(H)));
      await menuSec(H, MENU.arkaPlanKonumu);
      await bekle(() => acik(H, 'ovIzci'), { aciklama: 'arka plan takibi penceresi açılmadı', zamanAsimi: 10000 });
      await ilerlet(H, 20000);
      dogrula(
        (await acik(H, 'ovIzci')) && !(await acik(H, 'ovHesap')),
        'hesap sorusu sonradan açılan pencereyi kapattı; açık: ' + (await acikPencereler(H))
      );
      o.not(
        'hesapsız telefon: açılışta pencere açıkken hesap sorulmadı; pencere kapanınca bir kez soruldu, kapatılınca 20 sn içinde yeniden sorulmadı ve sonra açılan pencere kapanmadı'
      );
    }
  },

  kesinti: {
    aciklama: 'çevrimdışı/sunucu hatası sırasında takip sürer; bağlantı gelince son durum sunucuya yazılır',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR);
      const A = await o.telefon('A-kesinti', { hesap: o.hesapA, konum: yolNoktasi(c, 1000).ll });
      await intikalBaslat(A);
      await surus(A, c, { dan: 1000, a: 1500 });
      const once = o.sunucu.istekSay({ telefon: A.ad, ad: 'konum' });
      o.sunucu.ariza({ tur: 'islev', ad: 'konum', kes: true, kez: 4 });
      await surus(A, c, { dan: 1500, a: 6000 });
      const s = await kayit(A);
      dogrula((s.s.g || []).includes(1), 'kesintide ilerleme durdu');
      await o.sunucu.bekle(() => (satirIcerik(o) || {}).p >= s.s.p - 300, {
        aciklama: 'bağlantı gelince son durum yazılmadı',
        zamanAsimi: 30000
      });
      const y = satirIcerik(o);
      dogrula((y.g || []).includes(1), 'sunucudaki durumda geçilen nokta yok');
      o.not(
        '4 yazım kesildi (çevrimdışı); takip sürdü, sonra sunucuya son durum (p ' +
          y.p +
          ', geçilen ' +
          y.g +
          ') yazıldı · ' +
          (o.sunucu.istekSay({ telefon: A.ad, ad: 'konum' }) - once) +
          ' konum isteği'
      );
      await intikalDurdur(A);
    }
  },

  surum: {
    aciklama: 'v220 ile iki yönlü uyum: yayın (v220 izler ↔ yeni izler) ve yerel kayıt (v220 kaydı yeni sürümde, yeni kayıt v220’de)',
    async kos(o) {
      const kok = [arg('v220'), process.env.HISAR_V220, path.resolve(BURASI, '../../../../../../v220/hisar')].find(
        a => a && fs.existsSync(path.join(a, 'intikal', 'index.html'))
      );
      if (!kok) {
        o.atlanan.push('surum: v220 kopyası yok (--v220=<kök>)');
        yaz('   ATLANDI: v220 kopyası yok (--v220=<kök>)');
        return;
      }
      const U = await uygulamaSun({ kok, port: KAPI ? KAPI + 1 : 0 });
      o.kapanacak.push(U.kapat);
      const c = cizgi(KISA_NOKTALAR);
      // 1) yeni yayıncı → v220 izleyici
      const A = await o.telefon('A-yeni-yayinci', { hesap: o.hesapA, konum: yolNoktasi(c, 3000).ll });
      await intikalBaslat(A);
      const V = await o.telefon('V-v220-izleyen', { url: U.url, kurulumYolu: 'link', hesap: o.hesapS, depo: {}, v220: true });
      await surus(A, c, { dan: 3000, a: 6000 });
      await bekle(
        async () => {
          await ilerlet(V, 6000);
          return V.page.evaluate(() => st(1) === 'gec' && /Son konum: saat/.test(document.getElementById('kmtSon').textContent));
        },
        { aciklama: 'v220 izleyici yeni yayıncıyı göstermedi', zamanAsimi: 45000 }
      );
      o.not('v220 izleyen telefon yeni sürümün yayınını gösterdi (son konum, geçilen nokta)');
      // yeni sürümün yerel kaydı v220'de
      const dokum = await o.depoDokumu(A);
      await intikalDurdur(A);
      const Z = await o.telefon('Z-v220-kayit', {
        url: U.url,
        kurulumYolu: 'yerel',
        hesap: o.hesapA,
        depo: { ...dokum, it_takip: 0 },
        konum: yolNoktasi(c, 6000).ll,
        v220: true
      });
      const z = await Z.page.evaluate(() => [st(0), st(1), JSON.parse(localStorage.getItem('it_s_G')).p]);
      dogrula(z[0] === 'gec' && z[1] === 'gec' && z[2] >= 5500, 'yeni sürüm kaydı v220’de okunmadı: ' + z);
      o.not('yeni sürümün yerel kaydı (it_s_G, it_son_G …) v220’de aynen okundu');
      // 2) v220 yayıncı → yeni izleyici, v220 kaydı yeni sürümde
      const W = await o.telefon('W-v220-yayinci', { url: U.url, hesap: o.hesapS, konum: yolNoktasi(c, 3000).ll, v220: true });
      await intikalBaslat(W);
      const X = await o.telefon('X-yeni-izleyen', { kurulumYolu: 'link', hesap: o.hesapA, depo: {} });
      await surus(W, c, { dan: 3000, a: 6000 });
      await bekle(
        async () => {
          await ilerlet(X, 6000);
          return X.page.evaluate(() => st(1) === 'gec' && /Son konum: saat/.test(document.getElementById('kmtSon').textContent));
        },
        { aciklama: 'yeni izleyici v220 yayıncıyı göstermedi', zamanAsimi: 45000 }
      );
      o.not('yeni sürüm izleyen telefon v220 yayınını gösterdi');
      const dokum2 = await o.depoDokumu(W);
      await intikalDurdur(W);
      const Y = await o.telefon('Y-yeni-kayit', { hesap: o.hesapS, depo: { ...dokum2, it_takip: 0 }, konum: yolNoktasi(c, 6000).ll });
      const y = await Y.page.evaluate(() => [st(0), st(1), JSON.parse(localStorage.getItem('it_s_G')).p]);
      dogrula(y[0] === 'gec' && y[1] === 'gec' && y[2] >= 5500, 'v220 kaydı yeni sürümde okunmadı: ' + y);
      o.not('v220’nin yerel kaydı yeni sürümde aynen okundu');
    }
  },

  uzun: {
    aciklama: '6 saatlik hızlandırılmış intikal (148 km, duraklamalı): bellek, yerel depo, zamanlayıcılar birikiyor mu',
    async kos(o) {
      const K2 = kurulumUret({ noktalar: ORNEK_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(o.sunucu, K2);
      const h = hazirHesap(o.sunucu, K2, { profil: KISILER.bolukKomutani, kurucu: true });
      const c = cizgi(ORNEK_NOKTALAR);
      const U = await o.telefon('U-uzun', { kurulum: K2, hesap: h, konum: c.L[0] });
      await bekle(() => U.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('it_rb_')).length >= 3), {
        aciklama: 'yol verisi gelmedi',
        zamanAsimi: 20000
      });
      await intikalBaslat(U);
      await ilerlet(U, 60000);
      const olc = [{ saat: 0, ...(await olcum(U)) }];
      const bas = await sayfaSaati(U);
      let m = 0;
      while (m < c.top - 10) {
        // 30 dk sürüş (12 m/sn), sonra 20 dk duraklama
        const a = Math.min(c.top, m + 12 * 1800);
        await surus(U, c, { dan: m, a, hiz: 12, adimSn: 15 });
        m = a;
        if (m < c.top) await bekleyis(U, yolNoktasi(c, m).ll, { dk: 20, adimSn: 60 });
        const saat = ((await sayfaSaati(U)) - bas) / 3600e3;
        if (saat >= olc.length) olc.push({ saat: +saat.toFixed(1), ...(await olcum(U)) });
      }
      await bekleyis(U, c.L[c.L.length - 1], { dk: 3, adimSn: 20 });
      const son = { saat: +(((await sayfaSaati(U)) - bas) / 3600e3).toFixed(1), ...(await olcum(U)) };
      olc.push(son);
      const s = await kayit(U);
      yaz('     saat · canlı aralık · bekleyen zamanlayıcı · yerel depo · DOM · JS yığını');
      for (const x of olc)
        yaz(
          '     ' +
            x.saat +
            ' sa · ' +
            x.aralik +
            ' · ' +
            x.sure +
            ' · ' +
            Math.round(x.depo / 1024) +
            ' KB · ' +
            x.dom +
            ' · ' +
            x.yigin +
            ' MB'
        );
      dogrula(olay(s.s, 3, 'var') && s.takip === 0 && s.arsiv, 'uzun intikal bitmedi: ' + JSON.stringify({ g: s.s.g, takip: s.takip }));
      const ilk = olc[1] || olc[0];
      dogrula(son.aralik <= ilk.aralik + 2, 'setInterval birikiyor: ' + ilk.aralik + ' → ' + son.aralik);
      dogrula(son.sure < 200, 'bekleyen setTimeout çok: ' + son.sure);
      dogrula(son.depo < 2.5 * 1048576, 'yerel depo büyük: ' + son.depo);
      dogrula(son.yigin < ilk.yigin + 40, 'JS yığını büyüyor: ' + ilk.yigin + ' → ' + son.yigin + ' MB');
      dogrula(son.dom < ilk.dom * 1.5 + 200, 'DOM düğümü birikiyor: ' + ilk.dom + ' → ' + son.dom);
      const moLar = (s.s.e || []).filter(e => e.t === 'mx').length;
      o.not(
        '6 saat: ' +
          (s.s.g || []).length +
          ' nokta, ' +
          moLar +
          ' duraklama, varış ve arşiv; aralık ' +
          ilk.aralik +
          '→' +
          son.aralik +
          ', depo ' +
          Math.round(son.depo / 1024) +
          ' KB, yığın ' +
          ilk.yigin +
          '→' +
          son.yigin +
          ' MB, DOM ' +
          ilk.dom +
          '→' +
          son.dom +
          ', konum yazımı ' +
          o.sunucu.istekSay({ telefon: U.ad, ad: 'konum' })
      );
    }
  },

  ekran: {
    aciklama: 'uzun (40 harf) nokta adları, yatay ekran, takip sırasında hat',
    async kos(o) {
      const uzunAd = [
        'Kocapınar Kışlası Doğu Nizamiye Kapısı Önü',
        'Dereköy Jandarma Karakolu Yanı Benzinlik',
        'Ilıca Kavşağı Dinlenme Tesisleri Otoparkı',
        'Tepeören Garnizonu Ana Nizamiye Girişi Önü'
      ];
      const N = KISA_NOKTALAR.map((p, i) => [p[0], p[1], uzunAd[i], '', p[4], p[5], p[6]]);
      const K3 = kurulumUret({ noktalar: N, birlik: 'Uzun Adlı Deneme Tabur Komutanlığı Lojistik Bölüğü' });
      kurulumTanit(o.sunucu, K3);
      const h = hazirHesap(o.sunucu, K3, { profil: KISILER.kurucu, kurucu: true });
      const c = cizgi(N),
        T = Date.now();
      const L = await o.telefon('L-uzunad', {
        kurulum: K3,
        hesap: h,
        konum: yolNoktasi(c, 5000).ll,
        depo: {
          it_takip: 1,
          it_basT: T - 20 * DK,
          it_s_G: {
            p: 5000,
            g: [0, 1],
            e: [
              { k: 0, t: 'gec', ts: T - 15 * DK },
              { k: 1, t: 'gec', ts: T - 3 * DK }
            ]
          }
        }
      });
      await bekle(async () => (await kayit(L)).durdur, { aciklama: 'takip sürmedi' });
      await surus(L, c, { dan: 5000, a: 5300 });
      await cek(L, 'ana', 'uzun-ad');
      await cek(L, 'ana', 'yatay', [[844, 390]]);
      // yol çizgisinde ad yazmaz (v257): adlar yaprağın nokta listesinde, taşmadan
      dogrula(!(await L.page.locator('#hatDur b').first().isVisible()), 'sürüş bandındaki çizgide nokta adı yazmamalı');
      if (await L.page.evaluate(() => document.body.classList.contains('panel-kucuk'))) await L.page.click('#tutamak');
      await bekle(() => L.page.isVisible('#noktaList .nk'), { aciklama: 'yaprakta nokta listesi yok' });
      const tasma = await L.page.evaluate(() => {
        const pan = document.getElementById('panel').getBoundingClientRect();
        return [...document.querySelectorAll('#noktaList .nk, #noktaList .nk>*')]
          .map(b => b.getBoundingClientRect())
          .filter(r => r.left < pan.left || r.right > pan.right).length;
      });
      dogrula(tasma === 0, 'listedeki nokta adı yapraktan taşıyor (' + tasma + ')');
      o.not('40 harflik nokta adları listede taşmadı, yatay ekranda görüntü alındı');
    }
  },

  harita: {
    aciklama:
      'haritada aracın yeri (yığılı düzen): GPS kipinde mavi nokta ve takipte araç işareti haritanın görünen kısmında (şerit ile panel arası), ortada; takipte varış göstergesinin yazıları kutusuna sığar · 390×844, 360×640, 844×390, panel küçük/büyük, büyük yazı',
    async kos(o) {
      const c = cizgi(KISA_NOKTALAR);
      // kendi kanalı: önceki bölümlerin canlı yayını GPS kipini kapatmasın
      const K4 = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(o.sunucu, K4);
      const h = hazirHesap(o.sunucu, K4, { profil: KISILER.kurucu, kurucu: true });
      const yer = yolNoktasi(c, 2500);
      // çıkış bilerek seçilmiş: 2,5 km ötede duran telefona "Buradan mı çıkıyorsunuz?" sorulmaz (v249; cikis.mjs sınar)
      const cikis = { k: 'sec', p: [+K4.cfg.p[0][4], +K4.cfg.p[0][5]] };
      const A = await o.telefon('A-harita', { kurulum: K4, hesap: h, konum: yer.ll, depo: { it_konumIzin: 1, it_ycn: cikis } });
      const BOY = [
        [390, 844],
        [360, 640],
        [844, 390]
      ];
      const sonuc = [];
      const boyut = async (w, y) => {
        await A.page.setViewportSize({ width: w, height: y });
        await ilerlet(A, 1200);
      };
      /* tam: işaret beklenen yerde (±12 px; ortala düğmesinden sonra ya da takipte her an) · değilse: ortadaki bölgede
         (kenarlara %20 pay; GPS kipinde nokta bu bölgeden çıkınca ortalanır) */
      const denetle = async (ad, sec, oran, tam, ekran) => {
        let m = await aracOlc(A, sec, oran);
        // yerleşim gözlemcileri gerçek kareyle çalışır: yavaş makinede yeni ölçü, saat ilerletildikten sonra gelebilir
        for (let i = 0; i < 12 && !m.yok && m.h >= 60 && !m.ic; i++) {
          await ilerlet(A, 300);
          m = await aracOlc(A, sec, oran);
        }
        dogrula(!m.yok, ad + ': işaret yok');
        /* Büyük panel, içeriği çoğalınca haritayı neredeyse tümüyle örtebilir (çatının düzeni: panel en çok %82): işaretin
           sığmadığı dar şeritte yer denetlenmez, durum not edilir (panel küçülünce aynı sınama yine denetler) */
        if (m.h < 60) {
          o.not(ad + ': haritanın görünen kısmı ' + m.h + ' px (panel örtüyor); işaretin yeri denetlenmedi');
          sonuc.push(ad + ' (görünen ' + m.h + ' px)');
          if (ekran) await A.ekranGoruntusu(path.join(EKRAN, 'harita-' + ekran + '.png'));
          return;
        }
        dogrula(m.ic, ad + ': işaret haritanın görünen kısmında değil: ' + JSON.stringify(m));
        if (tam) dogrula(Math.abs(m.dx) <= 12 && Math.abs(m.dy) <= 12, ad + ': işaret beklenen yerde değil: ' + JSON.stringify(m));
        else
          dogrula(
            Math.abs(m.dy) <= 0.3 * m.h + 2 && Math.abs(m.dx) <= 0.3 * m.w + 2,
            ad + ': işaret ortadaki bölgede değil: ' + JSON.stringify(m)
          );
        sonuc.push(ad + ' ' + m.dx + '/' + m.dy);
        if (ekran) await A.ekranGoruntusu(path.join(EKRAN, 'harita-' + ekran + '.png'));
      };
      // ayrıntılar: düğmesinden klavyeyle (aşağı: kapat, yukarı: aç)
      const panel = async tus => {
        await A.page.focus('#tutamak');
        await A.page.keyboard.press(tus);
        await ilerlet(A, 1200);
      };
      const panelDurum = () => A.page.evaluate(() => (document.body.classList.contains('panel-kucuk') ? 'kapali' : 'acik'));

      // ── GPS kipi (takip yok): mavi nokta ──
      await haritaAc(A); // ana ekranda harita çubuğu yoktur (v261)
      await bekle(() => A.page.evaluate(() => !!document.querySelector('.gpsNok:not(.eski), .hrt-gps:not(.hrt-eski)')), {
        aciklama: 'GPS kipinde mavi nokta çıkmadı',
        zamanAsimi: 20000
      });
      await ilerlet(A, 1500);
      /* İşaretlerin biçimi harita alanının CSS'indedir (eski işaretleme .gpsNok/.bmk, harita alanının yenisi .hrt-gps/.hrt-arac).
         Biçim yoksa işaretler DOM'da doğru yerde ama görünmez: o hâl belgelenir ve yerleri görüntüde görünsün diye v220'nin işaret
         biçimi YALNIZ SINAMADA eklenir (ölçüm işaretin harita kutusundaki çapasından yapılır, biçimden etkilenmez). */
      const bicimli = await A.page.evaluate(() => {
        const i = document.querySelector('.gpsNok i, .hrt-gps > i'),
          r = i && i.getBoundingClientRect();
        return !!(r && r.width >= 8 && r.height >= 8);
      });
      if (!bicimli) {
        o.not("işaret biçimi yok (harita alanının CSS'i bu kopyada değil): görüntüler için v220 işaret biçimi yalnız sınamada eklendi");
        await A.ekranGoruntusu(path.join(EKRAN, 'harita-isaret-bicimsiz-390.png'));
        await A.page.addStyleTag({
          content:
            '.gpsNok{position:relative;width:26px;height:26px;margin:-13px 0 0 -13px}' +
            '.gpsNok i{position:absolute;inset:4px;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 0 0 6px rgba(59,130,246,.25),0 2px 8px rgba(0,0,0,.5)}' +
            '.gpsNok b{display:none}.bmk{position:relative;width:0;height:0}' +
            '.bmk .isik{position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;background:radial-gradient(circle,rgba(34,140,255,.28),rgba(34,140,255,.08) 60%,transparent 70%);border:1px solid rgba(80,160,255,.35)}' +
            '.bmk .dn{position:absolute;left:0;top:0;width:0;height:0}.bmk .dn .bv{position:absolute;left:-10px;top:-23px;width:20px;height:46px}' +
            '.bmk .dn .ok{position:absolute;left:-12px;top:-47px;width:24px;height:26px}'
        });
      }
      const yeniKonum = async () => {
        await A.konumAyarla(yer.ll[0], yer.ll[1], { hiz: 0 });
        await ilerlet(A, 1500);
      };
      // "Konumuma git": basılırken panel boy değiştiriyorsa (yavaş makinede geç gelen satır) yerleşim durunca yeniden basılır
      const ortala = async () => {
        for (let i = 0; i < 4; i++) {
          const once = await aracOlc(A, GPS_SEC);
          await A.page.click('#fOrtala');
          await ilerlet(A, 1500);
          const son = await aracOlc(A, GPS_SEC);
          if (son.ust === once.ust && son.alt === once.alt) return;
        }
      };
      for (const [w, y] of BOY) {
        await boyut(w, y);
        await yeniKonum();
        await denetle('GPS ' + w + '×' + y, GPS_SEC, 0.5, false, null);
        await ortala();
        await denetle('GPS ortala ' + w + '×' + y, GPS_SEC, 0.5, true, 'gps-' + w);
      }
      await boyut(390, 844);
      for (const [tus, d] of [
        ['ArrowDown', 'kapali'],
        ['ArrowUp', 'acik']
      ]) {
        await panel(tus);
        dogrula((await panelDurum()) === d, 'ayrıntılar ' + d + ' olmadı');
        await yeniKonum();
        await denetle('GPS ayrıntılar ' + d, GPS_SEC, 0.5, false, 'gps-ayrinti-' + d + '-390');
      }
      for (const [w, y] of BOY.slice(0, 2)) {
        await boyut(w, y);
        dogrula((await buyukYazi(A, 1.3)) >= 5, 'yazı boyu değişkenleri bulunamadı');
        await ilerlet(A, 1200);
        await yeniKonum();
        await denetle('GPS büyük yazı ' + w, GPS_SEC, 0.5, false, 'gps-buyukyazi-' + w);
        await buyukYazi(A, 1);
      }

      // ── takip: araç işareti haritayla birlikte kayar; gidiş yönü yukarıyken görünen yüksekliğin %60'ında ──
      await boyut(390, 844);
      await intikalBaslat(A);
      let m = 2500;
      const sur = async (uz = 300) => {
        m = (await surus(A, c, { dan: m, a: m + uz, hiz: 15, adimSn: 2 })).m;
        await ilerlet(A, 800);
      };
      await sur(600);
      for (const [w, y] of BOY) {
        await boyut(w, y);
        await sur();
        await denetle('takip ' + w + '×' + y, ARAC_SEC, 0.6, true, 'takip-' + w);
        const kesik = await kesikGosterge(A);
        dogrula(!kesik.length, 'takip ' + w + '×' + y + ': varış göstergesinde sığmayan yazı: ' + kesik.join(', '));
      }
      await boyut(390, 844);
      for (const [tus, d] of [
        ['ArrowDown', 'kapali'],
        ['ArrowUp', 'acik']
      ]) {
        await panel(tus);
        dogrula((await panelDurum()) === d, 'ayrıntılar ' + d + ' olmadı');
        await sur(150);
        await denetle('takip ayrıntılar ' + d, ARAC_SEC, 0.6, true, 'takip-ayrinti-' + d + '-390');
      }
      for (const [w, y] of BOY.slice(0, 2)) {
        await boyut(w, y);
        await buyukYazi(A, 1.3);
        await sur(150);
        await denetle('takip büyük yazı ' + w, ARAC_SEC, 0.6, true, 'takip-buyukyazi-' + w);
        // büyük yazıda gösterge kutusu (çatının düzeni) dar kalabilir: başarısız sayılmaz, not düşülür
        const kesik = await kesikGosterge(A);
        if (kesik.length) o.not('takip büyük yazı ' + w + ': varış göstergesinde sığmayan yazı: ' + kesik.join(', '));
        await buyukYazi(A, 1);
      }
      await boyut(390, 844);
      await intikalDurdur(A);
      o.not('işaretin beklenen yerden sapması (yatay/dikey px): ' + sonuc.join(' · '));
    }
  },
  yakinlik: {
    aciklama:
      "açılış görünümü: yol servisi yanıt vermezken (ROUTE.src 'düz' kalır), yol servisi yokken ve yol verisi önbellekteyken güzergah haritanın görünen kısmına sığar (yakınlık 6–11, 19 değil); açılıştaki her sığdırma o anki örtüşme ölçümüyle; --hh/--ph gövde değişkenleri · 390×844, 360×640, 844×390, küçük ve büyük panel, güvenli mod",
    async kos(o) {
      // ~140 km'lik örnek güzergah: görünen alana sığınca yakınlık 7–8 olur
      const K5 = kurulumUret({ noktalar: ORNEK_NOKTALAR, birlik: 'Sınama Taburu' });
      kurulumTanit(o.sunucu, K5);
      const h = hazirHesap(o.sunucu, K5, { profil: KISILER.kurucu, kurucu: true });
      // yol servisi yanıt vermez: istek askıda kalır (uygulama 9 sn'de keser), 25 sn sonra bağlantı kesilir
      const asili = () => new Promise(r => setTimeout(() => r(null), 25000));
      const sonuc = [];
      // konum yok: GPS kipi haritayı konuma götürmesin, açılış görünümü yalnız güzergahın sığdırılmasıdır
      const ac = (ad, w, y, sec = {}) =>
        o.telefon(ad, { kurulum: K5, hesap: h, konum: null, baglam: { viewport: { width: w, height: y } }, once: sigdirmaKaydi, ...sec });
      const oku = t =>
        t.page.evaluate(() => {
          const H = window.__harita;
          if (!H) return { yok: true };
          const S = window.__sig.filter(k => k.hepsi),
            son = S[S.length - 1],
            g = window.__ortu(),
            sz = H.getSize();
          let alan = null;
          if (son) {
            const a = H.latLngToContainerPoint([son.b.g, son.b.b]),
              c = H.latLngToContainerPoint([son.b.k, son.b.d]);
            alan = { sol: a.x, sag: c.x, ust: c.y, alt: a.y };
          }
          return { S, son, g, z: H.getZoom(), sz: { x: sz.x, y: sz.y }, alan, bilgi: document.getElementById('rInfo').textContent };
        });
      /* Açılış görünümü: (1) her sığdırmada pay = o anki örtüşme + 20 px (ya da pay haritanın en az 80 px'ini açık bırakacak kadar
         kısılmış), harita boyunu aşmaz; (2) yakınlık 6–11; (3) son görünümde güzergah haritanın görünen kısmında ve sıkı
         (yarım düzey yakın sığmazdı); (4) güzergah kaynağı beklenen. */
      const denetle = async (t, ad, kaynak, { acilis = true } = {}) => {
        const d = await oku(t);
        dogrula(!d.yok && d.S.length, ad + ': güzergah haritaya sığdırılmadı');
        for (const k of acilis ? d.S : d.S.slice(-1)) {
          const kal = 80,
            pay = k.ortu.ust + k.ortu.alt + 40,
            kalan = k.sz.y - k.tl[1] - k.br[1];
          const bilgi = ' ' + JSON.stringify({ tl: k.tl, br: k.br, sz: k.sz, ortu: k.ortu, z: k.z });
          dogrula(kalan >= Math.min(kal, k.sz.y) - 2, ad + ': pay haritanın görünen kısmını bitiriyor' + bilgi);
          if (k.sz.y - pay >= kal)
            dogrula(
              Math.abs(k.tl[1] - (k.ortu.ust + (k.kart ? 34 : 20))) <= 2 && Math.abs(k.br[1] - (k.ortu.alt + (k.kart ? 26 : 20))) <= 2,
              ad + ': sığdırma payı o anki örtüşmeyle değil (ölçülmeden sığdırıldı)' + bilgi
            );
          dogrula(k.z >= 6 && k.z <= 11, ad + ': sığdırma yakınlığı 6–11 dışında' + bilgi);
        }
        dogrula(d.z === d.son.z, ad + ': açılış görünümü sonradan değişti: ' + d.son.z + ' → ' + d.z);
        const a = d.alan,
          ust = d.g.ust,
          alt = d.sz.y - d.g.alt;
        dogrula(
          a.sol >= -3 && a.sag <= d.sz.x + 3 && a.ust >= ust - 3 && a.alt <= alt + 3,
          ad + ': güzergah haritanın görünen kısmında değil: ' + JSON.stringify({ alan: a, ust, alt, sz: d.sz })
        );
        const kullan = { x: d.sz.x - d.son.tl[0] - d.son.br[0], y: d.sz.y - d.son.tl[1] - d.son.br[1] };
        dogrula(
          (a.sag - a.sol) * Math.SQRT2 > kullan.x - 2 || (a.alt - a.ust) * Math.SQRT2 > kullan.y - 2,
          ad + ': sığdırma sıkı değil (yarım düzey yakın da sığardı): ' + JSON.stringify({ alan: a, kullan })
        );
        dogrula(
          kaynak === 'düz' ? /yol verisi alınamadı/.test(d.bilgi) : /karayolu güzergahı/.test(d.bilgi),
          ad + ': güzergah kaynağı ' + kaynak + ' değil: ' + d.bilgi
        );
        /* haritanın üstündeki her şey bu iki değişkene göre durur (370 olcuYaz, 31-harita-ekrani.css): --hh üst kabın alt kenarı, --ph alttaki
           parçaların (ayrıntılar, çubuk, güzergah satırı ve dört iş; yatayda sağ sütundaki sayılmaz) üst kenarından ekranın altına (px) */
        const v = await t.page.evaluate(() => {
          const oku = (s, ad) => parseFloat(getComputedStyle(document.querySelector(s)).getPropertyValue(ad)),
            hb = document.getElementById('ustKap').getBoundingClientRect().bottom,
            m = document.getElementById('mapw').getBoundingClientRect(),
            alt = ['panel', 'hrtCubuk', 'altNav']
              .map(i => document.getElementById(i).getBoundingClientRect())
              .filter(r => r.width && r.height && r.left < m.right - 1 && r.right > m.left + 1);
          return {
            hh: oku('.ana-ust', '--hh'),
            ph: oku('.ana-harita', '--ph'),
            hat: hb,
            panel: innerHeight - Math.min(innerHeight, ...alt.map(r => r.top))
          };
        });
        dogrula(
          Math.abs(v.hh - v.hat) <= 1 && Math.abs(v.ph - v.panel) <= 1,
          ad + ': --hh/--ph yazılmadı ya da yanlış: ' + JSON.stringify(v)
        );
        sonuc.push(ad + ' z' + d.z + ' (' + d.S.length + ' sığdırma)');
      };
      // yol servisinin 3 bacak için denemesi (9'ar sn) bitsin: kaynak 'düz' kalır, görünüm değişmez
      const yolDenemesi = async t => {
        for (let i = 0; i < 4; i++) await ilerlet(t, 10000);
        await ilerlet(t, 1500);
      };

      for (const [w, y] of [
        [390, 844],
        [360, 640],
        [844, 390]
      ]) {
        const t = await ac('Y-' + w, w, y, { dis: { osrm: asili } });
        await yolDenemesi(t);
        await denetle(t, 'yanıtsız yol servisi ' + w + '×' + y, 'düz');
        if (w === 360) {
          // ayrıntılar açık: "Tümünü göster" ile aynı sığdırma (render('hepsi')); güzergah görünür kalır
          await haritaAc(t);
          await denetle(t, 'açılan harita 360×640', 'düz', { acilis: false });
          await t.page.focus('#tutamak');
          await t.page.keyboard.press('ArrowUp');
          await ilerlet(t, 1200);
          dogrula(await t.page.evaluate(() => !document.body.classList.contains('panel-kucuk')), 'ayrıntılar açılmadı');
          await t.page.evaluate(() => render('hepsi'));
          await ilerlet(t, 1500);
          await denetle(t, 'ayrıntılar açık 360×640', 'düz', { acilis: false });
          await t.ekranGoruntusu(path.join(EKRAN, 'yakinlik-ayrinti-360.png'));
        } else await t.ekranGoruntusu(path.join(EKRAN, 'yakinlik-duz-' + w + '.png'));
        await t.kapat();
      }
      // yol servisi yok (çevrimdışı açılış gibi: istek hemen düşer), ayrıntıların kapalı olduğu hatırlanmış
      {
        const t = await ac('Y-yok', 360, 640, { dis: { osrm: 'kes' }, depo: { it_kucuk: 1 } });
        await yolDenemesi(t);
        dogrula(await t.page.evaluate(() => document.body.classList.contains('panel-kucuk')), 'ayrıntıların kapalı olduğu hatırlanmadı');
        await denetle(t, 'yol servisi yok, ayrıntılar kapalı 360×640', 'düz');
        await t.kapat();
      }
      // yol verisi önbellekte: ilk açılışta gelir, sonraki açılışta yol servisi yanıt vermese de karayolu güzergahı sığdırılır
      {
        const D = { osrm: 'sahte' };
        const t = await ac('Y-onbellek', 390, 844, { dis: D });
        await bekle(() => t.page.evaluate(() => (JSON.parse(localStorage.getItem('it_rbListe')) || []).length >= 3), {
          aciklama: 'yol verisi (3 bacak) önbelleğe gelmedi',
          zamanAsimi: 30000
        });
        D.osrm = asili;
        await t.yenile();
        await yolDenemesi(t);
        await denetle(t, 'yol önbellekte 390×844', 'yol');
        await t.kapat();
      }
      // güvenli mod (yayındaki varsayılan): yol servisine istek gitmez; yol telefonda hesaplanır (515, v248), gelince yine sığdırılır
      {
        const t = await ac('Y-guvenli', 390, 844, { guvenliMod: true, dis: { osrm: asili } });
        if (await t.page.evaluate(() => window.GUV === true)) {
          await yolDenemesi(t);
          await bekle(() => t.page.evaluate(() => (JSON.parse(localStorage.getItem('it_rbListe')) || []).length >= 3), {
            aciklama: 'güvenli modda yol hesaplanmadı',
            zamanAsimi: 60000
          });
          await ilerlet(t, 1500);
          await denetle(t, 'güvenli mod 390×844', 'yol');
        } else o.not('bu kopyada güvenli mod yok: güvenli mod açılışı denetlenmedi');
        await t.kapat();
      }
      o.not('açılış yakınlığı: ' + sonuc.join(' · '));
    }
  }
};

// ─────────────────────────────────────────── koşturucu ───────────────────────────────────────────

async function main() {
  if (process.argv.includes('--liste')) {
    for (const [k, v] of Object.entries(BOLUMLER)) yaz(k.padEnd(10) + v.aciklama);
    return 0;
  }
  const istenen = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const adlar = istenen.length ? istenen : Object.keys(BOLUMLER);
  for (const a of adlar) if (!BOLUMLER[a]) throw new Error('bilinmeyen bölüm: ' + a);
  fs.mkdirSync(EKRAN, { recursive: true });
  const K = kurulumUret({ noktalar: KISA_NOKTALAR, birlik: 'Sınama Taburu' });
  const dunya = await dunyaKur({ kurulum: K, uygulama: { port: KAPI } });
  const tarayici = await tarayiciAc();
  const o = {
    sunucu: dunya.sunucu,
    K,
    hesapA: hazirHesap(dunya.sunucu, K, { profil: KISILER.kurucu, kurucu: true }),
    hesapS: hazirHesap(dunya.sunucu, K, { profil: KISILER.surucu }),
    telefonlar: [],
    kapanacak: [],
    atlanan: [],
    hatalar: [],
    notlar: [],
    not: m => (o.notlar.push(m), yaz('   · ' + m)),
    /** sahte saatli telefon; varsayılan: yerel kurulum, uzaktan izleme kapalı */
    async telefon(ad, sec = {}) {
      const t = await saatliTelefon(tarayici, dunya.sunucu, {
        url: sec.url || dunya.url,
        ad,
        kurulum: sec.kurulum || K,
        kurulumYolu: sec.kurulumYolu || 'yerel',
        ...sec,
        depo: { ...((sec.kurulumYolu || 'yerel') === 'link' ? {} : { it_izle: 0 }), ...(sec.depo || {}) },
        ...(sec.once ? { onceBetik: sec.once } : {})
      });
      t.v220 = !!sec.v220;
      o.telefonlar.push(t);
      return t;
    },
    cidOku: t => t.page.evaluate(() => localStorage.getItem('it_cid')).then(x => (x ? JSON.parse(x) : x)),
    menuEtiketi: (t, id) => t.page.evaluate(i => (document.querySelector('#' + i + ' [data-durum]') || {}).textContent || '', id),
    /** it_* anahtarlarının dökümü (başka telefona tohum olarak verilir) */
    depoDokumu: t =>
      t.page.evaluate(() => {
        const o = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (/^it_(s|son|iz|yon|arsiv|cfg|etl|tn2)_?/.test(k) && !/^it_(hesap|oturum|ecdh|cid)$/.test(k))
            try {
              o[k] = JSON.parse(localStorage.getItem(k));
            } catch (_) {}
        }
        return o;
      })
  };
  let kod = 0;
  const bas0 = Date.now();
  try {
    for (const a of adlar) {
      yaz('▶ ' + a + ' – ' + BOLUMLER[a].aciklama);
      const bas = Date.now();
      // her bölüm kurulumun kendi güzergahıyla başlar: önceki bölümde "Yola çık"la taşınan çıkış (YÇN) sunucuda kalmasın
      o.sunucu.tablo.konum.delete(o.K.kimlik.kanal + 'g');
      try {
        await BOLUMLER[a].kos(o);
        yaz('  ✓ ' + a + ' (' + Math.round((Date.now() - bas) / 1000) + ' sn)');
      } catch (e) {
        kod = 1;
        yaz('  ✗ ' + a + ': ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
        for (const t of o.telefonlar) await t.ekranGoruntusu(path.join(EKRAN, 'HATA-' + a + '-' + t.ad + '.png')).catch(() => {});
      }
      for (const t of o.telefonlar) {
        const h = t.hatalar(),
          bilinen = h.filter(x => BILINEN_HATA.test(x)),
          kalan = h.filter(x => !BILINEN_HATA.test(x));
        if (bilinen.length) o.atlanan.push(t.ad + ' (bilinen harita hatası, raporda istek): ' + bilinen[0].split('\n')[0].slice(0, 160));
        if (kalan.length) (t.v220 ? o.atlanan : o.hatalar).push(t.ad + ': ' + kalan.join(' | ').slice(0, 500));
        await t.kapat();
      }
      o.telefonlar = [];
    }
    const engel = dunya.sunucu.istekBul(k => k.engellendi);
    if (engel.length)
      o.hatalar.push(
        'taklit edilmeyen dış istek: ' +
          engel
            .map(k => k.ad + k.yol)
            .slice(0, 5)
            .join(', ')
      );
    if (dunya.sunucu.uyarilar.length) o.hatalar.push('sunucu uyarısı: ' + dunya.sunucu.uyarilar.slice(0, 5).join(' | '));
  } finally {
    await tarayici.close().catch(() => {});
    for (const f of o.kapanacak) await f().catch(() => {});
    await dunya.kapat();
  }
  for (const a of o.atlanan) yaz('   (bilgi) ' + a);
  if (o.hatalar.length) {
    kod = 1;
    for (const h of o.hatalar) yaz('   HATA ' + h);
  }
  yaz(
    (kod ? '✗ çekirdek sınaması BAŞARISIZ' : '✓ çekirdek sınaması geçti') +
      ' · ' +
      Math.round((Date.now() - bas0) / 1000) +
      ' sn · ekranlar: ' +
      EKRAN
  );
  return kod;
}

main().then(
  k => process.exit(k),
  e => {
    console.error('BEKLENMEYEN HATA:', e);
    process.exit(3);
  }
);
