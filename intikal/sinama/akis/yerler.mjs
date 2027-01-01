// yerler alanı sınaması: hızlı düğmeler; yer arama (sonuç, sonuç yok, çevrimdışı, hata, geç gelen eski yanıt, kaçış, uzun ad,
// klavye, son aramalar); kategori (yalnız yolumuzdakiler, gidiş sırasıyla; hastane; bağlantı yok, alınamadı, yolda yok → yakındakiler);
// yolda "Yolumda" satırları; kurucunun gizlediği işlere (yol tarifi, güzergah düzenleme) ikinci kapı olmaması; yerler süzgeci (Uygula,
// kayıt, Vazgeç, yeniden açılış, simgeler); yer ayrıntısı; yol tarifi (nokta seçimi, konum yok, seçenek yollar, adımlar,
// değiştir, durak, yönlendirme → adımlar değişir → varış, Bitir, kapatınca temizlik, hata, çevrimdışı, geri tuşu); mesafe
// ölçme; yolda bildir (iki adımlı gönderim, bağlantısız sıra → bağlantı gelince gönderim, asistanın tıklaması, girişsiz);
// emniyet kuralları (genel, kural dosyası kaçışı); hız sınırı göstergesi (konvoy sınırı → yol tipi değişimi, araç sınıfı);
// konvoyun mola yeri ("Mola ver"den ve yerin kartından bildirilir, komutanın telefonundan kaldırılır).
//
//   node sinama/akis/yerler.mjs                         → bütün bölümler
//   node sinama/akis/yerler.mjs ara,yoltarifi           → yalnız verilen bölümler
//        (dugmeler ara arama-genis kategori suzgec yolumda yoltarifi olc bildir kurallar hiz molayeri foto)
//        arama-genis: insanların yazdığı gibi kırk arama, uydurma yer listesinde (sinama/arama-genis.mjs)
//   --en=360x640                                        → telefon ekranı (varsayılan 390x844)
//   --ekran=<klasör>                                    → her durumun ekran görüntüsü: <ekran>-<durum>-<genişlik>.png
//   --kapi=8830                                         → uygulama sunucusunun kapısı (yerler alanına 8830–8839 ayrıldı)
import fs from 'node:fs';
import path from 'node:path';
import {
  dunyaKur,
  tarayiciAc,
  telefonAc,
  kurulumUret,
  hazirHesap,
  menuSec,
  KISILER,
  ORNEK_NOKTALAR,
  SECICI,
  bekle,
  dogrula,
  satirCoz,
  pencereKapat,
  anaEkran,
  haritaAc,
  konumYurut,
  intikalBaslat,
  intikalDurdur,
  panelAc,
  mesafe,
  yolParcasi
} from '../dunya.mjs';
import { yerDosyalari } from '../yer-dosyasi.mjs';
import { aramaGenis } from '../arama-genis.mjs';

const arg = process.argv.slice(2);
const sec = (ad, varsay) => (arg.find(a => a.startsWith('--' + ad + '=')) || '').split('=')[1] || varsay;
const [EN, BOY] = sec('en', '390x844').split('x').map(Number);
const EKRAN = sec('ekran', ''),
  KAPI = +sec('kapi', '8830');
const HEPSI = [
  'dugmeler',
  'ara',
  'arama-genis',
  'kategori',
  'suzgec',
  'yolumda',
  'yoltarifi',
  'olc',
  'bildir',
  'kurallar',
  'hiz',
  'molayeri',
  'foto'
];
const BOLUM = (arg.find(a => !a.startsWith('--')) || HEPSI.join(',')).split(',');
if (EKRAN) fs.mkdirSync(EKRAN, { recursive: true });
const yaz = m => console.log(m);
const uyu = ms => new Promise(r => setTimeout(r, ms));

// ── sınama verisi (uydurma; yer adları ve konumlar gerçek değildir) ──
// Güzergahın ilk bacağı (Çınarlı → Akpınar) üzerinde, oranla verilen nokta
const [, , , , BAS_E, BAS_B] = ORNEK_NOKTALAR[0],
  [, , , , IKI_E, IKI_B] = ORNEK_NOKTALAR[1];
const BAS = [BAS_E, BAS_B];
const yolda = o => [+(BAS_E + (IKI_E - BAS_E) * o).toFixed(5), +(BAS_B + (IKI_B - BAS_B) * o).toFixed(5)];
const UZUN_AKARYAKIT = 'Sahte Petrol · Kuzey Anadolu Akaryakıt ve Dinlenme Tesisleri';
const XSS = '<img src=x onerror="window.__xss=1">';
const HAS = yolda(0.1);
const ECZ = yolda(0.025);
// yolun m metre sağı (eksi: solu); yol batı-güneybatıya gider
const yandan = (o, m) => {
  const p = yolda(o),
    k = Math.cos((BAS_E * Math.PI) / 180),
    [dy, dx] = [IKI_E - BAS_E, (IKI_B - BAS_B) * k],
    h = Math.hypot(dx, dy);
  return [+(p[0] - ((dx / h) * m) / 111320).toFixed(5), +(p[1] + ((dy / h) * m) / 111320 / k).toFixed(5)];
};
const YON = (Math.atan2((IKI_B - BAS_B) * Math.cos((BAS_E * Math.PI) / 180), IKI_E - BAS_E) * 180) / Math.PI + 360; // yolun yönü
const YERLER = [
  {
    ll: yandan(0.05, 40),
    tur: 'fuel',
    marka: 'Sahte Petrol',
    ad: 'Kuzey Anadolu Akaryakıt ve Dinlenme Tesisleri',
    saat: '24/7',
    tel: '+903125550101',
    yon: YON % 360
  },
  { ll: yandan(0.02, -40), tur: 'fuel', marka: 'Örnek Enerji', saat: 'Mo-Su 06:00-23:00' },
  // bunlar yolumuzda değildir: yalnız karşı yönden girilen, otoyol tesisi, yola 1,2 km uzaktaki
  { ll: yandan(0.03, -45), tur: 'fuel', marka: 'Karşı Yaka Petrol', yon: (YON + 180) % 360 },
  { ll: yandan(0.035, 60), tur: 'fuel', marka: 'Otoyol Petrol', oto: 1 },
  { ll: yandan(0.04, 1200), tur: 'fuel', marka: 'Uzak Petrol' },
  { ll: yandan(0.06, 8000), tur: 'hotel', ad: 'Uzak Otel' },
  { ll: HAS, tur: 'hospital', ad: 'Çınarlı Devlet Hastanesi', saat: 'Mo-Fr 08:00-17:00; Sa off', tel: '+903125550202' },
  { ll: ECZ, tur: 'pharmacy', ad: 'Merkez Eczanesi' },
  { ll: yolda(0.03), tur: 'restaurant', ad: 'Yol Üstü Lokantası', saat: 'Mo-Su 07:00-22:00' },
  { ll: yolda(0.012), tur: 'cafe', ad: XSS + 'Kafe' },
  // yoldayken aranan öbür türler: aynı kategoride iki tür, haritada simgesi olmayan tür ve marka; yakındaki ama yolda olmayan
  { ll: yandan(0.044, 400), tur: 'police', et: 'Polis', ad: 'Çınarlı Polis Merkezi' },
  { ll: yandan(0.048, 500), tur: 'police', et: 'Jandarma', ad: 'Çınarlı Jandarma Karakolu' },
  { ll: yandan(0.046, 60), tur: 'yer', et: 'Oto yıkama', ad: 'Köpük Oto Yıkama' },
  { ll: yandan(0.014, 900), tur: 'yer', et: 'Oto yıkama', ad: 'Sapa Oto Yıkama' },
  { ll: yandan(0.055, -60), tur: 'yer', et: 'Kargo', marka: 'Hızlı Kargo' }
];
const F1 = YERLER[0].ll.map(x => Math.round(x * 20000) / 20000); // dosyada yazıldığı kadar (0,00005°)
// Yer dosyaları; yerAriza 'bolge' iken bölge dosyaları verilmez (yalnız B)
const YER_D = yerDosyalari(YERLER);
let yerAriza = '';
const yerVer = ad => (yerAriza && /^b\//.test(ad) ? null : YER_D[ad]);

// Sahte yol tarifi (OSRM): her bacağın üçte biri düz gider, sağa döner, kısa bir sokağın sonunda sola dönüp varır. İki noktalı istekte seçenek
// olarak ikinci (sokağı daha uzun) bir yol da verilir. Dönüşler çizgide gerçekten vardır: uygulama çizgiye uymayan dönüşü yazmaz (512)
const dirsek = (a, b, yana) => {
  const k = Math.cos((a[0] * Math.PI) / 180),
    dx = (b[1] - a[1]) * k,
    dy = b[0] - a[0],
    h = Math.hypot(dx, dy) || 1,
    p = [a[0] + dy / 3, a[1] + (b[1] - a[1]) / 3],
    y = Math.min(yana, mesafe(a, b) / 4) / 111320;
  return [a, p, [p[0] - (dx / h) * y, p[1] + ((dy / h) * y) / k], b];
};
const hav = (a, b) => {
  const r = Math.PI / 180,
    dLa = (b[0] - a[0]) * r,
    dLo = (b[1] - a[1]) * r;
  const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(s));
};
function osrmAdimli(url) {
  const m = /\/route\/v1\/[a-z]+\/([^/?]+)/.exec(url.pathname);
  const N = decodeURIComponent(m[1])
    .split(';')
    .map(x => x.split(',').map(Number))
    .map(([lon, lat]) => [lat, lon]);
  const yolKur = yana => {
    const legs = [],
      tum = [];
    let toplam = 0;
    for (let i = 0; i < N.length - 1; i++) {
      const Q = dirsek(N[i], N[i + 1], yana),
        // köşeler arası 12 parça
        P = [0, 1, 2].map(k => Array.from({ length: 13 }, (_, n) => [0, 1].map(e => Q[k][e] + ((Q[k + 1][e] - Q[k][e]) * n) / 12))),
        U = [0, 1, 2].map(k => mesafe(Q[k], Q[k + 1])),
        yon = [0, 1, 2].map(k => {
          const c = Math.cos((Q[k][0] * Math.PI) / 180);
          return Math.round((Math.atan2((Q[k + 1][1] - Q[k][1]) * c, Q[k + 1][0] - Q[k][0]) * 180) / Math.PI + 360) % 360;
        }),
        d = U[0] + U[1] + U[2];
      const adim = (tur, yan, k) => ({
        distance: +(U[k] || 0).toFixed(1),
        duration: +((U[k] || 0) / 15).toFixed(1),
        name: 'Sahte Bulvarı',
        ref: '',
        mode: 'driving',
        geometry: { type: 'LineString', coordinates: (P[k] || [Q[3]]).map(p => [p[1], p[0]]) },
        maneuver: {
          type: tur,
          ...(yan ? { modifier: yan } : {}),
          location: [Q[k][1], Q[k][0]],
          bearing_before: k ? yon[k - 1] : 0,
          bearing_after: k < 3 ? yon[k] : 0
        }
      });
      legs.push({
        distance: +d.toFixed(1),
        duration: +(d / 15).toFixed(1),
        summary: 'Sahte Bulvarı',
        steps: [adim('depart', '', 0), adim('turn', 'right', 1), adim('turn', 'left', 2), adim('arrive', '', 3)]
      });
      tum.push(...P.flatMap((L, k) => (i || k ? L.slice(1) : L)));
      toplam += d;
    }
    return {
      geometry: { type: 'LineString', coordinates: tum.map(p => [+p[1].toFixed(6), +p[0].toFixed(6)]) },
      legs,
      distance: +toplam.toFixed(1),
      duration: +(toplam / 15).toFixed(1),
      weight_name: 'routability',
      weight: +(toplam / 15).toFixed(1)
    };
  };
  const routes = [yolKur(160)];
  if (N.length === 2 && url.searchParams.get('alternatives')) routes.push(yolKur(400));
  return {
    durum: 200,
    tur: 'application/json; charset=utf-8',
    govde: JSON.stringify({ code: 'Ok', routes, waypoints: N.map(p => ({ name: 'Sahte Bulvarı', location: [p[1], p[0]] })) })
  };
}

/** Doğuya giden düz yol: her nokta yola oturtulur (yolun içerisindeki tesis yolda en yakın yere). BAS'ın enlemi yolun enlemidir. */
const DOGU_M = 111320 * Math.cos((ORNEK_NOKTALAR[0][4] * Math.PI) / 180);
const doguda = (m, iceri = 0) => [ORNEK_NOKTALAR[0][4] - iceri / 111320, ORNEK_NOKTALAR[0][5] + m / DOGU_M];
function osrmDuz(url) {
  const X = decodeURIComponent(/\/route\/v1\/[a-z]+\/([^/?]+)/.exec(url.pathname)[1])
      .split(';')
      .map(x => (+x.split(',')[0] - ORNEK_NOKTALAR[0][5]) * DOGU_M),
    yer = m => doguda(m).reverse(),
    tum = [yer(X[0])];
  let top = 0;
  const legs = X.slice(1).map((b, i) => {
    const a = X[i],
      d = Math.abs(b - a),
      n = Math.max(1, Math.ceil(d / 100)),
      g = Array.from({ length: n + 1 }, (_, k) => yer(a + ((b - a) * k) / n)),
      adim = (tur, L, d) => ({
        distance: d,
        duration: d / 14,
        name: 'Düz Yol',
        ref: '',
        mode: 'driving',
        geometry: { type: 'LineString', coordinates: L },
        maneuver: { type: tur, location: L[0], bearing_before: 90, bearing_after: 90 }
      });
    tum.push(...g.slice(1));
    top += d;
    return { distance: d, duration: d / 14, summary: 'Düz Yol', steps: [adim('depart', g, d), adim('arrive', [yer(b), yer(b)], 0)] };
  });
  const yol = {
    geometry: { type: 'LineString', coordinates: tum },
    legs,
    distance: top,
    duration: top / 14,
    weight_name: 'routability',
    weight: top
  };
  return {
    durum: 200,
    tur: 'application/json; charset=utf-8',
    govde: JSON.stringify({ code: 'Ok', routes: [yol], waypoints: X.map(m => ({ name: 'Düz Yol', location: yer(m) })) })
  };
}

// ── yardımcılar ──
const OLAY = [];
// Süren geçiş canlandırmaları (sonsuz olanlar hariç) bitene dek bekler
async function sakin(t) {
  await t.page
    .waitForFunction(
      () => document.getAnimations().every(a => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity),
      null,
      { timeout: 5000 }
    )
    .catch(() => {});
}
// --ekran verildiyse o anki ekranı kaydeder: <ekran>-<durum>-<genişlik>.png
async function resim(t, ekran, durum, { toast = false } = {}) {
  if (!EKRAN) return;
  // önceki adımdan kalan bildirim şeridi pencere başlığını örtmesin (istenirse bırakılır)
  if (!toast) await t.page.evaluate(() => document.getElementById('toast').classList.remove('acik'));
  await sakin(t);
  await t.page.screenshot({ path: path.join(EKRAN, ekran + '-' + durum + '-' + EN + '.png') });
}
// Bildirim şeridi verilen kalıba uyana dek bekler
const toastBekle = (t, kalip, aciklama) =>
  bekle(async () => kalip.test(await t.toast()), { zamanAsimi: 10000, aciklama: aciklama || 'bildirim gelmedi: ' + kalip });
// Öğenin metni
const metin = (t, s) => t.page.evaluate(s => (document.querySelector(s) || {}).textContent || '', s);
const gorunur = (t, s) =>
  t.page.evaluate(s => {
    const e = document.querySelector(s);
    if (!e) return false;
    const r = e.getBoundingClientRect();
    return !e.closest('[hidden]') && r.width > 0 && r.height > 0;
  }, s);
