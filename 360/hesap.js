/* HİSAR 360 · hesap. Sınırlar ve puanlar standart/ klasöründeki çizelgelerden gelir (EK-7 ve FYDT EK-1); burada yeni sınır ya da
 * puan yazılmaz. DOM ve ağ yoktur. */
const S = globalThis.hisarSportScoring;
const F = globalThis.hisarFydt;
const katalog = Object.fromEntries(S.branchCatalog.map(([k, ad]) => [k, ad]));

/** tur: sayi (tekrar), sure (dk:sn), ondalik, secim, olcu. ek7: EK-7 sınırı olan branş. fydt: FYDT puan çizelgesinin adı. */
export const BRANSLAR = Object.freeze([
  { k: 'pushups', ad: katalog.pushups, tur: 'sayi', birim: 'tekrar', ek7: true, fydt: 'sinav', ust: 250 },
  { k: 'situps', ad: katalog.situps, tur: 'sayi', birim: 'tekrar', ek7: true, fydt: 'mekik', ust: 250 },
  { k: 'pullups', ad: 'Barfiks', tur: 'sayi', birim: 'tekrar', ek7: true, ust: 100 },
  { k: 'run_seconds', ad: '3000 m koşu', tur: 'sure', birim: 'dk:sn', ek7: true, fydt: 'kosu3000', alt: 420, ust: 3000 },
  { k: 'sprint_seconds', ad: 'Sürat koşusu', tur: 'ondalik', birim: 'sn', ek7: true, alt: 8, ust: 90 },
  { k: 'agility_seconds', ad: 'Bomba koşusu', tur: 'sure', birim: 'dk:sn', ek7: true, alt: 30, ust: 600 },
  { k: 'throw_distance', ad: 'Bomba atma mesafesi', tur: 'ondalik', birim: 'm', ek7: true, alt: 0, ust: 100 },
  { k: 'throw_hits', ad: 'Bomba atma isabeti', tur: 'secim', birim: 'isabet', ek7: true, secenek: [0, 1, 2], ust: 2 },
  { k: 'mekik_kosusu', ad: 'Mekik koşusu', tur: 'sayi', birim: 'mekik', fydt: 'mekik_kosusu', ust: 247 },
  { k: 'olcu', ad: 'Boy, kilo, bel', tur: 'olcu', birim: '' }
].map(Object.freeze));
export const brans = (k) => BRANSLAR.find((b) => b.k === k);
export const YAS_GRUPLARI = S.ageBands.map(([a, b]) => ({ alt: a, ust: b, ad: a === 50 ? '50 ve üstü' : `${a}–${b}` }));

/** Yaş → sınama için gün hesabına gerek kalmadan aynı kuralı çalıştıran sabit tarih çifti. */
const GUN = '2026-06-15';
const kisiKaydi = (yas, cins) => ({ birth_date: `${2026 - yas}-01-01`, gender: cins === 'K' ? 'Kadın' : 'Erkek' });

export const yuvarla = (n, b = 2) => Math.round(n * 10 ** b) / 10 ** b;
export const sureYaz = (s) => S.formatTime(s);
const ondalikYaz = (n) => String(yuvarla(n)).replace('.', ',');

/** Kişinin yaşına ve cinsiyetine göre EK-7 sınırı; yoksa null. */
export function sinir(k, yas, cins) {
  if (!brans(k)?.ek7) return null;
  const r = S.resolve({ test_date: GUN }, kisiKaydi(yas, cins), k, []);
  return r.eligible ? { esik: Number(r.rule.threshold), yon: r.rule.direction, grup: r.rule.group_name } : null;
}

export function degerYaz(k, v) {
  const b = brans(k);
  if (v === null || v === undefined || v === '') return '';
  if (b.tur === 'olcu') return `${ondalikYaz(v.boy)} cm, ${ondalikYaz(v.kilo)} kg, bel ${ondalikYaz(v.bel)} cm`;
  if (b.tur === 'sure') return sureYaz(v);
  return ondalikYaz(v);
}
export const birimli = (k, v) => { const b = brans(k), m = degerYaz(k, v); return b.tur === 'olcu' || b.tur === 'sure' || !m ? m : `${m} ${b.birim}`; };
export function sinirYaz(k, yas, cins) {
  const s = sinir(k, yas, cins);
  return s ? `${s.yon === 'max' ? 'en çok' : 'en az'} ${birimli(k, s.esik)}` : '';
}

