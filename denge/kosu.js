/*
 * Koşu ölçümü çekirdeği (DENEME): numaralı yelek okuma, bitiş çizgisi geçişi, tur ve derece.
 *
 * Saf mantık: DOM yok, ağ yok, saat yok. Tarayıcıda window.SayimKosu; Node'da module.exports.
 * Yüz tanıma YOKTUR: kişi yalnız yelek numarasıyla ayrılır.
 * Numarayı yelek.js okur; burada okumalar kareden kareye toplanır, kişi ve geçişle eşlenir.
 */
(function (kok, fabrika) {
  const api = fabrika();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else kok.SayimKosu = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /** Tuval verisi (RGBA) → gri. */
  function griYap(p) { const g = new Uint8Array(p.length >> 2); for (let i = 0, k = 0; i < g.length; i++, k += 4) g[i] = (p[k] * 77 + p[k + 1] * 150 + p[k + 2] * 29) >> 8; return g; }

  const gor = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && (p.visibility ?? 1) >= 0.4;
  /** Yelek bölgesi: omuz–kalça kutusu (görüntü oranı 0..1), kenar payıyla. */
  function govdeKutusu(lm) {
    const p = [11, 12, 23, 24].map((i) => lm && lm[i]); if (!p.every(gor)) return null;
    const x0 = Math.min(...p.map((q) => q.x)), x1 = Math.max(...p.map((q) => q.x)), y0 = Math.min(...p.map((q) => q.y)), y1 = Math.max(...p.map((q) => q.y));
    const w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return null;
    const a = Math.max(0, x0 - w * 0.2), b = Math.max(0, y0 - h * 0.08);
    return { x: a, y: b, w: Math.min(1, x1 + w * 0.2) - a, h: Math.min(1, y1 + h * 0.08) - b };
  }

  /** "1-20, 25" → Set; boşsa null (her numara kabul). */
  function numaraListesi(metin) {
    const s = new Set();
    for (const p of String(metin || '').split(/[\s,;]+/).filter(Boolean)) {
      const m = /^(\d{1,4})(?:[-–](\d{1,4}))?$/.exec(p); if (!m) continue;
      const a = Number(m[1]), b = Number(m[2] || m[1]); for (let i = Math.min(a, b); i <= Math.max(a, b) && s.size < 2000; i++) if (i > 0) s.add(i);
    }
    return s.size ? s : null;
  }

  /**
   * Koşucuları izler ve bitiş çizgisini geçişi bulur.
   * cizgi: { yon: 'yatay' | 'dikey', yer: 0..1 }. yatay: kamera koşanlara bakar, ayaklar çizginin altına inince geçilir (numara önden
   * okunur). dikey: kamera yandan bakar, kalça çizgiyi iki yönden biriyle geçince.
   */
  class KosuTakip {
    constructor({ cizgi, liste = null, enAzAra = 15, ilk = 3, en = 16 / 9 } = {}) {
      this.cizgi = cizgi || { yon: 'yatay', yer: 0.8 }; this.liste = liste; this.enAzAra = enAzAra; this.ilk = ilk; this.en = en;
      this.izler = []; this.gecisler = []; this._id = 0;
    }
    _konum(lm) {
      if (this.cizgi.yon === 'dikey') return (lm[23].x + lm[24].x) / 2;
      const a = [27, 28, 29, 30, 31, 32].map((i) => lm[i]).filter(gor); return a.length ? Math.max(...a.map((p) => p.y)) : null;
    }
    _karar(iz) {
      const s = [...iz.oy].sort((a, b) => b[1].puan - a[1].puan); if (!s.length) return null;
      const [no, o] = s[0]; return o.kez >= (no < 10 ? 3 : 2) && o.puan >= 1.5 * (s[1] ? s[1][1].puan : 0) ? no : null;
    }
    /** Bu karede yeleği okunacak kişi (kisiler içindeki sırası; yoksa -1). Okuma pahalıdır: karede bir kişi, önce numarası belli olmayan, sonra en az okunan. */
    okunacak(kisiler) {
      let en = Infinity, i = -1;
      kisiler.forEach((q, j) => {
        const g = govdeKutusu(q.lm); if (!g) return; const x = (g.x + g.w / 2) * this.en, y = g.y + g.h / 2; let z = null, u = 1.2;
        for (const k of this.izler) { const d = Math.hypot(k.m.x - x, k.m.y - y) / Math.max(k.m.boy, g.h); if (d < u) { u = d; z = k; } }
        const p = (z ? (z.okuma || 0) + (this._karar(z) != null ? 8 : 0) : 0) - g.h; if (p < en) { en = p; i = j; }
      }); return i;
    }
    /** kisiler: [{ lm, numara: { no, guven } | null, okundu: bu karede okuma denendi mi }], t: sn. Yeni geçişleri döndürür (numara sonradan kesinleşebilir). */
    kare(kisiler, t) {
      const k = []; for (const q of kisiler) {
        const g = govdeKutusu(q.lm); if (!g) continue; const m = { x: (g.x + g.w / 2) * this.en, y: g.y + g.h / 2, boy: g.h };
        if (!k.some((a) => Math.hypot(a.m.x - m.x, a.m.y - m.y) < 0.3 * Math.min(a.m.boy, m.boy))) k.push({ ...q, m });
      }
      const cift = []; this.izler.forEach((z, i) => k.forEach((q, j) => { const u = Math.hypot(z.m.x - q.m.x, z.m.y - q.m.y) / Math.max(z.m.boy, q.m.boy); if (u < 1.2) cift.push([u, i, j]); }));
      cift.sort((a, b) => a[0] - b[0]); const di = new Set(), dj = new Set(), yeni = [];
      const isle = (z, q) => {
        z.m = q.m; z.t = t; if (q.okundu) z.okuma = (z.okuma || 0) + 1;
        if (q.numara && (!this.liste || this.liste.has(q.numara.no))) { const o = z.oy.get(q.numara.no) || { puan: 0, kez: 0 }; o.puan += q.numara.guven; o.kez++; z.oy.set(q.numara.no, o); }
        const p = this._konum(q.lm), L = this.cizgi.yer;
        if (p != null) {
          const gecti = z.p != null && (this.cizgi.yon === 'dikey' ? (z.p < L) !== (p < L) : z.p < L && p >= L);
          if (gecti && !z.gecis && t >= this.ilk) {
            const oran = (L - z.p) / (p - z.p), an = z.pt + (t - z.pt) * oran;
            z.gecis = { id: ++this._id, t: Math.round(an * 100) / 100, no: null, elle: false }; this.gecisler.push(z.gecis); yeni.push(z.gecis);
          }
          z.p = p; z.pt = t;
        }
        // Hakemin elle yazdığı numara korunur.
        if (z.gecis && !z.gecis.elle) z.gecis.no = this._karar(z);
      };
      for (const [, i, j] of cift) { if (di.has(i) || dj.has(j)) continue; di.add(i); dj.add(j); isle(this.izler[i], k[j]); }
      k.forEach((q, j) => { if (dj.has(j)) return; const z = { m: q.m, t, oy: new Map(), p: null, pt: t, gecis: null }; this.izler.push(z); isle(z, q); });
      this.izler = this.izler.filter((z) => t - z.t < 1);
      return yeni;
    }
    elleEkle(t, no = null) { const g = { id: ++this._id, t: Math.round(t * 100) / 100, no, elle: true }; this.gecisler.push(g); return g; }
  }

  /** Geçişlerden sonuç: numara başına tur zamanları; `tur`. geçiş bitiştir. enAzAra'dan kısa arayla yinelenen aynı numara tur sayılmaz. */
  function kosuSonucu(gecisler, tur = 1, enAzAra = 15) {
    const n = new Map(), belirsiz = [], yinelenen = new Set();
    for (const g of [...gecisler].sort((a, b) => a.t - b.t)) {
      if (g.no == null) { belirsiz.push(g); continue; }
      const d = n.get(g.no) || []; if (d.length && g.t - d[d.length - 1] < enAzAra) { yinelenen.add(g.id); continue; }
      d.push(g.t); n.set(g.no, d);
    }
    const kisiler = [...n].map(([no, turlar]) => ({ no, turlar, bitti: turlar.length >= tur, sure: turlar.length >= tur ? turlar[tur - 1] : null }));
    kisiler.sort((a, b) => (a.bitti !== b.bitti ? (a.bitti ? -1 : 1) : a.bitti ? a.sure - b.sure : b.turlar.length - a.turlar.length || a.turlar.at(-1) - b.turlar.at(-1)));
    return { kisiler, belirsiz, yinelenen };
  }
  /**
   * Tur denetimi: kişinin her turu kendi turlarının (azsa bütün koşanların) ortancasıyla karşılaştırılır. kisa: ortancanın %60'ından kısa (kestirme ya da yanlış okunan numara),
   * uzun: 1,6 katından uzun (arada bir geçiş kaçmış). İlk tur katılmaz: 3000 m'de başlangıç çoğu kez bitişten başka yerdedir. Numarası okunamayan geçiş kimlerin beklenen
   * geçişine oturuyorsa onlar aday olur, en yakını başta (en çok üç); tek turda aday, henüz geçmeyen numaralardır (liste verilmişse ve en çok üç kişi kaldıysa). Kendiliğinden yazılmaz.
   * Döner: { supheli: Map(no → [{ tur, tip, sure }]), oneri: Map(geçiş id → tek aday), adaylar: Map(geçiş id → [no]) }.
   */
  function turDenetimi(gecisler, tur = 1, enAzAra = 15, liste = []) {
    const s = kosuSonucu(gecisler, tur, enAzAra), supheli = new Map(), oneri = new Map(), adaylar = new Map(), orta = (l) => { const m = [...l].sort((a, b) => a - b); return m.length > 1 ? (m[(m.length - 1) >> 1] + m[m.length >> 1]) / 2 : NaN; };
    if (tur < 2) {
      const kalan = liste.filter((no) => !s.kisiler.some((k) => k.no === no)); if (kalan.length && kalan.length < 4) for (const g of s.belirsiz) adaylar.set(g.id, kalan); if (kalan.length === 1 && s.belirsiz.length === 1) oneri.set(s.belirsiz[0].id, kalan[0]); return { supheli, oneri, adaylar };
    }
    const ara = (k) => k.turlar.slice(1).map((t, i) => t - k.turlar[i]), genel = orta(s.kisiler.flatMap(ara)), olcu = (k) => (ara(k).length > 2 ? orta(ara(k)) : genel);
    for (const k of s.kisiler) { const o = olcu(k), l = o ? ara(k).map((v, i) => (v < 0.6 * o ? { tur: i + 2, tip: 'kisa', sure: v } : v > 1.6 * o ? { tur: i + 2, tip: 'uzun', sure: v } : null)).filter(Boolean) : []; if (l.length) supheli.set(k.no, l); }
    for (const g of s.belirsiz) {
      const l = s.kisiler.map((k) => {
        const o = olcu(k), once = k.turlar.filter((t) => t < g.t).at(-1), sonra = k.turlar.find((t) => t > g.t); if (!o || once == null) return null;
        const uygun = sonra != null ? sonra - once > 1.6 * o && g.t - once > 0.6 * o && sonra - g.t > 0.6 * o : !k.bitti && Math.abs(g.t - once - o) < 0.3 * o; return uygun ? { no: k.no, uzak: Math.abs(g.t - once - o) / o } : null;
      }).filter(Boolean).sort((x, y) => x.uzak - y.uzak);
      if (l.length) adaylar.set(g.id, l.slice(0, 3).map((x) => x.no)); if (l.length === 1) oneri.set(g.id, l[0].no);
    }
    return { supheli, oneri, adaylar };
  }
  function sureYaz(sn, kesir = 1) {
    const k = 10 ** kesir, v = Math.round(sn * k), dk = Math.floor(v / k / 60), kalan = (v - dk * 60 * k) / k;
    return `${dk}:${kesir ? kalan.toFixed(kesir).padStart(3 + kesir, '0').replace('.', ',') : String(Math.floor(kalan)).padStart(2, '0')}`;
  }
  return { griYap, govdeKutusu, numaraListesi, KosuTakip, kosuSonucu, turDenetimi, sureYaz };
});