// Kutunun içindeki hiçbir şey yatay taşmasın; sayfa yatay kaymasın (kes sınıflı yazılar ... ile kısalır, taşma sayılmaz)
async function tasmaYok(t, kok, ne) {
  const hata = await t.page.evaluate(sec => {
    const H = [],
      ad = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].join('.') : '');
    if (document.documentElement.scrollWidth > innerWidth + 1) H.push('sayfa yatay kayıyor (' + document.documentElement.scrollWidth + ')');
    const k = document.querySelector(sec);
    if (!k) return ['kutu yok: ' + sec];
    const kr = k.getBoundingClientRect();
    for (const el of k.querySelectorAll('*')) {
      if (el.closest('.leaflet-container') || el.closest('[hidden]')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      // çip şeridi (.cipler) ve tablo kabı (.tablo-kap) tasarım gereği yatay kayar
      if (
        /auto|scroll/.test(cs.overflowX) &&
        el.scrollWidth > el.clientWidth + 1 &&
        !el.classList.contains('cipler') &&
        !el.classList.contains('tablo-kap')
      )
        H.push(ad(el) + ' yatay kayıyor');
      let sol = r.left,
        sag = r.right;
      for (let a = el.parentElement; a && a !== k; a = a.parentElement)
        if (getComputedStyle(a).overflowX !== 'visible') {
          const ar = a.getBoundingClientRect();
          sol = Math.max(sol, ar.left);
          sag = Math.min(sag, ar.right);
        }
      if (sag > sol && (sag > kr.right + 1 || sol < kr.left - 1))
        H.push(
          ad(el) +
            ' kutu dışında (' +
            Math.round(sol) +
            '–' +
            Math.round(sag) +
            ' / ' +
            Math.round(kr.left) +
            '–' +
            Math.round(kr.right) +
            ')'
        );
      else if (
        el.clientWidth &&
        el.scrollWidth > el.clientWidth + 1 &&
        cs.overflowX === 'visible' &&
        [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
      )
        H.push(ad(el) + ' metni taşıyor "' + el.textContent.trim().slice(0, 30) + '"');
    }
    return H.slice(0, 6);
  }, kok);
  dogrula(!hata.length, ne + ' taşıyor: ' + hata.join(' | '));
}
// Dokunma alanı en az 44×44 mi (görünen düğmeler). Tasarım dizgesi küçük öğelerin alanını mutlak konumlu
// ::before ile büyütür (.cip: inset -4px 0 → 36 px'lik çip 44 px dokunma alanı); o genişleme de sayılır.
async function dokunmaAlani(t, kok, ne) {
  const kucuk = await t.page.evaluate(sec => {
    const L = [];
    const alan = b => {
      const r = b.getBoundingClientRect();
      let w = r.width,
        h = r.height;
      for (const ps of ['::before', '::after']) {
        const c = getComputedStyle(b, ps);
        if (!c.content || c.content === 'none' || c.position !== 'absolute') continue;
        const n = v => parseFloat(v) || 0;
        w = Math.max(w, r.width - n(c.left) - n(c.right));
        h = Math.max(h, r.height - n(c.top) - n(c.bottom));
      }
      return { w, h };
    };
    for (const b of document.querySelectorAll(sec + ' button, ' + sec + ' a.dugme')) {
      if (b.closest('[hidden]')) continue;
      const r = b.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const { w, h } = alan(b);
      if (w < 43.5 || h < 43.5)
        L.push((b.id || b.textContent.trim().slice(0, 20) || b.getAttribute('aria-label')) + ' ' + Math.round(w) + '×' + Math.round(h));
    }
    return L;
  }, kok);
  dogrula(!kucuk.length, ne + ': dokunma alanı küçük: ' + kucuk.join(', '));
}
// Kök öğe haritadaki düğmelerin ve göstergelerin üstüne binmiyor mu (yalnız görünenler; düğmeler yeni açılan şeridin altına kayana dek beklenir)
async function ustusteYok(t, kok, ne) {
  const L = await ustusteOlan(t, kok);
  if (L.length)
    await bekle(async () => !(await ustusteOlan(t, kok)).length, {
      zamanAsimi: 2000,
      aciklama: ne + ' şunların üstüne biniyor: ' + L.join(', ')
    });
}
const ustusteOlan = (t, kok) =>
  t.page.evaluate(sec => {
    const k = document.querySelector(sec).getBoundingClientRect(),
      H = [];
    for (const el of document.querySelectorAll('#navFab > button, #gpsSerit, #navEta, #navHiz, #tutamak, .anB, #fAsist')) {
      const c = getComputedStyle(el);
      if (el.closest('[hidden]') || c.display === 'none' || c.visibility === 'hidden' || c.opacity === '0') continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && r.left < k.right - 1 && r.right > k.left + 1 && r.top < k.bottom - 1 && r.bottom > k.top + 1)
        H.push(el.id || el.className);
    }
    return H;
  }, kok);
// Sahte yer servisinin varsayılan yanıtı (Photon/Nominatim)
const yerYanit = (sunucu, url) => ({ durum: 200, tur: 'application/json; charset=utf-8', govde: JSON.stringify(sunucu.dis._yer(url)) });
// Sunucudaki konvoy mesajları (çözülmüş metinler)
const mesajlar = dunya => dunya.sunucu.satirlar(dunya.kanal, 'c').map(s => (satirCoz(dunya.kurulum, s.veri) || {}).txt || '');
// Haritada boş bir nokta (üstünde düğme, gösterge, şerit, işaret olmayan): istenen orana (0..1) en yakın uygun nokta
const haritaNokta = (t, ox, oy) =>
  t.page.evaluate(
    ([ox, oy]) => {
      const m = document.getElementById('map').getBoundingClientRect(),
        pr = document.getElementById('panel').getBoundingClientRect(),
        alt = pr.height ? Math.min(m.bottom, pr.top) : m.bottom; // haritadan yer seçilirken panel gizlidir (v248)
      const bos = (x, y) => {
        const e = document.elementFromPoint(x, y);
        return e && e.closest('#map') && !e.closest('.leaflet-control-container, .leaflet-marker-icon, .leaflet-interactive');
      };
      const x0 = m.left + m.width * ox,
        y0 = m.top + (alt - m.top) * oy;
      let en = null,
        ed = Infinity;
      for (let y = m.top + 4; y < alt - 4; y += 6)
        for (let x = m.left + 4; x < m.right - 4; x += 6) {
          const d = (x - x0) ** 2 + (y - y0) ** 2;
          if (d < ed && bos(x, y)) {
            ed = d;
            en = [x, y];
          }
        }
      if (!en) throw new Error('haritada boş yer yok');
      return en;
    },
    [ox, oy]
  );
// Kategori penceresini Ara penceresindeki çipten açar
async function kategoriAc(t, ad) {
  const p = t.page;
  if (!(await p.$('#ovAra.open'))) {
    await anaEkran(t);
    await p.evaluate(() => document.getElementById('bYerAra').click()); // Menü → Yer ara (v242)
    await p.waitForSelector('#ovAra.open');
  }
  await p.locator('#mKat .cip', { hasText: ad }).click();
  await p.waitForSelector('#ovKat.open');
}

// ── 0) hızlı düğmeler: katman düğmesi dört seçenekli pencereyi açar (ayrıntısı harita.mjs'te), ortala hatasız ──
async function dugmelerBolumu(A) {
  const p = A.page;
  await anaEkran(A);
  await p.evaluate(() => document.getElementById('bKatman').click()); // Menü → Harita türü (v242)
  await p.waitForSelector('#ovKatman.open');
  const secenek = await p.$$eval('#ovKatman .satir[data-a]', L => L.map(b => b.dataset.a));
  dogrula(secenek.join(',') === 'uydu,harita,gece,oto', 'katman penceresinde dört seçenek olmalı: ' + secenek.join(', '));
  await p.click('#ovKatman .satir[data-a="harita"]');
  await p.waitForFunction(() => !document.getElementById('ovKatman').classList.contains('open'));
  await uyu(300);
  await haritaAc(A);
  await p.click('#fOrtala');
  await dokunmaAlani(A, '#navFab', 'hızlı düğmeler');
}

// ── 1) yer arama ──
async function araBolumu(dunya, A) {
  const { sunucu } = dunya;
  const p = A.page;
  await anaEkran(A);
  await p.evaluate(() => document.getElementById('bYerAra').click()); // Menü → Yer ara (v242)
  await p.waitForSelector('#ovAra.open');
  // boş: kategori çipleri (ilk açılışta kurulur) ve sıradaki kontrol noktaları
  await p.waitForFunction(() => document.querySelectorAll('#mKat .cip').length === 15);
  await p.waitForFunction(() => /Sıradaki kontrol noktaları/.test(document.getElementById('mAraSon').textContent));
  dogrula((await p.locator('#mAraSon .satir').count()) >= 4, 'boş aramada dört kontrol noktası listelenmeli');
  await resim(A, 'ara', 'bos');
  await tasmaYok(A, '#ovAra .sheet', 'Ara penceresi');

  // sonuç: telefondaki kontrol noktası hemen, internetteki yer ardından
  await p.fill('#mAra', 'Yeşil');
  await p.waitForFunction(() => /\d+ sonuç/.test(document.getElementById('araDurum').textContent));
  const satirlar = await p.$$eval('#mAraSon .satir', L => L.map(b => b.textContent));
  dogrula(
    satirlar.some(x => /Yeşiltepe.*Kontrol noktası/.test(x)),
    'kontrol noktası bulunmadı: ' + satirlar.join(' | ')
  );
  dogrula(
    satirlar.some(x => /Yeşiltepe.*İlçe/.test(x)),
    'internetteki yer bulunmadı: ' + satirlar.join(' | ')
  );
  dogrula(sunucu.istekBul({ telefon: 'A', tur: 'dis', ad: 'photon.komoot.io' }).length > 0, "Photon'a sorulmadı");
  await resim(A, 'ara', 'sonuc');

  // sonuç yok: Photon boş → Nominatim de boş
  const nomOnce = sunucu.istekSay({ telefon: 'A', tur: 'dis', ad: 'nominatim.openstreetmap.org' });
  await p.fill('#mAra', 'Qzxwvb');
  await p.waitForFunction(() => /Sonuç bulunamadı/.test(document.getElementById('mAraSon').textContent));
  dogrula(
    sunucu.istekSay({ telefon: 'A', tur: 'dis', ad: 'nominatim.openstreetmap.org' }) > nomOnce,
    "Photon boşken Nominatim'e sorulmadı"
  );
  await resim(A, 'ara', 'sonuc-yok');

  // çevrimdışı: internete gidilmez, "Bağlantı yok"; bağlantı gelince "Yeniden dene"
  await A.context.setOffline(true);
  const yerIstek = () => sunucu.istekBul({ telefon: 'A', tur: 'dis', islem: 'yer' });
  const disOnce = yerIstek().length;
  await p.fill('#mAra', 'Karasu');
  await p.waitForFunction(() => /Bağlantı yok/.test(document.getElementById('mAraSon').textContent));
  dogrula(
    yerIstek().length === disOnce,
    'çevrimdışıyken yer servisine istek gitti: ' +
      yerIstek()
        .slice(disOnce)
        .map(k => k.yol)
        .join(' | ')
  );
  await resim(A, 'ara', 'cevrimdisi');
  await A.context.setOffline(false);
  await p.click('#mAraSon [data-is="yeniden"]');
  await p.waitForFunction(() => [...document.querySelectorAll('#mAraSon .satir')].some(b => /Karasu/.test(b.textContent)));

  // sunucu hatası: iki servis de yanıt vermez → "Arama yapılamadı" + Yeniden dene
  sunucu.dis.ayar.yer = 'kes';
  await p.fill('#mAra', 'Bozyaka');
  await p.waitForFunction(() => /Arama yapılamadı/.test(document.getElementById('mAraSon').textContent));
  await resim(A, 'ara', 'hata');
  sunucu.dis.ayar.yer = 'sahte';
  await p.click('#mAraSon [data-is="yeniden"]');
  await p.waitForFunction(() => [...document.querySelectorAll('#mAraSon .satir')].some(b => /Bozyaka/.test(b.textContent)));

  // geç gelen eski yanıt yeninin üstüne yazmaz ("Ak" yavaş, "Akpınar" hızlı)
  sunucu.dis.ayar.yer = async url => {
    if (url.hostname === 'photon.komoot.io' && url.searchParams.get('q') === 'Ak') {
      await uyu(1500);
      return {
        durum: 200,
        tur: 'application/json',
        govde: JSON.stringify({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [34.1, 39.6] },
              properties: { name: 'ESKİ YANIT', osm_value: 'town' }
            }
          ]
        })
      };
    }
    return yerYanit(sunucu, url);
  };
  await p.fill('#mAra', 'Ak');
  await p.waitForFunction(() => document.getElementById('araDurum').textContent === 'Aranıyor');
  await p.fill('#mAra', 'Akpınar');
  await p.waitForFunction(() => /\d+ sonuç/.test(document.getElementById('araDurum').textContent));
  await uyu(2000);
  const sonra = await metin(A, '#mAraSon');
  dogrula(!/ESKİ YANIT/.test(sonra) && /Akpınar/.test(sonra), 'eski arama yanıtı yenisinin üstüne yazdı: ' + sonra.slice(0, 120));

  // kaçış ve uzun ad: dış kaynaktan gelen ad yazı olarak görünür, 80 harfle kısalır
  sunucu.dis.ayar.yer = url => {
    if (url.hostname === 'photon.komoot.io' && /zehir/i.test(url.searchParams.get('q') || ''))
      return {
        durum: 200,
        tur: 'application/json',
        govde: JSON.stringify({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [34.46, 39.71] },
              properties: { name: XSS + 'Ç'.repeat(120), osm_value: 'village', county: XSS, state: 'Karasu' }
            },
            {
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [34.47, 39.72] },
              properties: {
                name: 'Kuzey Anadolu Lojistik Destek Merkezi Kışlası',
                osm_value: 'barracks',
                county: 'Merkez',
                state: 'Karasu'
              }
            }
          ]
        })
      };
    return yerYanit(sunucu, url);
  };
  await p.fill('#mAra', 'zehir');
  await p.waitForFunction(() => /2 sonuç/.test(document.getElementById('araDurum').textContent));
  const kacis = await p.evaluate(() => ({
    img: document.querySelectorAll('#mAraSon img').length,
    xss: window.__xss,
    uzun: Math.max(...[...document.querySelectorAll('#mAraSon .satir-ad')].map(x => x.textContent.length))
  }));
  dogrula(!kacis.img && kacis.xss === undefined, 'dış kaynaktan gelen ad HTML olarak işlendi');
  dogrula(kacis.uzun <= 80, 'uzun ad 80 harfle kısalmadı: ' + kacis.uzun);
  await tasmaYok(A, '#ovAra .sheet', 'uzun adlı sonuçlar');
  await resim(A, 'ara', 'uzun-ad');
  sunucu.dis.ayar.yer = 'sahte';

  // klavye: Enter beklemeden arar; sonuçlara Tab ile gidilir
  await p.fill('#mAra', 'Ovacık');
  await p.press('#mAra', 'Enter');
  await p.waitForFunction(() => [...document.querySelectorAll('#mAraSon .satir')].some(b => /Ovacık/.test(b.textContent)), null, {
    timeout: 2500
  });
  // temizle düğmesi: kutu boşalır, boş liste döner
  await p.click('#araTemizle');
  dogrula((await p.inputValue('#mAra')) === '', 'temizle düğmesi kutuyu boşaltmadı');
  await p.waitForFunction(() => /Sıradaki kontrol noktaları/.test(document.getElementById('mAraSon').textContent));

  // sonuca git: Ara kapanır, yer ayrıntısı açılır, son aramalara yazılır
  await p.fill('#mAra', 'Yeşil');
  await p.locator('#mAraSon .satir', { hasText: 'Yeşiltepe' }).filter({ hasText: 'İlçe' }).first().click();
  await p.waitForSelector('#ovPoi.open');
  dogrula(!(await p.$('#ovAra.open')), 'sonuç seçilince Ara penceresi kapanmalı');
  dogrula(/Yeşiltepe/.test(await metin(A, '#pdBas')), 'yer ayrıntısında ad yok');
  const son = (await A.depoOku('it_sonAra')) || [];
  dogrula(son[0] && son[0].ad === 'Yeşiltepe' && Array.isArray(son[0].ll), 'son aramalara yazılmadı: ' + JSON.stringify(son[0]));
  await resim(A, 'yer-ayrinti', 'arama');
  await tasmaYok(A, '#ovPoi .sheet', 'yer ayrıntısı');

  // yer ayrıntısından yol tarifi
  await p.click('#pdYol');
  await p.waitForFunction(() => document.body.classList.contains('ytAcik') && !document.getElementById('ytUst').hidden);
  await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
  dogrula(/Yeşiltepe/.test(await metin(A, '#ytNok')), 'yol tarifinin varışı aranan yer olmalı');
  await p.click('#ytKapat2');
  await p.waitForFunction(() => !document.body.classList.contains('ytAcik'));

  // yeniden açılış: son aramalar başta
  await p.evaluate(() => document.getElementById('bYerAra').click()); // Menü → Yer ara (v242)
  await p.waitForSelector('#ovAra.open');
  await p.waitForFunction(() => /Son aramalar/.test(document.getElementById('mAraSon').textContent));
  await resim(A, 'ara', 'son-aramalar');
  /* Geç gelen sonuç ekrandaki satırların yerini değiştirmez (v264; dokunulacak satır parmağın altından kaçmasın). Telefonda yalnız benzeri
     varsa ve internet geç kalırsa benzerler yazılır, internettekiler altlarına kendi başlığıyla gelir */
  const internet = (soz, ms, adlar) => {
    sunucu.dis.ayar.yer = async url => {
      if (!(url.searchParams.get('q') || '').includes(soz)) return yerYanit(sunucu, url);
      await uyu(ms);
      const features = adlar.map((name, i) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [34.1 + i / 10, 39.1] },
        properties: { name, osm_value: 'village' }
      }));
      return { durum: 200, tur: 'application/json', govde: JSON.stringify({ type: 'FeatureCollection', features }) };
    };
  };
  /* Listenin her karede görülen hâllerini yazar; dönen işlev bitirip denetler: aranan söz (soz) göründükten sonra her hâl bir öncekinin
     satırlarıyla, aynı yerlerde başlar. Satırların düğümü de aynı kalır: iPhone, parmak basılıyken düğümü yenilenen satırı açmaz. */
  const halleri = async kutu => {
    await p.evaluate(k => {
      const S = (window.__hal = []);
      window.__halDur = false;
      const bak = () => {
        const B = [...document.querySelectorAll(k)],
          L = B.map(b => b.querySelector('.satir-ad').textContent + ' ' + Math.round(b.getBoundingClientRect().top));
        if (!S.length || L.join() !== S[S.length - 1].L.join()) S.push({ L, B });
        if (!window.__halDur) requestAnimationFrame(bak);
      };
      bak();
    }, kutu);
    return async (soz, ne) => {
      const { H, ayni } = await p.evaluate(w => {
        window.__halDur = true;
        const S = window.__hal,
          i0 = S.findIndex(h => h.L.some(x => x.includes(w))),
          H = i0 < 0 ? [] : S.slice(i0);
        return { H: H.map(h => h.L), ayni: H.every((h, i) => !i || H[i - 1].B.every((b, j) => b === h.B[j])) };
      }, soz);
      dogrula(
        H.length > 1 && H.every((L, i) => !i || L.slice(0, H[i - 1].length).join() === H[i - 1].join()),
        ne + ': ' + H.map(L => L.join(' | ')).join(' → ')
      );
      dogrula(ayni, ne + ': satırlar yerinde ama düğümleri yenilendi');
    };
  };
  internet('qzv', 2600, ['Uydurma Köyü', 'Uydurma Mahallesi']);
  await p.fill('#mAra', 'Çınarlı qzv');
  await p.waitForFunction(() => /en yakın benzerleri/.test(document.getElementById('mAraSon').textContent));
  const benzer = await halleri('#mAraSon .satir');
  await p.waitForFunction(() => /İnternette bulunanlar/.test(document.getElementById('mAraSon').textContent));
  await benzer('Çınarlı', 'aramada geç gelen sonuç satırları oynattı');
  await resim(A, 'ara', 'gec-gelen');
  // Esc pencereyi kapatır
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('#ovAra.open'));

  // durak eklerken: internettekiler önce geldiyse telefondakiler altlarına eklenir (yer dosyaları geç iner)
  await A.yenile();
  let dosyalar;
  const gelsin = new Promise(r => (dosyalar = r));
  await A.context.route('**/harita-tr/yer-*/**', async r => {
    await gelsin; // internettekiler görünene dek
    await r.fallback();
  });
  internet('Çınarlı', 0, ['Çınarlı Uydurma Köyü', 'Çınarlı Uydurma Mahallesi']);
  await menuSec(A, 'bDuzenle');
  await p.waitForSelector('#ovDz.open');
  await p.fill('#dzAra', 'Çınarlı');
  const internetten = await halleri('#dzSonuc .yrS');
  await p.press('#dzAra', 'Enter');
  await p.waitForFunction(() => document.getElementById('dzSonuc').textContent.includes('Uydurma Mahallesi'));
  await uyu(150);
  dosyalar();
  await p.waitForFunction(() =>
    ['Uydurma Mahallesi', 'Çınarlı Devlet Hastanesi'].every(x => document.getElementById('dzSonuc').textContent.includes(x))
  );
  await internetten('Çınarlı', 'durak eklerken geç gelen sonuç satırları oynattı');
  sunucu.dis.ayar.yer = 'sahte';
  await pencereKapat(A, 'ovDz');
}

