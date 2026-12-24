/* HİSAR UÇAN GÖZ — Harita sekmesi: Türkiye'nin bir yerini seç, kur, uç
   Arama ve 2B harita, kurma akışı, cihazdaki yerler, kurulan yere göre üretilen uçuşlar. Veri ve saklama cografya.js içindedir. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, A = UG.cografya;
  const $ = (id) => document.getElementById(id);
  const BOY = [[1000, 'Küçük', '1 km'], [1500, 'Orta', '1,5 km'], [2500, 'Büyük', '2,5 km']];

  UG.CATS.splice(UG.CATS.findIndex((c) => c.id === 'serbest'), 0, { id: 'harita', ad: 'Harita' });
  Object.assign(UG.models.targetNames, { oto: 'Otomobil', pikap: 'Kamyonet' });

  // hazır yerler: [ad, il, enlem, boylam, cümle]
  const HAZIR = [
    ['Göreme', 'Nevşehir', 38.6431, 34.8289, 'Peribacalarının arasına kurulmuş kasaba. Vadiler son evlerin bittiği yerde başlar.'],
    ['Sultanahmet', 'İstanbul', 41.007, 28.9775, 'Ayasofya ile Sultanahmet Camii karşı karşıya, aşağıda Boğaz ve Marmara.'],
    ['Pamukkale', 'Denizli', 37.9238, 29.1232, 'Kireçli suyun yamaçta bıraktığı bembeyaz basamaklar ve üstünde Hierapolis kalıntıları.'],
    ['Ölüdeniz', 'Muğla', 36.5497, 29.1161, 'Kumsalın arkasında göl gibi duran koy, sırtında dik dağlar.'],
    ['Safranbolu', 'Karabük', 41.245, 32.692, 'Vadinin çukurunda ahşap konaklarıyla eski çarşı.'],
    ['Uzungöl', 'Trabzon', 40.6197, 40.2947, 'Ormanlı yamaçların dibinde küçük bir göl ve kıyısındaki yerleşim.'],
    ['Mardin', 'Mardin', 37.3131, 40.735, 'Mezopotamya Ovası’na bakan yamaçta sıra sıra taş evler.'],
    ['Galata', 'İstanbul', 41.0256, 28.9741, 'Haliç’in ağzında Galata Kulesi ve denize inen dik sokaklar.'],
    ['Efes', 'İzmir', 37.9398, 27.341, 'Kütüphanenin cephesinden büyük tiyatroya uzanan antik cadde.'],
    ['Amasya', 'Amasya', 40.6535, 35.8331, 'Yeşilırmak kıyısında eski evler, üstlerindeki kayada kral mezarları.'],
    ['Ankara Kalesi', 'Ankara', 39.941, 32.8642, 'Kentin ortasındaki tepede iç içe surlar ve dar sokaklar.'],
    ['İzmir Kordon', 'İzmir', 38.4334, 27.1374, 'Körfez boyunca uzanan çimenli kıyı ve hemen arkasında kent.'],
    ['Ihlara Vadisi', 'Aksaray', 38.2535, 34.302, 'Düz ovanın ortasında birden açılan derin kanyon, dibinde Melendiz Çayı.'],
    ['Rumkale', 'Gaziantep', 37.272, 37.837, 'Fırat’a bakan sarp kayanın üstünde eski bir kale.'],
    ['Nemrut Dağı', 'Adıyaman', 37.9806, 38.7409, 'İki bin metreyi aşan zirvede dev taş heykeller ve yığma taş tepe.'],
    ['Sümela Manastırı', 'Trabzon', 40.688, 39.6602, 'Ormanlı dar vadide, sarp kayanın yarısına yapışmış manastır.'],
    ['Ayder Yaylası', 'Rize', 40.9525, 41.102, 'Kaçkarların eteğinde, ladin ormanının içinde bir yayla.'],
    ['Van Kalesi', 'Van', 38.503, 43.339, 'Göl kıyısındaki düzlükten yükselen uzun kayanın üstünde kale.'],
    ['Uludağ', 'Bursa', 40.105, 29.134, 'Ormanın bittiği yerde oteller ve kayak yamaçları.'],
    ['Erciyes', 'Kayseri', 38.5408, 35.5286, 'Sönmüş yanardağın yamacında kayak merkezi.'],
    ['Truva', 'Çanakkale', 39.9575, 26.2389, 'Üst üste kurulmuş kentlerin höyüğü ve önünde uzanan ova.'],
    ['Şehitler Abidesi', 'Çanakkale', 40.0497, 26.219, 'Gelibolu Yarımadası’nın ucunda, Boğaz’ın girişine bakan anıt.'],
  ].map(([ad, il, lat, lon, alt]) => ({ ad, il, lat, lon, alt }));

  UG.css(`
#hHarita { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 5; touch-action: none; background: var(--night); }
#app.h-secim #hHarita { z-index: 14; }
#hKaynak { position: absolute; z-index: 13; pointer-events: none; white-space: nowrap; font: 500 10.5px/1 var(--label); color: #dbe9e8; text-shadow: 0 0 3px #000, 0 1px 2px #000; }
#app.is-menu #hKaynak { right: max(16px, var(--sr)); bottom: max(3px, calc(var(--sb) - 12px)); }
#app:not(.is-menu) #hKaynak { left: calc(50% + (var(--gl) - var(--gr)) / 2); transform: translateX(-50%); bottom: calc(var(--gb) + max(3px, var(--sb) - 11px)); }
#app.h-secim #hKaynak { z-index: 16; }
#app.h-gercek:not(.is-menu) #compass { bottom: calc(max(10px, var(--sb)) + 9px); }
#app.h-gercek:not(.is-menu) #telem { bottom: calc(max(12px, var(--sb)) + 46px); }
#app.h-gercek.kumanda:not(.is-menu) #compass { bottom: 17px; }
#app.h-gercek.kumanda:not(.is-menu) #telem { bottom: 52px; }
.h-ust { position: sticky; top: 0; z-index: 2; display: grid; gap: 8px; padding: 1px 0 6px; background: linear-gradient(rgba(5,9,11,.98) 88%, rgba(5,9,11,0)); }
.h-ara { position: relative; }
.h-ara input { width: 100%; height: 44px; padding: 0 44px 0 40px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel); color: var(--ink); font: 500 16px var(--body); -webkit-user-select: text; user-select: text; -webkit-appearance: none; appearance: none; touch-action: auto; }
.h-ara input:placeholder-shown { padding-right: 8px; }
.h-ara input::placeholder { color: var(--muted); font-size: 14.5px; }
.h-ara input::-webkit-search-cancel-button { display: none; }
.h-ara > svg { position: absolute; left: 11px; top: 12px; width: 20px; height: 20px; color: var(--muted); pointer-events: none; }
.h-ara > button { position: absolute; right: 0; top: 0; width: 44px; height: 44px; display: grid; place-items: center; color: var(--muted); }
.h-ust svg, .h-sil svg, .h-ara > button svg { width: 19px; height: 19px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.h-iki { display: grid; grid-template-columns: 1.08fr 1fr; gap: 8px; }
.h-iki .ghost { height: 44px; justify-content: center; padding: 0 4px; gap: 6px; font-size: 13.5px; min-width: 0; }
.h-iki svg { flex: none; }
.h-not { margin: 0; padding: 2px 4px; font-size: 13.5px; color: var(--muted); }
.h-not:empty { display: none; }
.h-yer .row { grid-template-columns: minmax(0, 1fr) auto; min-height: 44px; padding: 6px 10px; }
.h-yer .nm, .h-yer .meta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h-cihaz { display: grid; grid-template-columns: minmax(0, 1fr) 44px; }
.h-sil { display: grid; place-items: center; color: var(--muted); border-radius: 10px; }
.h-sil:active { background: var(--panel-2); color: var(--red); }
.h-bas { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1px 10px; align-items: center; padding: 0 2px 4px 8px; }
.h-bas b { font: 700 22px/1.05 var(--display); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h-bas small { color: var(--muted); font-size: 12.5px; font-variant-numeric: tabular-nums; }
.h-bas .ghost { height: 44px; grid-area: 1 / 2 / 3 / 3; }
#hSec { position: absolute; inset: 0; z-index: 15; pointer-events: none; }
#hSec > * { pointer-events: auto; }
#hGeri, #hSec .ib { background: rgba(5,9,11,.82); border-color: var(--line); }
#hGeri { position: absolute; left: max(12px, var(--sl)); top: max(10px, var(--st)); height: 44px; }
.h-yak { position: absolute; right: max(12px, var(--sr)); top: max(10px, var(--st)); display: grid; gap: 8px; }
.h-yak .ib { width: 44px; height: 44px; }
.h-alt { position: absolute; left: max(12px, var(--sl)); right: max(12px, var(--sr)); bottom: calc(max(4px, var(--sb) - 10px) + 14px); max-width: 860px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 12px; align-items: center; padding: 9px 10px 9px 14px; border-radius: 16px; background: rgba(5,9,11,.9); border: 1px solid var(--line); }
.h-alt b { display: block; font: 700 21px/1.1 var(--display); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h-alt small { display: block; font-size: 12.5px; color: var(--muted); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.h-alt .seg button { height: 48px; padding: 0 12px; line-height: 1.15; }
.h-alt .seg small { color: inherit; opacity: .8; font-size: 12px; }
.h-alt .primary { padding: 0 20px; white-space: nowrap; }
#hKur { position: absolute; inset: 0; z-index: 21; display: flex; align-items: flex-end; justify-content: center; padding: 14px max(14px, var(--sr)) calc(max(4px, var(--sb) - 10px) + 16px) max(14px, var(--sl)); }
#hKur .card { width: min(100%, 460px); background: rgba(5,9,11,.92); }
.h-cubuk { height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; }
.h-cubuk i { display: block; height: 100%; width: 100%; background: var(--turq); border-radius: 4px; transform-origin: 0 50%; transition: transform .25s linear; }
#app.h-fon .m-right .card { background: rgba(5,9,11,.93); }
@media (max-height: 480px) { .h-ust { padding-bottom: 0; } #app.h-fon #mList .bolum { padding: 4px 8px 0; } .h-ust { position: static; } #app.h-yaz .h-ust { position: sticky; } #app.h-yaz .brand, #app.h-yaz .tabs, #app.h-yaz .m-foot { display: none; } }
@media (max-width: 640px) {
  #app.h-fon .m-left { max-height: 56%; }
  .h-alt { grid-template-columns: 1fr; padding: 12px 14px 14px; gap: 10px; }
}
`);

  /* ---------- küçük yardımcılar ---------- */
  const oge = (ad, sinif, metin) => { const e = document.createElement(ad); if (sinif) e.className = sinif; if (metin != null) e.textContent = metin; return e; };
  const SVG = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const dugme = (sinif, simge, ad, tikla) => { const b = oge('button', sinif); if (simge) b.innerHTML = SVG(simge); if (ad) b.appendChild(document.createTextNode(ad)); b.addEventListener('click', tikla); return b; };
  const SIM = {
    ara: '<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.500 15.500L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', kapat: '<path d="M6 6l12 12M18 6L6 18"/>',
    konum: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.500"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>', harita: '<path d="M9 4L3 6.500V20l6-2.500 6 2.500 6-2.500V4l-6 2.500L9 4zM9 4v13.500M15 6.500V20"/>',
    sil: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>', geri: '<path d="M15 5l-7 7 7 7"/>', arti: '<path d="M12 5v14M5 12h14"/>', eksi: '<path d="M5 12h14"/>',
  };
  const sade = (s) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
  const sayi = (v, k) => v.toLocaleString('tr-TR', { minimumFractionDigits: k || 0, maximumFractionDigits: k || 0 });
  const metre = (v) => sayi(Math.round(v)) + ' m';
  const mb = (v) => sayi(Math.max(1, Math.round(v))) + ' MB';
  const enboyYaz = (y) => y.lat.toFixed(5) + ', ' + y.lon.toFixed(5);

  /* ---------- 2B harita: uydu görüntüsünün üstünde kendi karolarımızdan yollar ve yer adları ----------
     Bakılan nokta (x, y) harita düzleminde 0..1 arasıdır; ekranın ortasından (sx, sy) piksel kayık durur. */
  const CEVRE = 40075016.686, KATMAN = new Set(['water', 'waterway', 'landcover', 'landuse', 'transportation', 'place', 'mountain_peak', 'water_name', 'boundary']);
  const duzlem = (lat, lon) => { const s = Math.sin(lat * U.DEG); return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
  const enboy = (x, y) => ({ lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / U.DEG, lon: x * 360 - 180 });
  // yollar: [sınıf, en az yakınlık, kalınlık (yakınlık 14'te, px), uydu üstünde renk, sade haritada renk]
  const YOL = [
    [/^(path|track|pier|raceway)$/, 14.6, 1, 'rgba(255,255,255,.42)', '#3f585d'],
    [/^(minor|service|busway)$/, 12.7, 1.5, 'rgba(255,255,255,.55)', '#4a6469'],
    [/^(rail|transit)$/, 10.5, 1.3, 'rgba(190,205,210,.7)', '#5f767b'],
    [/^(secondary|tertiary)$/, 10, 2.4, 'rgba(255,255,255,.8)', '#738e93'],
    [/^primary$/, 8, 3, 'rgba(255,240,205,.88)', '#93adb1'],
    [/^(trunk|motorway)$/, 5, 3.6, 'rgba(255,222,150,.95)', '#c5b27c'],
  ];
  // sade haritanın dolguları (uydu görüntüsü yoksa)
  const DOLGU = [['landcover', /farmland|grass|wetland/, '#1a2a26'], ['landcover', /wood/, '#173a2c'], ['landcover', /rock|sand|ice/, '#2a2f2d'], ['landuse', /residential|suburb|neighbourhood|commercial|retail/, '#26343a'], ['water', /^(?!swimming_pool)/, '#0e4250']];
  // adlar: [en az yakınlık, yazı boyu, öncelik]
  const ADLAR = { city: [5, 17, 0], town: [8.4, 15, 20], village: [10.7, 13.5, 40], suburb: [12.2, 13, 62], quarter: [13, 12.5, 70], neighbourhood: [13.2, 12.5, 72], hamlet: [12.4, 12.5, 75], isolated_dwelling: [14, 12, 90], peak: [12.8, 12, 85], su: [9.5, 13, 45] };
  const GIZLI = /asker|kisla|jandarma|garnizon|lojman|komutan/;

  // vektör karo → çizime hazır yollar
  async function karoHazirla(b) {
    const t = await A.karoOkuNefes(b, KATMAN), o = { dol: [], yol: [], ad: [], dere: null, sinir: null };
    let n = 0;
    const topla = async (L, tur, uygun) => {
      let p = null;
      if (L) for (const f of L.f) if (f.t === tur && uygun(f.o)) for (const h of f.g) {
        const k = 4096 / L.ext;
        p = p || new Path2D();
        p.moveTo(h[0] * k, h[1] * k);
        for (let i = 2; i < h.length; i += 2) p.lineTo(h[i] * k, h[i + 1] * k);
        if (tur === 3) p.closePath();
        if (!(++n & 63)) await U.nefes();
      }
      return p;
    };
    for (const [kat, re, renk] of DOLGU) { const p = await topla(t[kat], 3, (q) => re.test(q.class || '')); if (p) o.dol.push([renk, p]); }
    for (const [re] of YOL) o.yol.push(await topla(t.transportation, 2, (q) => re.test(q.class || '') && q.brunnel !== 'tunnel'));
    o.dere = await topla(t.waterway, 2, (q) => q.brunnel !== 'tunnel');
    o.sinir = await topla(t.boundary, 2, (q) => q.admin_level <= 4 && !q.maritime);
    for (const kat of ['place', 'mountain_peak', 'water_name']) if (t[kat]) for (const f of t[kat].f) {
      const tur = kat === 'water_name' ? 'su' : f.o.class, a = ADLAR[tur], h = f.g[0], E = t[kat].ext, i = f.t === 1 ? 0 : (h.length >> 2) * 2, ad = f.o['name:tr'] || f.o['name:latin'] || f.o.name;
      if (!a || !ad || h[i] < 0 || h[i + 1] < 0 || h[i] >= E || h[i + 1] >= E || GIZLI.test(sade(ad))) continue;
      o.ad.push({ ad: tur === 'peak' ? '▲ ' + ad + (f.o.ele ? ' ' + sayi(Math.round(f.o.ele)) : '') : ad, tur, z: a[0], px: a[1], s: a[2] + Math.min(19, f.o.rank || 10), x: h[i] / E, y: h[i + 1] / E });
    }
    return o;
  }

  class Harita2B {
    constructor() {
      const cv = (this.cv = oge('canvas'));
      cv.id = 'hHarita'; cv.hidden = true; cv.setAttribute('aria-label', 'Harita');
      $('app').insertBefore(cv, $('menu'));
      this.g = cv.getContext('2d', { alpha: false });
      [this.x, this.y] = duzlem(39, 35);
      this.z = 6; this.sx = this.sy = this.w = this.h = 0; this.d = 1;
      this.im = new Map(); this.vk = new Map();                                          // uydu ve vektör karolar; en son kullanılan sonda
      this.kat = [oge('canvas'), oge('canvas')].map((c) => ({ c, g: c.getContext('2d') }));   // 0: sade harita, 1: yollar ve adlar
      this.kk = this.kkBak = null;                                                       // katmanların çizildiği görünüm; çizilmesi en son istenen görünüm
      this.alan = null;                                                                  // kurulacak alan {yari (m), x, y}; x yoksa bakılan nokta
      this.canli = false;                                                                // parmakla gezilebilir
      this.yer = null;                                                                   // cihazdaki yer: görünen karolar ona bağlanır, bağlantısız da görünür
      this.gor = new Set(); this.bek = []; this.olcu = new Map();
      this.tikla = this.degisti = null;
      this._dinle();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this.olcu.clear(); this.kkBak = null; this.kirlet(); });
    }
    goster(on) { this.cv.hidden = !on; if (on) this.boyutla(); else { this.gid = this.hiz = null; this._birak((k) => true, true); } }
    boyutla() {
      const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
      if (w !== this.w || h !== this.h || d !== this.d) { this.w = w; this.h = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.kk = this.kkBak = null; }
      this.kirlet();
    }
    // resimleri bırak: bekleyen istekler durur; yalnizBekleyen değilse bellek de boşalır
    _birak(sec, yalnizBekleyen) {
      for (const [k, o] of this.im) {
        if (!sec(k, o) || (yalnizBekleyen && o.im !== undefined)) continue;
        o.j.oldu = true;
        if (o.im && o.im.close) o.im.close();
        this.im.delete(k);
      }
    }
    bosalt() { this._birak(() => true); this.vk.clear(); for (const k of this.kat) k.c.width = k.c.height = 1; this.kk = this.kkBak = null; }
    kirlet() { if (!this.raf && !this.cv.hidden) this.raf = requestAnimationFrame(() => { this.raf = 0; this._kare(); }); }
    // yakınlık: `yari` metrelik alanın kenarı ekranda `px` piksel
    zIcin(lat, yari, px) { return Math.log2((px / 256 / (2 * yari)) * CEVRE * Math.cos(lat * U.DEG)); }
    get merkez() { return enboy(this.x, this.y); }
    git(lat, lon, z, ms) {
      const [x, y] = duzlem(lat, lon), W = 256 * Math.pow(2, Math.min(z, this.z));
      this.hiz = null;
      if (!ms || Math.hypot(x - this.x, y - this.y) * W > 1600) { this.x = x; this.y = y; this.z = z; this.gid = null; } else this.gid = { t: performance.now(), ms, a: [this.x, this.y, this.z], b: [x, y, z] };
      this.kirlet();
    }
    kaydir(dx, dy) {
      const W = 256 * Math.pow(2, this.z), [b, g, d, k] = A.sinir, [x0, y1] = duzlem(g, b), [x1, y0] = duzlem(k, d);
      this.x = U.clamp(this.x - dx / W, x0, x1); this.y = U.clamp(this.y - dy / W, y0, y1);
      this.kirlet();
    }
    // (px, py) altındaki yer yerinde kalır; verilmezse bakılan nokta
    yakinlas(dz, px, py) {
      const z = U.clamp(this.z + dz, 5.7, 18.6), ex = px == null ? 0 : px - this.w / 2 - this.sx, ey = px == null ? 0 : py - this.h / 2 - this.sy, k = 1 / (256 * Math.pow(2, this.z)) - 1 / (256 * Math.pow(2, z));
      this.x += ex * k; this.y += ey * k; this.z = z;
      this.kaydir(0, 0);
    }
    _dinle() {
      const cv = this.cv, P = new Map();
      let ort = [0, 0], ara = 0, yol = 0, basT = 0, sonDok = 0, dokZ = 0, v = [0, 0], vt = 0;
      const olc = () => { const L = Array.from(P.values()), n = L.length || 1; ort = [L.reduce((s, p) => s + p[0], 0) / n, L.reduce((s, p) => s + p[1], 0) / n]; ara = L.length > 1 ? Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1]) : 0; };
      const nerede = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cv.addEventListener('pointerdown', (e) => {
        if (!this.canli) return;
        P.set(e.pointerId, nerede(e)); olc();
        try { cv.setPointerCapture(e.pointerId); } catch (h) { /* yoksay */ }
        if (P.size === 1) { yol = 0; basT = e.timeStamp; v = [0, 0]; vt = basT; } else yol = 99;
        this.gid = this.hiz = null; this.parmak = true;
      });
      cv.addEventListener('pointermove', (e) => {
        if (!P.has(e.pointerId)) return;
        const [ox, oy] = ort, a = ara, dt = Math.max(1, e.timeStamp - vt);
        P.set(e.pointerId, nerede(e)); olc();
        const dx = ort[0] - ox, dy = ort[1] - oy;
        yol += Math.hypot(dx, dy);
        if (yol < 5) return;                                                             // titreyen parmak haritayı oynatmasın
        this.kaydir(dx, dy);
        if (a && ara) this.yakinlas(Math.log2(ara / a), ort[0], ort[1]);
        const k = Math.min(1, dt / 60); v[0] += (dx / dt - v[0]) * k; v[1] += (dy / dt - v[1]) * k; vt = e.timeStamp;
      });
      const son = (e) => {
        if (!P.has(e.pointerId)) return;
        const p = P.get(e.pointerId);
        P.delete(e.pointerId); olc();
        if (P.size) return;
        this.parmak = false;
        if (yol < 8 && e.type === 'pointerup' && e.timeStamp - basT < 400) {               // dokunuş: o nokta ortaya gelir; çift dokunuş yakınlaştırır
          clearTimeout(dokZ);
          const cift = e.timeStamp - sonDok < 320, W = 256 * Math.pow(2, this.z), q = enboy(this.x + (p[0] - this.w / 2 - this.sx) / W, this.y + (p[1] - this.h / 2 - this.sy) / W);
          sonDok = cift ? 0 : e.timeStamp;
          if (cift) this.git(q.lat, q.lon, Math.min(18.6, this.z + 1.2), 260); else dokZ = setTimeout(() => this.git(q.lat, q.lon, this.z, 260), 300);
        } else if (e.timeStamp - vt < 80 && Math.hypot(v[0], v[1]) > 0.15) this.hiz = v.slice();
        this.kirlet();
      };
      cv.addEventListener('pointerup', son); cv.addEventListener('pointercancel', son);
      cv.addEventListener('wheel', (e) => { if (!this.canli) return; e.preventDefault(); this.gid = this.hiz = null; const [x, y] = nerede(e); this.yakinlas(U.clamp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025), -0.6, 0.6), x, y); }, { passive: false });
      cv.addEventListener('click', () => { if (!this.canli && this.tikla) this.tikla(); });
    }

    _kare() {
      const t = performance.now(), dt = Math.min(50, t - (this.sonT || t));
      this.sonT = t;
      if (this.gid) {
        const { a, b } = this.gid, k = Math.min(1, (t - this.gid.t) / this.gid.ms), e = k * k * (3 - 2 * k);
        this.x = U.lerp(a[0], b[0], e); this.y = U.lerp(a[1], b[1], e); this.z = U.lerp(a[2], b[2], e);
        if (k === 1) this.gid = null;
      } else if (this.hiz) {
        const s = Math.exp(-dt / 280);
        this.kaydir(this.hiz[0] * dt, this.hiz[1] * dt);
        this.hiz[0] *= s; this.hiz[1] *= s;
        if (Math.hypot(this.hiz[0], this.hiz[1]) < 0.02) this.hiz = null;
      }
      const soluyor = this._ciz(t);
      if (this.degisti && this.canli) this.degisti();
      if (this.gid || this.hiz || soluyor) this.kirlet(); else this.sonT = 0;
    }
    _ciz(t) {
      const { g, w, h, d } = this, W = 256 * Math.pow(2, this.z), ox = w / 2 + this.sx - this.x * W, oy = h / 2 + this.sy - this.y * W;
      const tz = U.clamp(Math.ceil(this.z + Math.log2(d) - 0.7), 3, 19), n = Math.pow(2, tz), b = W / n, kk = this.kk;
      const x0 = Math.max(0, Math.floor(-ox / b)), x1 = Math.min(n - 1, Math.floor((w - ox) / b)), y0 = Math.max(0, Math.floor(-oy / b)), y1 = Math.min(n - 1, Math.floor((h - oy) / b));
      const katman = (i) => { if (!kk) return; const s = Math.pow(2, this.z - kk.z); g.drawImage(this.kat[i].c, (ox + kk.x * W - (w / 2 + kk.sx) * s) * d, (oy + kk.y * W - (h / 2 + kk.sy) * s) * d, w * d * s, h * d * s); };
      let soluyor = false, eksik = false;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#141f20'; g.fillRect(0, 0, w * d, h * d);
      if (kk && kk.sade) katman(0);
      this.gor.clear(); this.bek.length = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const X = Math.round((ox + x * b) * d), Y = Math.round((oy + y * b) * d), X1 = Math.round((ox + (x + 1) * b) * d), Y1 = Math.round((oy + (y + 1) * b) * d), k = tz + '/' + x + '/' + y, o = this.im.get(k);
        this.gor.add(k);
        if (!o || (o.hata && t - o.hata > 6000)) this.bek.push([k, tz, x, y, Math.hypot(X - w * d / 2, Y - h * d / 2)]);
        const solma = o && o.im ? Math.min(1, (t - o.t) / 220) : 0;
        if (solma < 1) {                                                                  // gelene kadar bir üst düzeyin görüntüsü
          let var_ = false;
          for (let i = 1; i < 7 && tz - i > 2; i++) {
            const q = (tz - i) + '/' + (x >> i) + '/' + (y >> i), u = this.im.get(q);
            if (!u || !u.im) continue;
            const s = u.im.width / (1 << i), m = (1 << i) - 1;
            this.gor.add(q);
            g.drawImage(u.im, (x & m) * s, (y & m) * s, s, s, X, Y, X1 - X, Y1 - Y);
            var_ = true;
            break;
          }
          if (!var_ && !solma) eksik = true;
        }
        if (solma) {
          this.im.delete(k); this.im.set(k, o);
          if (solma < 1) { g.globalAlpha = solma; soluyor = true; }
          g.drawImage(o.im, X, Y, X1 - X, Y1 - Y);
          g.globalAlpha = 1;
        }
      }
      this.eksik = eksik;
      katman(1);
      this._isaret(ox, oy, W);
      if (this.bek.length && !this.istZ) this.istZ = setTimeout(() => { this.istZ = 0; this._iste(); }, this.gid || this.hiz || this.parmak ? 120 : 0);
      const q = this.kkBak, ayni = q && !this.katKirli && q.x === this.x && q.y === this.y && q.z === this.z && q.sx === this.sx && q.sy === this.sy && q.sade === eksik;
      if (!ayni) {
        if (t - (this.kkT || 0) > (this.gid || this.hiz || this.parmak ? 170 : 40)) { this._katmanlar(eksik); this.kkT = performance.now(); this.kirlet(); }
        else if (!this.kkZ) this.kkZ = setTimeout(() => { this.kkZ = 0; this.kirlet(); }, 60);
      }
      return soluyor;
    }
    // kurulacak alan ve kalkış nişanı
    _isaret(ox, oy, W) {
      const { g, w, h, d, alan } = this;
      if (!alan) return;
      const x = alan.x == null ? this.x : alan.x, y = alan.y == null ? this.y : alan.y, X = (ox + x * W) * d, Y = (oy + y * W) * d, lat = enboy(x, y).lat, b = ((alan.yari * W) / (CEVRE * Math.cos(lat * U.DEG))) * d;
      g.beginPath(); g.rect(0, 0, w * d, h * d); g.rect(X + b, Y - b, -2 * b, 2 * b);
      g.fillStyle = 'rgba(5,9,11,.38)'; g.fill('evenodd');
      if (b > 14 * d) {
        g.lineWidth = 4 * d; g.strokeStyle = 'rgba(5,9,11,.5)'; g.strokeRect(X - b, Y - b, 2 * b, 2 * b);
        g.lineWidth = 2 * d; g.strokeStyle = '#19d3c5'; g.strokeRect(X - b, Y - b, 2 * b, 2 * b);
      }
      if (b > 45 * d) this._yazi(g, sayi((alan.yari * 2) / 1000) + ' km', X, Y - b - 9 * d, 12.5, '#19d3c5');
      const r = 10 * d;
      for (const [k, renk] of [[4.5, 'rgba(5,9,11,.7)'], [2.2, '#ffffff']]) {
        g.lineWidth = k * d; g.strokeStyle = renk;
        g.beginPath(); g.arc(X, Y, r, 0, 6.2832);
        for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(X + a * r, Y + c * r); g.lineTo(X + a * r * 1.9, Y + c * r * 1.9); }
        g.stroke();
      }
      g.fillStyle = '#19d3c5'; g.beginPath(); g.arc(X, Y, 3.2 * d, 0, 6.2832); g.fill();
    }
    _yazi(g, s, x, y, px, renk) {
      g.font = '600 ' + px * this.d + 'px Barlow, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 3.4 * this.d; g.strokeStyle = 'rgba(5,9,11,.82)'; g.strokeText(s, x, y);
      g.fillStyle = renk; g.fillText(s, x, y);
    }
    _iste() {
      const ek = this.yer ? { yer: this.yer } : { sakla: false }, t = performance.now();
      this._birak((k) => !this.gor.has(k), true);
      for (const [k, z, x, y] of this.bek.sort((a, b) => a[4] - b[4])) {
        const eski = this.im.get(k);
        if (eski && !(eski.hata && t - eski.hata > 6000)) continue;
        const o = { im: undefined, t: 0, hata: 0, j: { oldu: false } };
        this.im.set(k, o);
        A.resim(A.adres(A.uyduAdres, z, x, y), Object.assign({ iptal: o.j }, ek)).then((im) => { if (o.j.oldu) { if (im && im.close) im.close(); return; } o.im = im; }, () => { o.im = null; o.hata = performance.now(); setTimeout(() => this.kirlet(), 6500); }).then(() => { o.t = performance.now(); this.kirlet(); });
      }
      if (this.im.size > 130) for (const [k, o] of this.im) { if (this.im.size < 110) break; if (o.im !== undefined && !this.gor.has(k)) { if (o.im && o.im.close) o.im.close(); this.im.delete(k); } }
    }
    // vektör karo: hazırsa kendisi, değilse iste ve null dön
    _vektor(z, x, y) {
      const k = z + '/' + x + '/' + y, o = this.vk.get(k);
      if (o) { this.vk.delete(k); this.vk.set(k, o); if (!o.hata || performance.now() - o.hata < 6000) return o.v; }
      const y_ = { v: null, hata: 0 };
      this.vk.set(k, y_);
      if (this.vk.size > 48) this.vk.delete(this.vk.keys().next().value);
      A.al(A.karoKok + k + '.pbf', this.yer ? { yer: this.yer } : { sakla: false }).then((b) => (b ? karoHazirla(b) : null)).then((v) => { y_.v = v; this.katKirli = true; this.kirlet(); }).catch(() => { y_.hata = performance.now(); });
      return null;
    }
    _katmanlar(sadeCiz) {
      const { w, h, d } = this, W = 256 * Math.pow(2, this.z), ox = w / 2 + this.sx - this.x * W, oy = h / 2 + this.sy - this.y * W, vz = U.clamp(Math.round(this.z) - 1, 4, 13), n = Math.pow(2, vz), b = W / n, L = [];
      this.katKirli = false;
      this.kkBak = { x: this.x, y: this.y, z: this.z, sx: this.sx, sy: this.sy, sade: sadeCiz };
      for (let y = Math.max(0, Math.floor(-oy / b)); y <= Math.min(n - 1, Math.floor((h - oy) / b)); y++) for (let x = Math.max(0, Math.floor(-ox / b)); x <= Math.min(n - 1, Math.floor((w - ox) / b)); x++) {
        const X = (ox + x * b) * d, Y = (oy + y * b) * d, v = this._vektor(vz, x, y);
        for (let i = 0; i < 5 && vz - i > 3; i++) {                                       // gelene kadar bir üst düzeyin çizimi, bu karonun yerine kırpılarak
          const m = 1 << i, ad = (vz - i) + '/' + (x >> i) + '/' + (y >> i), u = i ? (this.vk.get(ad) || {}).v : v;
          if (u) { L.push({ v: u, X: X - (x & (m - 1)) * b * d, Y: Y - (y & (m - 1)) * b * d, k: (b * m * d) / 4096, x: x & (m - 1), y: y & (m - 1), m, ad }); break; }
        }
      }
      if (!L.length && this.kk && this.kk.sade === sadeCiz) return;                       // çizecek bir şey yok: eskisi kalsın
      this.gorV = L.map((q) => q.ad);
      for (const k of this.kat) { if (k.c.width !== this.cv.width || k.c.height !== this.cv.height) { k.c.width = this.cv.width; k.c.height = this.cv.height; } else { k.g.setTransform(1, 0, 0, 1, 0, 0); k.g.clearRect(0, 0, k.c.width, k.c.height); } }
      const [g0, g1] = this.kat.map((k) => k.g);
      const icine = (g, q, fn) => { g.save(); g.setTransform(q.k, 0, 0, q.k, q.X, q.Y); g.beginPath(); g.rect((q.x * 4096) / q.m, (q.y * 4096) / q.m, 4096 / q.m, 4096 / q.m); g.clip(); fn(); g.restore(); };
      if (sadeCiz) for (const q of L) icine(g0, q, () => {
        for (const [renk, p] of q.v.dol) { g0.fillStyle = renk; g0.fill(p); }
        if (q.v.dere) { g0.lineWidth = (1.6 * d) / q.k; g0.strokeStyle = '#17596a'; g0.stroke(q.v.dere); }
      });
      for (const q of L) if (q.v.sinir) icine(g1, q, () => { g1.setLineDash([(7 * d) / q.k, (4 * d) / q.k]); g1.lineWidth = (1.2 * d) / q.k; g1.strokeStyle = 'rgba(233,245,243,.4)'; g1.stroke(q.v.sinir); });
      for (let i = 0; i < YOL.length; i++) {
        const [, az, kal, uy, sd] = YOL[i];
        if (this.z < az) continue;
        const px = kal * Math.pow(2, (this.z - 14) * 0.55) * d;
        for (const kilif of sadeCiz ? [0] : [1, 0]) for (const q of L) if (q.v.yol[i]) icine(g1, q, () => { g1.lineJoin = g1.lineCap = 'round'; g1.lineWidth = Math.max(0.9 * d, px + kilif * 1.8 * d) / q.k; g1.strokeStyle = kilif ? 'rgba(5,9,11,.4)' : sadeCiz ? sd : uy; g1.stroke(q.v.yol[i]); });
      }
      // adlar: önemliden önemsize, üst üste binmeden
      const T = [], K = [];
      for (const q of L) for (const a of q.v.ad) if (this.z >= a.z && Math.floor(a.x * q.m) === q.x && Math.floor(a.y * q.m) === q.y) T.push([a, q.X + a.x * b * q.m * d, q.Y + a.y * b * q.m * d]);
      T.sort((p, q) => p[0].s - q[0].s || (p[0].ad < q[0].ad ? -1 : 1));
      if (this.alan) K.push([(ox + (this.alan.x == null ? this.x : this.alan.x) * W) * d, (oy + (this.alan.y == null ? this.y : this.alan.y) * W) * d, 20 * d, 20 * d]);   // kalkış nişanının üstüne ad gelmesin
      for (const [a, x, y] of T) {
        if (x < 0 || y < 0 || x > w * d || y > h * d) continue;
        const o = a.ad + a.px;
        let en = this.olcu.get(o);
        if (en == null) { g1.font = '600 ' + a.px + 'px Barlow, system-ui, sans-serif'; en = g1.measureText(a.ad).width; this.olcu.set(o, en); }
        const gx = (en / 2 + 6) * d, gy = (a.px / 2 + 4) * d;
        if (K.some((k) => Math.abs(k[0] - x) < k[2] + gx && Math.abs(k[1] - y) < k[3] + gy)) continue;
        K.push([x, y, gx, gy]);
        this._yazi(g1, a.ad, x, y, a.px, a.tur === 'su' ? '#9fe3ef' : a.tur === 'peak' ? '#e8d9b8' : '#ffffff');
        if (K.length > 70) break;
      }
      this.kk = this.kkBak;
    }
    // ekranda görünen karoların adresleri: kurulan yere bağlanır ki haritası bağlantısız da görünsün
    gorunen() {
      const L = (this.gorV || []).map((k) => A.karoKok + k + '.pbf');
      for (const k of this.gor) { const o = this.im.get(k); if (o && o.im) L.push(A.adres(A.uyduAdres, ...k.split('/'))); }
      return L;
    }
  }

  /* ---------- durum ---------- */
  let H = null;                                                                          // 2B harita
  let Y = null;                                                                          // seçili yer {lat, lon, ad, alt (cümle ya da adres), yari, id, rakim}
  let D = null, GOREV = [];                                                              // kurulu dünya ve uçuşları
  let CY = [];                                                                           // cihazdaki yerler
  let gez = false;                                                                       // yer kuruluyken başka yer aranıyor
  let K = null, kuyruk = Promise.resolve();                                              // süren kurulum {y, oldu}; vazgeçilen kurulum toplanmadan yenisi başlamaz
  let SEC = null;                                                                        // harita penceresinde gezilen yer
  let IN = null;                                                                         // arka plandaki uydu indirmesi {id, oran}
  let UST = null, KUTU = null, NOT = null, SON = null, araNo = 0, araZ = 0;              // arama kutusu ve son arama {L, not}
  let ozgun = '', durum = null;
  const el = {};                                                                         // pencere öğeleri
  const ucusMu = () => !!D && !gez;
  const kimlik = (y) => y.id || A.kimlik(y.lat, y.lon);
  const cihazda = (y) => CY.find((r) => r.id === kimlik(y));
  const adres = (o) => [o.ilce, o.il].filter((s, i, L) => s && s !== o.ad && L.indexOf(s) === i).join(', ');
  const not = (s) => { NOT.textContent = s; };

  // yeri seç: kart, liste ve arkadaki harita ona döner
  function sec(y) {
    const c = cihazda(y);
    Y = Object.assign({ yari: c ? c.yari : 1500, alt: '' }, y);
    if (c && c.bilgi && Y.rakim == null) Y.rakim = c.bilgi.rakim;
    U.store.load().harita = { son: { lat: Y.lat, lon: Y.lon, ad: Y.ad, alt: Y.alt, yari: Y.yari, id: Y.id } };
    U.store.save();
    if (UG.ui.cat === 'harita' && !ucusMu()) { isaretle(); UG.ui._card(); fon(500); }
    const q = Y;
    if (Y.rakim == null) A.rakim(Y.lat, Y.lon).then((r) => { if (q === Y && r != null) { Y.rakim = r; if (UG.ui.cat === 'harita' && !ucusMu()) UG.ui._card(); } });
  }
  // noktanın adı: en yakın yerleşim
  async function adBul(lat, lon) {
    const y = await A.yakinYer(lat, lon).catch(() => null);
    if (!y) return { ad: lat.toFixed(4) + ', ' + lon.toFixed(4), alt: '' };
    const uzak = y.m > (/şehir|ilçe/.test(y.tur) ? 2500 : 1100);
    return { ad: y.ad + (uzak ? ' yakını' : ''), alt: adres(y) + (uzak ? (adres(y) ? ' · ' : '') + sayi(y.m / 1000, 1) + ' km ötede' : '') };
  }

  /* ---------- sol liste ---------- */
  function liste(k) {
    if (ucusMu()) ucusListe(k); else { k.appendChild(UST); doldur(); }
  }
  const isaretle = () => { for (const b of $('mList').querySelectorAll('.row')) if (b._y) b.setAttribute('aria-current', kimlik(b._y) === kimlik(Y) ? 'true' : 'false'); };
  function satir(y, alt, sag) {
    const li = oge('li', 'h-yer'), b = oge('button', 'row'), g = oge('span');
    b._y = y;
    g.appendChild(oge('span', 'nm', y.ad));
    if (alt) g.appendChild(oge('span', 'meta', alt));
    b.append(g, oge('span', 'st', sag || ''));
    b.setAttribute('aria-current', Y && kimlik(y) === kimlik(Y) ? 'true' : 'false');
    b.addEventListener('click', () => { KUTU.blur(); not(''); sec(y); });
    li.appendChild(b);
    return li;
  }
  function doldur() {
    const k = $('mList');
    if (UST.parentNode !== k) return;
    while (k.lastChild !== UST) k.removeChild(k.lastChild);
    if (SON) {
      for (const y of SON.L) k.appendChild(satir(y, y.adr, ''));
      if (SON.not) k.appendChild(oge('li', 'h-not', SON.not));
      return;
    }
    if (D) { const li = oge('li', 'h-yer'), b = dugme('row', '', '', () => { gez = false; UG.ui.select(GOREV[0].id); }); b.append(oge('span', 'nm', D.G.ad + ' uçuşlarına dön')); li.appendChild(b); k.appendChild(li); }
    if (CY.length) {
      k.appendChild(oge('li', 'bolum', 'Cihazdaki yerler'));
      for (const r of CY) {
        const h = HAZIR.find((q) => A.kimlik(q.lat, q.lon) === r.id), li = satir({ lat: r.lat, lon: r.lon, ad: r.ad, id: r.id, alt: h ? h.alt : r.alt }, mb(r.mb) + ' · ' + indiYaz(r));
        const s = dugme('h-sil', SIM.sil, '', () => silSor(r));
        s.setAttribute('aria-label', r.ad + ': cihazdan sil');
        li.classList.add('h-cihaz'); li.appendChild(s);
        k.appendChild(li);
      }
    }
    k.appendChild(oge('li', 'bolum', 'Hazır yerler'));
    for (const y of HAZIR) if (!cihazda(y)) k.appendChild(satir(y, '', y.il === y.ad ? '' : y.il));
  }
  const indiYaz = (r) => { const o = IN && IN.id === r.id ? Math.max(IN.oran, r.oran) : r.oran; return o >= 1 ? 'tamamı cihazda' : '%' + Math.floor(o * 100) + ' indi'; };
  function silSor(r) {
    UG.ui.sor({
      baslik: r.ad + ' silinsin mi?', evet: 'Sil', metin: 'Cihazda ' + mb(r.mb) + ' yer açılır, bu yerdeki süreler de silinir. İstersen yeniden kurabilirsin.',
      tamam: async () => {
        if (D && D.G.id === r.id) dunyaBirak();
        await A.yerSil(r.id);
        const st = U.store.load();
        for (const k in st.best || {}) if (k.startsWith('g-' + r.id + '-')) delete st.best[k];
        U.store.save();
        await cihazOku();
        UG.ui._list(); UG.ui._card();
      },
    });
  }
  async function cihazOku() {
    CY = await A.yerler().catch(() => []);
    if (UG.ui.cat === 'harita' && UG.game.state === 'menu' && !ucusMu()) { doldur(); UG.ui._card(); }
  }

  /* ---------- arama ve konum ---------- */
  async function ara() {
    const s = KUTU.value.trim(), no = ++araNo, k = s && A.koordinat(s);
    el.temiz.hidden = !s;
    const goster = (L, n) => { if (no === araNo) { SON = { L, not: n || '' }; doldur(); $('mList').scrollTop = 0; } };
    if (!s) { SON = null; doldur(); return; }
    if (k && k.kisa) { goster([], 'Kısaltılmış bağlantıda koordinat yazmaz. Bağlantıyı açıp adres çubuğundaki uzun hâlini yapıştır.'); return; }
    if (k) {
      if (!A.icerde(k.lat, k.lon)) { goster([], A.hata('kapsam').message); return; }
      const y = { lat: +k.lat.toFixed(5), lon: +k.lon.toFixed(5), ad: enboyYaz(k), adr: A.mgrs(k.lat, k.lon) };
      goster([y]);
      goster([Object.assign(y, await adBul(k.lat, k.lon))]);
      return;
    }
    const q = sade(s).split(/[^a-z0-9]+/).filter(Boolean), h = q.length && s.length > 1 ? HAZIR.filter((y) => q.every((w) => (' ' + sade(y.ad + ' ' + y.il)).includes(' ' + w))).map((y) => Object.assign({ adr: y.il }, y)) : [];
    if (s.length < 2) { goster([], ''); return; }
    goster(h, el.dizin ? '' : 'Yer dizini açılıyor…');
    try {
      const L = await A.ara(s);
      el.dizin = true;
      for (const o of L) if (!h.some((y) => sade(y.ad) === sade(o.ad) && Math.hypot(y.lat - o.lat, y.lon - o.lon) < 0.05)) { const a = adres(o); h.push({ lat: o.lat, lon: o.lon, ad: o.ad, adr: (a ? a + ' · ' : '') + o.tur, alt: (a ? a + ' · ' : '') + o.tur }); }
      goster(h, h.length ? '' : 'Bu adla bir yer bulunamadı. Haritadan seçebilirsin.');
    } catch (e) { goster(h, e.message); }
  }
  // cihazın konumu ({lat, lon}); alınamazsa nedeni yaz() ile bildirilir ve null döner
  const konumAl = (yaz) => new Promise((ok) => {
    const yok = (s) => { yaz(s); ok(null); };
    if (!navigator.geolocation) { yok('Bu tarayıcı konum vermiyor. Yeri haritadan seçebilirsin.'); return; }
    yaz('Konumun aranıyor…');
    navigator.geolocation.getCurrentPosition((p) => {
      const k = { lat: +p.coords.latitude.toFixed(5), lon: +p.coords.longitude.toFixed(5) };
      A.turkiyede(k.lat, k.lon).then((ic) => { if (ic) ok(k); else yok(A.hata('kapsam').message); });
    }, (e) => yok(e.code === 1 ? 'Konum izni kapalı. Telefonun ayarlarından açabilir ya da yeri haritadan seçebilirsin.' : 'Konumun bulunamadı. Biraz sonra yeniden dene ya da haritadan seç.'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
  async function konum() {
    const k = await konumAl(not);
    if (!k) return;
    const a = await adBul(k.lat, k.lon);
    not('');
    sec(Object.assign(k, { ad: a.ad, alt: 'Bulunduğun yer' + (a.alt ? ' · ' + a.alt : '') }));
  }
  function ustKur() {
    UST = oge('li', 'h-ust');
    const a = oge('div', 'h-ara');
    a.innerHTML = SVG(SIM.ara);
    KUTU = oge('input');
    Object.assign(KUTU, { type: 'search', placeholder: 'Yer adı, koordinat ya da MGRS', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
    for (const k of ['autocorrect', 'autocapitalize']) KUTU.setAttribute(k, 'off');
    KUTU.setAttribute('aria-label', 'Yer ara');
    KUTU.addEventListener('input', () => { clearTimeout(araZ); araZ = setTimeout(ara, 170); });
    KUTU.addEventListener('keydown', (e) => {                                            // yazarken oyunun tuşları çalışmasın
      e.stopPropagation();
      if (e.key === 'Escape') { KUTU.value = ''; ara(); KUTU.blur(); }
      if (e.key === 'Enter') { KUTU.blur(); if (SON && SON.L[0]) sec(SON.L[0]); }
    });
    KUTU.addEventListener('focus', () => { clearTimeout(el.yazZ); $('app').classList.add('h-yaz'); });
    KUTU.addEventListener('blur', () => { el.yazZ = setTimeout(() => { $('app').classList.remove('h-yaz'); window.scrollTo(0, 0); }, 260); });
    el.temiz = dugme('', SIM.kapat, '', () => { KUTU.value = ''; ara(); });
    el.temiz.hidden = true; el.temiz.setAttribute('aria-label', 'Aramayı temizle');
    a.append(KUTU, el.temiz);
    const iki = oge('div', 'h-iki');
    iki.append(dugme('ghost', SIM.konum, 'Bulunduğum yer', konum), dugme('ghost', SIM.harita, 'Haritadan seç', () => secAc()));
    NOT = oge('p', 'h-not'); NOT.setAttribute('role', 'status');
    UST.append(a, iki, NOT);
  }

  /* ---------- sağdaki kart ---------- */
  function sayilar(L) {
    const k = $('cStats');
    k.textContent = '';
    for (const [ad, deger, renk] of L) { const s = oge('span'); if (renk) s.appendChild(oge('i', 'dot ' + renk)); if (ad) s.appendChild(document.createTextNode(ad + (deger ? ' ' : ''))); if (deger) s.appendChild(oge('b', '', deger)); k.appendChild(s); }
  }
  const alanYaz = (yari) => { const k = sayi((yari * 2) / 1000); return k + ' × ' + k + ' km'; };
  function kart() {
    const b = $('btnStart');
    if (ucusMu()) {
      const m = GOREV.includes(UG.ui.m) ? UG.ui.m : GOREV[0], G = D.G, md = UG.MEDALS[m.id], en = (U.store.load().best || {})[m.id], sn = (t) => U.fmtTime(t).replace(/\.\d+$/, '');
      b.innerHTML = ozgun;
      $('cName').textContent = m.ad; $('cDesc').textContent = m.acik;
      sayilar(m.free ? [['Rakım', metre(G.rakim)], ['Bina', sayi(G.yapilar.length)], ['Alan', alanYaz(G.yari)]]
        : m.bilgi.slice(0, en ? 1 : 2).concat(en ? [['En iyi', U.fmtTime(en.t)]] : [], md ? [['', sn(md[0]), 'altin'], ['', sn(md[1]), 'gumus'], ['', sn(md[2]), 'bronz']] : []));
      return true;
    }
    const c = cihazda(Y), ayni = c && c.yari === Y.yari;
    $('cName').textContent = Y.ad; $('cDesc').textContent = Y.alt || enboyYaz(Y);
    sayilar([].concat(Y.rakim != null ? [['Rakım', metre(Y.rakim)]] : [], ayni && c.bilgi ? [['Bina', sayi(c.bilgi.bina)]] : [], [['Alan', alanYaz(Y.yari)]], ayni ? [[indiYaz(c).replace(/^t/, 'T'), mb(c.mb)]] : [['İndirme', '≈ ' + mb(A.tahmin(Y.lat, Y.yari))]]));
    b.innerHTML = ayni ? ozgun.replace(/<\/svg>.*$/, '</svg>Aç ve uç') : '<svg viewBox="0 0 24 24"><path d="M10.800 3h2.400v8.200l3-3 1.700 1.700-5.900 5.900-5.900-5.900 1.700-1.700 3 3zM5 18h14v2.400H5z"/></svg>Kur ve uç';
    return true;
  }

  /* ---------- haritadan seçme penceresi ---------- */
  function secAc() {
    if (K || SEC) return;
    KUTU.blur();
    SEC = Object.assign({}, Y);
    H.canli = true; H.yer = null;
    esitle(); boyutSec(SEC.yari);
    el.sad.textContent = SEC.ad; koYaz();
    fon(); secBak();
  }
  function secKapat(tut) {
    const s = SEC, W = 256 * Math.pow(2, H.z), a = duzlem(Y.lat, Y.lon), b = duzlem(s.lat, s.lon), oynadi = Math.hypot(a[0] - b[0], a[1] - b[1]) * W > 12;
    clearTimeout(el.secZ);
    SEC = null; H.canli = false;
    esitle();
    if (oynadi || tut) sec(oynadi ? { lat: s.lat, lon: s.lon, ad: s.ad, alt: s.alt, yari: s.yari, rakim: s.rakim } : Object.assign({}, Y, { yari: s.yari })); else fon();
  }
  function boyutSec(yari) {
    SEC.yari = yari; H.alan = { yari };
    for (const b of el.boy.children) b.setAttribute('aria-pressed', b._v === yari ? 'true' : 'false');
    H.kirlet(); koYaz();
  }
  const koYaz = () => { el.sko.textContent = [enboyYaz(SEC), SEC.rakim != null ? metre(SEC.rakim) : '', '≈ ' + mb(A.tahmin(SEC.lat, SEC.yari))].filter(Boolean).join(' · '); el.smg.textContent = SEC.dis ? A.hata('kapsam').message : [SEC.alt, A.mgrs(SEC.lat, SEC.lon)].filter(Boolean).join(' · '); el.sbas.disabled = !!SEC.dis; };
  // harita kaydıkça koordinat yazılır; durunca yerin adı ve rakımı bulunur
  function secKaydi() {
    const m = H.merkez, lat = +m.lat.toFixed(5), lon = +m.lon.toFixed(5);
    if (!SEC || (lat === SEC.lat && lon === SEC.lon)) return;
    SEC = { lat, lon, yari: SEC.yari, ad: SEC.ad, alt: '', rakim: null };
    koYaz();
    clearTimeout(el.secZ); el.secZ = setTimeout(secBak, 320);
  }
  async function secBak() {
    const s = SEC, [a, r, ic] = await Promise.all([s.alt ? null : adBul(s.lat, s.lon), s.rakim != null ? s.rakim : A.rakim(s.lat, s.lon), A.turkiyede(s.lat, s.lon)]);
    if (s !== SEC) return;
    if (a) { s.ad = a.ad; s.alt = a.alt; }
    s.rakim = r; s.dis = !ic;
    el.sad.textContent = ic ? s.ad : enboyYaz(s); koYaz();
  }

  /* ---------- arkadaki harita ---------- */
  // seçili yer, menünün boş bıraktığı alanın ortasında durur
  function fon(ms) {
    if (!H || H.cv.hidden || !Y) return;
    const kap = $('app').getBoundingClientRect(), y = SEC || (K ? K.y : Y), W = H.w, B = H.h, al = (q) => document.querySelector(q).getBoundingClientRect();
    let r = [0, 0, W, B];
    if (K) r[3] = al('#hKur .card').top - kap.top;
    else if (SEC) r[3] = al('.h-alt').top - kap.top;
    else { const s = al('.m-left'), k = al('.m-right .card'); r = W > B ? [s.right - kap.left - 26, 0, W, k.top - kap.top] : [0, s.bottom - kap.top - 22, W, k.top - kap.top]; }
    const en = r[2] - r[0], boy = Math.max(70, r[3] - r[1]), [x, z] = duzlem(y.lat, y.lon);
    H.sx = (r[0] + r[2] - W) / 2; H.sy = (r[1] + r[3] - B) / 2;
    if (!SEC) { H.alan = { yari: y.yari, x, y: z }; H.yer = cihazda(y) || K ? kimlik(y) : null; }
    H.git(y.lat, y.lon, H.zIcin(y.lat, y.yari, Math.min(en, boy) * 0.76), ms);
  }
  // ekranın hangi hâlde olduğu tek yerden izlenir: harita, kurulum penceresi, düğme yazısı, kaynak yazısı
  function esitle() {
    if (!Y) return;                                                                      // menü daha kurulmadı
    const g = UG.game, ui = UG.ui, baska = g.hangarOn || g.menuKamera, menu = g.state === 'menu' && !baska, sekme = menu && ui.cat === 'harita', d = K ? 'kur' : SEC ? 'sec' : sekme && !ucusMu() ? 'fon' : '';
    const gercek = !!g.world.gercek && !baska, imza = d + gercek + (menu && !sekme);
    if (imza === durum) return;
    const app = $('app'), ac_ = !H.cv.hidden;
    durum = imza;
    if (menu && !sekme) $('btnStart').innerHTML = ozgun;
    app.classList.toggle('h-secim', d === 'sec' || d === 'kur');
    app.classList.toggle('h-gercek', gercek);
    app.classList.toggle('h-fon', d === 'fon');
    el.kaynak.hidden = !d && !gercek; el.sec.hidden = d !== 'sec'; el.kur.hidden = d !== 'kur';
    UG.anaDunya.scene.visible = !d; if (D) D.scene.visible = !d;                         // haritanın arkasında boşuna çizim yapılmasın
    if (ac_ !== !!d) H.goster(!!d);
    if (d === 'fon' && !ac_) fon();
  }

  /* ---------- kurma ---------- */
  const ilerle = (o, m) => { el.cubuk.style.transform = 'scaleX(' + U.clamp(o, 0, 1).toFixed(3) + ')'; el.ne.textContent = m; };
  function kur() {
    if (K || !Y) return;
    UG.game.sound.unlock();
    if (D && D.G.id === kimlik(Y) && D.G.yari === Y.yari) { ucusaGec(); return; }          // bellekte hazır
    const is = (K = { y: Y, oldu: false, gor: H.gorunen() });
    el.kad.textContent = Y.ad;
    esitle(); kurCalis(is); fon(700);
  }
  async function kurCalis(is) {
    const y = is.y, id = kimlik(y), once = kuyruk;
    let bitti;
    kuyruk = new Promise((r) => { bitti = r; });
    clearTimeout(is.z); is.hata = false;
    el.tekrar.hidden = true; el.vaz.textContent = 'Vazgeç'; el.cubuk.parentNode.hidden = false;
    ilerle(0.01, 'Hazırlanıyor');
    try {
      await once;
      if (is.oldu) return;
      dunyaBirak();                                                                      // bellekte tek gerçek yer
      A.jeton = is;
      const adim = (o, m) => { if (is.oldu) throw A.hata('iptal'); ilerle(o, m); };
      const w = await UG.gercekAc({ lat: y.lat, lon: y.lon, ad: y.ad, alt: y.alt, id, yari: y.yari, ilerleme: (o, m) => adim(o * 0.94, m) });
      if (is.oldu) { UG.anaSahayaDon(); w.birak(); A.etkin = null; return; }
      D = w;
      adim(0.95, 'Uçuşlar hazırlanıyor');
      GOREV = await gorevKur(w);
      if (is.oldu) { dunyaBirak(); return; }
      UG.MISSIONS.push(...GOREV);
      A.jeton = K = null;
      for (const u of new Set(is.gor.concat(H.gorunen()))) A.al(u, { yer: id, arka: true, iptal: { oldu: false } }).catch(() => {});
      A.kalici();
      await cihazOku();
      ucusaGec();
      const n = kalkisNotu(w.G);
      if (n) UG.game.hud.toast(n, false, 6);
      indir(w.G);
    } catch (e) {
      if (is.oldu) return;
      is.hata = true;
      if (!e.tur) console.warn(e);
      if (!D) A.etkin = null;
      const ag = e.tur === 'baglanti';
      ilerle(0, e.tur ? e.message + (ag ? ' Bağlantı gelince kurulum kendiliğinden sürer.' : '') : 'Yer kurulamadı. Bir daha dene.');
      el.cubuk.parentNode.hidden = true; el.vaz.textContent = 'Kapat'; el.tekrar.hidden = e.tur === 'kapsam' || e.tur === 'kara';
      if (ag) is.z = setTimeout(() => tekrar(is), 9000);
    } finally { if (A.jeton === is) A.jeton = null; bitti(); }
  }
  const tekrar = (is) => { if (is && K === is && is.hata) { if (navigator.onLine === false) is.z = setTimeout(() => tekrar(is), 4000); else kurCalis(is); } };
  function vazgec() {
    if (!K) return;
    clearTimeout(K.z);
    K.oldu = true; K = null;
    if (!D) A.etkin = null;
    esitle(); UG.ui._list(); UG.ui._card(); fon(400);
  }
  // kurulu yeri bırak: uçuşları listeden çıkar, eğitim sahasına dön, belleği boşalt
  function dunyaBirak() {
    if (!D) return;
    const w = D, L = GOREV, ui = UG.ui;
    for (const m of L) { const i = UG.MISSIONS.indexOf(m); if (i >= 0) UG.MISSIONS.splice(i, 1); delete UG.MEDALS[m.id]; }
    D = null; GOREV = []; gez = false; A.etkin = null;
    if (L.includes(ui.m) || UG.game.world === w) { ui.m = UG.MISSIONS[0]; ui.sel = ui.m.id; UG.game.preview(ui.m); }
    w.birak();
  }
  function ucusaGec() {
    const ui = UG.ui;
    gez = false; ui.cat = 'harita'; ui._tabs();
    ui.select(GOREV[0].id); esitle();
    ui.startFlight();
  }
  function kalkisNotu(G) {
    const k = G.kalkis;
    if (k.uzaklik < 12) return '';
    return ({ su: 'Seçtiğin nokta suyun üstünde. ', bina: 'Seçtiğin noktada bina var. ', egim: 'Seçtiğin nokta çok dik. ' }[k.neden] || '') + 'Kalkış ' + Math.round(k.uzaklik / 5) * 5 + ' m ötedeki ' + ({ su: 'kıyıdan', egim: 'düzlükten' }[k.neden] || 'açıklıktan') + '.';
  }

  /* ---------- uydu görüntüsünün kalanı arkada iner; yarım kalanlar sonraki açılışta kendiliğinden sürer ---------- */
  function indir(G) {
    const is = (IN = { id: G.id, oran: 0 });
    let son = 0;
    A.indir(G, { ilerleme: (o) => { is.oran = o; const t = performance.now(); if (t - son > 900 || o === 1) { son = t; indiGoster(); } } }).catch(() => ({})).then((r) => {
      if (IN !== is) return;
      IN = null;
      cihazOku().then(() => { indiGoster(); if (r.tam) surdur(); });
    });
  }
  async function surdur() {
    if (IN || K || !A.saklar || navigator.onLine === false || (navigator.connection && navigator.connection.saveData)) return;
    await cihazOku();
    const r = CY.find((q) => q.oran < 1 && q.kalkis);
    if (r && !IN && !K) indir({ id: r.id, yari: r.yari, c: new A.Cerceve(r.kalkis[0], r.kalkis[1]) });
  }
  function indiGoster() {
    if (UG.game.state !== 'menu' || UG.ui.cat !== 'harita') return;
    if (ucusMu()) { if (el.udurum) el.udurum.textContent = ucusDurum(); return; }
    for (const b of $('mList').querySelectorAll('.h-cihaz .row')) { const r = cihazda(b._y); if (r) b.querySelector('.meta').textContent = mb(r.mb) + ' · ' + indiYaz(r); }
    if (Y && cihazda(Y)) UG.ui._card();
  }

  /* ---------- kurulu yerin uçuş listesi ---------- */
  function ucusDurum() {
    const r = CY.find((q) => q.id === D.G.id);
    if (!r) return 'Cihaza kaydedilemedi, internet gerekir';
    if ((IN && IN.id === r.id ? IN.oran : r.oran) >= 1) return 'İnternetsiz de açılır';
    return A.saklar ? 'Uydu iniyor: ' + indiYaz(r).replace(' indi', '') : 'Cihazda yer kalmadı, ' + indiYaz(r);
  }
  function ucusListe(k) {
    const b = oge('li', 'h-bas'), best = U.store.load().best || {};
    el.udurum = oge('small', '', ucusDurum());
    b.append(oge('b', '', D.G.ad), dugme('ghost', SIM.harita, 'Başka yer', () => { gez = true; if (Y.id !== D.G.id && kimlik(Y) !== D.G.id) sec({ lat: D.G.istenen.lat, lon: D.G.istenen.lon, ad: D.G.ad, id: D.G.id, yari: D.G.yari }); UG.ui._list(); UG.ui._card(); esitle(); }), el.udurum);
    k.appendChild(b);
    GOREV.forEach((m, i) => {
      const li = oge('li'), s = oge('button', 'row'), g = oge('span'), st = oge('span', 'st'), r = best[m.id];
      s.setAttribute('aria-current', m === UG.ui.m ? 'true' : 'false');
      g.append(oge('span', 'nm', m.ad), oge('span', 'meta', m.ozet));
      if (r && !m.free) st.append(oge('span', 'dot ' + r.medal), document.createTextNode(U.fmtTime(r.t)));
      s.append(oge('span', 'n', i + 1), g, st);
      s.addEventListener('click', () => UG.ui.select(m.id));
      li.appendChild(s); k.appendChild(li);
    });
  }

  /* ---------- uçuşlar: kurulan dünyanın engellerine göre üretilir, aynı yerde hep aynıdır ----------
     Önce çevrenin engel ızgarası çıkarılır: her hücrede yer, engellerin tepesi, yol ve su (1 dere, 2 ırmak, göl, deniz). Bütün yollar bu ızgarada açık olduğu görülerek seçilir. */
  const HC = 8;
  async function izgaraKur(w) {
    const G = w.G, R = Math.min(w.sinir - 30, 450), n = Math.ceil((2 * R) / HC), yer = new Float32Array(n * n), ust = new Float32Array(n * n), su = new Uint8Array(n * n), yol = new Uint8Array(n * n);
    const hc = (v) => U.clamp(Math.floor((v + R) / HC), 0, n - 1), q = (x, z) => hc(z) * n + hc(x), orta = (i) => (i + 0.5) * HC - R;
    for (let i = 0; i < n * n; i++) {
      if (!(i & 31)) await U.nefes();
      const x = orta(i % n), z = orta((i / n) | 0);
      yer[i] = w.zemin(x, z); ust[i] = Math.max(yer[i], w.enYuksek(x, z, HC * 0.72));
    }
    const cizgi = (V, p, r, v) => { for (let i = 2; i < p.length; i += 2) { const d = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]), m = Math.ceil(d / 5) || 1; for (let k = 0; k <= m; k++) { const x = U.lerp(p[i - 2], p[i], k / m), z = U.lerp(p[i - 1], p[i + 1], k / m); if (Math.abs(x) < R && Math.abs(z) < R) for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) V[q(x + a, z + b)] = v; } } };
    for (const d of G.dereler) cizgi(su, d.p, d.tur === 'river' ? 9 : 3, d.tur === 'river' ? 2 : 1);
    for (const y of G.yollar) if (!y.tunel) cizgi(yol, y.p, 4, 1);
    for (const s of G.sular) {
      const h = s.hal[0];
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
      for (let i = 0; i < h.length; i += 2) { a = Math.min(a, h[i]); b = Math.max(b, h[i]); c = Math.min(c, h[i + 1]); d = Math.max(d, h[i + 1]); }
      if (a > R || b < -R || c > R || d < -R) continue;
      for (let j = hc(c); j <= hc(d); j++) { await U.nefes(); for (let i = hc(a); i <= hc(b); i++) if (A.icinde(h, orta(i), orta(j)) && !s.hal.slice(1).some((e) => A.icinde(e, orta(i), orta(j)))) su[j * n + i] = 2; }
    }
    // çevrenin (r hücre) en yüksek engeli
    const tepe = (x, z, r) => { let e = -1e9; const i = hc(x), j = hc(z); for (let b = Math.max(0, j - r); b <= Math.min(n - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(n - 1, i + r); a++) e = Math.max(e, ust[b * n + a]); return e; };
    // iki nokta arasında gez: fn(baştan uzaklık, engelin tepesi, yer); yanlardaki 3 metre de sayılır. fn false dönerse durur
    const gez_ = (x0, z0, x1, z1, fn) => {
      const d = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / d, uz = (z1 - z0) / d;
      for (let s = 0; s <= d; s += 4) { let e = -1e9; for (const k of [-3, 0, 3]) e = Math.max(e, ust[q(x0 + ux * s - uz * k, z0 + uz * s + ux * k)]); if (fn(s, e, yer[q(x0 + ux * s, z0 + uz * s)], d) === false) return false; }
      return true;
    };
    const Z = { R, n, yer, ust, su, yol, q, orta, tepe, gez: gez_, w };
    Z.enY = (x0, z0, x1, z1) => { let e = -1e9; gez_(x0, z0, x1, z1, (s, u) => { e = Math.max(e, u); }); return e; };
    // kalkış: yerden tırmanırken o yön açık mı; varış: son 32 metre alçak, yol üstünde kule yok
    Z.kalkar = (x0, z0, x1, z1) => { const y0 = w.zemin(x0, z0) + 0.4; return gez_(x0, z0, x1, z1, (s, u) => s < 6 || s > 110 || u + Math.min(2.5, 0.4 + s * 0.14) <= y0 + 0.38 * s); };
    Z.varir = (x0, z0, x1, z1) => { const y1 = w.zemin(x1, z1); return gez_(x0, z0, x1, z1, (s, u, y, d) => (d - s > 34 ? u - y < 24 : d - s < 5 || u <= y1 + 5)); };
    // noktanın üstünde, yoldaki bütün engellerden yüksek bekleme
    Z.ustu = (x, z, x1, z1, text) => { const y = w.zemin(x, z), alt = Math.max(9, w.enYuksek(x, z, 6) + 4 - y, Z.enY(x, z, x1, z1) + 4 - y); return { t: 'hover', x, z, alt: Math.round(alt * 10) / 10, r: 4, hold: 0.4, text }; };
    return Z;
  }

  /* Halka parkuru: kalkışın çevresini on iki dilime böl; her dilimde bir nokta seç. Komşu noktalar arası bedel (uzaklık, eğim, engel) ile
     noktanın bedeli (yükseklik, manzara) toplamı en küçük olan tur, devingen programlama ile bulunur. */
  async function halkaKur(Z, rnd) {
    const w = Z.w, DL = 12, RY = 4.5, PAY = 3.5, D_ = [], T = [], faz = rnd() * 6, cami = w.G.yapilar.filter((b) => b.tur === 'cami' && Math.hypot(b.x, b.z) < 340);
    for (let k = 0; k < DL; k++) {
      const L = [];
      await U.nefes();
      for (let r = 84; r <= Math.min(290, Z.R - 25); r += 20) for (const s of [-0.16, 0, 0.16]) {
        const a = (k / DL) * 2 * Math.PI + s, x = Math.round(Math.sin(a) * r * 10) / 10, z = Math.round(-Math.cos(a) * r * 10) / 10, i = Z.q(x, z), yer = w.zemin(x, z);
        const y = Math.max(yer + RY + 2.4 + 5 * Math.max(0, Math.sin(k * 1.9 + faz)), Math.max(yer, w.enYuksek(x, z, RY + 1.8)) + RY + 1.4), al = y - yer;
        let m = al * 0.03 + Math.max(0, al - 55) * 0.06 + Math.abs(r - 195) / 420 + rnd() * 0.3;
        if (Z.su[i]) m -= Z.su[i] * 0.4;                                                  // suyun üstü
        else if (Z.yol[i] && al < 9) m -= 0.35;                                           // sokak boyu
        if (cami.some((b) => { const u = Math.hypot(b.x - x, b.z - z) - b.r; return u > 12 && u < 50; })) m -= 0.4;
        L.push({ x, z, y, yer, r, m });
      }
      D_.push(L);
    }
    const bedel = (a, b) => {
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d < 40) return 40;
      let e = 0;
      Z.gez(a.x, a.z, b.x, b.z, (s, u) => { e = Math.max(e, u + PAY - U.lerp(a.y, b.y, s / d)); });
      return Math.pow((d - 115) / 60, 2) * 0.5 + Math.pow((b.y - a.y) / d / 0.2, 2) * 0.5 + e * 0.09 + Math.pow((b.r - a.r) / d, 2);
    };
    for (let k = 0; k < DL; k++) { const t = []; for (const a of D_[k]) { t.push(D_[(k + 1) % DL].map((b) => bedel(a, b))); await U.nefes(); } T.push(t); }
    const ilk = (c) => { let e = 0; Z.gez(0, 0, c.x, c.z, (s, u) => { if (s > 7) e = Math.max(e, u + 2.5 - (c.y * s) / c.r); }); return e * 0.35 + Math.pow((c.r - 95) / 70, 2) * 0.35 + Math.max(0, c.y / c.r - 0.35) * 6; };
    const I = D_.map((L) => L.map(ilk)), mod = (v) => ((v % DL) + DL) % DL, adaylar = [];
    for (const yon of [1, -1]) for (let s = 0; s < DL; s++) {
      let M = D_[s].map((c, i) => c.m + I[s][i]);
      const geri = [];
      for (let k = 1; k < DL; k++) {
        const p = mod(s + yon * (k - 1)), v = mod(s + yon * k), g = [], N = D_[v].map((c, j) => { let e = 1e9, ei = 0; for (let i = 0; i < M.length; i++) { const t = M[i] + (yon > 0 ? T[p][i][j] : T[v][j][i]); if (t < e) { e = t; ei = i; } } g.push(ei); return e + c.m; });
        geri.push(g); M = N;
      }
      let j = M.indexOf(Math.min(...M));
      const puan = M[j], L = [];
      for (let k = DL - 1; k >= 0; k--) { L.unshift(D_[mod(s + yon * k)][j]); if (k) j = geri[k - 1][j]; }
      adaylar.push({ puan, L });
      await U.nefes();
    }
    adaylar.sort((a, b) => a.puan - b.puan);
    let en = null;
    for (const { puan, L } of adaylar.slice(0, 10)) {
      const y = yukseltHalka(Z, L, PAY), al = Math.max(...L.map((c, i) => y[i] - c.yer)), p = puan + L.reduce((s, c, i) => s + (y[i] - c.y) * 0.04, 0) + (al > 105 ? 50 + al : 0);
      if (!en || p < en.p) en = { p, L, y, al };
      await U.nefes();
    }
    if (en.al > 112) return null;
    const G_ = en.L.map((c, i) => ({ t: 'gate', kind: 'halka', x: c.x, z: c.z, alt: Math.round((en.y[i] - c.yer) * 10) / 10, w: RY * 2 })), a = en.L[0];
    if (!Z.kalkar(0, 0, a.x, a.z)) G_.unshift(Z.ustu(0, 0, a.x, a.z, 'Önce dik yüksel'));
    return G_;
  }
  // halkaların yüksekliği: aradaki engeller aşılır, eğim uçulabilir kalır. Yükseklik yalnız artar, bu yüzden hesap hep biter
  function yukseltHalka(Z, L, pay) {
    const y = L.map((c) => c.y);
    for (let tur = 0, d = true; d && tur < 60; tur++) {
      d = false;
      const kaldir = (i, h) => { if (h > 0.05) { y[i] += h; d = true; } };
      for (let i = 1; i < L.length; i++) {
        const a = L[i - 1], b = L[i], uz = Math.hypot(b.x - a.x, b.z - a.z);
        Z.gez(a.x, a.z, b.x, b.z, (s, u) => {
          const h = u + pay, A_ = y[i - 1], B = y[i];
          if (B < A_) { const in_ = A_ - 0.45 * s; if (Math.max(B, in_) < h) { if (in_ > B) kaldir(i - 1, h - in_); else kaldir(i, h - B); } }     // iniş: hemen alçalan drone da engele değmez
          else { const t = s / uz, m = U.lerp(A_, B, t); if (m < h) { if (t < 0.5) kaldir(i - 1, (h - m) / (1 - t)); else kaldir(i, (h - m) / t); } }
        });
        const f = Math.abs(y[i] - y[i - 1]) - 0.28 * uz;
        if (f > 0.05) kaldir(y[i] < y[i - 1] ? i : i - 1, f);
      }
    }
    return y;
  }

  /* Araç arama: yol kenarında ve açıklıkta, her yönden görülebilen yerlerde araçlar */
  async function aracKur(Z, rnd) {
    const w = Z.w, C = [], egik = (x, z) => Math.hypot(w.heightAt(x + 3, z) - w.heightAt(x - 3, z), w.heightAt(x, z + 3) - w.heightAt(x, z - 3)) / 6;
    const aday = (x, z, hdg, tur) => { const r = Math.hypot(x, z), i = Z.q(x, z); if (r > 80 && r < Math.min(390, Z.R - 25) && !Z.su[i] && Z.ust[i] - Z.yer[i] < 14 && egik(x, z) < 0.24 && w.enYuksek(x, z, 3.2) - w.heightAt(x, z) < 1.1) C.push({ x, z, y: w.heightAt(x, z), hdg, tur }); };
    for (const l of w.G.yollar) {
      const en = { minor: 4.2, service: 3.4, track: 3, tertiary: 5, secondary: 6.2 }[l.sinif], p = l.p;
      if (!en || l.kopru || l.tunel) continue;
      let s = 12 + rnd() * 30;
      for (let i = 2; i < p.length; i += 2) {
        const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], d = Math.hypot(dx, dz);
        for (; s < d; s += 34) { const t = s / d, k = rnd() < 0.5 ? 1 : -1; aday(p[i - 2] + dx * t - (dz / d) * en * k, p[i - 1] + dz * t + (dx / d) * en * k, (Math.atan2(dx, -dz) / U.DEG + (k > 0 ? 0 : 180)) % 360, l.sinif); }
        s -= d;
      }
      await U.nefes();
    }
    for (let i = 0; i < 70; i++) { const a = rnd() * 6.283, r = 90 + rnd() * 280; aday(Math.sin(a) * r, Math.cos(a) * r, rnd() * 360, 'acik'); }
    for (let i = C.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [C[i], C[j]] = [C[j], C[i]]; }
    // görüş: sekiz yönden, 78 m uzak ve 38 m yukarıdan
    const gorur = (c, x, z) => !w.losBlocked(x, c.y + 39.6, z, c.x, c.y + 1.6, c.z), L = [];
    for (const c of C) {
      if (L.length > 90) break;
      await U.nefes();
      let n = 0;
      for (let k = 0; k < 8 && n + 8 - k > 2; k++) if (gorur(c, c.x + Math.sin(k * 0.7854) * 78, c.z + Math.cos(k * 0.7854) * 78)) n++;
      c.acik = n / 8;
      if (n > 2) { L.push(c); c.ilk = Z.kalkar(0, 0, c.x, c.z) ? 0 : Z.ustu(0, 0, c.x, c.z).alt; }
    }
    // hep en yakındaki araca gidilerek dolaşılır; 76 m kala durulup bakılır. Yol üstündeki engeller uçuş yüksekliğinin altında, araç görünür olmalı
    const dolas = (S_) => {
      const T = S_.slice(), sira = [];
      let x = 0, z = 0, y = null, yol = 0, dik = null;
      while (T.length) {
        T.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
        const c = T[0], d = Math.hypot(c.x - x, c.z - z), ux = (c.x - x) / d, uz = (c.z - z) / d, ust = c.y + 39.6;
        if (y == null) { y = ust; if (!Z.kalkar(0, 0, c.x, c.z)) dik = Z.ustu(0, 0, c.x, c.z, 'Önce dik yüksel'); }
        if (d > 76) {
          for (const k of [-3, 0, 3]) if (Z.ust[Z.q(x - uz * k, z + ux * k)] + 3 > Math.min(y, ust)) return { kotu: true };
          x += ux * 4; z += uz * 4; yol += 4;
        } else {
          if (!gorur(c, x, z) || (d > 66 && !gorur(c, c.x - ux * 64, c.z - uz * 64))) return { kotu: true };
          sira.push(T.shift()); y = ust;
        }
      }
      const don = Z.varir(x, z, 0, 0) ? null : Z.ustu(0, 0, x, z, 'Kalkış noktasının üstüne dön');
      yol += Math.hypot(x, z);
      return { sira, dik, don, yol, p: yol + (dik ? dik.alt * 2 : 0) + (don ? don.alt * 2 : 0) + (5 - sira.length) * 300 };
    };
    // araçlar tek tek eklenir; her eklemede bütün dolaşma yeniden sınanır
    let en = null;
    for (let den = 0; den < 6; den++) {
      let S_ = [], r = null;
      while (S_.length < 5) {
        const A_ = [];
        for (const c of L) {
          const h = Math.hypot(c.x, c.z);
          let u = 170;
          for (const o of S_) u = Math.min(u, Math.hypot(o.x - c.x, o.z - c.z));
          if (u >= 70) A_.push([u + c.acik * 90 + rnd() * 70 - Math.max(0, h - 250) * 0.4 - (c.tur === 'acik' ? 70 : 0) - (S_.length ? 0 : Math.abs(h - 150)) - c.ilk * (h < 170 ? 1 : 0.3), c]);
        }
        A_.sort((a, b) => b[0] - a[0]);
        let y = null;
        for (const [, c] of A_.slice(0, 24)) { await U.nefes(); y = dolas(S_.concat(c)); if (!y.kotu) break; }
        if (!y || y.kotu) break;
        r = y; S_ = y.sira;
      }
      if (S_.length > 2 && (!en || r.p < en.p)) en = r;
    }
    if (!en) return null;
    const G_ = en.sira.map((c, i) => ({ t: 'tag', kind: c.tur === 'secondary' || c.tur === 'tertiary' ? ['kamyon', 'oto'][i % 2] : ['oto', 'pikap'][i % 2], x: Math.round(c.x * 10) / 10, z: Math.round(c.z * 10) / 10, hdg: Math.round(c.hdg), text: 'Yol kenarındaki araçları ara, nişangâhı üstlerinde tut' }));
    return { adimlar: [].concat(en.dik || [], G_, en.don || [], { t: 'land', pad: 'us', text: 'Kalkış matına in' }), say: G_.length, yol: en.yol };
  }

  /* Nokta inişi: çevredeki düzlüklere iniş matları; mat eklenemiyorsa uzak bir noktaya gidip hep kalkış matına dönülür */
  async function inisKur(Z, rnd) {
    const w = Z.w, EV = { x: 0, z: 0, id: 'us' }, C = [];
    // a'dan kalkıp b'ye inmek: araya gereken bekleme noktaları konur
    const bacak = (a, b) => [].concat(Z.kalkar(a.x, a.z, b.x, b.z) ? [] : Z.ustu(a.x, a.z, b.x, b.z, 'Önce dik yüksel'), Z.varir(a.x, a.z, b.x, b.z) ? [] : Z.ustu(b.x, b.z, a.x, a.z, 'Matın üstüne gel'));
    const agir = (L) => L.reduce((s, q) => s + 25 + q.alt, 0), aci = (q) => Math.atan2(q.x, q.z), uz = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    if (w.padEkle) for (let i = 0; i < Z.n * Z.n; i++) {
      if (!(i & 255)) await U.nefes();
      const x = Z.orta(i % Z.n), z = Z.orta((i / Z.n) | 0), r = Math.hypot(x, z);
      if (r < 80 || r > 290 || Z.su[i] || Z.yol[i]) continue;
      const y = w.heightAt(x, z), f = Math.max(...[[4, 0], [-4, 0], [0, 4], [0, -4]].map(([a, b]) => Math.abs(w.heightAt(x + a, z + b) - y)));
      if (f < 0.5 && Z.tepe(x, z, 1) - y < 1.6) C.push({ x, z, p: f * 40 + r * 0.15 + Math.max(0, Z.tepe(x, z, 4) - y - 4) * 2 + rnd() * 30 });
    }
    C.sort((a, b) => a.p - b.p).length = Math.min(C.length, 70);
    for (const c of C) { c.p += agir(bacak(EV, c)) + agir(bacak(c, EV)) + Math.hypot(c.x, c.z) * 0.15; await U.nefes(); }
    C.sort((a, b) => a.p - b.p);
    const P = [];
    for (const ayri of [1.6, 1]) for (const c of C) if (P.length < 3 && P.every((q) => Math.abs(U.wrapPi(aci(q) - aci(c))) > ayri && uz(q, c) > 90)) P.push(c);
    if (P.length > 1) {
      P.forEach((c, i) => { c.id = 'h' + (i + 1); w.padEkle(c.id, c.x, c.z, 3); });
      let en = null;
      const dene = (L, kalan) => {
        if (kalan.length) { for (const c of kalan) dene(L.concat(c), kalan.filter((o) => o !== c)); return; }
        const T = [EV].concat(L, EV), G_ = [];
        let yol = 0, p = 0;
        for (let i = 1; i < T.length; i++) { const b = bacak(T[i - 1], T[i]), d = uz(T[i - 1], T[i]); yol += d; p += d + agir(b); G_.push(...b, { t: 'land', pad: T[i].id, text: T[i] === EV ? 'Kalkış matına in' : 'Sıradaki iniş matına in' }); }
        if (!en || p < en.p) en = { p, adimlar: G_, say: T.length - 1, yol };
      };
      dene([], P);
      return en;
    }
    const G_ = [], A_ = [];
    let yol = 0;
    for (const r of [58, 100, 150]) {
      let e = null;
      for (let a = 0; a < 6.28; a += 0.2618) {
        if (A_.some((b) => Math.abs(U.wrapPi(b - a)) < 1.2)) continue;
        const x = Math.sin(a) * r, z = Math.cos(a) * r, y = Math.max(Z.enY(0, 0, x * (1 + 40 / r), z * (1 + 40 / r)) + 3.5, w.zemin(x, z), w.enYuksek(x, z, 7)) + 6, p = y + Math.max(0, y - w.zemin(x, z) - 30) * 2 + agir(bacak(EV, { x, z })) + rnd() * 4;
        if (!e || p < e.p) e = { x, z, a, y, p };
      }
      A_.push(e.a);
      if (!Z.kalkar(0, 0, e.x, e.z)) G_.push(Z.ustu(0, 0, e.x, e.z, 'Önce dik yüksel'));
      G_.push({ t: 'hover', x: Math.round(e.x), z: Math.round(e.z), alt: Math.round((e.y - w.zemin(e.x, e.z)) * 10) / 10, r: 4, hold: 0.6, text: 'Işıklı noktaya git, orada bekle' });
      if (!Z.varir(e.x, e.z, 0, 0)) G_.push(Z.ustu(0, 0, e.x, e.z, 'Kalkış noktasının üstüne dön'));
      G_.push({ t: 'land', pad: 'us', text: 'Geri dön, kalkış matına in' });
      yol += r * 2 + 20;
    }
    return { adimlar: G_, say: 3, yol };
  }

  // serbest uçuşta ilk bakış: önü en açık yön, tercihen aşağıya ya da suya doğru
  function ilkBakis(Z) {
    let e = 0, ep = -1e9;
    for (let i = 0; i < 24; i++) {
      const a = i * 15 * U.DEG, x = Math.sin(a) * 260, z = -Math.cos(a) * 260;
      let aci = 0, su = 0;
      Z.gez(0, 0, x, z, (s, u) => { if (s > 10) aci = Math.max(aci, (u - 1.5) / s); });
      for (let r = 40; r < 260; r += 20) su += Z.su[Z.q((x * r) / 260, (z * r) / 260)];
      const p = -aci * 4 + Math.min(su, 4) * 0.12 - Z.yer[Z.q(x, z)] / 260;
      if (p > ep) { ep = p; e = i * 15; }
    }
    return e;
  }

  async function gorevKur(w) {
    const G = w.G, on = 'g-' + G.id + '-', Z = await izgaraKur(w), L = [], km = (m) => sayi(m / 1000, 1) + ' km';
    let h = 7;
    for (const c of G.id) h = (h * 31 + c.charCodeAt(0)) % 100003;
    const adim1 = (S) => { const s = S.find((q) => (q.x || q.z) && q.t !== 'hover') || S.find((q) => q.pad && q.pad !== 'us'), p = s && s.pad ? w.pads[s.pad] : s; return p ? Math.round(Math.atan2(p.x, -p.z) / U.DEG) : 0; };
    // md: [altın süresi, gümüş ve bronz katı]; bekleme noktalarına çıkmak da süre ister
    const ekle = (son, ad, acik, ozet, o, md) => {
      const m = Object.assign({ id: on + son, cat: 'harita', gecici: true, yer: G.id, ad, acik, ozet, atmo: 'gunduz', start: { pad: 'us', hdg: adim1(o.steps) }, steps: [] }, o);
      L.push(m);
      if (md) { const t = md[0] + o.steps.reduce((s, q) => s + (q.t === 'hover' ? q.alt / 4 : 0), 0); UG.MEDALS[m.id] = [t, t * md[1], t * md[2]].map(Math.round); }
    };
    ekle('serbest', 'Serbest uçuş', G.ad + ' çevresinde süre ve hedef olmadan uç.', 'Süre ve hedef yok', { free: true, steps: [], start: { pad: 'us', hdg: ilkBakis(Z) } });
    const hk = await halkaKur(Z, U.rng(h));
    if (hk) {
      let yol = 0, x = 0, z = 0;
      for (const s of hk) { yol += Math.hypot(s.x - x, s.z - z); x = s.x; z = s.z; }
      const n = hk.filter((s) => s.t === 'gate').length, su = hk.filter((s) => s.t === 'gate' && Z.su[Z.q(s.x, s.z)] > 1).length;
      ekle('halka', 'Halka parkuru', 'Kalkış noktasının çevresinde bir tur' + (su > 2 ? ', bir bölümü suyun üstünde' : '') + '. Halkaların hepsinden sırayla geç.', n + ' halka · ' + km(yol), { steps: hk, bilgi: [['Halka', sayi(n)], ['Yol', km(yol)]] }, [3 + yol / 13.5, 1.24, 1.65]);
    }
    const ar = await aracKur(Z, U.rng(h + 1));
    if (ar) ekle('arac', 'Araç arama', 'Çevrede ' + ar.say + ' araç duruyor. Havadan bul, kamerayı üstlerinde tut, sonra kalkış noktasına dön.', ar.say + ' araç · ' + km(ar.yol), { steps: ar.adimlar, arama: true, bilgi: [['Araç', sayi(ar.say)], ['Yol', km(ar.yol)]] }, [4 + ar.yol / 11 + ar.say * 3, 1.25, 1.6]);
    const ik = await inisKur(Z, U.rng(h + 2));
    ekle('inis', 'Nokta inişi', w.pads.h1 ? 'Çevredeki düzlüklere serilmiş iniş matlarına sırayla yumuşak in, sonunda kalkış matına dön.' : 'Işıklı noktaya git, dön ve kalkış matına yumuşak in. Her seferinde biraz daha uzağa gidersin.', ik.say + ' iniş · ' + km(ik.yol), { steps: ik.adimlar, bilgi: [['İniş', sayi(ik.say)], ['Yol', km(ik.yol)]] }, [6 + ik.yol / 9 + ik.say * 7, 1.3, 1.75]);
    return L;
  }

  /* ---------- oyuna bağlanış ---------- */
  function pencereKur() {
    const app = $('app'), alt = oge('div', 'h-alt'), yazi = oge('div'), yak = oge('div', 'h-yak'), geri = dugme('ghost', SIM.geri, 'Geri', () => secKapat());
    el.sec = oge('section'); el.sec.id = 'hSec'; el.sec.hidden = true; el.sec.setAttribute('aria-label', 'Haritadan seç');
    geri.id = 'hGeri';
    const git = (dz) => { const m = H.merkez; H.git(m.lat, m.lon, U.clamp(H.z + dz, 5.7, 18.6), 220); };
    for (const [s, ad, fn] of [[SIM.arti, 'Yakınlaştır', () => git(1)], [SIM.eksi, 'Uzaklaştır', () => git(-1)], [SIM.konum, 'Bulunduğum yer', async () => { const k = await konumAl((t) => { el.smg.textContent = t; }); if (k && SEC) { H.git(k.lat, k.lon, Math.max(H.z, 14), 500); if (Math.abs(k.lat - SEC.lat) < 1e-5) koYaz(); } }]]) { const b = dugme('ib', s, '', fn); b.setAttribute('aria-label', ad); yak.appendChild(b); }
    el.sad = oge('b'); el.sko = oge('small'); el.smg = oge('small'); el.boy = oge('div', 'seg');
    el.smg.setAttribute('role', 'status');
    for (const [v, ad, km] of BOY) { const b = dugme('', '', ad, () => boyutSec(v)); b._v = v; b.appendChild(oge('small', '', km)); el.boy.appendChild(b); }
    el.sbas = dugme('primary', '', 'Kur ve uç', () => { secKapat(true); kur(); });
    yazi.append(el.sad, el.sko, el.smg); alt.append(yazi, el.boy, el.sbas); el.sec.append(geri, yak, alt);
    el.kur = oge('section'); el.kur.id = 'hKur'; el.kur.hidden = true; el.kur.setAttribute('aria-label', 'Kurulum');
    const k = oge('div', 'card'), c = oge('div', 'h-cubuk'), d = oge('div', 'btns');
    el.kad = oge('h2'); el.ne = oge('p'); el.cubuk = oge('i'); c.appendChild(el.cubuk); el.ne.setAttribute('role', 'status');
    el.vaz = dugme('btn', '', 'Vazgeç', vazgec); el.tekrar = dugme('btn go', '', 'Tekrar dene', () => { UG.game.sound.unlock(); kurCalis(K); });
    d.append(el.vaz, el.tekrar); k.append(el.kad, el.ne, c, d); el.kur.appendChild(k);
    el.kaynak = oge('div', '', A.kaynak); el.kaynak.id = 'hKaynak'; el.kaynak.hidden = true;
    app.append(el.sec, el.kur, el.kaynak);
    UG.ui.pencereler.push({ get acik() { return !!SEC; }, kapat() { if (SEC) secKapat(); } }, { get acik() { return !!K; }, kapat: vazgec });
  }
  // adresten gelen yer: ?yer=41.0082,28.9784&ad=Sultanahmet
  function adresten() {
    const u = new URLSearchParams(window.location.search), s = u.get('yer'), k = s && A.koordinat(s);
    if (!s) return;
    UG.ui.cat = 'harita'; UG.ui._tabs();
    if (k && !k.kisa && A.icerde(k.lat, k.lon)) {
      const y = { lat: +k.lat.toFixed(5), lon: +k.lon.toFixed(5), ad: (u.get('ad') || '').trim().slice(0, 40) || enboyYaz(k), alt: enboyYaz(k) };
      sec(y);
      adBul(k.lat, k.lon).then((a) => { if (Y.lat === y.lat && Y.lon === y.lon && a.alt) sec(Object.assign({}, Y, { ad: u.get('ad') ? Y.ad : a.ad, alt: a.alt })); });
    } else not(k ? A.hata('kapsam').message : 'Adresteki yer okunamadı. Aşağıdan arayabilirsin.');
    UG.ui._list(); UG.ui._card(); esitle();
  }

  UG.ekle({
    ad: 'harita',
    kur() {
      const ui = UG.ui, st = (U.store.load().harita || {}).son;
      ozgun = $('btnStart').innerHTML;
      ustKur(); pencereKur();
      H = new Harita2B(); H.tikla = secAc; H.degisti = secKaydi;
      Y = Object.assign({ yari: 1500 }, st && A.icerde(st.lat, st.lon) && st.ad ? st : HAZIR[0]);
      ui.sekmeler.harita = {
        liste, kart,
        ac() { if (D) { gez = false; ui.select((GOREV.includes(ui.m) ? ui.m : GOREV[0]).id); } else { sec(Y); cihazOku(); } esitle(); },
        basla() { if (ucusMu()) return undefined; kur(); return true; },
      };
      ui.kartSecim({
        id: 'secAlan', ad: 'Alan', deger: () => BOY.find((b) => b[0] === Y.yari)[1], gorunur: () => UG.ui.cat === 'harita' && !ucusMu(),
        tikla() { Y.yari = BOY[(BOY.findIndex((b) => b[0] === Y.yari) + 1) % 3][0]; ui._card(); fon(300); },
      });
      if (window.ResizeObserver) { const o = new ResizeObserver(() => { if (durum && durum.startsWith('fon')) fon(250); }); for (const q of document.querySelectorAll('.m-left, .m-right .card')) o.observe(q); }
      adresten(); esitle();
      cihazOku();
      setTimeout(surdur, 6000);
      setTimeout(() => { if (!K) A.supur(); }, 15000);
      window.addEventListener('online', () => { if (K) tekrar(K); else surdur(); });
    },
    // uçulacak dünya: kurulu yerin uçuşu ise orası, değilse eğitim sahası (kurulan yer bellekte bekler)
    yerSec(m) { if (m.yer && D) UG.game.sahaSec(D); else UG.anaSahayaDon(); },
    onizle() { esitle(); },
    baslat(m) {
      H.bosalt();
      if (!m.arama) return;                                                              // araç arama: kamera aşağı bakar, termal görüş açılabilir
      const g = UG.game;
      g.gim = 1; g.gimT = g.gimA = UG.GIMBAL[1]; g.hud.gimV.textContent = UG.GIMBAL[1] + '°';
      $('btnTherm').hidden = false;
    },
    kare() { esitle(); },
    boyut() { if (H && !H.cv.hidden) { H.boyutla(); fon(); } },
  });
})();
