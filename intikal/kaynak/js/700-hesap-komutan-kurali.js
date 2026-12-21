// ===== Komutan kuralı: yalnız subay ve astsubay "komutan" sayılır; gerçek adı olmayan izleyenler gizlenir ve kurucuca silinir =====
const SUBAY_RE = /(^|[.\s])(Asteğm|Tğm|Ütğm|Yzb|Bnb|Yb|Alb|Tuğg|Tümg|Korg|Org|Astsb[^ ]*)\./i;
// Ad subay ya da astsubay rütbesi taşıyor mu
const subayMi = ad => SUBAY_RE.test(String(ad || ''));
// Kişinin rol etiketi: Komutan ya da Personel
const kisiEtiket = ad => (subayMi(ad) ? 'Komutan' : 'Personel');
// Adda rütbe kısaltmaları dışında en az iki gerçek sözcük (ad ve soyad) var mı
const gercekAd = ad => {
  const t = String(ad || '')
    .replace(/(^|\s)[A-Za-zÇĞİÖŞÜçğıöşü]+\.(?=\s|[A-Za-zÇĞİÖŞÜçğıöşü])/g, ' ')
    .replace(/[A-Za-zÇĞİÖŞÜçğıöşü]+\./g, ' ')
    .trim()
    .split(/\s+/)
    .filter(w => /[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/.test(w));
  return t.length >= 2;
};
// Kurucu: hesabı olmayan izleyen kayıtlarını siler ve silinen sayıyı döndürür (hesap listesi ve izleyenler verilirse yeniden okunmaz)
async function sahteIzleyenTemizle(hesaplar, izleyenL) {
  if (!kurucuMu() || !store.get('it_oturum')) return;
  try {
    const h = store.get('it_hesap');
    let L = hesaplar;
    if (!L) {
      const j = await hesapIstek({ islem: 'liste', c: h.c, oturum: store.get('it_oturum') });
      if (!j || !Array.isArray(j.L)) return;
      L = j.L;
    }
    const var_ = new Set(L.map(x => x && x.c));
    const W = izleyenL || (await izleyenlerHam());
    if (izleyenlerHam.hata && !izleyenL) return;
    let n = 0;
    for (const o of W) {
      if (!o.c || var_.has(o.c) || !/^[0-9a-z]{6,10}$/.test(o.c) || !hesapAyni(h.c)) continue;
      if (await kurucuSil({ ek: MSJ_EK + 'w' + o.c })) n++;
    }
    if (n) toast(n + ' hesapsız izleyen kaydı silindi');
    return n;
  } catch (_) {
    return 0;
  }
}