// ── 2) kategori ──
// Hata durumları B'de: konumu yok, bölge dosyaları (otel, lokanta…) baştan beri alınamıyor
async function kategoriHatalari(dunya, B) {
  const { sunucu } = dunya;
  const p = B.page;
  await anaEkran(B);
  await p.evaluate(() => document.getElementById('bYerAra').click()); // Menü → Yer ara (v242)
  await p.waitForSelector('#ovAra.open');
  await p.fill('#mAra', 'Kıyıkent');
  await p.waitForFunction(() => [...document.querySelectorAll('#mAraSon .satir')].some(b => /Kıyıkent/.test(b.textContent)));
  await p.locator('#mAraSon .satir', { hasText: 'Kıyıkent' }).first().click();
  await p.waitForSelector('#ovPoi.open');
  dogrula(
    /Kuş uçuşu|Yolunuzun dışında/.test(await metin(B, '#pdIc')) || !(await metin(B, '#pdIc')),
    'güzergah dışındaki yer için uzaklık yazısı yanlış'
  );
  await pencereKapat(B, 'ovPoi');
  // akaryakıt bütün ülke listesindedir: bir kez indiyse bağlantı yokken de çıkar
  yerAriza = '';
  await kategoriAc(B, 'Akaryakıt');
  await p.waitForFunction(() => /Örnek Enerji/.test(document.getElementById('katListe').textContent), null, { timeout: 20000 });
  await pencereKapat(B, 'ovKat');
  yerAriza = 'bolge';
  await B.context.setOffline(true);
  await kategoriAc(B, 'Akaryakıt');
  await p.waitForFunction(() => document.querySelectorAll('#katListe .satir').length >= 2);
  await resim(B, 'kategori', 'cevrimdisi-kayitli');
  await tasmaYok(B, '#ovKat .sheet', 'kategori (bağlantısız, kayıtlı)');
  await pencereKapat(B, 'ovKat');
  // otel bölge dosyasındadır: telefonda yoksa "yolunuzda yok" denmez
  await kategoriAc(B, 'Otel');
  await p.waitForFunction(() => /Bağlantı yok/.test(document.getElementById('katListe').textContent));
  await resim(B, 'kategori', 'cevrimdisi');
  await B.context.setOffline(false);
  // bağlantı var, dosya alınamadı → "Yerler alınamadı" + Yeniden dene
  await p.click('#katListe [data-is="yeniden"]');
  await p.waitForFunction(() => /Yerler alınamadı/.test(document.getElementById('katListe').textContent));
  await resim(B, 'kategori', 'hata');
  yerAriza = '';
  await p.click('#katListe [data-is="yeniden"]');
  await p.waitForFunction(() => /Yolunuzda yok/.test(document.getElementById('katListe').textContent), null, { timeout: 25000 });
  await pencereKapat(B, 'ovKat');
}

// Kurucu "Yol tarifi"ni ve "Güzergahı düzenle"yi yetkililere ayırınca sürücüde (B) bu alanın düğmeleri o işlere ikinci kapı
// olmamalı: yer ayrıntısında "Durak ekle" ve "Yol tarifi" gizlenir; ayar kalkınca geri gelir
async function yetkiKapilari(B) {
  const p = B.page;
  const ayrinti = async () => {
    await kategoriAc(B, 'Akaryakıt');
    await p.waitForFunction(() => /Örnek Enerji/.test(document.getElementById('katListe').textContent), null, { timeout: 20000 });
    await p.locator('#katListe .satir', { hasText: 'Örnek Enerji' }).click();
    await p.waitForSelector('#ovPoi.open');
  };
  const gizli = () => p.evaluate(() => ['pdDurak', 'pdYol'].map(i => document.getElementById(i).hidden));
  // açıkken: "Durak ekle" yeri güzergah düzenleyicisine taslak nokta olarak ekler
  await ayrinti();
  dogrula(
    (await gizli()).every(g => !g),
    'yer ayrıntısında düğmeler gizli: ' + JSON.stringify(await gizli())
  );
  dogrula((await metin(B, '#pdDurak')) === 'Durak ekle', 'düğme adı "Durak ekle" olmalı: ' + (await metin(B, '#pdDurak')));
  // adı olmayan yerde başlık markadır; alt başlık markayı yinelemez
  dogrula((await metin(B, '#pdBas small')) === 'Akaryakıt', 'alt başlık adı yineliyor: ' + (await metin(B, '#pdBas small')));
  await p.click('#pdDurak');
  await p.waitForSelector('#ovDz.open');
  await toastBekle(B, /Örnek Enerji eklendi/);
  await anaEkran(B);
  // kurucunun ayarı (eşitlemeyle gelir; burada doğrudan yazılır)
  const eski = await p.evaluate(() => {
    const e = localStorage.getItem('it_ayar'),
      a = JSON.parse(e || 'null') || {};
    a.gor = Object.assign({}, a.gor, { bYt: 'yetkili', bDuzenle: 'yetkili' });
    localStorage.setItem('it_ayar', JSON.stringify(a));
    yetkiUygula();
    return e;
  });
  dogrula(
    await p.evaluate(() => document.getElementById('bYt').hidden && document.getElementById('bDuzenle').hidden),
    'sürücüde menü öğeleri gizlenmedi'
  );
  await ayrinti();
  dogrula((await gizli()).every(Boolean), 'gizli işe ikinci kapı (pdDurak, pdYol): ' + JSON.stringify(await gizli()));
  dogrula(!(await gorunur(B, '#pdGit')), '"Buraya yola çık" (hızlı konvoy) yalnız komutana çıkmalı');
  await resim(B, 'yer-ayrinti', 'yetkisiz');
  await tasmaYok(B, '#ovPoi .sheet', 'yer ayrıntısı (yetkisiz)');
  await anaEkran(B);
  // ayar kalkınca düğmeler geri gelir
  await p.evaluate(e => {
    if (e == null) localStorage.removeItem('it_ayar');
    else localStorage.setItem('it_ayar', e);
    yetkiUygula();
  }, eski);
  await ayrinti();
  dogrula(
    (await gizli()).every(g => !g),
    'ayar kalkınca yer ayrıntısı düğmeleri geri gelmedi'
  );
  await anaEkran(B);
}

async function kategoriBolumu(dunya, A, B) {
  const p = A.page;
  if (B) {
    await kategoriHatalari(dunya, B);
    await yetkiKapilari(B);
  }
  await anaEkran(A);
  // akaryakıt: yalnız yolumuzdakiler, gidiş sırasıyla, markasıyla (karşı yakadaki, otoyol tesisi ve yola uzak olan çıkmaz)
  await kategoriAc(A, 'Akaryakıt');
  await p.waitForFunction(() => document.querySelectorAll('#katListe .satir').length >= 2, null, { timeout: 20000 });
  const yolda = await p.$$eval('#katListe .satir', L =>
    L.map(x => [...x.querySelectorAll('.satir-ad, .satir-alt')].map(e => e.textContent).join(' / '))
  );
  dogrula(yolda.length === 2, 'yalnız yolumuzdaki iki istasyon çıkmalı: ' + yolda.join(' | '));
  dogrula(/^Örnek Enerji \/ \d+ m ileride · solda · varış.(yarın.)?\d\d\.\d\d \/ /.test(yolda[0]), 'ilk istasyon yanlış: ' + yolda[0]);
  dogrula(yolda[1].startsWith(UZUN_AKARYAKIT + ' / 1,3 km ileride · sağda · varış'), 'ikinci istasyon yanlış: ' + yolda[1]);
  dogrula((await metin(A, '#katBas')) === 'AkaryakıtYolunuzda · 2 yer', 'başlıkta tür ve sayı yok: ' + (await metin(A, '#katBas')));
  await resim(A, 'kategori', 'akaryakit');
  await tasmaYok(A, '#ovKat .sheet', 'kategori');
  await pencereKapat(A, 'ovKat');

  // yolda yok → "Yakındakilere bak"
  await kategoriAc(A, 'Otel');
  await p.waitForFunction(() => /Yolunuzda yok/.test(document.getElementById('katListe').textContent), null, { timeout: 20000 });
  dogrula(/Kalan yolda kayıtlı otel bulunamadı/.test(await metin(A, '#katListe')), 'boş liste yazısı: ' + (await metin(A, '#katListe')));
  await resim(A, 'kategori', 'bos');
  await p.click('#katListe [data-is="yakin"]');
  await p.waitForFunction(() => /Uzak Otel.*km uzakta/.test(document.getElementById('katListe').textContent));
  dogrula(/Yakınınızda · 1 yer/.test(await metin(A, '#katBas')), 'yakındakilerin başlığı: ' + (await metin(A, '#katBas')));
  await resim(A, 'kategori', 'yakinimda');
  await pencereKapat(A, 'ovKat');
  await kategoriAc(A, 'Şarj');
  await p.click('#katListe [data-is="yakin"]');
  await p.waitForFunction(() => /Yakında bulunamadı/.test(document.getElementById('katListe').textContent));
  dogrula(
    /kayıtlı şarj istasyonu yok/.test(await metin(A, '#katListe')),
    'boş liste yazısında tür adı yanlış: ' + (await metin(A, '#katListe'))
  );
  await pencereKapat(A, 'ovKat');

  // hastane → yer ayrıntısı (çalışma saatleri, telefon)
  await kategoriAc(A, 'Hastane');
  await p.waitForFunction(() => /Çınarlı Devlet Hastanesi/.test(document.getElementById('katListe').textContent), null, { timeout: 20000 });
  await p.locator('#katListe .satir', { hasText: 'Çınarlı Devlet Hastanesi' }).click();
  await p.waitForSelector('#ovPoi.open');
  dogrula(!(await p.$('#ovKat.open')), 'yer seçilince kategori penceresi kapanmalı');
  const ic = await metin(A, '#pdIc');
  dogrula(/Pzt-Cum 08\.00-17\.00; Cmt kapalı/.test(ic), 'çalışma saatleri Türkçe değil: ' + ic);
  dogrula(/İleride/.test(ic) && /Yoldan/.test(ic) && /Varış(yarın.)?\d\d\.\d\d/.test(ic), 'güzergaha göre konum yok: ' + ic);
  const tel = await p.evaluate(() => ({
    gizli: document.getElementById('pdTel').hidden,
    href: document.getElementById('pdTel').getAttribute('href'),
    yazi: document.getElementById('pdTel').textContent.trim()
  }));
  dogrula(
    !tel.gizli && tel.href === 'tel:+903125550202' && tel.yazi === '0312 555 02 02',
    'telefon bağlantısı ya da yazılışı yanlış: ' + JSON.stringify(tel)
  );
  await resim(A, 'yer-ayrinti', 'hastane');
  await tasmaYok(A, '#ovPoi .sheet', 'yer ayrıntısı (hastane)');
  await dokunmaAlani(A, '#ovPoi .sheet', 'yer ayrıntısı');
  await pencereKapat(A, 'ovPoi');

  // uzun adlı akaryakıt: başlıkta markası ve adı, altında türü
  await kategoriAc(A, 'Akaryakıt');
  await p.locator('#katListe .satir', { hasText: UZUN_AKARYAKIT }).click();
  await p.waitForSelector('#ovPoi.open');
  dogrula((await metin(A, '#pdBas')) === UZUN_AKARYAKIT + 'Akaryakıt', 'marka, ad ya da tür yok: ' + (await metin(A, '#pdBas')));
  dogrula(/24 saat açık/.test(await metin(A, '#pdIc')), '24/7 Türkçeleşmedi');
  await resim(A, 'yer-ayrinti', 'uzun-ad');
  await tasmaYok(A, '#ovPoi .sheet', 'yer ayrıntısı (uzun ad)');
  await pencereKapat(A, 'ovPoi');
}

