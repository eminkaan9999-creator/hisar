/*
 * Grup testinin çekirdeği: numaralı kişiler, sıradaki grup, sonuçlar, gelişim, çizelge ve özet metni.
 *
 * Saf mantık: DOM yok, ağ yok, saat yok. Tarayıcıda window.SayimTest; Node'da module.exports (testler/test.cjs).
 * Baraj ve puan baraj.js'ten gelir (D = { B: SayimBaraj, ozel: kullanıcının değiştirdiği sınırlar }).
 *
 * Kişi ADSIZDIR: { id, no: yelek numarası, yas: yaş grubu (0..6) ya da null, cins: 'E' | 'K' }. Ad, doğum tarihi ve kimlik bilgisi hiçbir yerde sorulmaz, tutulmaz.
 * Test yalnız cihazda durur: { v, id, g, tarih, tur, branslar, kisiler, serit, sure, turSayi, sonuc, gec, teknik, onay?, bitti?, ozel? }.
 *   g: aynı grupla yapılan testlerin ortak anahtarı (önceki sonuçla karşılaştırma bununla yapılır). bitti: kapatıldığı an (ms). ozel: kapatıldığı andaki özel barajlar.
 *   onay: sayımı biten ama henüz onaylanmamış grup ({ a: branş, l: [{ id, k: kameranın sayısı, y: sayılmayan, h: döküm }] }); telefon uygulamayı kapatsa da test yeniden yapılmaz.
 */
