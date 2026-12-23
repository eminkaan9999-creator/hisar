/* HİSAR 360 · örnek veri. "Örnek veriyle gez" için 18 uydurma kişi ve sonuçları; hiçbir yere kaydedilmez. DOM yoktur. */
import * as H from './hesap.js';

/** Hep aynı diziyi veren sayı üreteci: örnek her açılışta aynı görünür. */
export function ornekVeri(bugun, tohum = 464) {
  let t = tohum; const r = () => (t = (t * 48271) % 2147483647) / 2147483647, kisiler = [], sonuclar = [];
  const gun = (geri) => { const d = new Date(`${bugun}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - geri); return d.toISOString().slice(0, 10); };
  for (let i = 1; i <= 18; i++) {
    const k = { id: `ornek-${i}`, ad: 'Örnek', soyad: String(i).padStart(2, '0'), yas: 19 + Math.floor(r() * 24), cins: i % 6 === 5 ? 'K' : 'E', an: i }, guc = r() * 0.42 - 0.09; kisiler.push(k);
    if (i === 17) continue; // biri sonuçsuz kalsın
    for (const b of H.BRANSLAR) {
      const s = H.sinir(b.k, k.yas, k.cins); if (b.tur !== 'olcu' && !s) continue;
      const kez = ['pushups', 'situps', 'run_seconds'].includes(b.k) ? 5 : r() < 0.75 ? 1 : 0;
      for (let j = kez - 1; j >= 0; j--) {
        const oran = guc + r() * 0.1 - j * 0.03; let deger;
        if (b.tur === 'olcu') deger = { boy: 168 + Math.floor(r() * 18), kilo: 64 + Math.floor(r() * 26), bel: 78 + Math.floor(r() * 20) };
        else if (b.tur === 'secim') deger = oran > 0.05 ? 2 : oran > -0.05 ? 1 : 0;
        else deger = H.yuvarla(s.yon === 'max' ? s.esik * (1 - oran * 0.35) : Math.max(1, s.esik * (1 + oran)), b.tur === 'ondalik' ? 1 : 0);
        sonuclar.push({ id: `${k.id}-${b.k}-${j}`, kisi: k.id, brans: b.k, deger, tarih: gun(j * 30 + 1), yas: k.yas, cins: k.cins, an: 1000 - j });
      }
    }
  }
  return [kisiler, sonuclar];
}