// ── 3) yerler süzgeci ──
async function suzgecBolumu(dunya, A) {
  const p = A.page;
  await anaEkran(A);
  await menuSec(A, 'bPoi');
  await p.waitForSelector('#ovPoiF.open');
  dogrula((await p.locator('#pfIc input[data-k]').count()) === 23, 'süzgeçte 23 tür olmalı');
  dogrula(await p.isChecked('#pfGoster'), '"göster" başta işaretli olmalı');
  dogrula(/23 \/ 23 tür/.test(await metin(A, '#pfSayi')), 'sayım yanlış: ' + (await metin(A, '#pfSayi')));
  await resim(A, 'suzgec', 'ilk');
  await tasmaYok(A, '#ovPoiF .sheet', 'süzgeç');
  // iki türü kaldır → Uygula
  await p.locator('#pfIc label', { has: p.locator('input[data-k="restaurant"]') }).click();
  await p.locator('#pfIc label', { has: p.locator('input[data-k="cafe"]') }).click();
  dogrula(/21 \/ 23 tür/.test(await metin(A, '#pfSayi')), 'sayım güncellenmedi');
  await p.click('#pfUygula');
  await p.waitForFunction(() => !document.querySelector('#ovPoiF.open'));
  await toastBekle(A, /21 yer türü gösteriliyor/);
  let f = await A.depoOku('it_poiFiltre');
  dogrula(
    Array.isArray(f) && f.length === 21 && !f.includes('restaurant') && !f.includes('cafe'),
    'süzgeç kaydı yanlış: ' + JSON.stringify(f)
  );
  dogrula((await A.depoOku('it_poiGoster')) === 1, 'it_poiGoster 1 olmalı');
  // yeniden açılışta kayıtlı seçim
  await menuSec(A, 'bPoi');
  await p.waitForSelector('#ovPoiF.open');
  dogrula(
    !(await p.isChecked('#pfIc input[data-k="restaurant"]')) && (await p.isChecked('#pfIc input[data-k="fuel"]')),
    'yeniden açılışta kayıt okunmadı'
  );
  await resim(A, 'suzgec', 'kayitli');
  // Vazgeç değişikliği bırakır
  await p.locator('#pfIc label', { has: p.locator('input[data-k="fuel"]') }).click();
  await p.locator('#ovPoiF [data-kapat]', { hasText: 'Vazgeç' }).click();
  await p.waitForFunction(() => !document.querySelector('#ovPoiF.open'));
  f = await A.depoOku('it_poiFiltre');
  dogrula(f.includes('fuel') && f.length === 21, 'Vazgeç kaydı değiştirdi');
  // gösterimi kapat: türler pasif, simge kalmaz
  await menuSec(A, 'bPoi');
  await p.waitForSelector('#ovPoiF.open');
  dogrula(await p.isChecked('#pfIc input[data-k="fuel"]'), 'Vazgeç sonrası kutu kayda dönmedi');
  await p.locator('label', { has: p.locator('#pfGoster') }).click();
  dogrula(await p.isDisabled('#pfIc input[data-k="fuel"]'), 'gösterim kapalıyken türler pasif olmalı');
  await resim(A, 'suzgec', 'kapali');
  await p.click('#pfUygula');
  await toastBekle(A, /Yer simgeleri gizlendi/);
  dogrula((await A.depoOku('it_poiGoster')) === 0, 'it_poiGoster 0 olmalı');
  // hepsini aç
  await menuSec(A, 'bPoi');
  await p.waitForSelector('#ovPoiF.open');
  await p.locator('label', { has: p.locator('#pfGoster') }).click();
  await p.click('#pfHepsi');
  dogrula(/23 \/ 23 tür/.test(await metin(A, '#pfSayi')), '"Tümünü seç" hepsini seçmedi');
  await p.click('#pfUygula');
  await toastBekle(A, /Bütün yer türleri gösteriliyor/);
  dogrula(
    (await A.depoOku('it_poiFiltre')) === null && (await A.depoOku('it_poiGoster')) === 1,
    'hepsi seçilince süzgeç kaydı null olmalı'
  );

  // haritadaki simgeler: yakınlaşınca görünür; kaçışlı ad ayrıntıda yazı olarak çıkar (harita önceden açıktı: kart kapanınca açık kalır)
  await haritaAc(A);
  await p.evaluate(() => document.getElementById('bYerAra').click()); // Menü → Yer ara (v242)
  await p.waitForSelector('#ovAra.open');
  await p.locator('#mAraSon .satir', { hasText: 'Çınarlı' }).first().click();
  await p.waitForSelector('#ovPoi.open');
  await pencereKapat(A, 'ovPoi');
  // kafe, lokanta yakından görünür: biraz daha yaklaşılır (çıkış noktasının üstünde)
  const [cx, cy] = await p.evaluate(() => {
    const r = [...document.querySelectorAll('.leaflet-marker-icon, .leaflet-tooltip')].find(e => /Çınarlı/.test(e.textContent)),
      k = (r || document.getElementById('map')).getBoundingClientRect();
    return r ? [k.left + 4, k.top + k.height / 2] : [k.width / 2, 150];
  });
  await p.mouse.move(cx, cy);
  await bekle(
    async () => {
      if (await p.$('.yer-isaret use[href="#i-kahve"]')) return true;
      await p.mouse.wheel(0, -60);
      await uyu(700);
    },
    { zamanAsimi: 20000, aciklama: 'yaklaşınca kafe simgesi çıkmadı' }
  );
  await p.waitForFunction(() => document.querySelectorAll('.yer-isaret').length >= 3, null, { timeout: 15000 });
  await resim(A, 'harita', 'yer-simgeleri');
  // simgenin Leaflet kabı 0×0 (divIcon); dokunulan, içindeki yuvarlak işaret
  await p.locator('.yer-isaret:has(use[href="#i-kahve"])').first().click();
  await p.waitForSelector('#ovPoi.open');
  const bas = await p.evaluate(() => ({
    html: document.getElementById('pdBas').innerHTML,
    img: document.querySelectorAll('#ovPoi img').length,
    xss: window.__xss
  }));
  dogrula(!bas.img && bas.xss === undefined && /&lt;img/.test(bas.html), 'yer adı kaçışsız yazıldı: ' + bas.html.slice(0, 80));
  await pencereKapat(A, 'ovPoi');
}

/* ── yolda (v261): yaprakta "Yolumda" satırları (sıradaki akaryakıt, mola yeri, yemek, hastane), haritada yalnız yolun üstündekiler ── */
async function yolumdaBolumu(dunya, A) {
  const { sunucu } = dunya,
    p = A.page,
    satirlar = () =>
      p.$$eval('#yolYer .satir', L =>
        L.map(x => ['.satir-ad', '.satir-alt', '.satir-deger'].map(c => x.querySelector(c).textContent).join(' / '))
      ),
    simgeler = () => p.$$eval('.yer-isaret', L => L.map(x => x.textContent));
  await anaEkran(A);
  await A.konumAyarla(BAS[0], BAS[1]);
  dogrula(await p.evaluate(() => document.getElementById('yolYer').hidden), 'yola çıkmadan "Yolumda" satırları olmamalı');
  await intikalBaslat(A, { panelKucuk: false });
  await panelAc(A);
  await p.waitForFunction(() => document.querySelectorAll('#yolYer .satir').length >= 3, null, { timeout: 60000 });
  let L_ = await satirlar();
  dogrula(
    L_.length === 3 &&
      /^Örnek Enerji \/ Akaryakıt · \d\d\.\d\d \/ \d+ m$/.test(L_[0]) &&
      /^Yol Üstü Lokantası \/ Restoran · \d\d\.\d\d \/ /.test(L_[1]) &&
      /^Çınarlı Devlet Hastanesi \/ Hastane · \d\d\.\d\d \/ 2,7 km$/.test(L_[2]),
    '"Yolumda" satırları yanlış: ' + L_.join(' | ')
  );
  // aynı türün çipi yinelenmez, öbürleri durur
  const cipler = await p.$$eval('#anaCip .cip', L => L.filter(x => x.offsetParent).map(x => x.textContent));
  dogrula(cipler.includes('Eczane') && !cipler.some(x => /Akaryakıt|Mola yeri|Restoran|Hastane/.test(x)), 'çipler: ' + cipler.join(', '));
  await resim(A, 'yolumda', 'yaprak');
  await tasmaYok(A, '#yolYer', 'Yolumda satırları');
  await dokunmaAlani(A, '#yolYer', 'Yolumda satırları');
  await p.waitForFunction(() => document.querySelectorAll('.yer-isaret').length > 0, null, { timeout: 20000 });
  const S = await simgeler();
  dogrula(!S.some(x => /Karşı|Otoyol|Uzak/.test(x)) && S.some(x => /Örnek|Sahte/.test(x)), 'haritadaki simgeler: ' + S.join(', '));
  // izleyen komutana yol geç gelse de yerler yolla birlikte çizilir: araç duruyor, harita kaymıyor, dakikalık bakış beklenmez
  sunucu.dis.ayar.osrm = async url => {
    await uyu(9000);
    return { durum: 200, tur: 'application/json; charset=utf-8', govde: JSON.stringify(sunucu.dis._osrm(url)) };
  };
  const I = await telefon('I', {
    hesap: hazirHesap(sunucu, kurulum, { profil: { ...KISILER.bolukKomutani, adi: 'Kenan' } }),
    depo: { it_izle: 1 }
  });
  await I.page.waitForFunction(() => document.body.classList.contains('komutan') && sapmaYolVar(), null, { timeout: 60000 });
  await I.page
    .waitForFunction(() => document.querySelectorAll('.yer-isaret').length > 0, null, { timeout: 9000 })
    .catch(() => dogrula(false, 'izleyen telefonda yol gelince yerler de gelmeli'));
  sunucu.dis.ayar.osrm = 'sahte';
  await I.page.close();
  // arama kutusunda tür ya da marka yazılınca da yalnız yolumuzdakiler çıkar; yolda yoksa yakındakiler, öyle olduğu yazılır
  await p.evaluate(() => document.getElementById('bYerAra').click());
  await p.waitForSelector('#ovAra.open');
  const yolBas = async (soz, bas) => {
    await p.fill('#mAra', '');
    await p.fill('#mAra', soz);
    await bekle(async () => (await p.$$eval('#mAraSon h3', L => L.map(x => x.textContent).join())) === bas, {
      zamanAsimi: 20000,
      aciklama: '"' + soz + '" yazılınca başlık "' + bas + '" olmalı'
    });
    return p.$$eval('#mAraSon .satir[data-is="sec"]', L =>
      L.map(x => ['.satir-ad', '.satir-alt', '.satir-deger'].map(c => (x.querySelector(c) || {}).textContent || '').join(' / '))
    );
  };
  for (const soz of ['benzinlik', 'En yakın akaryakıt']) {
    const S_ = await yolBas(soz, 'Yolunuzda');
    dogrula(
      S_.length === 2 && /^Örnek Enerji \/ solda.* \/ \d+ m$/.test(S_[0]) && S_[1].startsWith(UZUN_AKARYAKIT + ' / sağda · varış'),
      '"' + soz + '" yazılınca yalnız yolumuzdakiler çıkmalı: ' + S_.join(' | ')
    );
  }
  await resim(A, 'yolumda', 'arama');
  await tasmaYok(A, '#ovAra .sheet', 'yolumuzdakileri arama');
  let S_ = await yolBas('örnek enerji', 'Yolunuzda');
  dogrula(S_.length === 1 && S_[0].startsWith('Örnek Enerji / '), 'marka yazılınca yolumuzdaki şubesi çıkmalı: ' + S_.join(' | '));
  // kategorisi olmayan tür, kategorinin tek türü ve haritada simgesi olmayan marka da yalnız yolumuzdadır
  for (const [soz, ad] of [
    ['oto yıkama', 'Köpük Oto Yıkama'],
    ['jandarma', 'Çınarlı Jandarma Karakolu'],
    ['polis', 'Çınarlı Polis Merkezi'],
    ['hızlı kargo', 'Hızlı Kargo']
  ]) {
    S_ = await yolBas(soz, 'Yolunuzda');
    dogrula(S_.length === 1 && S_[0].startsWith(ad + ' / '), '"' + soz + '" yazılınca yalnız o çıkmalı: ' + S_.join(' | '));
  }
  // çevresinde arayan için başlığın yanından yakındakilere, oradan yine yolumuzdakilere geçilir; başka söz yazılınca yolumuz
  const gec = async (yazi, bas) => {
    await p.locator('#mAraSon [data-is="yakin"]', { hasText: yazi }).click();
    await bekle(async () => (await metin(A, '#mAraSon h3')) === bas && !!(await p.$('#mAraSon .satir[data-is="sec"]')), {
      zamanAsimi: 20000,
      aciklama: '"' + yazi + '"e dokununca başlık "' + bas + '" olmalı'
    });
    return p.$$eval('#mAraSon .satir-ad', L => L.map(x => x.textContent));
  };
  await yolBas('oto yıkama', 'Yolunuzda');
  await tasmaYok(A, '#ovAra .sheet', 'yolumuzdakiler başlığı');
  S_ = await gec('Yakındakiler', 'Yakındakiler');
  dogrula(S_.includes('Sapa Oto Yıkama') && S_.includes('Köpük Oto Yıkama'), 'yakındakiler: ' + S_.join(' | '));
  S_ = await gec('Yolunuzdakiler', 'Yolunuzda');
  dogrula(S_.join() === 'Köpük Oto Yıkama', 'yeniden yolumuzdakiler: ' + S_.join(' | '));
  await gec('Yakındakiler', 'Yakındakiler');
  S_ = await yolBas('karakol', 'Yolunuzda');
  dogrula(S_.length === 2, '"karakol" yazılınca polis de jandarma da çıkmalı: ' + S_.join(' | '));
  for (const [soz, ad] of [
    ['otel', 'Uzak Otel'],
    ['uzak petrol', 'Uzak Petrol']
  ]) {
    S_ = await yolBas(soz, 'Yolunuzda yok, yakındakiler');
    dogrula(
      S_[0].startsWith(ad + ' / ') && / \/ [\d,.]+ k?m$/.test(S_[0]),
      '"' + soz + '" yolda yokken yakındaki, uzaklığıyla çıkmalı: ' + S_.join(' | ')
    );
  }
  // başka bir yer aranınca başlık yoktur; satıra dokununca yerin kartı açılır, son aramalara uzaklığı değil türü yazılır
  await p.fill('#mAra', 'çınarlı devlet');
  await bekle(async () => /^Çınarlı Devlet Hastanesi/.test(await metin(A, '#mAraSon .satir[data-is="sec"]')), { zamanAsimi: 20000 });
  dogrula(!(await p.$('#mAraSon h3')), 'yer adı aranınca "Yolunuzda" yazmamalı');
  await yolBas('benzinlik', 'Yolunuzda');
  await p.locator('#mAraSon .satir', { hasText: 'Örnek Enerji' }).click();
  await p.waitForSelector('#ovPoi.open');
  dogrula(/İleride/.test(await metin(A, '#pdIc')), 'yolumuzdaki yerin kartında yoldaki yeri yazmalı: ' + (await metin(A, '#pdIc')));
  const sonA = (await A.depoOku('it_sonAra'))[0];
  dogrula(sonA.ad === 'Örnek Enerji' && sonA.alt === 'Akaryakıt', 'son arama: ' + JSON.stringify(sonA));
  await pencereKapat(A, 'ovPoi');
  await panelAc(A);
  // istasyonu geçince sıradaki gelir; önümüzde lokanta kalmayınca satırı kalkar
  await konumYurut(A, { dan: BAS, a: yolda(0.032), hiz: 22, adim: 1000, sure: 60000 });
  await p.waitForFunction(() => /Sahte Petrol/.test(document.getElementById('yolYer').textContent), null, { timeout: 20000 });
  L_ = await satirlar();
  dogrula(L_.length === 2 && L_[0].startsWith(UZUN_AKARYAKIT) && /Hastane/.test(L_[1]), 'geçince satırlar: ' + L_.join(' | '));
  // dokununca o türün yolumuzdaki bütün yerleri: geçilen istasyon listede yok
  await p.click('#yolYer .satir');
  await p.waitForFunction(() => document.querySelectorAll('#ovKat.open #katListe .satir').length > 0);
  const K = await p.$$eval('#katListe .satir-ad', L => L.map(x => x.textContent));
  dogrula(K.join() === UZUN_AKARYAKIT, 'geçilen istasyon listede: ' + K.join(', '));
  await pencereKapat(A, 'ovKat');
  await intikalDurdur(A);
  await p.waitForFunction(() => document.getElementById('yolYer').hidden, null, { timeout: 15000 });

  // otoyolda: yan yoldaki istasyonlara girilmez, yalnız otoyol tesisleri yolumuzdadır
  sunucu.dis.ayar.osrm = url => {
    const j = sunucu.dis._osrm(url);
    (j.routes || []).forEach(r => r.legs.forEach(l => l.steps.forEach(x => Object.assign(x, { ref: 'O-5', name: 'Karataş Otoyolu' }))));
    return { durum: 200, tur: 'application/json; charset=utf-8', govde: JSON.stringify(j) };
  };
  const E = await telefon('E', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.nisanci }) });
  await kategoriAc(E, 'Akaryakıt');
  await bekle(
    async () => {
      const t = await metin(E, '#katListe');
      if (/Otoyol Petrol/.test(t) && !/Örnek|Sahte/.test(t)) return true;
      await pencereKapat(E, 'ovKat'); // güzergahın yolu daha gelmediyse
      await uyu(1000);
      await kategoriAc(E, 'Akaryakıt');
      await uyu(500);
    },
    { zamanAsimi: 40000, aciklama: 'otoyolda yalnız otoyol tesisi çıkmalı' }
  );
  dogrula(!/Karşı|Uzak/.test(await metin(E, '#katListe')), 'otoyolda liste: ' + (await metin(E, '#katListe')));
  sunucu.dis.ayar.osrm = 'sahte';
  // başa döner; bir anda 800 m uzağa giden konuma telefon hemen inanmaz (280 fixIyiMi): sonraki bölüm oradan başlasın diye beklenir
  await bekle(
    async () => {
      await A.konumAyarla(BAS[0], BAS[1]);
      const k = await p.evaluate(() => yerKonumum());
      return k && mesafe(k, BAS) < 30;
    },
    { zamanAsimi: 60000, aciklama: 'telefon başa dönmeli' }
  );
}

