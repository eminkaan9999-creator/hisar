// ===== v137: yalnız subay/astsubay "komutan"; gerçek adı olmayan izleyenler gizlenir ve kurucuca silinir =====
const SUBAY_RE = /(^|[.\s])(Tğm|Ütğm|Yzb|Bnb|Yb|Alb|Tuğg|Tümg|Korg|Org|Astsb[^ ]*)\./i;
const subayMi = ad => SUBAY_RE.test(String(ad || ''));
const kisiEtiket = ad => (subayMi(ad) ? 'Komutan' : 'Personel');
const gercekAd = ad => {
  const t = String(ad || '')
    .replace(/(^|\s)[A-Za-zÇĞİÖŞÜçğıöşü]+\.(?=\s|[A-Za-zÇĞİÖŞÜçğıöşü])/g, ' ')
    .replace(/[A-Za-zÇĞİÖŞÜçğıöşü]+\./g, ' ')
    .trim()
    .split(/\s+/)
    .filter(w => /[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/.test(w));
  return t.length >= 2;
};
async function sahteIzleyenTemizle() {
  if (!kurucuMu() || !store.get('it_oturum')) return;
  try {
    const h = store.get('it_hesap');
    const j = await hesapIstek({ islem: 'liste', c: h.c, oturum: store.get('it_oturum') });
    if (!j || !j.L) return;
    const var_ = new Set(j.L.map(x => x.c));
    const L_ = await izleyenlerHam();
    let n = 0;
    for (const o of L_) {
      if (!o.c || var_.has(o.c)) continue;
      const r = await kurucuSil({ ek: MSJ_EK + 'w' + o.c });
      if (r) n++;
    }
    if (n) toast(n + ' hesapsız izleyen kaydı silindi');
  } catch (_) {}
}