/** FYDT çizelge puanı. Çizelgenin en iyi sonucunu aşan değer 100 sayılır; çizelgenin altındaki değere puan yazılmaz. */
export function puan(k, v, yas, cins) {
  const b = brans(k);
  if (!b.fydt || v === null || v === undefined) return null;
  const r = F.score({ test: b.fydt, sex: cins, age: yas, measurement: b.tur === 'sure' ? F.formatTime(v) : String(v), runningPolicy: 'table', capAt100: true });
  return (r.status === 'scored' || r.status === 'capped') && Number.isFinite(r.score) ? r.score : null;
}

/** EK-12: VKİ ve bel çevresinden risk puanı (0, 10, 20). Kural hisar360/fydt-total.js riskPoints ile aynıdır. */
export function risk({ boy, kilo, bel }, cins) {
  const vki = kilo / (boy / 100) ** 2;
  const [alt, ust] = cins === 'K' ? [80, 88] : [94, 102];
  const sutun = bel < alt ? 0 : bel <= ust ? 1 : 2, satir = vki < 25 ? 0 : vki < 30 ? 1 : 2;
  return { vki, puan: RISK[satir][sutun].puan, ad: RISK[satir][sutun].ad };
}
export const RISK = Object.freeze([
  [{ puan: 20, ad: 'Risk yok' }, { puan: 20, ad: 'Risk yok' }, { puan: 10, ad: 'Artan risk' }],
  [{ puan: 20, ad: 'Risk yok' }, { puan: 10, ad: 'Artan risk' }, { puan: 0, ad: 'Yüksek risk' }],
  [{ puan: 10, ad: 'Artan risk' }, { puan: 0, ad: 'Yüksek risk' }, { puan: 0, ad: 'Çok yüksek risk' }]
]);

/** Sınırın bu kadar üstüne kadar "sınırda" gösterilir; sonuç yine geçti sayılır. HİSAR 360'taki üç değer (spor-yeni/cekirdek.js). */
export const SINIRDA_PAYI = Object.freeze({ pushups: 3, situps: 3, run_seconds: 20 });
/** Bir sonucun kararı. durum: gecti | kaldi | bilgi (sınırı olmayan branş ya da yaş). sinirda: geçti ama sınırın hemen üstünde. */
export function karar(k, v, yas, cins) {
  const b = brans(k);
  if (b.tur === 'olcu') { const r = risk(v, cins); return { durum: 'bilgi', metin: `VKİ ${ondalikYaz(yuvarla(r.vki, 1))}, ${r.ad.toLocaleLowerCase('tr')}`, puan: r.puan, puanAdi: 'risk puanı' }; }
  const p = puan(k, v, yas, cins), s = sinir(k, yas, cins);
  if (!s) return { durum: 'bilgi', metin: b.ek7 ? 'Bu yaş ve cinsiyet için sınır yok' : p === null ? 'Çizelgede puanı yok' : '', puan: p, puanAdi: 'FYDT puanı' };
  const gecti = s.yon === 'max' ? v <= s.esik : v >= s.esik, fark = Math.abs(yuvarla(v - s.esik));
  const olcu = b.tur === 'sure' ? sureYaz(fark) : `${ondalikYaz(fark)}${b.birim === 'tekrar' || b.birim === 'isabet' ? '' : ' ' + b.birim}`;
  const metin = !fark ? 'tam sınırda' : s.yon === 'max' ? `${olcu} ${gecti ? 'erken' : 'geç'}` : `${olcu} ${gecti ? 'fazla' : 'eksik'}`;
  return { durum: gecti ? 'gecti' : 'kaldi', sinirda: gecti && fark < (SINIRDA_PAYI[k] || 0), metin, puan: p, puanAdi: 'FYDT puanı', ...s };
}
/** Ekranda gösterilen durum: gecti | sinirda | kaldi | bilgi. */
export const goster = (r) => (r.sinirda ? 'sinirda' : r.durum);