// ── 4) yol tarifi ──
// B: konumu olmayan telefon (nokta seçimi, "konum alınamadı", başlangıcı aratarak seçme)
async function ytKonumsuz(dunya, B) {
  const p = B.page;
  await menuSec(B, 'bYt');
  await p.waitForSelector('#ovAra.open');
  dogrula((await metin(B, '#araBaslik')) === 'Varış noktası', 'seçim kipinde başlık "Varış noktası" olmalı');
  dogrula(await p.evaluate(() => document.getElementById('mKat').hidden), 'seçim kipinde çipler ve alt düğme gizli olmalı');
  await p.waitForFunction(() => /Konumunuz/.test(document.getElementById('mAraSon').textContent));
  await resim(B, 'yol-tarifi', 'varis-sec');
  await p.fill('#mAra', 'Yeşil');
  // telefondaki yerler önce gelir (Yeşilhisar); internetten gelen ilçe altlarına eklenir
  await p.locator('#mAraSon .satir', { hasText: 'Yeşiltepe' }).filter({ hasText: 'İlçe' }).first().click();
  await p.waitForFunction(() => !document.querySelector('#ovAra.open'));
  await p.waitForFunction(() => /Konum kapalı/.test(document.getElementById('ytOzet').textContent), null, { timeout: 20000 });
  dogrula((await metin(B, '#araBaslik')) === 'Ara', 'seçim bitince Ara başlığı geri gelmeli');
  await resim(B, 'yol-tarifi', 'konum-yok');
  await tasmaYok(B, '#ytAlt', 'yol tarifi (konum yok)');
  // izin kapalıysa nasıl açılacağı bir dokunuştur (v259)
  await p.click('#ytOzet [data-is="konumAc"]');
  await p.waitForSelector('#ovKonumIzin.open');
  await pencereKapat(B, 'ovKonumIzin');
  // başlangıcı aratarak seç: kontrol noktası
  await p.click('#ytOzet [data-is="noktaSec"]');
  await p.waitForSelector('#ovAra.open');
  dogrula((await metin(B, '#araBaslik')) === 'Başlangıç noktası', 'başlangıç seçiminde başlık yanlış');
  await p.locator('#mAraSon .satir', { hasText: 'Çınarlı' }).first().click();
  await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
  const nok = await p.$$eval('#ytNok .yt-alan', L => L.map(x => x.textContent));
  dogrula(nok[0] === 'Çınarlı' && nok[1] === 'Yeşiltepe', 'noktalar yanlış: ' + nok.join(' → '));
  // pencere seçimden vazgeçilirse yol tarifi açık kalır
  await p.click('#ytNok [data-is="sec"][data-no="1"]');
  await p.waitForSelector('#ovAra.open');
  await pencereKapat(B, 'ovAra');
  dogrula(await p.evaluate(() => document.body.classList.contains('ytAcik')), 'seçimden vazgeçince yol tarifi kapanmamalı');
  await p.click('#ytKapat');
  await p.waitForFunction(() => !document.body.classList.contains('ytAcik'));
}

