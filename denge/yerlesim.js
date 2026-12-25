/*
 * Grup yerleşimi. Kişiler görüntüde nerede durursa dursun bulunur, sayılacaklar seçilir, sıralanır ve her birine
 * kendi bölgesi ayrılır; bölgeyi ayrı bir model izler.
 *
 * Saf mantık: DOM yok, ağ yok, saat yok. Tarayıcıda window.SayimYerlesim, Node'da module.exports (testler: testler/yerlesim.cjs).
 *
 * Neden karo karo: poz modeli görüntüyü 224 piksele indirip arar; geniş karede kişi başına birkaç piksel kalır ve kalabalığın çoğu gözden kaçar.
 * Görüntü üst üste binen kare karolara bölünür, her karoda ayrı aranır. Karo boyu kişilerin görüntüdeki boyundan seçilir. Denemede (gerçek kişilerin
 * videolarından kurulmuş, dağınık duran 20 kişilik sahne) tam karede 1, karolarla 19 kişi bulundu; kalan kişi başı görünmeden ayakta duruyordu.
 *
 * Akış: karolar() → her karoda arama → isle(bulunanlar, t) → karar(t). Kararda herkes yerini almışsa bolge() ile bölgeler ayrılır.
 */
(function (kok, fabrika) {
  const api = fabrika(typeof module === 'object' && module.exports ? require('./cekirdek.js') : kok.SayimCekirdek);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else kok.SayimYerlesim = api;
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const ESIK = Object.freeze({
    olcekler: Object.freeze([1, 0.66, 0.44, 0.3, 0.2]), // karo kenarı / görüntünün kısa kenarı
    govdeKaro: 4.8,        // karo kenarı / gövde boyu: uzanan ya da asılı kişi kenar payıyla sığar
    esle: 1.3,             // iki arama arasında aynı kişi sayılma uzaklığı (gövde boyu)
    kipir: 0.6,            // ortalama yerinden bu kadar oynayan kişi daha yerleşmemiştir (gövde boyu). Aynı kişi her karoda biraz başka ölçülür; ince denetimi yer ayrıldıktan sonra sayaçlar yapar
    yerlesme: 0.8,         // yerinde sayılmak için kıpırdamadan geçen süre (sn)
    kacir: 4, kacirVideo: 8, // yerine bakılıp üst üste bu kadar kez bulunamayan kişi unutulur (videoda hareketin ortasında yakalanan kişi daha sık kaçar)
    beden: 0.25, bedenPay: 0.75, // eklemlerinin en az %75'i başka bir pozun iskeletine (gövde boyunun dörtte birinden) yakın olan poz aynı bedendir
    birlikte: 3,           // üst üste duran iki iz bu kadar kez aynı aramada ayrı ayrı görülürse iki ayrı kişidir (mekikte ayak tutan yardımcı)
    boyAz: 0.4, boyCok: 2.5, // ortancaya göre kabul edilen boy (uzaktaki seyirci, iki kişiyi bir sanan poz elenir)
    boyUzak: 0.2, uzakUyan: 4, // hareketin duruşunda bu kadar kez görülen kişi seyirci değildir: çok uzaktaysa da kabul edilir
    uyanPay: 0.18,         // videoda: duruşu harekete ilk uyduğu andan sonraki bakışların en az bu kadarında da uymalı
    otoBekle: 2.5, tekBekle: 1.2, eksikBekle: 6, otoVideo: 5, eksikVideo: 12, // kişi sayısı bilinmiyorsa hazır olanların kümesi bu kadar değişmeden kalmalı (sn): herkes hazırsa, karede tek kişi varsa, hazır olmayan (oturan, yardımcı, hakem) varsa; videoda sonradan başlayan kişi için daha uzun bakılır
    satir: 0.9,            // iki sıra arasındaki düşey boşluk (gövde boyu)
    secenek: Object.freeze([1, 1.4, 1.8, 0.75]), uyum: 0.3, // bölge seçenekleri (payların katı); bölgede bulunan poz kişiyi bundan az tutuyorsa öteki seçenekler denenir
    kurtarSn: 2, kurtarYer: Object.freeze({ sinav: 0.9, mekik: 0.6, barfiks: 1.3 }), // bir an görünmeyen kişi en çok bu kadar süre yakından aranır (sn); kalçasının bu arada en çok kayması (gövde boyu)
    genis: 0.25, kenar: 0.015, kenarKare: 6, kenarKez: 4, kurulmaz: 4, kurulmazKez: 2, // bölge denetimi: bkz. BolgeDenetimi
  });
  /** Hareketin başlangıç konumundan sonra kapladığı yer (gövde boyu): [yan, üst, alt]. Mekikte doğrulur, barfikste bara çıkar. */
  const PAY = Object.freeze({ sinav: [0.55, 0.45, 0.45], mekik: [0.5, 1.5, 0.35], barfiks: [0.5, 0.95, 0.35] });
  /** Gövdenin ortasından her yöne en az ayrılan yer (gövde boyu): karşıdan bakışta kollar ve bacaklar az görünür, ölçülen kutu kişiden küçük kalabilir. */
  const EN_AZ = Object.freeze({ sinav: [1.5, 1.1, 1.1], mekik: [1.5, 1.5, 0.9], barfiks: [1.0, 1.9, 1.7] });
  /** Bacakların uzunluğu / omuz–kalça uzaklığı. Bacaklar seçilmese de kişinin yeri gövdesinin doğrultusunda bu kadar uzar. */
  const BACAK = Object.freeze({ sinav: 1.7, mekik: 1.2, barfiks: 1.7 });
  const GOVDE = [11, 12, 23, 24], HEPSI = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const ortanca = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
  const gz = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? (p.visibility ?? 1) : 0);

  /** Aramaların sırası: önce bütün görüntü üç ayrı karo boyuyla, sonra arada bir; aradaki turlarda yalnız bilinen kişilerin çevresi (odak): hızlıdır. */
  const SIRA = ['iyi', 'ince', 'orta', 'odak', 'odak', 'kaba', 'odak', 'odak', 'iyi', 'odak', 'odak', 'ince', 'odak', 'odak', 'orta', 'odak', 'odak'], KAT = Object.freeze({ iyi: 1, orta: 0.8, ince: 0.62, kaba: 1.6 });
  /** Kare karolar. en: görüntü en/boy oranı, s: karo kenarının kısa kenara oranı (birden büyükse karo kısa kenarı kaplar, uzun kenar boyunca uzar: görüntüyü boydan boya kaplayan yatan kişi kesilmez). Komşu karolar üçte birden çok üst üste biner. Döner: [{ x, y, w, h }] (0..1). */
  function karolar(en, s) {
    const a = s * Math.min(en, 1), dizi = (uz) => { if (a >= uz - 1e-6) return [[0, uz]]; const n = Math.ceil((uz - a) / (a * 0.62) - 1e-6) + 1; return Array.from({ length: n }, (_, i) => [(uz - a) * i / (n - 1), a]); };
    const X = dizi(en), Y = dizi(1), l = []; for (const [y, h] of Y) for (const [x, w] of X) l.push({ x: x / en, y, w: w / en, h }); return l;
  }
  /** Verilen noktaların kapladığı yer [x0, y0, x1, y1]; görünmeyenler sayılmaz. */
  function kutu(lm, noktalar = HEPSI) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of noktalar) { const p = lm[i]; if (gz(p) < 0.3) continue; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    return x1 > x0 ? [x0, y0, x1, y1] : null;
  }
  /** Son ölçülerin ortak kapladığı yer; dörtten çok ölçü varsa her kenarda en uçtaki atılır (tek bozuk ölçü bölgeyi büyütmesin). */
  const alan = (l) => [0, 1, 2, 3].map((i) => { const s = l.map((k) => k[i]).sort((a, b) => (i < 2 ? a - b : b - a)); return s[l.length > 4 ? 1 : 0]; });
  /** Karonun kenarında kesilen kişi (görüntünün kendi kenarı değil) komşu karoda bütün görünür: o ölçü yeğlenir. */
  function kesik(k, r) { const p = 0.02; return (r.x > 0.001 && k[0] < r.x + r.w * p) || (r.x + r.w < 0.999 && k[2] > r.x + r.w * (1 - p)) || (r.y > 0.001 && k[1] < r.y + r.h * p) || (r.y + r.h < 0.999 && k[3] > r.y + r.h * (1 - p)); }

  /** İki kutunun kesişimi / küçüğün alanı. */
  const ust = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]), al = (k) => (k[2] - k[0]) * (k[3] - k[1]); return w > 0 && h > 0 ? w * h / Math.min(al(a), al(b)) : 0; };

  /**
   * Mekikte ayak tutan yardımcı da öne eğik durur. Yandan bakışta: yatan kişinin gövdesi dizlerinin ters yanına uzanır, yardımcı dizlerine doğru eğilir.
   * Karşıdan bakışta: yatan kişinin omuzları kalçasıyla neredeyse aynı yükseklikte görünür, eğilen kişininki belirgin yukarıdadır.
   */
  const oneEgik = (G, en) => { if (G.yon > 0.6 && Math.abs(G.dik) > 0.5) return true; if (!G.diz) return false; const a = (G.om.x - G.ka.x) * en / G.boy, b = (G.diz.x - G.ka.x) * en / G.boy; return a * b > 0 && Math.min(Math.abs(a), Math.abs(b)) > 0.15; };
  const KEMIK = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [0, 11], [0, 12]];
  /** a'nın görünen eklemlerinin ne kadarı b'nin iskeletine r'den yakın (0..1)? */
  function ustunde(a, b, en, r) {
    const J = HEPSI.filter((i) => gz(a[i]) >= 0.3), L = KEMIK.filter(([i, j]) => gz(b[i]) >= 0.3 && gz(b[j]) >= 0.3); if (!J.length || !L.length) return 0;
    const uzak = (p, u, v) => { const dx = (v.x - u.x) * en, dy = v.y - u.y, px = (p.x - u.x) * en, py = p.y - u.y, k = dx || dy ? Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy))) : 0; return Math.hypot(px - k * dx, py - k * dy); };
    return J.filter((i) => L.some(([m, n]) => uzak(a[i], b[m], b[n]) < r)).length / J.length;
  }

  class Yerlesim {
    /** sayi: beklenen kişi (testte gruptakiler) ya da null (kendisi bulur). enCok: aynı anda sayılabilecek kişi. hareketli: videoda kişiler harekete başlamış olabilir, durmaları beklenmez. */
    constructor(tur, { en = 16 / 9, sayi = null, enCok = 20, hareketli = false } = {}) {
      this.tur = tur; this.en = en; this.hareketli = hareketli; this.sayi = sayi; this.enCok = enCok; this.izler = []; this.no = 0; this._id = 0; this._secici = new C.KisiSec(tur, { en }); this._kume = ''; this._kumeT = null; this._tamNo = null; this._bos = 0; this._sira = 0; this._yeter = 0; this._kuyruk = []; this._kuyrukBoy = false;
    }
    /**
     * Sıradaki aramanın karoları. Kimse bilinmiyorsa kabadan inceye bütün görüntü; bulununca karo boyu onların boyundan (bkz. SIRA). Beklenen herkes yerini aldıysa yalnız odak;
     * beklenen kadar kişi biliniyor ama daha hazır değillerse her dört turun üçü odak (bilinenlerin arasında yanlış biri olabilir, dördüncüde bütün görüntü).
     * butce: bu turda en çok kaç karo aransın (yavaş telefonda ince tarama saniyeler sürer, o sırada görüntüye giren görülmez). Sığmayan tarama turlara bölünür: her turda önce bilinen
     * kişilerin çevresine (kimse yoksa kaba karolara) bakılır, kalan pay taramanın sıradaki dilimine gider.
     */
    karolar(butce = Infinity) {
      const O = ESIK.olcekler, birim = Math.min(this.en, 1), l = this.izler.filter((z) => (z.gor > 1 || z.kacir < 2) && !z.elle), boy = ortanca(l.map((z) => z.boy)), kaba = () => [O[0], O[1]].flatMap((s) => karolar(this.en, s));
      const tamam = !!boy && this.sayi != null && l.filter((z) => this.hazirMi(z)).length >= this.sayi; if (tamam || !!boy !== this._kuyrukBoy) this._kuyruk = []; this._kuyrukBoy = !!boy;
      if (!this._kuyruk.length) {
        const ne = tamam || (boy && this.sayi != null && l.length >= this.sayi && ++this._yeter % 4) ? 'odak' : boy ? SIRA[this._sira++ % SIRA.length] : ''; if (boy) this._bos = 0; else { this._sira = 0; if (this.no) this._bos++; } // _bos: kimse yokken başlanan taramalar
        const tur = ne === 'odak' ? this._odak(l) : ne ? karolar(this.en, Math.max(O[O.length - 1], Math.min(Math.max(this.en, 1 / this.en), ESIK.govdeKaro * boy / birim * KAT[ne]))) : this.no === 0 ? kaba() : karolar(this.en, O[1 + this._bos % (O.length - 1)]);
        if (tur.length <= butce || ne === 'odak') return (this._karo = tur); this._kuyruk = tur;
      }
      const once = boy ? this._odak(l) : kaba(); return (this._karo = [...once, ...this._kuyruk.splice(0, Math.max(6, butce - once.length))]);
    }
    /** Son aramada bu kişinin yerine, onu gösterecek boyda bir karoyla bakıldı mı? Bakılmadıysa görülmemesi bir şey anlatmaz. */
    _bakildi(z) {
      const e = this.en, p = 0.1 * z.boy, [a, b, c, d] = z.kutu; return !this._karo || this._karo.some((r) => Math.max(r.w * e, r.h) / z.boy > 2.2 && Math.max(r.w * e, r.h) / z.boy < 9 && (r.x < 0.001 || a * e - p > r.x * e) && (r.x + r.w > 0.999 || c * e + p < (r.x + r.w) * e) && (r.y < 0.001 || b - p > r.y) && (r.y + r.h > 0.999 || d + p < r.y + r.h));
    }
    /**
     * Model bir kişinin üstünde ikinci, çoğu kez küçük ve baş aşağı bir poz bulabilir (mekikte bacakların üstünde): eklemleri ötekinin iskeletine oturan iki pozdan
     * biri kalır. Birbirinden ayrı iki sağlam pozu örten dev poz ise iki kişiyi bir sanmıştır, o elenir.
     */
    _ayikla(l) {
      const ters = (p) => p.dik < -0.3 && p.yon < 0.7, puan = (p) => p.boy * (ters(p) ? 0.5 : 1) * (p.kalite < 0.3 ? 0.5 : 1), at = new Set(), es = [];
      for (const b of l) for (const k of l) if (k !== b && (k.boy < b.boy || (k.boy === b.boy && l.indexOf(k) > l.indexOf(b))) && ust(k.kutu, b.kutu) > 0.2 && ustunde(k.lm, b.lm, this.en, ESIK.beden * b.boy) >= ESIK.bedenPay) es.push([k, b]);
      for (const b of l) { const s = es.filter(([k, q]) => q === b && b.boy > 1.5 * k.boy && k.kalite >= 0.6 && !ters(k)).map(([k]) => k); if (s.some((k, i) => s.some((q, j) => j > i && ust(k.kutu, q.kutu) < 0.2))) at.add(b); }
      for (const [k, b] of es) if (!at.has(k) && !at.has(b)) at.add(puan(k) > puan(b) ? b : k); return l.filter((p) => !at.has(p));
    }
    /** Bilinen herkesi içine alan karolar: kişi, kendisine ortalanmış ya da onu bütünüyle içeren, boyuna uygun bir karoda aranır (karoda en çok üç kişi). */
    _odak(l) {
      const K = [], e = this.en; for (const z of [...l].sort((a, b) => a.x - b.x)) {
        const pay = 0.4 * z.boy, v = K.find((k) => k.n < 3 && k.a / z.boy > 3.2 && k.a / z.boy < 7 && z.kutu[0] * e - pay > k.x && z.kutu[2] * e + pay < k.x + k.w && z.kutu[1] - pay > k.y && z.kutu[3] + pay < k.y + k.h); if (v) { v.n++; continue; }
        const a = ESIK.govdeKaro * z.boy, w = Math.min(a, e), h = Math.min(a, 1), ox = (z.kutu[0] + z.kutu[2]) / 2 * e, oy = (z.kutu[1] + z.kutu[3]) / 2; K.push({ a, w, h, n: 1, x: Math.max(0, Math.min(e - w, ox - w / 2)), y: Math.max(0, Math.min(1 - h, oy - h / 2)) });
      }
      return K.map((k) => ({ x: k.x / e, y: k.y, w: k.w / e, h: k.h }));
    }
    /** Bir pozun ölçüsü: kişi (bkz. C.KisiSec.kisi), kapladığı yer (bacakları seçilmese de gövdesinin doğrultusunda uzar), yönü, kalitesi. Kişi değilse null. */
    _olc(lm, karo = null) {
      const k = this._secici.kisi(lm), b = k && kutu(lm); if (!b) return null; const kes = karo && kesik(b, karo) ? 0.4 : 0;
      const G = C.govdeOlcu(lm, this.en); if (this.tur === 'mekik' && oneEgik(G, this.en)) k.uygun = false;
      const u = this.tur === 'mekik' && !k.uygun ? 0 : BACAK[this.tur], ax = Math.max(0, Math.min(1, G.ka.x + (G.ka.x - G.om.x) * u)), ay = Math.max(0, Math.min(1, G.ka.y + (G.ka.y - G.om.y) * u)); b[0] = Math.min(b[0], ax); b[1] = Math.min(b[1], ay); b[2] = Math.max(b[2], ax); b[3] = Math.max(b[3], ay);
      return { ...k, kutu: b, dik: G.dik, yon: G.yon, bas: (G.om.x - G.ka.x) * this.en / G.boy, kalite: HEPSI.reduce((s, i) => s + gz(lm[i]), 0) / HEPSI.length - kes };
    }
    /** Bir aramanın bütün karolarında bulunanlar: [{ karo, lm }] (noktalar bütün görüntüye göre). t: sn. */
    isle(bulunan, t) {
      const P = bulunan.map(({ karo, lm }) => this._olc(lm, karo)).filter(Boolean);
      P.sort((a, b) => b.kalite - a.kalite); let tek = []; for (const p of P) if (!tek.some((q) => C.KisiSec.ayni(p, q))) tek.push(p); tek = this._ayikla(tek);
      const cift = []; for (const z of this.izler) for (const p of tek) { const d = Math.hypot(z.x - p.x, z.y - p.y) / Math.max(z.boy, p.boy); if (d <= ESIK.esle) cift.push([d, z, p]); }
      cift.sort((a, b) => a[0] - b[0]); const alindi = new Set(), gorulen = new Set();
      for (const [, z, p] of cift) {
        if (gorulen.has(z) || alindi.has(p)) continue; gorulen.add(z); alindi.add(p); const b2 = Math.max(z.boy, p.boy), oynadi = Math.hypot(z.ox - p.x, z.oy2 - p.y) / b2 > ESIK.kipir, w = oynadi ? 1 : 0.4;
        Object.assign(z, p, { boy: z.boy + (p.boy - z.boy) * 0.5, t, kacir: 0, gor: z.gor + 1, uyan: z.uyan + p.uygun, sonra: z.sonra + (p.uygun || z.sonra > 0), son: [...z.son.slice(-2), p.uygun], ox: z.ox + (p.x - z.ox) * w, oy2: z.oy2 + (p.y - z.oy2) * w, kutular: [...z.kutular.slice(-11), p.kutu] }); if (oynadi || z.durgunT == null) z.durgunT = t;
      }
      for (const p of tek) if (!alindi.has(p)) this.izler.push({ ...p, id: ++this._id, t, kacir: 0, gor: 1, uyan: +p.uygun, sonra: +p.uygun, son: [p.uygun], ox: p.x, oy2: p.y, kutular: [p.kutu], durgunT: t, oy: new Map(), yan: new Map(), yonler: [0, 0] });
      for (const z of this.izler) if (z.t === t && !z.elle && Math.abs(z.bas) > 0.5) z.yonler[z.bas > 0 ? 1 : 0]++;
      for (const z of this.izler) if (z.t === t) z.elle = false; else if (!z.elle && this._bakildi(z)) z.kacir++;
      this._birles(t);
      this.izler = this.izler.filter((z) => z.elle || (z.kacir < (this.hareketli ? ESIK.kacirVideo : ESIK.kacir) && (z.gor > 1 || z.kacir < 3))); this.no++; this._t = t;
    }
    /** Aynı kişi farklı boydaki karolarda başka yerde ölçülmüş olabilir: üst üste duran ama aynı aramada birlikte (neredeyse) hiç görülmemiş iki iz tek kişidir; bu aramada görülen kalır. */
    _birles(t) {
      const g = this.izler.filter((z) => z.t === t && !z.elle); for (const z of g) for (const q of g) if (q !== z && ust(z.kutu, q.kutu) > 0.3) z.yan.set(q.id, (z.yan.get(q.id) || 0) + 1);
      for (const z of this.izler.filter((q) => q.t !== t && !q.elle)) {
        const q = g.find((k) => !this._ayri(k, z) && ust(k.kutu, z.kutu) > 0.5 && Math.hypot(k.x - z.x, k.y - z.y) < Math.max(k.boy, z.boy)); if (!q) continue; // daha uzaktaki, ayağını tutan yardımcı olabilir
        q.gor += z.gor; q.uyan += z.uyan; q.sonra += z.sonra; q.yonler = q.yonler.map((v, i) => v + z.yonler[i]); q.kutular = [...z.kutular, ...q.kutular].slice(-12); q.haric ||= z.haric; for (const [no, o] of z.oy) { const v = q.oy.get(no) || { puan: 0, kez: 0 }; v.puan += o.puan; v.kez += o.kez; q.oy.set(no, v); } this.izler = this.izler.filter((k) => k !== z);
      }
    }
    /** İkisi birkaç kez aynı aramada ayrı ayrı görüldü mü (öyleyse üst üste dursalar da iki kişidirler)? */
    _ayri(z, q) { return (z.yan.get(q.id) || 0) >= ESIK.birlikte; }
    /**
     * Karedeki kişiler: en az iki aramada görülmüş, boyu ötekilerinkine yakın olanlar. Model bir kişinin üstünde ara sıra ikinci bir poz bulur: sık görülen birinin üstünde
     * duran, az görülmüş iz kişi sayılmaz; yarı boyundaysa birlikte görülmüş olmaları da onu kurtarmaz (yardımcı ya da arkadaki kişi bu kadar küçük ve bu kadar seyrek görünmez).
     */
    kisiler() {
      const govde = (z) => (z.lm && kutu(z.lm, GOVDE)) || z.kutu, golge = (z) => !z.elle && this.izler.some((q) => { if (q === z || q.elle || q.gor < Math.max(5, z.gor * 2)) return false; const u = Math.max(ust(q.kutu, z.kutu), ust(govde(q), govde(z)) + 0.1); return z.boy < 0.55 * q.boy ? u > 0.2 : !this._ayri(z, q) && u > 0.5; });
      const l = this.izler.filter((z) => z.gor > 1 && !golge(z)), b = ortanca(l.map((z) => z.boy)); return l.filter((z) => z.elle || (z.boy >= b * (z.uyan >= ESIK.uzakUyan ? ESIK.boyUzak : ESIK.boyAz) && z.boy <= b * ESIK.boyCok));
    }
    /** Yerini almış: en az üç kez görülmüş (gölge pozlar bir iki kez görünür), son üç ölçünün en az ikisinde duruşu harekete uyuyor ve yer değiştirmiyor. Videoda (hareket sürüyor olabilir) duruşu ara ara uymalı; ayak tutan yardımcı bütün videoda bir iki kez öyle görünür. */
    hazirMi(z) { return z.elle || (z.gor > 2 && (this.hareketli ? z.uyan >= 2 && z.uyan >= ESIK.uyanPay * z.sonra : z.son.filter(Boolean).length >= 2 && z.t - z.durgunT >= ESIK.yerlesme)); }
    /** Hakem görüntüde bir yere dokundu (0..1). Kişinin üstündeyse onu sayımdan çıkarır ya da geri alır; boş yerdeyse aramanın bulamadığı kişiyi elle ekler. */
    dokun(x, y) {
      const K = this.kisiler(), e = this.en, u = (z) => Math.hypot(z.x - x * e, z.y - y) / z.boy, z = K.filter((q) => u(q) < 1.1 || (x >= q.kutu[0] && x <= q.kutu[2] && y >= q.kutu[1] && y <= q.kutu[3])).sort((a, b) => u(a) - u(b))[0];
      if (z && z.elle) { this.izler = this.izler.filter((q) => q !== z); return 'silindi'; }
      if (z) { z.haric = !z.haric; return z.haric ? 'cikti' : 'girdi'; }
      const boy = ortanca(K.map((q) => q.boy)) || 0.14 * Math.min(e, 1), a = this.tur === 'barfiks' ? 0.8 : 1.4, b = this.tur === 'barfiks' ? 1.6 : 0.9;
      this.izler.push({ id: ++this._id, elle: true, x: x * e, y, boy, kutu: [Math.max(0, x - a * boy / e), Math.max(0, y - b * boy), Math.min(1, x + a * boy / e), Math.min(1, y + b * boy)], lm: null, uygun: true, uyan: 2, sonra: 2, son: [true, true], ox: x * e, oy2: y, kutular: [], dik: 0, yon: 0, kalite: 0, t: this._t ?? 0, kacir: 0, gor: 2, durgunT: -Infinity, oy: new Map(), yan: new Map(), yonler: [0, 0] }); return 'eklendi';
    }
    /**
     * Döner: { kisiler: [{ z, hazir }], hazir: yerini alan sayısı, secili: sayılacaklar (soldan sağa, yukarıdan aşağıya) ya da null, fazla: sığmayan kişi sayısı }.
     * Sayı biliniyorsa o kadar kişi yerini alınca; bilinmiyorsa yerini alanların kümesi bir süre değişmeyince karar verilir. zorla: hakem "Başla" dedi: yerini alanlar,
     * eksik kalırsa duruşu uyanlar, o da yetmezse görünenler (barın altında bekleyen kişi) alınır.
     */
    karar(t, { ayna = false, zorla = false } = {}) {
      const K = this.kisiler().filter((z) => !z.haric).map((z) => ({ z, hazir: this.hazirMi(z) })), enCok = this.sayi ?? this.enCok, buyuk = (a, b) => b.boy * b.gor ** 0.25 - a.boy * a.gor ** 0.25; let h = K.filter((k) => k.hazir).map((k) => k.z), tamam = false;
      if (zorla) for (const uyar of [(z) => z.uygun, () => true]) if (this.sayi != null ? h.length < this.sayi : !h.length) h = [...h, ...K.map((k) => k.z).filter((z) => !h.includes(z) && uyar(z)).sort(buyuk).slice(0, enCok - h.length)];
      const fazla = Math.max(0, h.length - enCok); if (fazla) h = h.sort((a, b) => !!b.elle - !!a.elle || buyuk(a, b)).slice(0, enCok);
      if (this.sayi != null) { const tam = h.length === this.sayi; if (!tam) this._tamNo = null; else this._tamNo ??= this.no; tamam = tam && this.no > this._tamNo; } // herkes hazırken bir kez daha bakılır: bölge kişinin bütün vücudundan çıksın
      else {
        const kume = h.map((z) => z.id).sort((a, b) => a - b).join(); if (kume !== this._kume) { this._kume = kume; this._kumeT = t; }
        tamam = h.length > 0 && !this._kuyruk.length && t - this._kumeT >= (K.length > h.length ? (this.hareketli ? ESIK.eksikVideo : ESIK.eksikBekle) : K.length === 1 ? ESIK.tekBekle : this.hareketli ? ESIK.otoVideo : ESIK.otoBekle);
      }
      return { kisiler: K, hazir: h.length, fazla, secili: h.length && (tamam || zorla) ? this.sirala(h, ayna) : null };
    }
    /** Ekrana göre yukarıdan aşağıya sıralar, her sırada soldan sağa. Çapraz bakılan tek sıra bölünmez: sıra ancak arada boşluk varsa ayrılır. */
    sirala(l, ayna = false) {
      const boy = ortanca(l.map((z) => z.boy)), y = [...l].sort((a, b) => a.y - b.y), S = []; for (const z of y) { const s = S[S.length - 1]; if (s && z.y - s[s.length - 1].y < ESIK.satir * boy) s.push(z); else S.push([z]); }
      return S.flatMap((s) => s.sort((a, b) => (ayna ? b.x - a.x : a.x - b.x)));
    }
    /** Kişiye ayrılan bölge: hareket boyunca kaplayacağı yer, yanındakilerin gövdesine girmeden. kat: payların katı (bkz. secenekler). */
    bolge(z, digerleri = [], kat = 1) {
      const e = this.en, [yan, ustP, alt] = PAY[this.tur].map((v) => v * kat), [ey, eu, ea] = EN_AZ[this.tur].map((v) => v * kat), k = z.kutular.length ? alan([...z.kutular, z.kutu]) : z.kutu, b = z.boy, otur = this.tur === 'mekik' && z.dik > 0.5 ? 1.2 : 0, asil = this.tur === 'barfiks' && !z.uygun ? 1.3 : 0; // doğrulmuş bekleyen kişi yatınca yana uzanır; barın altında bekleyen, asılınca yükselir
      let x0 = k[0] - (yan + otur) * b / e, x1 = k[2] + (yan + otur) * b / e, y0 = k[1] - (ustP + asil) * b, y1 = k[3] + alt * b;
      if (!z.elle) { x0 = Math.min(x0, (z.x - ey * b) / e); x1 = Math.max(x1, (z.x + ey * b) / e); y0 = Math.min(y0, z.y - eu * b); y1 = Math.max(y1, z.y + ea * b); }
      for (const q of digerleri) {
        if (q === z || !q.lm) continue; const g = kutu(q.lm, GOVDE); if (!g) continue; const p = 0.12 * q.boy;
        const ara = [['sol', (k[0] - g[2]) * e], ['sag', (g[0] - k[2]) * e], ['ust', k[1] - g[3]], ['alt', g[1] - k[3]]].sort((m, n) => n[1] - m[1])[0]; if (ara[1] <= 0) continue; // iç içe duruyorlar: bölge kesilmez, öteki örtülür
        if (ara[0] === 'sol') x0 = Math.max(x0, Math.min(k[0], g[2] + p / e)); else if (ara[0] === 'sag') x1 = Math.min(x1, Math.max(k[2], g[0] - p / e)); else if (ara[0] === 'ust') y0 = Math.max(y0, Math.min(k[1], g[3] + p)); else y1 = Math.min(y1, Math.max(k[3], g[1] - p));
      }
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); return { x: x0, y: y0, w: Math.min(1, x1) - x0, h: Math.min(1, y1) - y0 };
    }

    /** Bölge seçenekleri: ayrılan bölge, sonra daha genişleri ve bir darı. Komşular yüzünden aynı çıkanlar bir kez yazılır. */
    secenekler(z) {
      const K = this.kisiler(), l = []; for (const kat of ESIK.secenek) { const b = this.bolge(z, K, kat); if (!l.some((q) => ['x', 'y', 'w', 'h'].every((a) => Math.abs(q[a] - b[a]) < 0.004))) l.push(b); } return l;
    }
    /**
     * Bölgeye kırpılmış karede bulunan pozlar (bütün görüntüye göre) yerleşimde ölçülen kişiyi ne kadar tutuyor: 1'e yakın iyi, sıfırın altı başka bir şey. Model dar bölgede
     * gövdenin bir parçasını bütün kişi sanabilir; ilk poz, sayımda izlenecek olandır.
     */
    uyum(z, pozlar) {
      let en = -Infinity; pozlar.forEach((lm, i) => { const k = this._olc(lm); if (k) en = Math.max(en, k.kalite - 1.5 * Math.abs(Math.log(k.boy / z.boy)) - 0.5 * Math.hypot(k.x - z.x, k.y - z.y) / z.boy - (i ? 0.15 : 0)); }); return en;
    }
    /**
     * Bölgede bulunan ölçü karolardakinden daha iyidir: kişi olduğundan küçük ölçüldüyse (bacakları karonun dışında kalmıştı) boyu ve kapladığı yer büyütülür.
     * Döner: bölgesi b'den belirgin büyüdü mü (öyleyse yeniden sınanmalı).
     */
    tazele(z, lm, b) {
      const k = this._olc(lm); if (!k || k.boy < 1.05 * z.boy || k.boy > 1.7 * z.boy) return false; const u = [Math.min(z.kutu[0], k.kutu[0]), Math.min(z.kutu[1], k.kutu[1]), Math.max(z.kutu[2], k.kutu[2]), Math.max(z.kutu[3], k.kutu[3])];
      Object.assign(z, { boy: k.boy, x: k.x, y: k.y, kutu: u, kutular: [...z.kutular.slice(-11), u] }); const y = this.bolge(z, this.kisiler()), p = 0.04; return y.x < b.x - p * b.w || y.y < b.y - p * b.h || y.x + y.w > b.x + b.w * (1 + p) || y.y + y.h > b.y + b.h * (1 + p);
    }

    /** z'nin bölgesinde duran ama sayılmayacak kişilerin son noktaları (ayak tutan yardımcı, hakem, hakemin çıkardığı kişi). Sayılacak birinin üstünde duran belirsiz ölçü alınmaz. */
    yandakiler(z, sayilan, b) {
      return this.izler.filter((q) => q !== z && !sayilan.includes(q) && !q.elle && q.lm && q.gor > 2 && q.kacir < 3 && sayilan.every((s) => Math.hypot(s.x - q.x, s.y - q.y) > Math.max(s.boy, q.boy) || this._ayri(s, q)))
        .filter((q) => { const g = kutu(q.lm, GOVDE); return g && g[0] < b.x + b.w && g[2] > b.x && g[1] < b.y + b.h && g[3] > b.y; }).map((q) => q.lm);
    }

    /** Yatan kişinin başı hangi yanda: bakışların en az dörtte üçü aynıysa -1 (sol) ya da 1 (sağ), değilse 0. */
    basYonu(z) { const [a, b] = z.yonler, n = a + b; return n >= 3 && Math.max(a, b) >= 0.75 * n ? (b > a ? 1 : -1) : 0; }

    // ── Yelek numarası ──
    /** Numarası okunabilecek duruşta mı: ayakta, yüzü ya da sırtı kameraya dönük. */
    okunur(z) { return z.kacir === 0 && z.dik > 0.75 && z.yon > 0.55; }
    oyVer(id, no, guven) { const z = this.izler.find((q) => q.id === id); if (!z) return; const o = z.oy.get(no) || { puan: 0, kez: 0 }; o.puan += guven; o.kez++; z.oy.set(no, o); }
    /** Kişinin yeleğinden okunan numara ya da null: en az iki (tek hanelide üç) kez okunmuş, ikinciden belirgin fazla. */
    static numara(z) { const s = [...z.oy].sort((a, b) => b[1].puan - a[1].puan); return s.length && s[0][1].kez >= (s[0][0] < 10 ? 3 : 2) && s[0][1].puan >= 1.6 * (s[1] ? s[1][1].puan : 0) ? s[0][0] : null; }
    /**
     * Sayılacak kişileri gruptaki yerlerine eşler. numaralar: gruptaki yelek numaraları, sırasıyla. Yeleği okunanlar kendi yerine, kalanlar sırayla kalan yerlere.
     * Döner: [{ z, okundu }] (numaralar sırasıyla; kişi bulunamadıysa z null).
     */
    static eslestir(secili, numaralar) {
      const yer = numaralar.map(() => null), kalan = [], oy = secili.map((z) => ({ z, no: Yerlesim.numara(z) }));
      for (const o of oy) { const i = o.no == null || oy.some((q) => q !== o && q.no === o.no) ? -1 : numaralar.indexOf(o.no); if (i >= 0) yer[i] = { z: o.z, okundu: true }; else kalan.push(o.z); }
      return yer.map((y) => y || { z: kalan.shift() || null, okundu: false });
    }
  }

  /**
   * Grupta kişinin bölgesi yerleşimde görünen eklemlerinden çıkar; bacakları ya da kolları o sırada seçilemediyse dar kalabilir. Sayım sürerken denetlenir: eklemi altı kare
   * üst üste bölgenin kenarına dayanan kişinin bölgesi o yana, hareketin duruşunda olduğu hâlde başlangıç konumunu dört saniye kuramayanınki her yana dörtte bir genişler (sınırlı sayıda; ayakta bekleyenin bölgesine dokunulmaz). Genişleyen bölgeye
   * yandaki bir kişi girecekse bölge olduğu gibi kalır: yeniden arayan model ona kayabilir (20 kişilik denemede kaydı).
   */
  class BolgeDenetimi {
    constructor(t, tur, en) { this.dayali = [0, 0, 0, 0]; this.kenar = 0; this.hep = 0; this.t = t; this._secici = new C.KisiSec(tur, { en }); }
    /** b: şimdiki bölge, lm: kişinin noktaları (bütün görüntüye göre) ya da null, kuruldu: sayaç başlangıç konumunu gördü mü, yandakiler: öteki kişilerin yerlerini ([x0, y0, x1, y1]) veren işlev (yalnız gerekince çağrılır). Döner: yeni bölge ya da null. */
    kare(b, lm, kuruldu, t, yandakiler = () => []) {
      const E = ESIK, k = lm && kutu(lm), pw = E.kenar * b.w, ph = E.kenar * b.h, dolu = [b.x < 0.001, b.y < 0.001, b.x + b.w > 0.999, b.y + b.h > 0.999]; const d = kuruldu || !lm ? null : this._secici.kisi(lm); if (kuruldu || (d && !d.uygun)) this.t = t;
      if (k) [k[0] < b.x + pw, k[1] < b.y + ph, k[2] > b.x + b.w - pw, k[3] > b.y + b.h - ph].forEach((v, j) => { this.dayali[j] = v && !dolu[j] ? this.dayali[j] + 1 : 0; });
      const yan = this.dayali.map((n) => n >= E.kenarKare && this.kenar < E.kenarKez), hep = t - this.t > E.kurulmaz && this.hep < E.kurulmazKez; if (!hep && !yan.some(Boolean)) return null;
      if (hep) this.hep++; else this.kenar++; this.dayali.fill(0); this.t = t; const g = (j, u) => (hep || yan[j] ? E.genis * u : 0);
      const x = Math.max(0, b.x - g(0, b.w)), y = Math.max(0, b.y - g(1, b.h)), w = Math.min(1, b.x + b.w + g(2, b.w)) - x, h = Math.min(1, b.y + b.h + g(3, b.h)) - y;
      return w * h > 1.02 * b.w * b.h && !yandakiler().some((q) => q && q[0] < x + w && q[2] > x && q[1] < y + h && q[3] > y) ? { x, y, w, h } : null;
    }
  }

  /**
   * Sayılırken kişi bir an bulunamazsa (mekiğin tepesinde, hızlı ya da uzaktaki kişide olur) tekrar yarıda kalır. İzleyen model bütün bölgeye bakar; son görülen yere yakından bakan
   * tek karelik arama kişiyi çoğu kez bulur. Kalçası son yerinden uzaktaki, boyu tutmayan ya da başka birine daha yakın olan poz alınmaz.
   */
  class Kurtarma {
    constructor(tur, en) { this.yer = ESIK.kurtarYer[tur]; this.en = en; this.son = []; }
    _uz(a, b) { return Math.hypot((a.x - b.x) * this.en, a.y - b.y); }
    /** serit: bu karede izlenenler (bütün görüntüye göre; bulunamayan null), t: sn. Döner: bulunamayanlardan en çok enCok kişinin bakılacak yeri [{ i, G, R, t }]; en uzun süredir görünmeyen önce. */
    kayip(serit, t, enCok = Infinity) {
      const l = [], en = this.en;
      serit.forEach((lm, i) => {
        if (lm) { this.son[i] = { lm, t }; return; } const s = this.son[i], G = s && t > s.t && t - s.t <= ESIK.kurtarSn ? C.govdeOlcu(s.lm, en) : null, k = G && kutu(s.lm); if (!k) return;
        const b = G.boy, x0 = Math.max(0, Math.min(k[0] - 0.3 * b / en, G.ka.x - 2 * b / en)), x1 = Math.min(1, Math.max(k[2] + 0.3 * b / en, G.ka.x + 2 * b / en)), y0 = Math.max(0, Math.min(k[1] - 0.3 * b, G.ka.y - 1.9 * b)), y1 = Math.min(1, Math.max(k[3] + 0.3 * b, G.ka.y + 0.8 * b));
        if (x1 > x0 && y1 > y0) l.push({ i, G, R: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, t: s.t });
      });
      return l.sort((a, b) => a.t - b.t).slice(0, enCok);
    }
    /** y: kayip() satırı; pozlar: o yerde bulunanlar (R'ye göre); baska: yanındaki, sayılmayan kişiler (bütün görüntüye göre); yonu: başı hangi yanda (-1 sol, 1 sağ, 0 bilinmiyor; bkz. Takip). Döner: kişinin noktaları ya da null. */
    sec(y, pozlar, t, baska = [], yonu = 0) {
      const en = this.en, l = [...this.son.filter((s, j) => s && j !== y.i && t - s.t < 1).map((s) => s.lm), ...baska].map((lm) => C.govdeOlcu(lm, en)).filter(Boolean); let iyi = null, u = this.yer * y.G.boy;
      for (const p of pozlar || []) { const lm = C.bolmedenCikar(p, y.R), G = C.govdeOlcu(lm, en), d = G ? this._uz(G.ka, y.G.ka) : Infinity; if (d < u && G.boy > 0.55 * y.G.boy && G.boy < 1.8 * y.G.boy && (G.om.x - G.ka.x) * en * yonu > -0.5 * G.boy && !l.some((q) => this._uz(q.ka, G.ka) < d)) { u = d; iyi = lm; } }
      if (iyi) this.son[y.i] = { lm: iyi, t }; return iyi;
    }
  }

  return { ESIK, PAY, karolar, kutu, kesik, Yerlesim, BolgeDenetimi, Kurtarma };
});