/** Kişinin EK-7 branşlarındaki son sonuçlarının özeti. genel: kaldi > sinirda > gecti; değerlendirilen sonuç yoksa yok. */
export function kisiOzeti(son) {
  const say = { gecti: 0, sinirda: 0, kaldi: 0 };
  for (const b of BRANSLAR) { const s = b.ek7 && son[b.k]; if (s) { const d = goster(karar(b.k, s.deger, s.yas, s.cins)); if (d in say) say[d]++; } }
  const n = say.gecti + say.sinirda + say.kaldi;
  return { ...say, n, gecen: say.gecti + say.sinirda, genel: !n ? 'yok' : say.kaldi ? 'kaldi' : say.sinirda ? 'sinirda' : 'gecti' };
}

/** FYDT notu: risk puanı + mekik %20 + şınav %20 + koşu %40; 60 ve üstü geçer (fydt-total.js total ile aynı). son: branş → son sonuç. */
export function fydtNotu(son) {
  const al = (k) => (son[k] ? puan(k, son[k].deger, son[k].yas, son[k].cins) : undefined);
  const mekik = al('situps'), sinav = al('pushups'), kosuK = son.run_seconds ? 'run_seconds' : 'mekik_kosusu', kosu = al(kosuK);
  const o = son.olcu ? risk(son.olcu.deger, son.olcu.cins).puan : undefined;
  const parca = [['Mekik', mekik, 0.2], ['Şınav', sinav, 0.2], [kosuK === 'run_seconds' ? '3000 m koşu' : 'Mekik koşusu', kosu, 0.4], ['Boy, kilo, bel', o, 1]];
  const eksik = parca.filter(([, p]) => p === undefined).map(([ad]) => (ad === 'Mekik koşusu' ? '3000 m koşu' : ad)), puansiz = parca.filter(([, p]) => p === null).map(([ad]) => ad);
  if (eksik.length || puansiz.length) return { not: null, eksik, puansiz };
  const not = yuvarla(parca.reduce((t, [, p, oran]) => t + p * oran, 0), 1);
  return { not, gecti: not >= 60, eksik, puansiz };
}

export const fydtTablosu = (test, cins, yas) => F.table(test, cins, yas).map((r) => ({ deger: test === 'kosu3000' ? F.formatTime(r.value) : String(r.value), puan: r.score }));

/** Yazılan metni sayıya çevirir. {deger} ya da {hata}; boşsa {}. */
export function coz(k, ham) {
  const b = brans(k);
  if (b.tur === 'olcu') {
    const n = (x) => { const s = String(x ?? '').trim().replace(',', '.'); return s === '' ? null : Number(s); };
    const boy = n(ham.boy), kilo = n(ham.kilo), bel = n(ham.bel);
    if (boy === null || kilo === null || bel === null) return {};
    if (!(boy >= 120 && boy <= 230)) return { hata: 'Boyu santimetre yazın, örneğin 175.' };
    if (!(kilo >= 30 && kilo <= 250)) return { hata: 'Kiloyu kontrol edin.' };
    if (!(bel >= 40 && bel <= 200)) return { hata: 'Bel çevresini santimetre yazın, örneğin 88.' };
    return { deger: { boy, kilo, bel } };
  }
  const s = String(ham ?? '').trim();
  if (s === '') return {};
  let v;
  if (b.tur === 'sure') {
    const d = s.replace(/\D/g, '');
    if (d.length < 3) return {};
    const sn = Number(d.slice(-2)), dk = Number(d.slice(0, -2));
    if (sn > 59) return { hata: 'Saniye 59’u geçemez.' };
    v = dk * 60 + sn;
  } else if (b.tur === 'ondalik') { if (!/^\d+([.,]\d{0,2})?$/.test(s)) return { hata: 'Sayı yazın, örneğin 18,3.' }; v = Number(s.replace(',', '.')); }
  else { if (!/^\d+$/.test(s)) return { hata: 'Tam sayı yazın.' }; v = Number(s); }
  if (v < (b.alt ?? 0) || v > b.ust) return { hata: `Bu değer olası görünmüyor (${birimli(k, b.alt ?? 0)} ile ${birimli(k, b.ust)} arası beklenir).` };
  return { deger: v };
}