async function yolTarifiBolumu(dunya, A, B) {
  const { sunucu } = dunya;
  const p = A.page;
  if (B) await ytKonumsuz(dunya, B);
  await anaEkran(A);
  sunucu.dis.ayar.osrm = osrmAdimli;
  const izleyen = () => p.evaluate(() => window.__sinamaKonum.izleyenler.size);
  const izleyen0 = await izleyen();
  // yüklü güzergahın noktaları: yol tarifi ekrandayken çizilmez, iki yol karışmasın (v270)
  const noktalar = () => p.locator('#map .leaflet-marker-pane .mk').count(),
    nokta0 = await noktalar();
  dogrula(nokta0 > 2, 'haritada yüklü güzergahın noktaları olmalı: ' + nokta0);
  // uzun adlı akaryakıta yol tarifi: iki seçenek
  await kategoriAc(A, 'Akaryakıt');
  await p.locator('#katListe .satir', { hasText: UZUN_AKARYAKIT }).click();
  await p.waitForSelector('#ovPoi.open');
  await p.click('#pdYol');
  await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
  dogrula(!(await p.$('.ov.open')), 'yol tarifi açılınca pencereler kapanmalı');
  dogrula((await p.locator('#ytOzet [data-is="alt"]').count()) === 2, 'iki seçenek yol listelenmeli');
  dogrula((await p.$$eval('#ytNok .yt-alan', L => L.map(x => x.textContent)))[1] === UZUN_AKARYAKIT, 'varış adı yanlış');
  dogrula(
    (await p.locator('.yt-pin').count()) === 2 && (await p.locator('.yt-balon').count()) === 2,
    'haritada nokta ve süre balonları yok'
  );
  dogrula((await noktalar()) === 0, 'yol tarifi ekrandayken yüklü güzergah da çiziliyor: ' + (await noktalar()) + ' nokta');
  await resim(A, 'yol-tarifi', 'sonuc');
  await tasmaYok(A, '#ytUst', 'yol tarifi üst katmanı');
  await tasmaYok(A, '#ytAlt', 'yol tarifi alt katmanı');
  await dokunmaAlani(A, '#ytUst', 'yol tarifi üst katmanı');
  await dokunmaAlani(A, '#ytAlt', 'yol tarifi alt katmanı');
  // ikinci seçenek seçilir, balon ve liste birlikte değişir
  await p.click('#ytOzet [data-is="alt"][data-no="1"]');
  await p.waitForFunction(() => document.querySelector('#ytOzet [data-no="1"]').classList.contains('secili'));
  const balon = await p.evaluate(() => document.querySelector('.yt-balon.on').textContent);
  dogrula(balon === (await metin(A, '#ytOzet .yt-sure b')), 'seçili balon özetle aynı süreyi göstermeli');
  await p.click('#ytOzet [data-is="alt"][data-no="0"]');
  // adım adım tarif (açılınca çizilir)
  await p.click('#ytAdim summary');
  await p.waitForFunction(() => document.querySelectorAll('#ytAdimIc .satir').length === 4);
  const adimlar = await p.$$eval('#ytAdimIc .satir-ad', L => L.map(x => x.textContent));
  dogrula(adimlar.join('|') === 'Yola çıkın|Sağa dönün|Sola dönün|Varış noktası', 'adımlar yanlış: ' + adimlar.join(' | '));
  await resim(A, 'yol-tarifi', 'adimlar');
  await p.click('#ytAdim summary');
  // değiştir: sıra ters döner, yol yeniden hesaplanır
  const osrm = () => sunucu.istekBul({ telefon: 'A', tur: 'dis', ad: 'router.project-osrm.org' });
  let n0 = osrm().length;
  await p.click('#ytSw');
  await bekle(() => osrm().length > n0, { aciklama: 'değiştirince yol yeniden hesaplanmadı' });
  await p.waitForSelector('#ytOzet .yt-sure');
  let nok = await p.$$eval('#ytNok .yt-alan', L => L.map(x => x.textContent));
  dogrula(nok[0] === UZUN_AKARYAKIT && nok[1] === 'Konumunuz', 'değiştir sırayı çevirmedi: ' + nok.join(' → '));
  const son = osrm().at(-1).yol;
  dogrula(son.includes((+F1[1]).toFixed(5) + ',' + (+F1[0]).toFixed(5) + ';'), 'OSRM isteği ters sırada değil: ' + son.slice(0, 80));
  // kartta yazan uzaklık ekrandaki yolundur (v270; yüklü güzergahın çıkışından ölçülüyordu): bu yol istasyona öbür uçtan gelir
  await p.locator('#ytKat .cip', { hasText: 'Akaryakıt' }).click();
  await p.locator('#katListe .satir', { hasText: 'Örnek Enerji' }).click();
  await p.waitForSelector('#ovPoi.open');
  const ileride = await p.evaluate(() => (/İleride([\d,]+)(k?m)/.exec(document.getElementById('pdIc').textContent) || []).slice(1)),
    ilk = parseFloat((ileride[0] || '0').replace(',', '.')) * (ileride[1] === 'km' ? 1000 : 1),
    uz_ = mesafe(F1, YERLER[1].ll);
  dogrula(ilk > uz_ * 0.95 && ilk < uz_ * 1.25, 'istasyona yol ' + Math.round(uz_) + ' m kadar olmalı, kartta ' + ilk + ' m yazıyor');
  await pencereKapat(A, 'ovPoi');
  await p.click('#ytSw');
  await p.waitForFunction(() => document.querySelector('#ytNok .yt-alan').textContent === 'Konumunuz');
  await p.waitForSelector('#ytOzet .yt-sure');

  // yol üstüne durak: çipten eczane → ayrıntı → "Durak ekle"
  await p.locator('#ytKat .cip', { hasText: 'Eczane' }).click();
  await p.waitForSelector('#ovKat.open');
  dogrula(/^Eczane\s*Yolunuzda/.test(await metin(A, '#katBas')), 'durak kipinin başlığı yok: ' + (await metin(A, '#katBas')));
  await p.locator('#katListe .satir', { hasText: 'Merkez Eczanesi' }).click();
  await p.waitForSelector('#ovPoi.open');
  dogrula((await metin(A, '#pdDurak')) === 'Durak ekle', 'yol tarifi açıkken düğme "Durak ekle" olmalı');
  dogrula(
    (await p.$$eval('#pdAlt .ana', L => L.map(x => x.id).join())) === 'pdDurak' && !(await gorunur(A, '#pdGit')),
    'yol tarifi açıkken kartın tek dolu düğmesi "Durak ekle" olmalı'
  );
  n0 = osrm().length;
  await p.click('#pdDurak');
  await toastBekle(A, /Durak eklendi: Merkez Eczanesi/);
  await bekle(() => osrm().length > n0, { aciklama: 'durak eklenince yol yeniden hesaplanmadı' });
  await p.waitForSelector('#ytOzet .yt-sure');
  dogrula((await p.locator('#ytNok .yt-nokta').count()) === 3, 'durak üst katmanda yok');
  dogrula(osrm().at(-1).yol.split(';').length === 3, 'OSRM isteğinde durak yok');
  await resim(A, 'yol-tarifi', 'durak');
  // "+": çiplerle de aranır, yalnız yolun üstündekiler çıkar, dokunulan yer yoldaki sırasına girer (v270)
  const yeniDurak = async cip => {
    await p.click('#ytEkle');
    await p.waitForSelector('#ovAra.open');
    dogrula((await metin(A, '#araBaslik')) === 'Yeni durak' && (await gorunur(A, '#mKat')), 'durak seçerken çipler görünmeli');
    await p.locator('#mKat .cip', { hasText: cip }).click();
    await p.waitForFunction(() => document.querySelector('#mAraSon h3') && document.querySelector('#mAraSon .satir[data-is="sec"]'));
    return [await metin(A, '#mAraSon h3'), await p.$$eval('#mAraSon .satir[data-is="sec"]', L => L.map(x => x.textContent))];
  };
  const [bas, L_] = await yeniDurak('Akaryakıt');
  dogrula(
    bas === 'Yolunuzda' && L_.length === 2 && /^Örnek Enerjisolda · varış\s\d\d\.\d\d/.test(L_[0]) && L_[1].startsWith(UZUN_AKARYAKIT),
    'durak ararken yalnız yolun üstündekiler, varış saatiyle: ' + bas + ' | ' + L_.join(' | ')
  );
  await resim(A, 'yol-tarifi', 'durak-ara');
  await tasmaYok(A, '#ovAra .sheet', 'durak arama');
  await p.locator('#mAraSon .satir', { hasText: 'Örnek Enerji' }).click();
  await toastBekle(A, /Durak eklendi: Örnek Enerji/);
  await p.waitForSelector('#ytOzet .yt-sure');
  await p.click('#ytNok [data-is="hepsi"]');
  nok = await p.$$eval('#ytNok .yt-alan', L => L.map(x => x.textContent));
  dogrula(nok.join('|') === ['Konumunuz', 'Örnek Enerji', 'Merkez Eczanesi', UZUN_AKARYAKIT].join('|'), 'durak sırası: ' + nok.join(' → '));
  dogrula((await yeniDurak('Otel'))[0] === 'Yolunuzda yok, yakındakiler', 'yolda otel yok: ' + (await metin(A, '#mAraSon h3')));
  await pencereKapat(A, 'ovAra');
  await p.click('#ytNok [data-is="sil"][data-no="1"]');
  await p.waitForFunction(() => document.querySelectorAll('#ytNok .yt-nokta').length === 3);
  await p.click('#ytNok [data-is="sil"]');
  await p.waitForFunction(() => document.querySelectorAll('#ytNok .yt-nokta').length === 2);
  await p.waitForSelector('#ytOzet .yt-sure');

  // yönlendirme: şerit üst katmanın yerinde, haritadaki düğmelere binmez; konum ilerledikçe sıradaki manevra değişir;
  // varışta yol tarifi kapanır (v259; "5 dk · Başla" görünümü geri geliyordu)
  await p.click('#ytOzet [data-is="basla"]');
  await p.waitForFunction(() => {
    const n = document.getElementById('ytNav');
    return !n.hidden && document.getElementById('ytUst').hidden && document.getElementById('ytAlt').hidden;
  });
  await ustusteYok(A, '#ytNav', 'yönlendirme şeridi');
  await ustusteYok(A, '#ytSur', 'kalan yol ve varış şeridi');
  dogrula((await metin(A, '#ytNavTal')) === 'Sağa dönün', 'ilk manevra "Sağa dönün" olmalı: ' + (await metin(A, '#ytNavTal')));
  // bütün işler telefonun tek konum izlemesini paylaşır (v248): ikinci izleme açılmaz
  dogrula((await izleyen()) === 1, 'yönlendirme sırasında tek konum izlemesi olmalı: ' + (await izleyen()));
  await p.evaluate(() => {
    window.__ytTal = [];
    window.__ytYazim = 0;
    const el = document.getElementById('ytNavTal');
    window.__ytTal.push(el.textContent);
    new MutationObserver(() => {
      window.__ytYazim++;
      if (window.__ytTal.at(-1) !== el.textContent) window.__ytTal.push(el.textContent);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await resim(A, 'yol-tarifi', 'yonlendirme');
  await tasmaYok(A, '#ytNav', 'yönlendirme kartı');
  await tasmaYok(A, '#ytSur', 'kalan yol ve varış şeridi');
  const Q = dirsek(BAS, F1, 160);
  let yurut = null;
  for (let k = 0; k < 3; k++)
    yurut = await konumYurut(A, {
      dan: Q[k],
      a: Q[k + 1],
      hiz: 40,
      adim: 500,
      sure: k < 2 ? 20000 : 60000,
      kadar: k < 2 ? null : () => p.evaluate(() => document.getElementById('ytNav').hidden)
    });
  dogrula(yurut.kosul, 'varışta yönlendirme bitmedi');
  await toastBekle(A, /Varış noktasına ulaştınız/);
  const tal = await p.evaluate(() => ({ L: window.__ytTal, n: window.__ytYazim }));
  // "ulaştınız" yalnız varınca söylenir; giderken şeritte varış noktası ve ona kalan yol yazar (v259)
  dogrula(tal.L.join('|') === 'Sağa dönün|Sola dönün|Varış noktası', 'manevralar sırayla değişmedi: ' + tal.L.join(' | '));
  dogrula(tal.n <= tal.L.length + 2, 'manevra yazısı değişmeden de yazıldı (' + tal.n + ' yazım)');
  await p.waitForFunction(
    () =>
      !document.body.classList.contains('ytAcik') &&
      ['ytUst', 'ytAlt', 'ytNav', 'ytSur'].every(i => document.getElementById(i).hidden) &&
      !document.querySelector('.yt-pin, .yt-balon, .yt-ben')
  );
  dogrula((await izleyen()) <= Math.max(1, izleyen0), 'varışta fazladan konum izlemesi kaldı: ' + (await izleyen()));
  await resim(A, 'yol-tarifi', 'varis', { toast: true });

  // yönlendirme → Bitir → kapat: katmanlar, izleme ve geçmiş kaydı temizlenir
  await kategoriAc(A, 'Hastane');
  await p.locator('#katListe .satir', { hasText: 'Çınarlı Devlet Hastanesi' }).click();
  await p.waitForSelector('#ovPoi.open');
  await p.click('#pdYol');
  await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
  await p.click('#ytOzet [data-is="basla"]');
  await p.waitForFunction(() => !document.getElementById('ytNav').hidden);
  await dokunmaAlani(A, '#ytSur', 'kalan yol ve varış şeridi');
  await p.click('#ytBitir');
  await p.waitForFunction(() => document.getElementById('ytNav').hidden && !document.getElementById('ytAlt').hidden);
  await p.click('#ytKapat2');
  await p.waitForFunction(() => !document.body.classList.contains('ytAcik'));
  const temiz = await p.evaluate(() => ({
    pin: document.querySelectorAll('.yt-pin, .yt-balon, .yt-ben').length,
    ust: document.getElementById('ytUst').hidden,
    alt: document.getElementById('ytAlt').hidden,
    nav: document.getElementById('ytNav').hidden && document.getElementById('ytSur').hidden
  }));
  dogrula(!temiz.pin && temiz.ust && temiz.alt && temiz.nav, 'kapatınca temizlenmedi: ' + JSON.stringify(temiz));
  dogrula((await noktalar()) === nokta0, 'kapatınca yüklü güzergah geri gelmedi: ' + (await noktalar()) + ' / ' + nokta0 + ' nokta');
  await p.waitForFunction(() => !(history.state && history.state.hk), null, { timeout: 5000 });
  dogrula((await izleyen()) <= Math.max(1, izleyen0), 'kapatınca fazladan konum izlemesi kaldı: ' + (await izleyen()));
  n0 = osrm().length;
  await uyu(3000);
  dogrula(osrm().length === n0, 'kapandıktan sonra yol isteği sürüyor');

  // hata: yol servisi yanıt vermez → Yeniden dene
  sunucu.dis.ayar.osrm = 'kes';
  await menuSec(A, 'bYt');
  await p.waitForFunction(() => /Yol hesaplanamadı/.test(document.getElementById('ytOzet').textContent), null, { timeout: 20000 });
  await resim(A, 'yol-tarifi', 'hata');
  sunucu.dis.ayar.osrm = osrmAdimli;
  await p.click('#ytOzet [data-is="yeniden"]');
  await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
  // çevrimdışı
  await A.context.setOffline(true);
  await p.click('#ytSw');
  await p.waitForFunction(() => /Bağlantı yok/.test(document.getElementById('ytOzet').textContent));
  await resim(A, 'yol-tarifi', 'cevrimdisi');
  // bağlantı gelince yol kendiliğinden hesaplanır (v267; önceden "Yeniden dene"ye basmak gerekiyordu)
  await A.context.setOffline(false);
  await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
  // geri tuşu yol tarifini kapatır
  await p.evaluate(
    () =>
      new Promise(r => {
        addEventListener('popstate', () => setTimeout(r, 50), { once: true });
        history.back();
      })
  );
  await p.waitForFunction(() => !document.body.classList.contains('ytAcik'));
  await yolSurerBolumu(dunya, A);
  await yolSonuBolumu(dunya, A);
  sunucu.dis.ayar.osrm = 'sahte';
}

// Yol servisine sorulan son yolun noktaları ("boylam,enlem;…")
const sonYol = sunucu =>
  (sunucu.istekBul({ telefon: 'A', tur: 'dis', ad: 'router.project-osrm.org' }).at(-1) || { yol: '' }).yol.split('/').pop().split('?')[0];
// Önceki denemede başka yerdeydi: uygulama telefonun yeni yerini görene dek beklenir (duran telefonda konuma 15 sn'de bir bakılır)
const yeriGorsun = (dunya, A, yer, varis) =>
  bekle(
    async () => {
      await A.konumAyarla(...yer, { hiz: 0 });
      await A.page.evaluate(v => ytAc({ ad: 'Deneme Varışı', ll: v }), varis);
      await uyu(900);
      return Math.abs(+sonYol(dunya.sunucu).split(',')[0] - yer[1]) < 0.0003;
    },
    { zamanAsimi: 40000, aralik: 1500, aciklama: 'yol telefonun bulunduğu yerden başlamıyor' }
  );

/* Uygulama yönlendirme sürerken kapandı (v269, 511): açılınca ana ekran değil yönlendirme gelir; yol servisi kapalıyken de. Bildirime dokunulup
   açıldıysa mesajlar üstte açılır, kapanınca yönlendirme durur. Bitirilen yol tarifi açılışta gelmez */
async function yolSurerBolumu(dunya, A) {
  const { sunucu } = dunya,
    p = A.page,
    say = () => sunucu.istekBul({ telefon: 'A', tur: 'dis', ad: 'router.project-osrm.org' }).length,
    serit = () =>
      p.evaluate(() => ({
        yolda:
          document.body.classList.contains('ytYolda') &&
          !document.getElementById('ytNav').hidden &&
          !document.getElementById('ytSur').hidden,
        plan: !document.getElementById('ytUst').hidden || !document.getElementById('ytAlt').hidden,
        is: document.getElementById('ytNavTal').textContent,
        kalan: document.getElementById('ytNavKm').textContent,
        sure: document.getElementById('ytNavSure').textContent
      })),
    Q = dirsek(BAS, F1, 160),
    orta = [0, 1].map(i => Q[0][i] + (Q[1][i] - Q[0][i]) * 0.5);
  sunucu.dis.ayar.osrm = osrmAdimli;
  await yeriGorsun(dunya, A, BAS, F1);
  await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
  await p.click('#ytOzet [data-is="basla"]');
  await konumYurut(A, { dan: Q[0], a: orta, hiz: 40, adim: 500 });
  await uyu(600);
  const once = await serit(),
    n0 = say();
  dogrula(once.yolda && once.is === 'Sağa dönün', 'yönlendirme başlamadı: ' + JSON.stringify(once));
  sunucu.dis.ayar.osrm = 'kes';
  await A.yenile();
  await p.waitForFunction(() => document.getElementById('ytNavTal').textContent === 'Sağa dönün', null, { timeout: 15000 });
  const sonra = await serit();
  dogrula(
    sonra.yolda && !sonra.plan && sonra.kalan === once.kalan && sonra.sure === once.sure,
    'açılınca aynı yerden sürmeli: ' + JSON.stringify([once, sonra])
  );
  dogrula(say() === n0, 'yol yeniden istenmemeli');
  await toastBekle(A, /Yol tarifi kaldığı yerden sürüyor/);
  await ustusteYok(A, '#ytNav', 'yeniden açılan yönlendirme şeridi');
  await ustusteYok(A, '#ytSur', 'yeniden açılan kalan yol şeridi');
  await resim(A, 'yol-tarifi', 'yeniden-acildi');
  // bildirimden: mesajlar üstte, altında yönlendirme sürer
  await p.evaluate(() => history.replaceState(history.state, '', '#bildirim=mesaj'));
  await A.yenile();
  await p.waitForSelector('#ovMsj.open', { timeout: 15000 });
  dogrula((await serit()).yolda, 'mesajların altında yönlendirme sürmeli');
  await uyu(400);
  await p.evaluate(
    () =>
      new Promise(r => {
        addEventListener('popstate', () => setTimeout(r, 50), { once: true });
        history.back();
      })
  );
  await p.waitForFunction(() => !document.querySelector('.ov.open'));
  dogrula((await serit()).yolda, 'geri tuşu yalnız mesajları kapatmalı');
  // varınca biter, sonraki açılışta gelmez; "Bitir" de öyle
  for (const [dan, a] of [
    [orta, Q[1]],
    [Q[1], Q[2]]
  ])
    await konumYurut(A, { dan, a, hiz: 40, adim: 500 });
  await konumYurut(A, {
    dan: Q[2],
    a: Q[3],
    hiz: 40,
    adim: 500,
    sure: 60000,
    kadar: () => p.evaluate(() => document.getElementById('ytNav').hidden)
  });
  dogrula(!(await A.depoOku('it_yt')) && !(await A.depoOku('it_ytSon')), 'varınca kaydı silinmeli');
  sunucu.dis.ayar.osrm = osrmAdimli;
  await p.evaluate(v => ytAc({ ad: 'Deneme Varışı', ll: v }), BAS);
  await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
  await p.click('#ytOzet [data-is="basla"]');
  await bekle(async () => !!(await A.depoOku('it_ytSon')), { aciklama: 'yönlendirme telefona yazılmadı' });
  // giderken durak (v270): haritanın altındaki arama düğmesi, çip, yolun kalanındaki yer, "Durak ekle"
  dogrula(await gorunur(A, '#fAra'), 'yol tarifi yürürken yer arama düğmesi görünmeli');
  await dokunmaAlani(A, '#hrtCubuk', 'yol tarifinde harita çubuğu');
  await p.click('#fAra');
  await p.waitForSelector('#ovAra.open');
  await p.locator('#mKat .cip', { hasText: 'Akaryakıt' }).click();
  await p.waitForSelector('#ovKat.open #katListe .satir');
  const kat = await p.$$eval('#katListe .satir', L => L.map(x => x.textContent));
  dogrula(
    /^Akaryakıt\s*Yolunuzda/.test(await metin(A, '#katBas')) &&
      kat.every(x => /ileride.* varış/.test(x)) &&
      kat.some(x => /Örnek Enerji/.test(x)),
    'yolun kalanındaki istasyonlar: ' + (await metin(A, '#katBas')) + ' | ' + kat.join(' | ')
  );
  await p.locator('#katListe .satir', { hasText: 'Örnek Enerji' }).click();
  await p.waitForSelector('#ovPoi.open');
  await p.click('#pdDurak');
  await toastBekle(A, /Durak eklendi: Örnek Enerji/);
  await bekle(() => sonYol(sunucu).split(';').length === 3, { aciklama: 'duraklı yol istenmedi' });
  await p.waitForFunction(() => document.getElementById('ytNavTal').textContent === 'Sağa dönün');
  dogrula((await serit()).yolda && !(await serit()).plan, 'durak eklenince yönlendirme sürmeli');
  await p.click('#ytBitir');
  await p.click('#ytKapat2');
  await A.yenile();
  await uyu(1500);
  dogrula(!(await p.evaluate(() => document.body.classList.contains('ytAcik'))), 'bitirilen yol tarifi açılışta gelmemeli');
}

/* Yol tarifi ancak varınca biter (v259): başlanan yere dönen yolda, daha dururken "Varış noktasına ulaştınız" deniyordu; yolun 150 m
   içindeki durağa girilip yol yeniden hesaplanırken de aynı söz söylenip yolun kalanı siliniyordu */
async function yolSonuBolumu(dunya, A) {
  const { sunucu } = dunya,
    p = A.page,
    osrmYol = () => sonYol(sunucu),
    yoldaMi = () => p.evaluate(() => document.body.classList.contains('ytYolda') && !document.getElementById('ytNav').hidden),
    kalan = () => metin(A, '#ytNavKalan'),
    baslat = async (varis, durak) => {
      await p.evaluate(v => ytAc({ ad: 'Deneme Varışı', ll: v }), varis);
      await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
      await p.evaluate(d => ytDurakEkle({ ad: 'Deneme Tesisi', ll: d }), durak);
      await p.waitForFunction(() => document.querySelectorAll('#ytNok .yt-nokta').length === 3);
      await bekle(() => osrmYol().split(';').length === 3, { aciklama: 'duraklı yol istenmedi' });
      await p.waitForSelector('#ytOzet .yt-sure', { timeout: 20000 });
      await p.click('#ytOzet [data-is="basla"]');
    };
  let gec = 0;
  sunucu.dis.ayar.osrm = async url => {
    if (gec) await uyu(gec);
    return osrmDuz(url);
  };
  await yeriGorsun(dunya, A, doguda(0), doguda(6000));
  // 1) 3 km gidip başlanan yere dönen yol, araç dururken başlatılır
  await baslat(doguda(15), doguda(3000));
  await A.konumAyarla(...doguda(0), { hiz: 0 });
  await uyu(1500);
  dogrula(await yoldaMi(), 'başladığı yere dönen yol tarifi başlar başlamaz bitti');
  dogrula(/^[56](,\d)? km·varış (yarın )?\d\d\.\d\d$/.test(await kalan()), 'dönüşlü yolun kalanı: ' + (await kalan()));
  await p.evaluate(() => ytKapat());
  await p.waitForFunction(() => !document.body.classList.contains('ytAcik'));
  /* 2) durak yolun 110 m içinde: tesise girerken yol boşuna yeniden hesaplanmaz, tarif bitmez (v264; önceden "Rotadan çıktınız" deniyordu).
     Duraktan sonra yoldan çıkılınca istenen yeni yolda uğranan durak yoktur; yol servisi geç yanıt verirken de tarif bitmez */
  await baslat(doguda(6000), doguda(600, 110));
  dogrula(await yoldaMi(), 'yol tarifi başlamadı');
  const ilk = osrmYol();
  for (const m of [100, 200, 300, 400, 500, 585]) {
    await A.konumAyarla(...doguda(m), { hiz: 14, yon: 90 });
    await uyu(300);
  }
  for (const i of [40, 80, 110]) {
    await A.konumAyarla(...doguda(585, i), { hiz: 5, yon: 180 });
    await uyu(400);
  }
  for (let i = 0; i < 6; i++) {
    await A.konumAyarla(...doguda(585, 110), { hiz: 0 });
    await uyu(500);
    dogrula(await yoldaMi(), 'durağa girince yol tarifi bitti (' + (await A.toast()) + ')');
  }
  dogrula(osrmYol() === ilk, 'durağa girerken yol yeniden hesaplanmamalı: ' + ilk + ' → ' + osrmYol());
  gec = 4000;
  let g = 110;
  await bekle(
    async () => {
      await A.konumAyarla(...doguda(585, (g += 24)), { hiz: 20, yon: 180 });
      dogrula(await yoldaMi(), 'yoldan çıkınca yol tarifi bitti (' + (await A.toast()) + ')');
      return osrmYol().split(';').length === 2;
    },
    { zamanAsimi: 40000, aralik: 1100, aciklama: 'geçilen durak yeni yolda duruyor' }
  );
  for (let i = 0; i < 8; i++) {
    await uyu(gec / 8 + 80);
    dogrula(await yoldaMi(), 'yeni yol beklenirken yol tarifi bitti (' + (await A.toast()) + ')');
  }
  gec = 0;
  await A.konumAyarla(...doguda(650, g), { hiz: 10, yon: 90 });
  await uyu(600);
  dogrula((await yoldaMi()) && /^5(,\d)? km·varış/.test(await kalan()), 'duraktan sonra yolun kalanı sürmeli: ' + (await kalan()));
  await p.evaluate(() => ytKapat());
  await p.waitForFunction(() => !document.body.classList.contains('ytAcik'));
}

// ── 5) mesafe ölçme ──
async function olcBolumu(dunya, A) {
  const p = A.page;
  await anaEkran(A);
  await menuSec(A, 'bOlc');
  await p.waitForSelector('#olcBant');
  await ustusteYok(A, '#olcBant', 'ölçme şeridi');
  // o sırada çıkan kısa bildirim yönergenin altındadır, "Bitir"i örtmez (v270)
  const [serit, bildirim] = await p.evaluate(() => {
    toast('Bağlantı geldi');
    const k = id => document.getElementById(id).getBoundingClientRect();
    return [Math.round(k('olcBant').bottom), Math.round(k('toast').top)];
  });
  dogrula(bildirim >= serit, 'ölçerken kısa bildirim yönergeyi örtüyor: ' + [serit, bildirim]);
  await p.evaluate(() => toast('', 1));
  dogrula(/Haritada ilk noktaya dokunun/.test(await metin(A, '#olcT')), 'ölçme kartı ilk yönergeyi göstermiyor');
  await resim(A, 'olc', 'bos');
  const [x1, y1] = await haritaNokta(A, 0.3, 0.35),
    [x2, y2] = await haritaNokta(A, 0.7, 0.75);
  await p.mouse.click(x1, y1);
  await p.waitForFunction(() => /İkinci noktaya dokunun/.test(document.getElementById('olcT').textContent));
  await p.mouse.click(x2, y2);
  await p.waitForFunction(() => /^\d+(,\d{1,2})? (m|km)2 nokta/.test(document.getElementById('olcT').textContent));
  dogrula((await p.locator('.olc-etiket').count()) === 1, 'ara toplam etiketi yok');
  await resim(A, 'olc', 'iki-nokta');
  await tasmaYok(A, '#olcBant', 'ölçme kartı');
  await dokunmaAlani(A, '#olcBant', 'ölçme kartı');
  await p.click('#olcGeri');
  await p.waitForFunction(() => /İkinci noktaya dokunun/.test(document.getElementById('olcT').textContent));
  await p.mouse.click(x2, y2);
  await p.click('#olcTemizle');
  await p.waitForFunction(() => /Haritada ilk noktaya dokunun/.test(document.getElementById('olcT').textContent));
  dogrula((await p.locator('.olc-etiket').count()) === 0, 'temizle etiketleri silmedi');
  await p.click('#olcX');
  await p.waitForFunction(() => !document.getElementById('olcBant'));
  // geri tuşu ölçmeyi bitirir
  await menuSec(A, 'bOlc');
  await p.waitForSelector('#olcBant');
  await p.evaluate(
    () =>
      new Promise(r => {
        addEventListener('popstate', () => setTimeout(r, 50), { once: true });
        history.back();
      })
  );
  await p.waitForFunction(() => !document.getElementById('olcBant'));
}

// ── 6) yolda bildir ──
async function bildirBolumu(dunya, A, C) {
  const p = A.page;
  await anaEkran(A);
  await p.evaluate(() => document.getElementById('bYolBildir').click()); // Menü → Yolda bildir (v242)
  await p.waitForSelector('#ovBildir.open');
  dogrula(await p.isDisabled('#bdGonder'), 'seçim yokken "Bildir" kapalı olmalı');
  await resim(A, 'bildir', 'ilk');
  await tasmaYok(A, '#ovBildir .sheet', 'yolda bildir');
  await dokunmaAlani(A, '#ovBildir .sheet', 'yolda bildir');
  // tek dokunuş göndermez, seçer
  const c0 = mesajlar(dunya).length;
  await p.click('#bdIzgara button[data-no="10"]');
  await p.waitForFunction(() => {
    const b = document.querySelector('#bdIzgara button[data-no="10"]');
    return b.classList.contains('secili') && b.getAttribute('aria-pressed') === 'true' && !b.lastElementChild.hasAttribute('hidden');
  });
  dogrula(!(await p.isDisabled('#bdGonder')) && /Seçilen: Kaza var/.test(await metin(A, '#bdSecilen')), 'seçim yansımadı');
  await uyu(500);
  dogrula(mesajlar(dunya).length === c0, 'tek dokunuşla bildirim gitti');
  await resim(A, 'bildir', 'secili');
  await p.click('#bdIzgara button[data-no="12"]');
  dogrula((await p.locator('#bdIzgara .secili').count()) === 1, 'iki satır birden seçili');
  await p.click('#bdGonder');
  await bekle(() => mesajlar(dunya).some(m => /^⛔ YOL KAPALI/.test(m)), { zamanAsimi: 15000, aciklama: 'bildirim sunucuya gitmedi' });
  await toastBekle(A, /Bildirildi: Yol kapalı/);
  await p.waitForFunction(() => !document.querySelector('#ovBildir.open'));
  const m = mesajlar(dunya).find(x => /^⛔ YOL KAPALI/.test(x));
  dogrula(/ · saat \d\d\.\d\d/.test(m) && / · konum \d+\.\d{4}, \d+\.\d{4}/.test(m), 'mesaj biçimi değişti: ' + m);

  // bağlantı yok: sıraya alınır; bağlantı gelince kendiliğinden gider
  await A.context.setOffline(true);
  await p.evaluate(() => document.getElementById('bYolBildir').click()); // Menü → Yolda bildir (v242)
  await p.waitForSelector('#ovBildir.open');
  await p.click('#bdIzgara button[data-no="10"]');
  await p.click('#bdGonder');
  await toastBekle(A, /“Kaza var” bildirimi sıraya alındı/);
  await p.waitForFunction(() => !document.querySelector('#ovBildir.open'));
  dogrula(((await A.depoOku('it_bdQ')) || []).length === 1, 'bildirim sıraya yazılmadı');
  await p.evaluate(() => document.getElementById('bYolBildir').click()); // Menü → Yolda bildir (v242)
  await p.waitForSelector('#ovBildir.open');
  dogrula(
    /1 bildirim gönderilmeyi bekliyor/.test(await metin(A, '#bdBekleyen')) && (await gorunur(A, '#bdBekleyen')),
    'bekleyen uyarısı yok'
  );
  // yeniden açılışta pencere başından başlar (önceki dokunuşun kaydırdığı yerde kalmaz)
  dogrula((await p.evaluate(() => document.querySelector('#ovBildir .p-govde').scrollTop)) === 0, 'pencere başa alınmadı');
  await resim(A, 'bildir', 'bekleyen');
  // "Şimdi dene" bağlantı yokken sessiz kalmaz; bildirim sırada kalır (sahte sunucu tarayıcının çevrimdışı kipinde de yanıt
  // verdiği için burada denenen, telefonun bağlantısız olduğunu bildiği durumdur)
  await p.click('#bdBekleyen [data-is="kuyruk"]');
  await toastBekle(A, /Bağlantı yok; bildirimler bağlantı gelince gönderilecek/);
  dogrula(((await A.depoOku('it_bdQ')) || []).length === 1, 'başarısız denemede sıra bozuldu');
  await pencereKapat(A, 'ovBildir');
  await A.context.setOffline(false);
  await bekle(() => mesajlar(dunya).some(x => /^💥 KAZA VAR/.test(x)), {
    zamanAsimi: 20000,
    aciklama: 'sıradaki bildirim bağlantı gelince gitmedi'
  });
  await bekle(async () => ((await A.depoOku('it_bdQ')) || []).length === 0, { aciklama: 'gönderilen bildirim sıradan silinmedi' });

  // asistan: düğmeyi programla tıklar → seçmeden doğrudan gönderir; yoldaBildir(etiket)
  await p.evaluate(() => {
    document.getElementById('fBildir').click();
    document.querySelector('#bdIzgara button[aria-label="Sağlık desteği gerekli"]').click();
  });
  await bekle(() => mesajlar(dunya).some(x => /^🚑 SAĞLIK DESTEĞİ GEREKLİ/.test(x)), { aciklama: 'asistanın tıklaması göndermedi' });
  await pencereKapat(A, 'ovBildir');
  dogrula((await p.evaluate(() => yoldaBildir('Araç arızası'))) === true, 'yoldaBildir true dönmedi');
  dogrula(
    mesajlar(dunya).some(x => /^🔧 ARAÇ ARIZASI/.test(x)),
    'yoldaBildir göndermedi'
  );

  // girişsiz telefon (paylaşımsız kurulum: giriş zorunlu değil): seçim yerine giriş çağrısı; "Giriş yap" hesap penceresini açar
  if (C) {
    await anaEkran(C);
    await C.page.evaluate(() => document.getElementById('bYolBildir').click());
    await C.page.waitForSelector('#ovBildir.open');
    dogrula((await gorunur(C, '#bdHesap')) && !(await gorunur(C, '#bdIzgara')), 'girişsiz telefonda giriş çağrısı görünmeli');
    dogrula(!(await gorunur(C, '#bdGonder')), 'girişsiz telefonda Bildir düğmesi görünmemeli');
    await resim(C, 'bildir', 'giris');
    await C.page.click('#bdHesap [data-is="giris"]');
    await C.page.waitForSelector('#ovHesap.open');
    dogrula(!(await C.page.$('#ovBildir.open')), 'giriş penceresi açılınca Yolda bildir kapanmalı');
    await pencereKapat(C, 'ovHesap');
  }
}

// ── 7) emniyet kuralları ve araç sınıfı ──
async function kurallarBolumu(dunya, A, B) {
  const p = A.page;
  await anaEkran(A);
  await menuSec(A, 'bKural');
  await p.waitForSelector('#ovKural.open');
  const ic = await metin(A, '#ovKural .sheet');
  dogrula(/Birlik kural dosyası yüklenmedi/.test(ic) && /Minibüs\/Otobüs/.test(ic), 'genel kurallar gösterilmedi');
  dogrula((await p.getAttribute('#ovKural .sheet', 'aria-labelledby')) === 'ovKuralBaslik', 'pencere başlığa bağlı değil');
  await resim(A, 'kurallar', 'genel');
  await tasmaYok(A, '#ovKural .sheet', 'kurallar');
  // hız tablosu: kullanıcının sınıfı vurgulu; 360 px ve üstü ekranda bütün sütunlar kaymadan görünür
  const tb = await p.evaluate(() => {
    const k = document.querySelector('#ovKural .tablo-kap'),
      b = document.querySelector('#ovKural .hiz-benim td');
    return { kayar: k.scrollWidth > k.clientWidth + 1, benim: b && b.textContent };
  });
  dogrula(tb.benim === 'Minibüs/Otobüs', 'kullanıcının araç sınıfı tabloda vurgulanmadı: ' + tb.benim);
  if (EN >= 360) dogrula(!tb.kayar, 'hız tablosu ' + EN + ' px ekrana sığmıyor');
  // "Değiştir" → araç sınıfı penceresi
  await p.click('#ovKural [data-is="hizSinif"]');
  await p.waitForSelector('#ovHizS.open');
  dogrula(!(await p.$('#ovKural.open')), 'kurallar penceresi kapanmalı');
  await resim(A, 'hiz-sinif', 'liste');
  await tasmaYok(A, '#ovHizS .sheet', 'araç sınıfı');
  await p.locator('#ovHizS [data-is="sinif"]', { has: p.locator('.satir-ad', { hasText: /^Kamyon$/ }) }).click();
  await toastBekle(A, /Araç sınıfı: Kamyon/);
  dogrula((await A.depoOku('it_hizSinif')) === 'Kamyon', 'araç sınıfı kaydedilmedi');
  await menuSec(A, 'bKural');
  await p.waitForSelector('#ovKural.open');
  dogrula(/Araç sınıfınız: Kamyon/.test(await metin(A, '#ovKural .sheet')), 'seçilen sınıf kurallarda görünmüyor');
  await p.click('#ovKural [data-is="hizSinif"]');
  await p.waitForSelector('#ovHizS.open');
  await p.locator('#ovHizS [data-is="sinif"][data-no="-1"]').click();
  await toastBekle(A, /Araç sınıfı: otomatik/);
  dogrula((await A.depoOku('it_hizSinif')) === null, '"Otomatik" kaydı silmedi');
  // kısa kural penceresi: başlıktaki simge atılır
  await p.evaluate(() => kuralGoster('☕ Molada alınacak tedbirler', ['Araçlar yol dışına çekilir.']));
  await p.waitForSelector('#ovKural.open');
  dogrula((await metin(A, '#ovKural .p-baslik')) === 'Molada alınacak tedbirler', 'başlıktaki simge atılmadı');
  await p.locator('#ovKural .p-alt [data-kapat]').click();
  await p.waitForFunction(() => !document.querySelector('#ovKural.open'));
  // kural dosyası (üçüncü taraf verisi) yazı olarak gösterilir
  if (B) {
    await anaEkran(B);
    await menuSec(B, 'bKural');
    await B.page.waitForSelector('#ovKural.open');
    const k = await B.page.evaluate(() => ({
      img: document.querySelectorAll('#ovKural img, #ovKural b.xss').length,
      t: document.getElementById('ovKural').textContent
    }));
    dogrula(!k.img && (await B.page.evaluate(() => window.__xss)) === undefined, 'kural dosyası HTML olarak işlendi');
    dogrula(k.t.includes('<img') && k.t.includes('Zırhlı Muharebe Aracı Taşıyan Tır'), 'kural dosyası yazısı görünmüyor');
    await resim(B, 'kurallar', 'dosya');
    await tasmaYok(B, '#ovKural .sheet', 'kurallar (dosya)');
    await pencereKapat(B, 'ovKural');
  }
}

// ── 8) hız sınırı göstergesi: önce konvoyun sınırı, yol tipi değişince yolun sınırı; aşımda uyarı ──
async function hizBolumu(dunya, A) {
  const { sunucu } = dunya;
  const p = A.page;
  await anaEkran(A);
  const nereden = yolda(0.05),
    nereye = yolda(0.6);
  // yolun tipi haritanın kendi verisinden (025): 700 m ana yol, sonra sokak. Adres servisine konum gitmemeli
  const oran = 700 / mesafe(nereden, nereye),
    ek_ = [nereden[0] + (nereye[0] - nereden[0]) * oran, nereden[1] + (nereye[1] - nereden[1]) * oran],
    parca = '**/harita-tr/13/**';
  await p.route(parca, r => {
    const [, x, y] = /13\/(\d+)\/(\d+)/.exec(r.request().url());
    return r.fulfill({
      body: yolParcasi(+x, +y, [
        { sinif: 'trunk', tek: 1, ad: 'Sahte Devlet Yolu', hat: [nereden, ek_] },
        { sinif: 'minor', ad: 'Okul Sokağı', hat: [ek_, nereye] }
      ])
    });
  });
  await A.yenile(); // önceki bölümlerde okunan gerçek parça bellekte kalmasın
  await anaEkran(A);
  let ters = 0;
  sunucu.dis.ayar.yer = url => {
    if (/\/reverse/.test(url.pathname) && url.searchParams.get('extratags')) ters++;
    return yerYanit(sunucu, url);
  };
  await intikalBaslat(A);
  let r = await konumYurut(A, {
    dan: nereden,
    a: nereye,
    hiz: 22,
    adim: 1000,
    sure: 40000,
    kadar: () => p.evaluate(() => /^80$/.test(((document.querySelector('#hizTab .hiz-levha b') || {}).textContent || '').trim()))
  });
  dogrula(r.kosul, 'hız sınırı göstergesi konvoyun sınırıyla (80) görünmedi: ' + (await metin(A, '#hizTab')));
  dogrula(/Konvoy hız sınırı/.test(await metin(A, '#hizTab')), 'kaynak "Konvoy hız sınırı" yazmalı');
  await resim(A, 'ana', 'hiz-konvoy');
  await tasmaYok(A, '#panel', 'bilgi paneli (hız göstergesi)');
  // sokağa girer (yerleşim yeri): sınır 50, hız 79 km/sa → aşım
  r = await konumYurut(A, {
    dan: r.konum,
    a: nereye,
    hiz: 22,
    adim: 1000,
    sure: 80000,
    kadar: () => p.evaluate(() => /^50$/.test(((document.querySelector('#hizTab .hiz-levha b') || {}).textContent || '').trim()))
  });
  dogrula(r.kosul, 'yol tipi değişince sınır 50 olmadı: ' + (await metin(A, '#hizTab')));
  const gos = await metin(A, '#hizTab');
  dogrula(/Yerleşim yeri içi/.test(gos), 'yol tipi yazılmadı: ' + gos);
  await bekle(() => p.evaluate(() => !!document.querySelector('#hizTab .hiz-tab.hiz-asim')), {
    zamanAsimi: 15000,
    aciklama: 'hız aşımı gösterilmedi: ' + gos
  });
  dogrula(/yavaşlayın/.test(await metin(A, '#hizTab')), 'aşım yazısı yok');
  await panelAc(A);
  await resim(A, 'ana', 'hiz-asim');
  // göstergeye dokununca araç sınıfı penceresi
  await p.click('#hizTab .hiz-tab');
  await p.waitForSelector('#ovHizS.open');
  dogrula(
    /Geçerli sınır/.test(await metin(A, '#ovHizS')) && /Okul Sokağı/.test(await metin(A, '#ovHizS')),
    'pencerede geçerli sınır ve yol yok'
  );
  await resim(A, 'hiz-sinif', 'surus');
  await pencereKapat(A, 'ovHizS');
  // takip bitince gösterge kalkar
  await intikalDurdur(A);
  await p.waitForFunction(() => document.getElementById('hizTab').hidden, null, { timeout: 15000 });
  dogrula(!ters, 'yol tipi için adres servisine konum gitmemeli');
  await p.unroute(parca);
  sunucu.dis.ayar.yer = 'sahte';
}

// ── koşturucu ──
/* ── konvoyun mola yeri (v270, js/455): yürüten "Mola ver" penceresinden ya da yerin kartından tek dokunuşla bildirir; bütün telefonlarda iğnesi,
   nokta listesinde satırı çıkar; komutan kartından kaldırır ── */
async function molaYeriBolumu(dunya) {
  const { sunucu, kurulum } = dunya,
    yer = YERLER.concat([
      { ll: yandan(0.3, 40), tur: 'services', ad: 'Örnek Dinlenme Tesisi' },
      { ll: yandan(0.5, 40), tur: 'services', ad: 'Tepe Tesisleri' }
    ]),
    S = await telefon('S', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.muhabere }), yer }),
    p = S.page,
    // mola yerinin haritadaki iğnesi ve nokta listesindeki satırı; '' ise ikisi de yok
    gorunen = async (t, ad) => {
      await panelAc(t);
      await t.page.waitForFunction(
        ad => {
          const i = document.querySelector('.isr-mola'),
            s = document.querySelector('#noktaList .nk.m');
          return ad ? i && s && i.textContent.trim() && s.textContent.includes(ad) : !i && !s;
        },
        ad,
        { timeout: 60000 }
      );
    },
    sonMesaj = rx => bekle(() => mesajlar(dunya).some(m => rx.test(m)), { zamanAsimi: 15000, aciklama: 'mesaj gitmedi: ' + rx }),
    kart = async (t, dugme) => {
      await t.page.waitForSelector('#ovPoi.open');
      dogrula(
        (await metin(t, '#pdMolaYer')).trim() === dugme,
        t.ad + ' kartında "' + dugme + '" olmalı: ' + (await metin(t, '#pdMolaYer'))
      );
    };
  // önceki bölümün acil durum mesajı yola çıkan bu telefonda kutu açar
  await p.addLocatorHandler(p.locator('#msjKutu.open'), () => p.click('#msjSonra'));
  await intikalBaslat(S, { panelKucuk: false });
  await panelAc(S);
  const K = await telefon('K', { hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.bolukKomutani }), yer }),
    k = K.page;

  // "Mola ver" → "İleride mola verelim": önümüzdeki tesisler, uzaklığı ve varış saatiyle
  await p.waitForFunction(() => /Örnek Dinlenme/.test(document.getElementById('yolYer').textContent), null, { timeout: 60000 });
  await p.click('#bMolaVer');
  await p.waitForFunction(() => document.querySelectorAll('#ovMola.open #molaIleri .satir').length === 2);
  const L_ = await p.$$eval('#molaIleri .satir', L =>
    L.map(x => ['.satir-ad', '.satir-alt', '.satir-deger'].map(c => x.querySelector(c).textContent).join(' / '))
  );
  dogrula(
    /^Örnek Dinlenme Tesisi \/ .*varış\s\d\d\.\d\d \/ [78],\d km$/.test(L_[0]) && /^Tepe Tesisleri \/ .* \/ 1\d km$/.test(L_[1]),
    'ilerideki yerler: ' + L_.join(' | ')
  );
  await resim(S, 'molayeri', 'mola-ver');
  await tasmaYok(S, '#ovMola .sheet', 'Mola ver');
  await dokunmaAlani(S, '#molaIleri', 'ilerideki yerler');
  // "Konaklama" seçilince aynı yerde kalkış günü ve saati durur; pencere boy değiştirmez, "Mola"ya dönünce yerler yine çıkar
  const pencere = () =>
      p.evaluate(() => {
        const gor = id => getComputedStyle(document.getElementById(id)).visibility === 'visible';
        return [
          Math.round(document.querySelector('#ovMola .sheet').getBoundingClientRect().height),
          gor('molaSaat'),
          gor('molaIleri')
        ].join();
      }),
    boy = (await pencere()).split(',')[0];
  for (const [tur, hal] of [
    ['kon', 'true,false'],
    ['mola', 'false,true']
  ]) {
    await p.click('#molaTur [data-tur="' + tur + '"]');
    dogrula((await pencere()) === boy + ',' + hal, '"Mola ver"de ' + tur + ' seçilince (boy, kalkış, yerler): ' + (await pencere()));
    if (tur === 'kon') await resim(S, 'molayeri', 'mola-ver-konaklama');
  }
  await p.locator('#molaIleri .satir').first().click();
  await toastBekle(S, /Mola yeri: Örnek Dinlenme Tesisi · konvoya bildirildi/);
  dogrula(!(await p.$('#ovMola.open')), 'bildirilince pencere kapanmalı');
  await sonMesaj(/^☕ MOLA YERİ: Örnek Dinlenme Tesisi – .* · saat \d\d\.\d\d · konum \d+\.\d{5}, \d+\.\d{5}$/);
  await gorunen(S, 'Örnek Dinlenme Tesisi');
  dogrula(!(await p.$('body.molada')), 'mola yeri bildirmek molayı başlatmamalı');
  await tasmaYok(S, '#noktaList', 'nokta listesi, mola yeriyle');
  await resim(S, 'molayeri', 'yuruten');

  // komutanın telefonu: aynı iğne ve satır; satıra dokununca kart, karttan kaldırılır
  await gorunen(K, 'Örnek Dinlenme Tesisi');
  await resim(K, 'molayeri', 'komutan');
  await k.click('#noktaList .nk.m');
  await kart(K, 'Mola yerini kaldır');
  dogrula(
    /Konvoyun mola yeri\. .+ bildirdi\./.test(await metin(K, '#pdIc')),
    'kartta mola yerini kimin bildirdiği yazmalı: ' + (await metin(K, '#pdIc'))
  );
  await tasmaYok(K, '#ovPoi .sheet', 'mola yerinin kartı');
  await resim(K, 'molayeri', 'kart');
  await k.click('#pdMolaYer');
  await toastBekle(K, /Mola yeri kaldırıldı · konvoya bildirildi/);
  await sonMesaj(/^☕ MOLA YERİ KALDIRILDI: Örnek Dinlenme Tesisi/);
  for (const t of [K, S]) await gorunen(t, '');

  // yerin kartından: "Yolumda" listesindeki tesis
  await p.locator('#yolYer .satir', { hasText: 'Örnek Dinlenme' }).click();
  await p.waitForFunction(() => document.querySelectorAll('#ovKat.open #katListe .satir').length === 2);
  await p.locator('#katListe .satir', { hasText: 'Tepe Tesisleri' }).click();
  await kart(S, 'Konvoya mola yeri bildir');
  await resim(S, 'molayeri', 'kart-bildir');
  await p.click('#pdMolaYer');
  await toastBekle(S, /Mola yeri: Tepe Tesisleri · konvoya bildirildi/);
  for (const t of [S, K]) await gorunen(t, 'Tepe Tesisleri');
  await intikalDurdur(S);
}

