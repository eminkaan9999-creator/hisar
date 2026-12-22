// ===== Görünüm: açık (gündüz) / koyu (gece) — v248 =====
/* Renkler css/00-temel (koyu) ve css/01-acik-tema (açık) değişkenlerindedir; burada yalnız hangisinin geçerli olduğu yazılır:
   <html data-tema="acik|koyu">. it_tema: 'acik' | 'koyu'; yoksa kendiliğinden: güneş ufkun 3° altına inince koyu, doğunca açık.
   Son görünüm it_temaSon'da durur: sayfanın başındaki betik (sablon.html) ilk çizimden önce onu uygular, ekran renk değiştirerek açılmaz. */
const TEMA = { su: document.documentElement.dataset.tema || 'koyu' };
function temaHesap() {
  const s = store.get('it_tema');
  if (s === 'acik' || s === 'koyu') return s;
  try {
    const ll = (typeof lastFix !== 'undefined' && lastFix) || (R && R.length ? R[0] : null) || [39, 35];
    return gunesAcisi(+ll[0], +ll[1], Date.now()) > -3 ? 'acik' : 'koyu';
  } catch (_) {
    const s_ = new Date().getHours();
    return s_ >= 7 && s_ < 18 ? 'acik' : 'koyu';
  }
}
function temaUygula() {
  const t = temaHesap();
  const sec = store.get('it_tema');
  menuDurum('bGorunum', sec === 'acik' ? 'Açık' : sec === 'koyu' ? 'Koyu' : 'Otomatik', '');
  if (t === TEMA.su && document.documentElement.dataset.tema === t) return;
  TEMA.su = t;
  document.documentElement.dataset.tema = t;
  store.set('it_temaSon', t);
  // tuvale çizilen renkler değişkenlerden bir kez okunur (020 hrtRenk): yeni görünümle yeniden okunsun
  Object.keys(HRT_RENK).forEach(k => delete HRT_RENK[k]);
  document.dispatchEvent(new Event('tema'));
}
// "Görünüm" penceresi: kendiliğinden, açık, koyu
function gorunumAc() {
  const S_ = [
      ['', 'gun-batimi', 'Otomatik', 'Gündüz açık, gün batınca koyu'],
      ['acik', 'gunes', 'Açık', 'Beyaz zemin, gündüz kolay okunur'],
      ['koyu', 'ay', 'Koyu', 'Karanlıkta göz almaz']
    ],
    su = store.get('it_tema') || '';
  const ov = pencereKur('ovGorunum', {
    tur: 'alt',
    baslik: 'Görünüm',
    govde:
      '<div class="liste">' +
      S_.map(
        ([k, i, ad_, alt]) =>
          '<button type="button" class="satir' +
          (k === su ? ' secili' : '') +
          '" role="radio" aria-checked="' +
          (k === su) +
          '" data-tema="' +
          k +
          '"><span class="satir-ik">' +
          ik(i) +
          '</span><span class="satir-govde"><span class="satir-ad">' +
          ad_ +
          '</span><span class="satir-alt">' +
          alt +
          '</span></span>' +
          (k === su ? ik('onay', 'satir-ok') : '') +
          '</button>'
      ).join('') +
      '</div><h3 class="bolum-bas" id="grGece">Gece haritayı karart</h3><div class="bolumlu" role="group" aria-labelledby="grGece">' +
      [
        ['oto', 'Otomatik'],
        ['acik', 'Açık'],
        ['kapali', 'Kapalı']
      ]
        .map(
          ([k, a]) =>
            '<button type="button" data-gg="' + k + '" aria-pressed="' + (k === (store.get('it_gg') || 'oto')) + '">' + a + '</button>'
        )
        .join('') +
      '</div>'
  });
  ov.onclick = e => {
    const g = e.target.closest('[data-gg]');
    if (g) {
      store.set('it_gg', g.dataset.gg);
      ggUygula(true);
      ov.querySelectorAll('[data-gg]').forEach(x => x.setAttribute('aria-pressed', String(x === g)));
      return;
    }
    const b = e.target.closest('[data-tema]');
    if (!b) return;
    if (b.dataset.tema) store.set('it_tema', b.dataset.tema);
    else store.del('it_tema');
    temaUygula();
    pencereKapat(ov);
  };
  pencereAc(ov);
}
$('bGorunum').onclick = gorunumAc;
setInterval(() => {
  if (!document.hidden && !store.get('it_tema')) temaUygula();
}, 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) temaUygula();
});
