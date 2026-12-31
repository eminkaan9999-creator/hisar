// A4 belgelerin (js/201 belgeKur: çizelge, rapor, döküm) sınamalarının ortak araçları: sayfada yazanlar tuvale yazılanlardan okunur ([yazı, x, y, sağ ucu])
import { anaEkran, bekle, dokun, menuSec } from '../dunya.mjs';
import { ilerlet } from './cekirdek-yardimci.mjs';

/** [[ad, enlem, boylam, mola], …] → kurulumun noktaları (YÇN, YKN-1 …, YBN) */
export const nokta = (L, bicim = {}) =>
  L.map(([ad, a, b, m = 0], i) => {
    const s = L.length - 1;
    return [i ? (i === s ? 'YBN' : 'YKN-' + i) : 'YÇN', i ? (i === s ? 'YÇN' : 'YKN-' + (s - i)) : 'YBN', ad, bicim[ad] || '', a, b, m];
  });

/** 1860 piksel geniş tuvaller belge sayfalarıdır; yazılan her söz yeri ve sağ ucuyla tutulur. Sayfa yenilenince yeniden çağrılır */
export const tuvalDinle = t =>
  t.page.evaluate(() => {
    const P = CanvasRenderingContext2D.prototype,
      f = P.fillText;
    window.__sayfa = [];
    window.__baska = []; // sayfaya konan harita gibi başka tuvallere yazılanlar
    P.fillText = function (s, x, y, ...a) {
      const c = this.canvas;
      if (c.width === 1860) {
        if (!c.__y) {
          c.__y = [];
          window.__sayfa.push(c);
        }
        c.__y.push([String(s), Math.round(x), Math.round(y), Math.round(x + this.measureText(s).actualBoundingBoxRight)]);
      } else window.__baska.push(String(s));
      return f.call(this, s, x, y, ...a);
    };
  });

/** Belge penceresini açar (ana ekrandaki kutudan, "Tümü"nden ya da `ac` ile), sayfalar ve dosya hazır olana dek bekler → önizlemedeki sayfaların
    yazıları. saatli: telefonun saati sınamanındır */
export async function belgeAc(t, { kutu = true, saatli, ac } = {}) {
  await t.page.evaluate(() => {
    window.__sayfa = [];
    window.__baska = [];
  });
  if (ac) await ac();
  else if (kutu) {
    await anaEkran(t);
    await dokun(t, '.ev-is[data-is=rapor]');
  } else await menuSec(t, 'bRapor', { yol: 'cekmece' });
  await t.page.waitForSelector('#ovRapor.open');
  await bekle(
    async () => {
      if (saatli) await ilerlet(t, 500);
      return t.page.evaluate(() => !!document.querySelector('#raporPay:not([disabled])'));
    },
    { zamanAsimi: 60000, aralik: 150, aciklama: 'belge hazırlanmadı' }
  );
  return sayfalar(t);
}
export const sayfalar = t =>
  t.page.evaluate(() => {
    // raporun arkasındaki bilgi notu sayfaları dar tuvaldedir
    const n = [...document.querySelectorAll('#raporIc .rapor-sayfa img')].filter(im => im.naturalWidth === 1860).length;
    return window.__sayfa.slice(-n).map(c => c.__y);
  });
/** Tablonun `kod` ile başlayan satırı: hücreler soldan sağa */
export const satir = (Y, kod) => {
  const k = Y.find(p => p[0] === kod && p[1] === 74);
  return k
    ? Y.filter(p => p[2] === k[2])
        .sort((a, b) => a[1] - b[1])
        .map(p => p[0])
    : null;
};
/** Satırın altındaki küçük yazılar ("Mola", "23 Ara") */
export const altinda = (Y, kod) => {
  const k = Y.find(p => p[0] === kod && p[1] === 74);
  return Y.filter(p => p[2] === k[2] + 25)
    .sort((a, b) => a[1] - b[1])
    .map(p => p[0]);
};
/** Kutudaki değer; boşsa null (elle yazılacak çizgi) */
export const kutuda = (Y, ad) => {
  const k = Y.find(p => p[0] === ad && p[2] < 420),
    d = k && Y.find(p => p[1] === k[1] && p[2] === k[2] + 42);
  if (!k) throw new Error('"' + ad + '" kutusu yok: ' + Y.slice(0, 14).map(p => p[0]));
  return d ? d[0] : null;
};
/** Bilgi satırı ("Personel" …) */
export const bilgide = (Y, ad) => {
  const k = Y.find(p => p[0] === ad && p[1] === 60),
    d = k && Y.find(p => p[1] === 270 && p[2] === k[2]);
  return d ? d[0] : null;
};