/** Fotoğraftan güzergah (516): yazı telefonda okunur. Okuyucunun dosyaları kendi sitemizden, yalnız ilk kullanımda ve sıkıştırılmış iner */
async function fotoBolumu(dunya) {
  const T = await telefon('F', {
      hesap: hazirHesap(sunucu, kurulum, { profil: { ...KISILER.surucu, adi: 'Rıza' } }),
      guvenliMod: true,
      yer: 'gercek',
      konum: [BAS_E, BAS_B]
    }),
    p = T.page,
    ocr = () => dunya.site.kayit.filter(x => /\/lib\/ocr\//.test(x)).map(x => x.split('/').pop());
  const n0 = ocr().length;
  const resim = await p.evaluate(() => {
    const c = document.createElement('canvas'),
      x = c.getContext('2d');
    Object.assign(c, { width: 1200, height: 800 });
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 1200, 800);
    x.fillStyle = '#111';
    x.font = '64px Arial';
    ['1. Kastamonu', '2. Ilgaz 08.30', 'YKN-2 Tosya'].forEach((s, i) => x.fillText(s, 90, 150 + i * 150));
    return c.toDataURL('image/png').split(',')[1];
  });
  await menuSec(T, 'bYt');
  await p.waitForSelector('#ovAra.open');
  await p.evaluate(() => history.back()); // konum bilinince varış araması kendiliğinden açılır
  await p.waitForFunction(() => !document.querySelector('#ovAra.open'));
  const [sec] = await Promise.all([p.waitForEvent('filechooser', { timeout: 10000 }), p.click('#ytFoto')]);
  await sec.setFiles({ name: 'rota.png', mimeType: 'image/png', buffer: Buffer.from(resim, 'base64') });
  await p.waitForFunction(() => document.querySelector('#frGovde .fr-liste, #frGovde .bos-durum'), null, { timeout: 60000 });
  const y = await p.evaluate(() => [...document.querySelectorAll('#frGovde .fr-satir')].map(x => x.innerText.replace(/\s*\n\s*/g, ' | ')));
  dogrula(
    y.length === 3 && /^Kastamonu/.test(y[0]) && /^Ilgaz/.test(y[1]) && /^Tosya/.test(y[2]),
    'fotoğraftaki üç yer sırayla bulunmalı: ' + JSON.stringify(y)
  );
  const inen = ocr().slice(n0);
  dogrula(
    inen.includes('tur.traineddata.gz') && new Set(inen).size === inen.length,
    'okuyucunun dosyaları birer kez, dil verisi sıkıştırılmış inmeli: ' + inen.join()
  );
  yaz('  ' + y.length + ' yer okundu · inen: ' + inen.join(', '));
}