(function (kok, fabrika) {
  if (typeof module === 'object' && module.exports) module.exports = fabrika(require('./baraj.js')); else kok.SayimTest = fabrika(kok.SayimBaraj);
})(typeof self !== 'undefined' ? self : this, function (B) {
  'use strict';

  const SURUM = 1, EN_COK = 200;
  /** Kamerayla ölçülen branşlar. tur: sayaç ya da koşu ekranındaki hareket. */
  const BRANSLAR = Object.freeze([
    Object.freeze({ anahtar: 'pushups', tur: 'sinav', ad: 'Şınav', kisa: 'Şınav', cumle: 'şınav', birim: 'tekrar', kosu: false, enCok: 200 }),
    Object.freeze({ anahtar: 'situps', tur: 'mekik', ad: 'Mekik', kisa: 'Mekik', cumle: 'mekik', birim: 'tekrar', kosu: false, enCok: 200 }),
    Object.freeze({ anahtar: 'pullups', tur: 'barfiks', ad: 'Barfiks', kisa: 'Barfiks', cumle: 'barfiks', birim: 'tekrar', kosu: false, enCok: 80 }),
    Object.freeze({ anahtar: 'run_seconds', tur: 'kosu', ad: '3000 m koşu', kisa: '3000 m', cumle: '3000 m koşu', birim: 'dk:sn', kosu: true, kesir: 0, enCok: 3600 }),
    Object.freeze({ anahtar: 'sprint_seconds', tur: 'kosu', ad: 'Sürat koşusu', kisa: 'Sürat', cumle: 'sürat koşusu', birim: 'sn', kosu: true, kesir: 1, enCok: 120 }),
  ]);
  const BRANS = Object.freeze(Object.fromEntries(BRANSLAR.map((b) => [b.anahtar, b])));
  const TURLER = Object.freeze(['FYDT', 'Aylık test', 'Antrenman']);

  const sureYaz = (sn, kesir = 0) => { const k = 10 ** kesir, v = Math.round(sn * k), dk = Math.floor(v / k / 60), kalan = (v - dk * 60 * k) / k; return `${dk}:${kesir ? kalan.toFixed(kesir).padStart(3 + kesir, '0').replace('.', ',') : String(Math.floor(kalan)).padStart(2, '0')}`; };
  /** Ekrandaki değer: tekrar sayısı, 3000 m "15:32", sürat "18,4". */
  const degerYaz = (anahtar, v) => (v == null || !Number.isFinite(Number(v)) ? '–' : anahtar === 'sprint_seconds' ? Number(v).toFixed(1).replace('.', ',') : BRANS[anahtar].kosu ? sureYaz(v) : String(v));
  /** Elle yazılan değer: "42" → 42, "15:32" ya da "15.32" → 932 sn, sürat "18,4" → 18.4. Geçersizse null. */
  function degerOku(anahtar, metin) {
    const m = String(metin ?? '').trim().replace(/\s/g, ''), b = BRANS[anahtar]; if (!m) return null;
    let v = null;
    if (!b.kosu) v = /^\d{1,3}$/.test(m) ? Number(m) : null;
    else if (anahtar === 'sprint_seconds') v = /^\d{1,3}([.,]\d{1,2})?$/.test(m) ? Math.round(Number(m.replace(',', '.')) * 10) / 10 : null;
    else { const e = /^(\d{1,2})[:.,](\d{2})$/.exec(m); v = e && Number(e[2]) < 60 ? Number(e[1]) * 60 + Number(e[2]) : null; }
    return v != null && v >= 0 && v <= b.enCok && !(b.kosu && v === 0) ? v : null;
  }


  /** Olası aralık dışı mı? "" = uygun. */
  function olasiDegil(a, d) { const [x, y] = B.ARALIK[a]; return d < x || d > y ? `Olası değil (${degerYaz(a, x)} ile ${degerYaz(a, y)} arasında olmalı)` : ''; }

  // ── Test ──
  /** kisiler: [{ yas, cins, no?, id? }], sırasıyla. Verilmeyen yelek numarası 1'den başlar. */
  function yeni({ id, g = null, tarih, tur = 'FYDT', branslar, kisiler, serit = 1, sure = 120, turSayi = 1 }) {
    return { v: SURUM, id: String(id), g: String(g || id), tarih, tur, branslar: BRANSLAR.map((b) => b.anahtar).filter((a) => branslar.includes(a)), serit, sure, turSayi,
      kisiler: kisiler.map((k, i) => ({ id: k.id ?? i + 1, no: k.no ?? i + 1, yas: k.yas ?? null, cins: k.cins === 'K' ? 'K' : 'E' })), sonuc: {}, gec: {}, teknik: {} };
  }
  const tam = (n, a, b) => Number.isInteger(n) && n >= a && n <= b, sayi = (n) => typeof n === 'number' && Number.isFinite(n);
  /** Cihazda saklanan ya da yedek dosyasından okunan metin → test; tanınmayan alanlar atılır, bozuksa null. */
  function ac(metin) {
    try {
      const x = typeof metin === 'string' ? JSON.parse(metin || 'null') : metin; if (!x || x.v !== SURUM || !/^\d{4}-\d{2}-\d{2}$/.test(x.tarih) || !Array.isArray(x.kisiler) || !Array.isArray(x.branslar)) return null;
      const no = new Set(), idler = new Set(), kisiler = [];
      for (const k of x.kisiler.slice(0, EN_COK)) if (k && tam(k.id, 1, 1e6) && tam(k.no, 1, 9999) && !no.has(k.no) && !idler.has(k.id)) { no.add(k.no); idler.add(k.id); kisiler.push({ id: k.id, no: k.no, yas: tam(k.yas, 0, B.YASLAR.length - 1) ? k.yas : null, cins: k.cins === 'K' ? 'K' : 'E' }); }
      const o = yeni({ id: String(x.id || '').slice(0, 40), g: String(x.g || x.id || '').slice(0, 40), tarih: x.tarih, tur: TURLER.includes(x.tur) ? x.tur : TURLER[0], branslar: x.branslar, kisiler,
        serit: Math.max(1, Math.min(20, Math.round(Number(x.serit)) || 1)), sure: x.sure === 60 ? 60 : 120, turSayi: Math.max(1, Math.min(30, Math.round(Number(x.turSayi)) || 1)) });
      if (!o.id || !o.branslar.length || !o.kisiler.length) return null;
      for (const k of o.kisiler) {
        for (const a of o.branslar) { const s = x.sonuc?.[k.id]?.[a]; if (s && sayi(s.d) && s.d >= 0) yaz(o, k.id, a, s.d, { k: sayi(s.k) ? s.k : null, y: sayi(s.y) ? s.y : null, e: s.e ? 1 : null, h: s.h && typeof s.h === 'object' ? s.h : null }); if (Array.isArray(x.gec?.[a]) && x.gec[a].includes(k.id) && deger(o, k.id, a) == null) gec(o, k.id, a); }
        const t = x.teknik?.[k.id]; if (t && typeof t === 'object') o.teknik[k.id] = t;
      }
      const b = x.onay; if (b && o.branslar.includes(b.a) && Array.isArray(b.l) && b.l.length && b.l.every((q) => q && idler.has(q.id) && sayi(q.k))) o.onay = { a: b.a, l: b.l.map((q) => ({ id: q.id, k: q.k, y: sayi(q.y) ? q.y : 0, h: q.h && typeof q.h === 'object' ? q.h : null })) };
      if (sayi(x.bitti)) o.bitti = x.bitti; if (x.ozel && typeof x.ozel === 'object') o.ozel = B.ozelOku(x.ozel); return o;
    } catch { return null; }
  }
  const kisi = (o, id) => o.kisiler.find((k) => k.id === Number(id)) || null;
  const kisiAdi = (k) => (k ? `${k.no} numara` : 'Listede yok');
  function kisiEkle(o, { yas = null, cins = 'E' } = {}) {
    if (o.kisiler.length >= EN_COK) return null; const k = { id: Math.max(0, ...o.kisiler.map((x) => x.id)) + 1, no: Math.min(9999, Math.max(0, ...o.kisiler.map((x) => x.no)) + 1), yas, cins }; if (o.kisiler.some((x) => x.no === k.no)) return null; o.kisiler.push(k); return k;
  }
  function kisiCikar(o, id) {
    if (o.kisiler.length < 2) return false; o.kisiler = o.kisiler.filter((k) => k.id !== id); delete o.sonuc[id]; delete o.teknik[id]; for (const a of Object.keys(o.gec)) o.gec[a] = o.gec[a].filter((x) => x !== id);
    if (o.onay) { o.onay.l = o.onay.l.filter((x) => x.id !== id); if (!o.onay.l.length) delete o.onay; } return true;
  }
  const sirali = (o) => [...o.kisiler].sort((a, b) => a.no - b.no);
  const deger = (o, id, anahtar) => o.sonuc[id]?.[anahtar]?.d ?? null;
  const gecildi = (o, id, anahtar) => !!o.gec[anahtar]?.includes(id);
  const bekleyen = (o, anahtar) => sirali(o).filter((k) => deger(o, k.id, anahtar) == null && !gecildi(o, k.id, anahtar));
  /** Sıradaki grup: tekrar branşlarında serit kadar kişi, koşuda bekleyen herkes. */
  function siradaki(o, anahtar = null) {
    const a = anahtar || o.branslar.find((x) => bekleyen(o, x).length); if (!a) return null;
    const b = bekleyen(o, a); if (!b.length) return null;
    const n = BRANS[a].kosu ? b.length : o.serit;
    return { anahtar: a, grup: b.slice(0, n), kalanGrup: Math.ceil(b.length / n), bekleyen: b.length };
  }
  /** Değer yazar. bilgi: { k: kameranın sayısı, y: sayılmayan, e: elle/değerlendirenin düzeltmesi }. */
  function yaz(o, id, anahtar, d, bilgi = {}) {
    if (!kisi(o, id) || !BRANS[anahtar]) return false;
    if (d == null) { if (o.sonuc[id]) delete o.sonuc[id][anahtar]; return true; }
    if (!Number.isFinite(d) || d < 0) return false;
    (o.sonuc[id] = o.sonuc[id] || {})[anahtar] = { d, ...Object.fromEntries(Object.entries(bilgi).filter(([, v]) => v != null)) };
    if (o.gec[anahtar]) o.gec[anahtar] = o.gec[anahtar].filter((x) => x !== id);
    return true;
  }
  /** Katılmayan kişi bu branşta sıraya bir daha girmez (geri alınabilir). */
  function gec(o, id, anahtar, evet = true) {
    const l = (o.gec[anahtar] || []).filter((x) => x !== id); if (evet) l.push(id); o.gec[anahtar] = l;
  }
  function numaraVer(o, id, no) {
    if (!Number.isInteger(no) || no < 1 || no > 9999) return 'Numara 1 ile 9999 arasında olmalı.';
    if (o.kisiler.some((k) => k.id !== id && k.no === no)) return `${no} numara başka birinde.`;
    const k = o.kisiler.find((x) => x.id === id); if (k) k.no = no; return '';
  }
  const ilerleme = (o) => o.branslar.map((a) => { const b = bekleyen(o, a).length; return { anahtar: a, biten: o.kisiler.length - b, toplam: o.kisiler.length }; });

  // ── Değerlendirme ──
  const ozelB = (D, o) => o.ozel || D?.ozel || null;
  /** Kişinin barajı: { esik } ya da { neden }. */
  const baraj = (D, o, k, a) => B.esik(a, k, ozelB(D, o));
  const PUANLI = Object.freeze({ pushups: 0.2, situps: 0.2, run_seconds: 0.4 }); // FYDT notundaki ağırlıklar
  /** Bir değerin durumu: { durum: gecti | sinirda | kaldi | bos | olcutyok, sapma, esik, puan, puanUstu }. */
  function durum(D, o, k, a, d) { const p = B.puan(a, k, d); return { ...B.degerlendir(a, k, d, ozelB(D, o)), puan: p.puan, puanUstu: p.ust }; }
  /** Bütün kişilerin satırları, numara sırasıyla. genel: basarili | basarisiz | eksik | yok; başarılı için ölçülen her branşın barajı olmalı. */
  function satirlar(D, o) {
    return sirali(o).map((k) => {
      const d = {}; let kaldi = false, olcutsuz = 0, tamam = true, olculen = 0;
      for (const a of o.branslar) {
        const v = deger(o, k.id, a); d[a] = v == null ? { durum: 'bos', gecildi: gecildi(o, k.id, a) } : { ...durum(D, o, k, a, v), deger: v };
        if (v == null) tamam = false; else { olculen++; if (d[a].durum === 'kaldi') kaldi = true; if (d[a].durum === 'olcutyok') olcutsuz++; }
      }
      // FYDT notunun şınav, mekik ve koşudan gelen bölümü (en çok 80); üç puandan biri yoksa hesaplanmaz.
      const p = Object.keys(PUANLI).map((a) => d[a]?.puan), not = p.every((v) => Number.isFinite(v)) ? Math.round(Object.values(PUANLI).reduce((t, w, i) => t + w * p[i], 0) * 10) / 10 : null;
      return { id: k.id, no: k.no, kisi: k, d, olculen, tam: tamam, olcutsuz, not, genel: !olculen ? 'yok' : kaldi ? 'basarisiz' : !tamam ? 'eksik' : olcutsuz === olculen ? 'olcutyok' : 'basarili' };
    });
  }
  /** Grup özeti: branş başına katılan, geçen, kalan, ortalama, en iyi üç. */
  function ozet(D, o) {
    const s = satirlar(D, o);
    const brans = o.branslar.map((a) => {
      const l = s.filter((x) => x.d[a].deger != null), g = l.filter((x) => ['gecti', 'sinirda'].includes(x.d[a].durum)), k = l.filter((x) => x.d[a].durum === 'kaldi');
      const iyi = [...l].sort((x, y) => (BRANS[a].kosu ? x.d[a].deger - y.d[a].deger : y.d[a].deger - x.d[a].deger)).slice(0, 3);
      return { anahtar: a, ad: BRANS[a].ad, katilan: l.length, gecen: g.length, sinirda: l.filter((x) => x.d[a].durum === 'sinirda').length, kalan: k.length, olcutyok: l.length - g.length - k.length,
        ortalama: l.length ? l.reduce((t, x) => t + x.d[a].deger, 0) / l.length : null, iyi };
    });
    // tam: bütün branşları bitiren ve barajı hesaplanabilen kişi
    return { satirlar: s, brans, katilan: s.filter((x) => x.olculen).length, tam: s.filter((x) => x.tam && x.genel !== 'olcutyok').length, basarili: s.filter((x) => x.genel === 'basarili').length, basarisiz: s.filter((x) => x.genel === 'basarisiz').length };
  }

  // ── Gelişim: aynı grupla daha önce yapılan testler ──
  /** liste içinden bu testten önceki, aynı gruptaki testler; eskiden yeniye. */
  const onceler = (liste, o) => liste.filter((x) => x.g === o.g && x.id !== o.id && (x.tarih < o.tarih || (x.tarih === o.tarih && (x.bitti ?? Infinity) < (o.bitti ?? Infinity)))).sort((x, y) => x.tarih.localeCompare(y.tarih) || (x.bitti || 0) - (y.bitti || 0));
  /** Kişinin o branştaki son değeri: { d, tarih } ya da null. */
  function onceki(l, id, a) { for (let i = l.length - 1; i >= 0; i--) { const d = deger(l[i], id, a); if (d != null) return { d, tarih: l[i].tarih }; } return null; }
  /** Branş branş: gelişen, gerileyen, aynı kalan, ortalama fark (+ daha iyi; koşuda süre kısalınca) ve kişiler, en çok gelişenden başlayarak. Karşılaştırılacak sonucu olmayan branş yoktur. */
  function gelisim(o, once) {
    return o.branslar.map((a) => {
      const l = sirali(o).map((k) => { const v = deger(o, k.id, a), e = v == null ? null : onceki(once, k.id, a); return e && { id: k.id, kisi: k, yeni: v, eski: e.d, tarih: e.tarih, iyi: BRANS[a].kosu ? e.d - v : v - e.d }; }).filter(Boolean).sort((x, y) => y.iyi - x.iyi);
      return { anahtar: a, ad: BRANS[a].ad, l, artan: l.filter((x) => x.iyi > 0).length, azalan: l.filter((x) => x.iyi < 0).length, ayni: l.filter((x) => !x.iyi).length, ort: l.length ? l.reduce((t, x) => t + x.iyi, 0) / l.length : null };
    }).filter((x) => x.l.length);
  }
  /** Kişinin o branştaki değerleri, eskiden yeniye (en çok 8): [{ tarih, d, bu }]. */
  function gecmis(o, once, id, a) { const l = once.map((x) => ({ tarih: x.tarih, d: deger(x, id, a), bu: false })).filter((x) => x.d != null), v = deger(o, id, a); if (v != null) l.push({ tarih: o.tarih, d: v, bu: true }); return l.slice(-8); }

  // ── Kişi karnesi ──
  /** Sayacın özetinden cihazda saklanacak kısa döküm (görüntü ve eklem yok): s: her tekrar bir harf (t tam, k duruş hatalı, x sayılmadı); y: sayılmayanların, k: duruş hatalarının sayısı;
   *  g: kameranın yerinden taranamayanlar; r: ellerin aralığı (omuz genişliğinin katı), h: aralığın hatası (KURULUS); t: 15 saniyelik dilimlerde sayılan; u: süre (sn). */
  const SAYILMAYAN = Object.freeze({ yarim: { pushups: 'tam inmediği', situps: 'tam kalkmadığı', pullups: 'çene barı geçmediği' }, acilmadi: { pushups: 'kollar tam açılmadığı', situps: 'yere tam yatmadığı', pullups: 'kollar tam açılmadığı' }, durus: 'duruş uygun olmadığı', uzun: 'çok uzun sürdüğü', iptal: 'görüntüden çıktığı', bitmedi: 'süre bittiği' });
  function dokumYap(oz, gecen) {
    const e = oz.olaylar.filter((x) => x.tur === 'sayildi' || SAYILMAYAN[x.tur]), say = (l) => l.reduce((m, x) => ({ ...m, [x]: (m[x] || 0) + 1 }), {}), n = Math.ceil((gecen - 1) / 15), tam = e.filter((x) => x.tur === 'sayildi');
    return { s: e.map((x) => (x.tur !== 'sayildi' ? 'x' : x.kusur ? 'k' : 't')).join(''), y: say(e.filter((x) => x.tur !== 'sayildi').map((x) => x.tur)), k: say(tam.flatMap((x) => x.kusurlar || (x.kusur ? [x.kusur] : []))), g: [...(oz.gorulmeyen || [])], ...(oz.kurulus ? { r: oz.kurulus.aralik, ...(oz.kurulus.hata ? { h: oz.kurulus.hata } : {}) } : {}),
      t: n >= 3 ? Array.from({ length: n }, (_, i) => tam.filter((x) => Math.min(n - 1, Math.floor(x.t / 15)) === i).length) : [], u: Math.round(gecen) };
  }
  /** Saklanan döküm biçimi uygun mu (eski ya da bozuk kayıt karnede yok sayılır)? */
  const dokum = (o, id, a) => { const x = o.sonuc[id]?.[a]?.h; return x && typeof x.s === 'string' && /^[tkx]*$/.test(x.s) && x.y && Object.keys(x.y).every((k) => SAYILMAYAN[k]) && x.k && Object.keys(x.k).every((k) => HEDEF[k]) && Array.isArray(x.g) && Array.isArray(x.t) ? x : null; };
  const sirala = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ve ${l[l.length - 1]}`);
  /** Dökümün cümleleri. kusurAdi: { 'kalca-dusuk': 'Kalça düşüktü' … } (cekirdek.js KUSUR ve KURULUS). */
  function dokumMetni(x, a, kusurAdi) {
    const n = Object.values(x.y).reduce((t, v) => t + v, 0), l = [];
    if (n) l.push(`Sayılmayan ${n} tekrar: ${Object.entries(x.y).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${v} tekrar ${typeof SAYILMAYAN[k] === 'string' ? SAYILMAYAN[k] : SAYILMAYAN[k][a]} için`).join(', ')}.`); else if (x.s) l.push('Yapılan bütün tekrarlar sayıldı.');
    const k = Object.entries(x.k).sort((p, q) => q[1] - p[1]); if (k.length) l.push(`Duruş uyarısı: ${k.map(([ad, v]) => `${kusurAdi[ad].toLocaleLowerCase('tr')} (${v} tekrar)`).join(', ')}.`); else if (x.s && !x.g.length) l.push('Duruş hatası görülmedi.');
    if (Number.isFinite(x.r)) l.push(`El aralığı omuz genişliğinin ${String(x.r).replace('.', ',')} katı${kusurAdi[x.h] ? `: ${kusurAdi[x.h].toLocaleLowerCase('tr')}` : ''}.`);
    if (x.g.length) l.push(`Kameranın yerinden taranamayan: ${sirala(x.g)}.`); return l;
  }
  const HEDEF = Object.freeze({ 'kalca-dusuk': 'kalçayı kaldırıp gövdeyi düz tutmak', 'kalca-yuksek': 'kalçayı indirip gövdeyi düz tutmak', 'diz-yerde': 'dizleri yerden kesmek', 'bas-dusuk': 'başı öne düşürmeden sırtla aynı doğrultuda tutmak', 'bas-yuksek': 'başı geriye atmadan sırtla aynı doğrultuda tutmak', 'sirt-kalkik': 'her tekrarda sırtı yere değdirmek', 'ayak-kalkik': 'ayakları yerde tutmak', 'el-ayrildi': 'elleri başta tutmak', 'diz-duz': 'dizleri bükülü tutmak', sallanma: 'sallanmadan çekmek', 'bacak-cekme': 'bacaktan hız almadan çekmek',
    yarim: { pushups: 'her tekrarda tam inmek', situps: 'her tekrarda tam kalkmak', pullups: 'çeneyi her tekrarda bardan geçirmek' }, acilmadi: { pushups: 'yukarıda kolları tam açmak', situps: 'her tekrarda tam yatmak', pullups: 'aşağıda kolları tam açmak' } });
  const ARALIK = Object.freeze({ 'el-genis': 'elleri birbirine yaklaştırmak', 'el-dar': 'elleri omuz genişliğine açmak' }); // ellerin aralığı: bütün sette aynı
  /** Koşu tekniği hataları (kosu-teknik.js HATA) → çalışılacak nokta. */
  const TEKNIK = Object.freeze({ 'basis-onde': 'adımı kısaltıp ayağı kalçaya yakın basmak', 'diz-kilitli': 'ayak yere değerken dizi hafif bükmek', 'govde-onde': 'belden bükülmeyip göğsü kaldırmak', 'govde-geride': 'ayak bileğinden hafifçe öne eğilmek', ziplama: 'zıplamayıp ileri itmek', 'ayak-surume': 'topuğu kalçaya doğru daha çok çekmek', 'kol-duz': 'dirsekleri 90° kadar bükmek', 'tempo-dusuk': 'adım temposunu dakikada 5–\u206010 adım artırmak' });
  const TEKNIK_OLCU = ['tempo', 'baldir', 'basisDiz', 'govde', 'salinim', 'diz', 'kol'];
  /** Kişinin koşu tekniği ölçüsü (son çekim öncekinin yerine geçer). Yalnız sayılar ve hata adları durur, karnede çıkar. s: kosu-teknik.js değerlendirmesi ya da null (sil). */
  function teknikYaz(o, id, s) {
    if (!kisi(o, id)) return false; if (!s) { delete o.teknik[id]; return true; }
    o.teknik[id] = { ...Object.fromEntries(TEKNIK_OLCU.filter((k) => Number.isFinite(s[k])).map((k) => [k, Math.round(s[k] * 1000) / 1000])), h: s.hatalar.filter((k) => TEKNIK[k]), n: s.adim, u: Math.round(s.sure * 10) / 10 }; return true;
  }
  /** Saklanan ölçü, kosu-teknik.js satirlar'ın beklediği biçimde; yoksa ya da bozuksa null. */
  function teknik(o, id) { const x = o.teknik[id]; return x && Array.isArray(x.h) && x.h.every((k) => TEKNIK[k]) && x.n > 0 && x.u > 0 ? { ...Object.fromEntries(TEKNIK_OLCU.map((k) => [k, Number.isFinite(x[k]) ? x[k] : NaN])), hatalar: x.h, adim: x.n, sure: x.u } : null; }
  const BULUN = { pushups: 'Şınavda', situps: 'Mekikte', pullups: 'Barfikste', run_seconds: '3000 m koşuda', sprint_seconds: 'Sürat koşusunda' };
  /** Bu kişi neye çalışmalı: yalnız ölçülen değerlerden. once: aynı gruptaki önceki testler. */
  function calisma(D, o, id, once = []) {
    const l = [], k0 = kisi(o, id);
    for (const a of o.branslar) {
      const v = deger(o, id, a); if (v == null) continue; const d = durum(D, o, k0, a, v), x = dokum(o, id, a), e = onceki(once, id, a), kosu = BRANS[a].kosu;
      if (d.durum === 'kaldi') l.push(`${BULUN[a]} barajı geçmek (${kosu ? `${farkYaz(a, d.sapma)} fazla` : `${farkYaz(a, d.sapma)} tekrar eksik`}).`);
      if (x) {
        for (const [k, n] of [...Object.entries(x.y), ...Object.entries(x.k)].filter(([k, n]) => HEDEF[k] && n >= 2).sort((p, q) => q[1] - p[1]).slice(0, 2)) l.push(`${BULUN[a]} ${typeof HEDEF[k] === 'string' ? HEDEF[k] : HEDEF[k][a]} (${n} tekrarda ${k in x.y ? 'sayılmadı' : 'uyarı'}).`);
        if (ARALIK[x.h] && Number.isFinite(x.r)) l.push(`${BULUN[a]} ${ARALIK[x.h]} (omuz genişliğinin ${String(x.r).replace('.', ',')} katı).`);
        const y = Math.floor(x.t.length / 2), ilk = x.t.slice(0, y).reduce((t, q) => t + q, 0), son = x.t.slice(x.t.length - y).reduce((t, q) => t + q, 0); if (y >= 2 && ilk >= 8 && son < ilk * 0.6) l.push(`${BULUN[a]} tempoyu korumak (ilk ${y * 15} saniyede ${ilk}, son ${y * 15} saniyede ${son} tekrar).`);
      }
      if (e) { const f = kosu ? e.d - v : v - e.d; if (f < 0) l.push(`${BULUN[a]} önceki düzeye dönmek (${farkYaz(a, f)} ${kosu ? 'yavaşladı' : 'tekrar azaldı'}).`); }
    }
    for (const k of (teknik(o, id)?.hatalar || []).slice(0, 2)) l.push(`Koşarken ${TEKNIK[k]}.`);
    return l;
  }


  // ── Çıktılar ──
  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const tarihYaz = (t) => { const [y, a, g] = t.split('-').map(Number); return `${g} ${AYLAR[a - 1]} ${y}`; };
  /** Ölçümlerin nasıl alındığı: "kamera desteğiyle", "elle" ya da ikisi. */
  function olcumYolu(o) { const l = Object.values(o.sonuc).flatMap((s) => Object.values(s)), k = l.some((x) => x.k != null), e = l.some((x) => x.k == null); return k && e ? 'kamera desteğiyle ve elle' : e ? 'elle' : 'kamera desteğiyle'; }
  const BULUNMA = { pushups: 'şınavda', situps: 'mekikte', pullups: 'barfikste', run_seconds: '3000 m koşuda', sprint_seconds: 'sürat koşusunda' };
  /** Kopyalanıp mesaja ya da yazıya konacak kısa özet: numaralı maddeler. */
  function ozetMetni(D, o, once = []) {
    const z = ozet(D, o), m = [], b = z.brans.filter((x) => x.katilan);
    m.push(`${tarihYaz(o.tarih)} tarihinde ${z.katilan} kişiye ${{ FYDT: 'Fiziki Yeterlilik Değerlendirme Testi (FYDT)', 'Aylık test': 'aylık spor testi', Antrenman: 'antrenman ölçümü' }[o.tur]} uygulanmıştır.`);
    for (const x of b) {
      const d = x.gecen + x.kalan, sonuc = !d ? 'tır' : !x.kalan ? (d === x.katilan ? (d === 1 ? ' ve barajı geçmiştir' : ', tamamı barajı geçmiştir') : `, ${x.gecen} kişi barajı geçmiştir`) : !x.gecen ? (d === 1 ? ', barajı geçememiştir' : ', barajı geçen olmamıştır') : `, ${x.gecen} kişi barajı geçmiş, ${x.kalan} kişi geçememiştir`;
      m.push(`${x.ad}: ${x.katilan} kişi katılmış${sonuc}. Ortalama ${ortYaz(x.anahtar, x.ortalama)}.`);
    }
    if (z.tam) m.push(z.basarili === z.tam ? `Bütün branşları tamamlayan ${z.tam} kişinin ${z.tam === 1 ? 'sonucu bütün barajların üstündedir' : 'tamamı bütün barajları geçmiştir'}.` : z.basarili ? `Bütün branşları tamamlayan ${z.tam} kişiden ${z.basarili} kişi bütün barajları geçmiştir.` : `Bütün branşları tamamlayan ${z.tam} kişi arasında bütün barajları geçen olmamıştır.`);
    const iyi = b.filter((x) => x.iyi.length).map((x) => `${x.ad.toLocaleLowerCase('tr')} ${kisiAdi(x.iyi[0].kisi)} (${degerYaz(x.anahtar, x.iyi[0].d[x.anahtar].deger)})`);
    if (iyi.length && z.katilan > 1) m.push(`En iyi dereceler: ${iyi.join(', ')}.`);
    const g = gelisim(o, once);
    if (g.length) m.push(`Önceki teste göre ${g.map((x) => `${BULUNMA[x.anahtar]} ${[x.artan && `${x.artan} kişi gelişmiş`, x.azalan && `${x.azalan} kişi gerilemiş`, !x.artan && !x.azalan && `${x.ayni} kişinin sonucu değişmemiş`].filter(Boolean).join(', ')}`).join('; ')}tir.`);
    m.push(`Ölçümler ${olcumYolu(o)} alınmış, sonuçlar değerlendiren tarafından onaylanmıştır.`);
    return m.map((x, i) => `${i + 1}. ${x}`).join('\n');
  }
  /** Süre farkı: 58 sn, 5 dk 58 sn, 0,4 sn. */
  const farkYaz = (a, f) => { const v = Math.abs(f); if (a === 'sprint_seconds') return v.toFixed(1).replace('.', ',') + ' sn'; if (!BRANS[a].kosu) return String(v); const s = Math.round(v); return s < 60 ? `${s} sn` : `${Math.floor(s / 60)} dk${s % 60 ? ` ${s % 60} sn` : ''}`; };
  const ortYaz = (a, v) => (v == null ? '–' : BRANS[a].kosu ? degerYaz(a, v) : String(Math.round(v * 10) / 10).replace('.', ','));
  const DURUM_ADI = { gecti: 'Geçti', sinirda: 'Geçti (sınırda)', kaldi: 'Kaldı', olcutyok: 'Baraj yok', bos: '' };
  /** Çizelge: başlık satırı ve kişi satırları (Excel ve yazdırma aynı veriden). Ad sütunu boş gelir, elle doldurulur. */
  function cizelge(D, o) {
    const s = satirlar(D, o), puanli = (a) => !!PUANLI[a];
    const baslik = ['No', 'Adı soyadı', 'Yaş grubu', 'Cinsiyet', ...o.branslar.flatMap((a) => [BRANS[a].ad, 'Baraj', 'Durum', ...(puanli(a) ? ['Puan'] : [])]), 'Sonuç'];
    const govde = s.map((x) => [x.no, '', x.kisi.yas == null ? '' : B.YASLAR[x.kisi.yas], x.kisi.yas == null ? '' : B.CINS[x.kisi.cins], ...o.branslar.flatMap((a) => {
      const d = x.d[a], b = baraj(D, o, x.kisi, a); return [d.deger == null ? (d.gecildi ? 'Katılmadı' : '') : degerYaz(a, d.deger), b.esik == null ? '' : degerYaz(a, b.esik), d.deger == null ? '' : DURUM_ADI[d.durum], ...(puanli(a) ? [d.puan ?? ''] : [])];
    }), { basarili: 'Başarılı', basarisiz: 'Başarısız', eksik: 'Eksik', olcutyok: '', yok: '' }[x.genel]]);
    return { baslik, govde };
  }
  /** Türkçe Excel'in doğrudan açtığı metin: noktalı virgül, UTF-8 BOM. "=" "+" "-" "@" ile başlayan metin formül sayılmasın. */
  const csv = ({ baslik, govde }) => '\ufeff' + [baslik, ...govde].map((r) => r.map((v) => { const m = String(v ?? ''), g = /^[=+\-@\t]/.test(m) ? "'" + m : m; return /[;"\n]/.test(g) ? `"${g.replace(/"/g, '""')}"` : g; }).join(';')).join('\r\n');

  return { SURUM, EN_COK, BRANSLAR, BRANS, TURLER, PUANLI, TEKNIK, DURUM_ADI, sureYaz, degerYaz, degerOku, olasiDegil, yeni, ac, kisi, kisiAdi, kisiEkle, kisiCikar, sirali, deger, gecildi, bekleyen, siradaki, yaz, gec, numaraVer, ilerleme,
    baraj, durum, satirlar, ozet, onceler, onceki, gelisim, gecmis, dokumYap, dokum, dokumMetni, teknikYaz, teknik, calisma, tarihYaz, ortYaz, farkYaz, olcumYolu, ozetMetni, cizelge, csv };
});
