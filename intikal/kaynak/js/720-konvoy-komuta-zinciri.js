// ===== Komuta zinciri: hareket izni ve form onayını kim verir =====
// Görev unvanlarının yetki sırası (5: tabur komutanı, birlik ayrımı yapmadan onaylar)
const YON_SEV = { 'Tabur Komutanı': 5, 'Bölük Komutanı': 4, 'Bölük Astsubayı': 3, 'Takım Komutanı': 2 };
// Bu hesabın birliği ve takımı (profilde yoksa null)
function benimBirim() {
  const p = (store.get('it_hesap') || {}).profil;
  return p && p.bl ? { bl: p.bl, tk: p.tk || '' } : null;
}
// Bu hesap verilen birliğin komuta zincirinde mi: kurucu her zaman; yetkili subaylardan tabur komutanı (ve unvanı
// tanımsız olan) her birlik için, bölük komutanı/astsubayı kendi bölüğü, takım komutanı kendi takımı için
function zincirdeMi(birim) {
  const h = store.get('it_hesap') || {};
  if (h.kurucu) return true;
  if (!h.yetkili || !subayMi(h.ad)) return false;
  const s_ = YON_SEV[(h.profil || {}).gorev] || 0;
  if (!s_ || s_ >= 5) return true;
  if (!birim || !birim.bl) return false;
  if (s_ >= 3) return h.profil.bl === birim.bl;
  return h.profil.bl === birim.bl && h.profil.tk === birim.tk;
}
// Başvuru formunda "izni kim verir" açıklaması (HTML; birlik adları kaçırılır)
function onaylayanMetni() {
  const b = benimBirim();
  return (
    'Hareket iznini komuta zinciriniz verir: ' +
    (b ? esc(b.tk && b.tk !== 'Bölük Karargâhı' ? b.tk + ' komutanı, ' : '') + esc(b.bl) + ' komutanı ve astsubayı, ' : '') +
    'tabur komutanı ya da kurucu. İstek yalnız onlara bildirilir.'
  );
}