const dunya = await dunyaKur({ uygulama: { port: KAPI } });
const { sunucu, kurulum } = dunya;
yerAriza = BOLUM.includes('kategori') ? 'bolge' : '';
const tarayici = await tarayiciAc({
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, EXCLUDE ' + new URL(dunya.url).hostname
  ]
});
const telefonlar = [];
const telefon = async (ad, ek = {}) => {
  const t = await telefonAc(tarayici, sunucu, {
    url: dunya.url,
    ad,
    kurulum,
    kurulumYolu: 'yerel',
    yer: YERLER,
    baglam: { viewport: { width: EN, height: BOY } },
    ...ek
  });
  t.page.on('crash', () => OLAY.push(ad + ': sayfa çöktü'));
  t.page.on('framenavigated', f => f === t.page.mainFrame() && OLAY.push(ad + ': ' + f.url().slice(0, 90)));
  telefonlar.push(t);
  return t;
};
let kod = 0;
const t0 = Date.now();
try {
  const hesapA = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
  const A = await telefon('A', { hesap: hesapA });
  // B: konumsuz ikinci kişi; kural dosyasında HTML denemesi (paylaşımlı kurulumda hesapsız telefon giriş penceresinde kalır)
  const B = BOLUM.some(b => ['kategori', 'yoltarifi', 'kurallar'].includes(b))
    ? await telefon('B', {
        hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu }),
        konum: null,
        konumIzni: false,
        yer: yerVer,
        depo: {
          it_kuralOnb: {
            hiz: {
              ad: '<b class="xss">Hız</b> sınırları',
              sutun: ['İçi', XSS, 'Bölünmüş', 'Otoyol'],
              tablo: { 'Zırhlı Muharebe Aracı Taşıyan Tır': [40, 60, 70, 80], [XSS]: ['<b>', 2, 3, 4] },
              not: XSS
            },
            seyir: [XSS + ' takip mesafesi'],
            mola: ['Araçlar yol dışına çekilir.'],
            surus: { metin: XSS, devamliDk: 240, toplamDk: 540 }
          }
        }
      })
    : null;
  // C: paylaşımsız (yerel) kurulum, hesap yok: uygulama girişsiz kullanılabilir
  const C = BOLUM.includes('bildir') ? await telefon('C', { kurulum: kurulumUret({ kanalli: false }) }) : null;
  const bol = async (ad, f, ozet) => {
    if (!BOLUM.includes(ad)) return;
    const b0 = Date.now();
    await f();
    yaz('✓ ' + ad + ': ' + ozet + ' (' + ((Date.now() - b0) / 1000).toFixed(1) + ' sn)');
  };
  await bol('dugmeler', () => dugmelerBolumu(A), 'katman adları, ortala, dokunma alanları');
  await bol('ara', () => araBolumu(dunya, A), 'sonuç, sonuç yok, çevrimdışı, hata, eski yanıt, kaçış, klavye, sonuca git, son aramalar');
  await bol(
    'arama-genis',
    async () => {
      const r = await aramaGenis({ telefon, sunucu, resim });
      yaz('  ' + r.n + ' arama, ortalama ' + r.ms + ' ms');
    },
    'marka, tür, ilçe, mahalle, sokak; yarım, ekli, kısaltılmış, yanlış yazılmış söz; bağlantısız; dışarı istek yok'
  );
  await bol(
    'kategori',
    () => kategoriBolumu(dunya, A, B),
    'bağlantı yok/hata, yetkisiz kapılar, yalnız yolumuzdakiler, yakındakiler, boş, hastane ayrıntısı'
  );
  await bol('suzgec', () => suzgecBolumu(dunya, A), 'Uygula → kayıt, yeniden açılış, Vazgeç, gizle, hepsi, haritadaki simgeler');
  await bol('yolumda', () => yolumdaBolumu(dunya, A), 'yaprakta sıradakiler, haritada yalnız yolun üstündekiler, geçilen kalkar, otoyol');
  await bol(
    'yoltarifi',
    () => yolTarifiBolumu(dunya, A, B),
    'seçim, konum yok, seçenekler, adımlar, değiştir, durak, yönlendirme → varış, Bitir, temizlik, hata, çevrimdışı, geri'
  );
  await bol('olc', () => olcBolumu(dunya, A), 'iki nokta, geri al, temizle, bitir, geri tuşu');
  await bol('bildir', () => bildirBolumu(dunya, A, C), 'iki adımlı gönderim, sıra → bağlantı gelince gönderim, asistan, girişsiz');
  await bol('kurallar', () => kurallarBolumu(dunya, A, B), 'genel kurallar, araç sınıfı, kısa kural başlığı, kural dosyası kaçışı');
  await bol('hiz', () => hizBolumu(dunya, A), 'konvoy sınırı → yol tipi değişimi, aşım, araç sınıfı penceresi, takip bitince gizlenme');
  await bol(
    'molayeri',
    () => molaYeriBolumu(dunya),
    '"Mola ver"den ve yerin kartından bildirilir, iki telefonda görünür, komutan kaldırır'
  );
  await bol('foto', () => fotoBolumu(dunya), 'fotoğraftaki yer adları telefonda okunur, sırasıyla bulunur');
  for (const t of telefonlar) dogrula(t.hatalar().length === 0, t.ad + ' sayfa hatası: ' + t.hatalar().join(' | '));
  dogrula(sunucu.uyarilar.length === 0, 'sunucu uyarısı: ' + sunucu.uyarilar.join(' | '));
  dogrula(
    sunucu.istekBul(k => k.engellendi).length === 0,
    'taklit edilmeyen dış istek var: ' +
      sunucu
        .istekBul(k => k.engellendi)
        .map(k => k.ad)
        .join(', ')
  );
  yaz('GEÇTİ · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn · ' + EN + 'x' + BOY);
} catch (e) {
  console.error('BAŞARISIZ:', e);
  if (OLAY.length) console.error('gezinme/çökme:', OLAY.join(' | '));
  for (const t of telefonlar) {
    try {
      await t.page.screenshot({
        path: path.join(
          EKRAN || path.join(path.dirname(new URL(import.meta.url).pathname), 'cikti'),
          'yerler-HATA-' + t.ad + '-' + EN + '.png'
        )
      });
      if (t.hatalar().length) console.error(t.ad + ' hataları:', t.hatalar());
    } catch (_) {}
  }
  kod = 1;
} finally {
  await tarayici.close();
  await dunya.kapat();
}
process.exit(kod);
