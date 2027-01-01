// Sahte sunucu (bellekte) ve birden çok tarayıcısız telefon (telefon.mjs), ortak saatle
import { SahteSunucu, kurulumUret, kurulumTanit, hazirHesap, KISILER, satirCoz, mesafe } from '../dunya.mjs';
import { telefon, nefes } from './telefon.mjs';
export { KISILER, mesafe, nefes };
/** new Dunya({ noktalar, n: güzergahın notu, osrm: url => yanıt }); ac(ad, {profil, konum, depo}) telefon açar, ilerlet(ms) herkesin saatini yürütür */
export class Dunya {
  constructor({ noktalar, n, osrm, t = Date.UTC(2026, 11, 22, 6, 0, 0) } = {}) {
    this.saat = { t };
    this.T = [];
    this.sunucu = new SahteSunucu();
    let son = 0;
    this.sunucu._an = () => (son = Math.max(this.saat.t, son + 1));
    this.kurulum = kurulumUret({ noktalar, iletisim: n });
    kurulumTanit(this.sunucu, this.kurulum);
    this.osrm = osrm;
    this.H = {};
  }
  ac(ad, { profil, depo = {}, konum = null, sec = {} } = {}) {
    const k = profil || KISILER.kurucu;
    this.H[k.soyadi] = this.H[k.soyadi] || hazirHesap(this.sunucu, this.kurulum, { profil: k, kurucu: !profil });
    const o = {
      ad,
      cevrim: true,
      depo: {
        it_kbKime: { c: '' },
        it_aracimSor: '*',
        it_kucuk: 0,
        it_vkSorun: this.saat.t + 30 * 864e5,
        it_konumIzin: 1,
        it_sunucu: 1,
        it_cfg: JSON.parse(JSON.stringify(this.kurulum.cfg)),
        ...this.H[k.soyadi].depo,
        it_izle: profil ? null : 0,
        ...depo
      },
      konum,
      sec
    };
    return this._kur(o, null);
  }
  _kur(o, kap) {
    const t = telefon({
      saat: this.saat,
      kap,
      depo: o.depo,
      ad: o.ad,
      osrm: url => (o.osrm || this.osrm)(url),
      cevrim: () => o.cevrim,
      dis: async (url, i) => {
        if (/^depo\.hisar2024\.com$|\.supabase\.co$/.test(url.host)) {
          const h = {};
          for (const [k, v] of Object.entries((i && i.headers) || {})) h[k] = v;
          return this.sunucu.isle({ yontem: (i && i.method) || 'GET', url, basliklar: h, govde: i && i.body, telefon: o.ad });
        }
        return null;
      },
      ...o.sec
    });
    t.o = o;
    t.ad = o.ad;
    t.e('yazIki = () => {}'); // ölçer; burada ölçülecek ekran yok
    // sorulara evet denir (window.__yanit başkasını seçer); sorular, kısa bildirimler ve sesli sözler birikir
    t.e('onay = async (b) => { window.__sorular = (window.__sorular || []).concat(b); return window.__yanit ? window.__yanit(b) : true; }');
    t.e(
      '{ const t0 = toast; toast = (...a) => { (window.__toast = window.__toast || []).push(String(a[0])); try { return t0(...a); } catch (_) {} } }'
    );
    t.e(
      '{ const s0 = soyle; soyle = (...a) => { (window.__soz = window.__soz || []).push(a[0]); try { return s0(...a); } catch (_) {} } }'
    );
    if (o.konum) t.konumVer(o.konum);
    this.T.push(t);
    return t;
  }
  /** Sayfa yenilenir: aynı depo, yeni bellek */
  async yenile(t) {
    await nefes();
    this.T = this.T.filter(x => x !== t);
    const y = this._kur(t.o, t.kap);
    if (t.konum.son) y.konum.son = t.konum.son;
    return y;
  }
  kapat(t) {
    this.T = this.T.filter(x => x !== t);
  }
  /** Saati ms kadar ilerletir; bütün telefonların zamanlayıcıları sırayla çalışır */
  async ilerlet(ms, nf = 2) {
    const son = this.saat.t + ms;
    await nefes(nf);
    for (let g = 0; ; g++) {
      let en = null,
        kim = null;
      for (const t of this.T)
        for (const z of t.S.Z)
          if (z.t <= son && (!en || z.t < en.t)) {
            en = z;
            kim = t;
          }
      if (!en) break;
      this.saat.t = Math.max(this.saat.t, en.t);
      if (en.ara) en.t = this.saat.t + en.ara;
      else kim.S.Z = kim.S.Z.filter(z => z !== en);
      await kim.kos(en);
      await nefes(nf);
      if (g > 200000) throw new Error('bitmeyen zamanlayıcı');
    }
    this.saat.t = son;
    await nefes(nf);
  }
  /** Sunucudaki güzergah satırı */
  satir() {
    const L = this.sunucu.satirlar(this.kurulum.kimlik.kanal, 'g');
    return L.length ? satirCoz(this.kurulum, L[L.length - 1].veri) : null;
  }
}
export const cizgi = g => {
  const U = [0];
  for (let i = 1; i < g.length; i++) U.push(U[i - 1] + mesafe(g[i - 1], g[i]));
  return { L: g, D: U, top: U[U.length - 1] };
};
export function yer(c, m) {
  m = Math.max(0, Math.min(c.top, m));
  let i = 1;
  while (i < c.D.length - 1 && c.D[i] < m) i++;
  const a = c.L[i - 1],
    b = c.L[i],
    o = (m - c.D[i - 1]) / (c.D[i] - c.D[i - 1] || 1),
    r = Math.PI / 180,
    y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r),
    x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return { ll: [a[0] + (b[0] - a[0]) * o, a[1] + (b[1] - a[1]) * o], yon: Math.round((Math.atan2(y, x) / r + 360) % 360) };
}
/** Telefonu çizgi boyunca sürer (dan → a metre, hiz m/sn, adım sn) */
export async function sur(d, t, c, { dan = 0, a = c.top, hiz = 22, adim = 10, her } = {}) {
  for (let m = dan; ; m = Math.min(a, m + hiz * adim)) {
    const y = yer(c, m);
    t.konumVer(y.ll, { sp: m >= a ? 0 : hiz, yon: y.yon });
    await nefes(1);
    if (her) await her(m);
    if (m >= a) break;
    await d.ilerlet(adim * 1000, 1);
  }
}
/** Telefonun çizdiği güzergahın verilen boylamlardaki enlemi */
export const enlemler = (t, B) =>
  JSON.parse(
    t.e(
      'JSON.stringify((B => { const G = R; return B.map(b => { for (let i = 1; i < G.length; i++) { const p = G[i - 1], q = G[i]; if ((p[1] - b) * (q[1] - b) <= 0 && p[1] !== q[1]) return +(p[0] + ((q[0] - p[0]) * (b - p[1])) / (q[1] - p[1])).toFixed(4); } return null; }); })(' +
        JSON.stringify(B) +
        '))'
    )
  );
export const boyKm = t => +(t.e('CUM[CUM.length - 1]') / 1000).toFixed(1);
export const j = (t, s) => JSON.parse(t.e('JSON.stringify(' + s + ')') ?? 'null');
