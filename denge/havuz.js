/*
 * Model havuzu. Kalabalık grupta her kişinin modeli ayrı işlemci çekirdeklerine (işçilere, isci.js) dağıtılır:
 * ekran takılmaz, bilgisayarda 20 kişiye kadar izlenir. Model, sayfadakiyle aynıdır ve aynı görüntüye birebir aynı sonucu verir.
 *
 * İşçi kurulamazsa ya da yanıt vermezse söz reddedilir ve `bozuk` olur; sayfa kendi yoluna (tek çekirdek) döner.
 * Tarayıcıda window.SayimHavuz.
 */
(function (kok) {
  'use strict';
  const NOKTA = 33, KURULUM = 30000, YANIT = 12000;

  /** Art arda sayılar → [{ x, y, z, visibility }] listeleri. */
  function coz(a) {
    const l = [];
    for (let i = 0; i < a.length; i += NOKTA * 4) l.push(Array.from({ length: NOKTA }, (_, k) => ({ x: a[i + k * 4], y: a[i + k * 4 + 1], z: a[i + k * 4 + 2], visibility: a[i + k * 4 + 3] })));
    return l;
  }

  class Isci {
    constructor(adres, koptu) {
      this.w = new Worker(adres); this.bekleyen = new Map(); this.no = 0; this.yuk = 0;
      this.w.onmessage = ({ data }) => { const s = this.bekleyen.get(data.no); if (!s) return; this.bekleyen.delete(data.no); clearTimeout(s.z); if (data.hata) s.red(new Error(data.hata)); else s.coz(data.r); };
      this.w.onerror = (e) => { e.preventDefault?.(); koptu(new Error('işçi: ' + (e.message || 'başlatılamadı'))); };
    }
    iste(m, aktar = [], sure = YANIT) {
      return new Promise((coz2, red) => { const no = ++this.no; this.bekleyen.set(no, { coz: coz2, red, z: setTimeout(() => { this.bekleyen.delete(no); red(new Error('işçi yanıt vermedi')); }, sure) }); this.w.postMessage({ ...m, no }, aktar); });
    }
    kapat(e) { this.w.terminate(); for (const s of this.bekleyen.values()) { clearTimeout(s.z); s.red(e); } this.bekleyen.clear(); }
  }

  class Havuz {
    /** Bu cihazda kaç işçi kurulur? Üç ve daha çok çekirdekte biri ekrana ve kameraya kalır. Destek yoksa 0. */
    static isciSayisi(cekirdek = kok.navigator?.hardwareConcurrency || 2) {
      if (typeof kok.Worker !== 'function' || typeof kok.OffscreenCanvas !== 'function') return 0;
      return cekirdek <= 2 ? 2 : Math.min(8, cekirdek - 1);
    }
    /** adres: isci.js; izleyici: izleyici.js; vision ve yukleyici: MediaPipe betikleri; wasm: çalışma zamanı (hepsi adres ya da Blob); model: baytlar. */
    constructor({ adres, izleyici, vision, yukleyici, wasm, model, isci }) { this.kur_ = { is: 'kur', izleyici, vision, yukleyici, wasm, model }; this.adres = adres; this.n = isci; this.l = []; this.serit = 0; this.arayan = false; this.bozuk = false; }
    _koptu(e) { if (this.bozuk) return; this.bozuk = true; const l = this.l; this.l = []; for (const w of l) w.kapat(e); }
    async _dene(soz) { try { return await soz; } catch (e) { this._koptu(e); throw e; } }
    async kur() {
      this.l = Array.from({ length: this.n }, () => new Isci(this.adres, (e) => this._koptu(e)));
      await this._dene(Promise.all(this.l.map((w) => w.iste(this.kur_, [], KURULUM)))); return this;
    }
    /** İlk n kişi için birer izleyici hazır olsun (fazlası kalır, sonraki grupta kullanılır). */
    async seritler(n) {
      const l = this.l, is = []; for (let i = this.serit; i < n; i++) is.push(l[i % l.length].iste({ is: 'ekle', ad: i, poz: 1 }, [], KURULUM));
      this.serit = Math.max(this.serit, n); if (is.length) await this._dene(Promise.all(is));
    }
    /** Her işçide bir arayıcı: karedeki herkesi bulur. */
    async arayicilar() { if (this.arayan) return; this.arayan = true; await this._dene(Promise.all(this.l.map((w) => w.iste({ is: 'ekle', ad: 'ara', poz: 4 }, [], KURULUM)))); }
    async _kare(w, ad, resim, bak = 1) { w.yuk++; try { return coz(await this._dene(w.iste({ is: 'kare', ad, resim, bak }, [resim]))); } finally { w.yuk--; } }
    /** resim: ImageBitmap (işçiye devredilir); bak: aynı kareye en çok kaç kez bakılsın (izleyici.js). Döner: i. kişinin noktaları ya da null. */
    async izle(i, resim, bak) { return (await this._kare(this.l[i % this.l.length], i, resim, bak))[0] || null; }
    /** resimler: her biri ImageBitmap veren işlevler. Boşta kalan işçi sıradakini alır. Döner: her resimdeki kişiler. */
    async ara(resimler) {
      const r = new Array(resimler.length); let k = 0;
      await Promise.all(this.l.map(async (w) => { while (k < resimler.length && !this.bozuk) { const j = k++; r[j] = await this._kare(w, 'ara', resimler[j]()); } })); if (this.bozuk) throw new Error('havuz kapandı'); return r;
    }
    /** Tek arama, işi en az olan işçide. */
    async araBir(resim) { const w = this.l.reduce((a, b) => (b.yuk < a.yuk ? b : a)); return this._kare(w, 'ara', resim); }
    kapat() { this._koptu(new Error('havuz kapatıldı')); }
  }

  kok.SayimHavuz = { Havuz, coz };
})(self);
