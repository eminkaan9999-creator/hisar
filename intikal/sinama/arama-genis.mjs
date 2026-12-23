/* Telefondaki arama (js/514 yaAra, js/516 yvAra), insanların yazdığı gibi: yarım söz, eksiz ya da ekli yazılış, kısaltma, Türkçe harfsiz yazılış,
   yazım yanlışı, marka ile ilçe, tür ile il, mahalle, sokak. Yerler UYDURMADIR (ilçe ve il adları gerçek, konumlar değil). Güvenli moddaki
   telefonda arama kutusuna yazılır; ilk satır beklenen yer olmalı, yazılan hiçbir yere gitmemelidir.
   Kullanan: akis/yerler.mjs arama-genis */
import { dogrula } from './dunya.mjs';
import { yerDosyalari } from './yer-dosyasi.mjs';

const AKHISAR = 'Akhisar, Manisa',
  TURGUTLU = 'Turgutlu, Manisa',
  KARSIYAKA = 'Karşıyaka, İzmir',
  BORNOVA = 'Bornova, İzmir',
  GEMLIK = 'Gemlik, Bursa';
const YERLER = [
  { ll: [38.925, 27.845], tur: 'fuel', marka: 'Opet', ad: 'Kocapınar Petrol', ilce: AKHISAR },
  { ll: [38.945, 27.82], tur: 'fuel', marka: 'Shell', ilce: AKHISAR },
  { ll: [38.97, 27.9], tur: 'fuel', ad: 'Akaryakıt · Dereköy yolu', ilce: AKHISAR },
  { ll: [38.95, 27.86], tur: 'hospital', ad: 'Kocapınar Devlet Hastanesi', ilce: AKHISAR, tel: '+902360000001' },
  { ll: [38.93, 27.85], tur: 'charging_station', marka: 'ZES', ilce: AKHISAR },
  { ll: [38.921, 27.842], tur: 'pharmacy', ad: 'Kuyubaşı Eczanesi', ilce: AKHISAR },
  { ll: [38.918, 27.838], tur: 'supermarket', marka: 'BİM', ilce: AKHISAR },
  { ll: [38.923, 27.836], tur: 'supermarket', marka: 'A101', ilce: AKHISAR },
  { ll: [38.922, 27.85], et: 'İlkokul', ad: 'Tepeören İlkokulu', ilce: AKHISAR },
  { ll: [38.9205, 27.8405], tur: 'bank', et: 'Banka', marka: 'Ziraat Bankası', ad: 'Akhisar Şubesi', ilce: AKHISAR },
  { ll: [38.919, 27.841], tur: 'sokak', et: 'Cadde', ad: 'Ilıca Caddesi', ilce: AKHISAR },
  { ll: [38.924, 27.843], tur: 'sokak', et: 'Sokak', ad: 'Zeytin Sokak', ilce: AKHISAR },
  { ll: [38.927, 27.848], tur: 'restaurant', ad: 'Kale Lokantası', ilce: AKHISAR },
  { ll: [38.5, 27.7], tur: 'hospital', ad: 'Dereköy Devlet Hastanesi', ilce: TURGUTLU },
  { ll: [38.505, 27.71], tur: 'fuel', marka: 'Petrol Ofisi', ad: 'Ilıca Akaryakıt', ilce: TURGUTLU },
  { ll: [38.502, 27.705], tur: 'pharmacy', ad: 'Karataş Eczanesi', ilce: TURGUTLU },
  { ll: [38.46, 27.11], tur: 'supermarket', marka: 'Migros', ad: 'Karataş', ilce: KARSIYAKA },
  { ll: [38.462, 27.115], tur: 'supermarket', marka: 'BİM', ilce: KARSIYAKA },
  { ll: [38.47, 27.22], tur: 'hospital', ad: 'Karataş Eğitim ve Araştırma Hastanesi', ilce: BORNOVA },
  { ll: [38.465, 27.215], tur: 'fuel', marka: 'Opet', ad: 'Tepeören Akaryakıt', ilce: BORNOVA, tel: '+902320000000', saat: '24/7' },
  { ll: [38.468, 27.21], tur: 'sokak', et: 'Sokak', ad: 'Zeytin Sokak', ilce: BORNOVA },
  { ll: [38.93, 27.83], tur: 'mall', et: 'AVM', ad: 'Kalea AVM', ilce: AKHISAR },
  { ll: [38.469, 27.212], tur: 'sokak', et: 'Cadde', ad: 'Kocapınar Caddesi', ilce: BORNOVA },
  { ll: [38.464, 27.119], tur: 'sokak', et: 'Cadde', ad: 'Karataş Caddesi', ilce: KARSIYAKA },
  { ll: [38.503, 27.702], et: 'Kamu kurumu', ad: 'Devlet Su İşleri Ilıca Tesisleri', ilce: TURGUTLU },
  { ll: [38.916, 27.844], tur: 'restaurant', ad: 'Karataşlı Köftecisi', ilce: AKHISAR },
  { ll: [38.504, 27.703], et: 'Cami', ad: 'Kara Taşlı Camii', ilce: TURGUTLU },
  { ll: [39.09, 27.87], tur: 'sokak', et: 'Cadde', ad: 'Çınarlı Caddesi', ilce: AKHISAR },
  { ll: [38.921, 27.841], et: 'WC', ad: 'WC · Çınarlı Caddesi', ilce: AKHISAR },
  { ll: [38.926, 27.846], et: 'Kuruyemişçi', ad: 'Gökçe Vadi Kuruyemiş', ilce: AKHISAR },
  { ll: [40.36, 29.02], et: 'Gezilecek yer', ad: 'Gökçe Vadi', ilce: GEMLIK, ulke: 1, onem: 120 },
  { ll: [40.43, 29.15], et: 'Kale', ad: 'Kuyubaşı Kalesi', ilce: GEMLIK, ulke: 1, onem: 250 }
];
const YERLESIMLER = [
  { ll: [38.614, 27.43], ad: 'Manisa', tur: 'y1', ilce: 'Şehzadeler, Manisa' },
  { ll: [38.42, 27.14], ad: 'İzmir', tur: 'y1', ilce: 'Konak, İzmir' },
  { ll: [38.92, 27.84], ad: 'Akhisar', tur: 'y2', ilce: AKHISAR },
  { ll: [38.5, 27.7], ad: 'Turgutlu', tur: 'y2', ilce: TURGUTLU },
  { ll: [38.46, 27.11], ad: 'Karşıyaka', tur: 'y2', ilce: KARSIYAKA },
  { ll: [38.47, 27.22], ad: 'Bornova', tur: 'y2', ilce: BORNOVA },
  { ll: [38.98, 27.95], ad: 'Dereköy', tur: 'y3', ilce: AKHISAR },
  { ll: [38.53, 27.75], ad: 'Dereköy', tur: 'y3', ilce: TURGUTLU },
  { ll: [38.463, 27.118], ad: 'Kocapınar', tur: 'y4', ilce: KARSIYAKA },
  { ll: [40.42, 29.17], ad: 'Kuyubaşı', tur: 'y3', ilce: GEMLIK }
];
// [yazılan, ilk satırın adı, ilk satırın altı]
const SORGULAR = [
  // marka, tür, yer: sıra önemli değil, yakındaki önce
  ['opet', /^Opet · Kocapınar Petrol$/, /^Akaryakıt · Akhisar, Manisa$/],
  ['opet bornova', /^Opet · Tepeören Akaryakıt$/, /^Akaryakıt · Bornova, İzmir$/],
  ["bornova'daki opet", /^Opet · Tepeören Akaryakıt$/, /Bornova/],
  ['izmir opet', /^Opet · Tepeören Akaryakıt$/, /Bornova/],
  ['benzinlik', /^Opet · Kocapınar Petrol$/, /Akhisar/],
  ['akaryakıt', /^Opet · Kocapınar Petrol$/, /Akhisar/], // yakındaki; adında "Akaryakıt" yazan değil
  ['benzinlik turgutlu', /^Petrol Ofisi · Ilıca Akaryakıt$/, /Turgutlu/],
  ['petrol ofisi', /^Petrol Ofisi · Ilıca Akaryakıt$/, /Turgutlu/],
  ['petrolofisi', /^Petrol Ofisi · Ilıca Akaryakıt$/, /Turgutlu/],
  ['po turgutlu', /^Petrol Ofisi · Ilıca Akaryakıt$/, /Turgutlu/],
  ['devlet hastanesi', /^Kocapınar Devlet Hastanesi$/, /^Hastane · Akhisar, Manisa$/],
  ['devlet hastanesi turgutlu', /^Dereköy Devlet Hastanesi$/, /Turgutlu/],
  ['turgutlu devlet hst', /^Dereköy Devlet Hastanesi$/, /Turgutlu/],
  ['karataş eah', /^Karataş Eğitim ve Araştırma Hastanesi$/, /Bornova/],
  ['hastane izmir', /^Karataş Eğitim ve Araştırma Hastanesi$/, /Bornova/],
  ['nöbetçi eczane', /^Kuyubaşı Eczanesi$/, /Akhisar/],
  ['bim', /^BİM$/, /^Market · Akhisar, Manisa$/],
  ['bim karşıyaka', /^BİM$/, /Karşıyaka/],
  ['bim kocapınar', /^BİM$/, /Karşıyaka/], // mahallenin yanındaki, daha yakındaki Akhisar'daki değil
  ['a 101', /^A101$/, /Akhisar/],
  ['migros karataş', /^Migros · Karataş$/, /Karşıyaka/],
  ['ziraat', /^Ziraat Bankası · Akhisar Şubesi$/, /^Banka · Akhisar/],
  ['ziraatbankası', /^Ziraat Bankası · Akhisar Şubesi$/, /Akhisar/],
  ['zes', /^ZES$/, /^Şarj istasyonu/],
  ['dsi', /^Devlet Su İşleri Ilıca Tesisleri$/, /Turgutlu/],
  ['kalea', /^Kalea AVM$/, /Akhisar/], // Gemlik'teki kale değil
  // Türkçe harfsiz, yazım yanlışı, yarım söz
  ['kuyubasi eczanesi', /^Kuyubaşı Eczanesi$/, /Akhisar/],
  ['tepeoren ilkoklu', /^Tepeören İlkokulu$/, /^İlkokul · Akhisar/],
  ['kocapinar hastahanesi', /^Kocapınar Devlet Hastanesi$/, /Akhisar/],
  ['mirgos', /^Migros · Karataş$/, /Karşıyaka/],
  ['opet akh', /^Opet · Kocapınar Petrol$/, /Akhisar/],
  ['tepeö', /^Tepeören İlkokulu$/, /Akhisar/],
  // sokak, cadde
  ['zeytin sokak', /^Zeytin Sokak$/, /^Sokak · Akhisar, Manisa$/],
  ['zeytin sk bornova', /^Zeytin Sokak$/, /Bornova/],
  ['ılıca cd', /^Ilıca Caddesi$/, /^Cadde · Akhisar/],
  ['karataşlı camii', /^Kara Taşlı Camii$/, /Turgutlu/], // adda iki söz; yakındaki köfteci değil
  ['çınarlı caddesi', /^Çınarlı Caddesi$/, /^Cadde · Akhisar/], // yakındaki, adı bilinmediği için o caddeyle yazılan WC değil
  ['ılıca bulvarı', /^Ilıca Caddesi$/, /^Cadde · Akhisar/], // böyle bir bulvar yok: aynı adlı cadde
  // yerleşim ve uzaktaki ünlü yer
  ['akhisar', /^Akhisar$/, /^İlçe · Manisa$/],
  ['akhisara', /^Akhisar$/, /^İlçe · Manisa$/],
  ['manisa', /^Manisa$/, /^Şehir$/],
  ['dereköy', /^Dereköy$/, /^Köy · Akhisar, Manisa$/],
  ['dereköy turgutlu', /^Dereköy$/, /^Köy · Turgutlu, Manisa$/],
  ['gökçe vadi', /^Gökçe Vadi$/, /Gemlik/], // adını taşıyan yakındaki dükkan değil
  ['kuyubaşı kalesi', /^Kuyubaşı Kalesi$/, /^Kale · Gemlik, Bursa$/],
  // bir sözü hiçbir yerde olmayan: en benzeyeni
  ['opet kocapınar lastikçi', /^Opet · Kocapınar Petrol$/, /Akhisar/]
];

/** telefon(ad, seçenekler): akışın telefon açıcısı. Dönüş: özet (kaç arama, ortalama süre) */
export async function aramaGenis({ telefon, sunucu, resim }) {
  const D = yerDosyalari(YERLER, YERLESIMLER),
    istenen = [];
  let dizinYok = true; // önce söz dizini hiç inmemiş telefon
  const G = await telefon('G', {
      guvenliMod: true,
      konum: [38.92, 27.84],
      yer: ad => {
        istenen.push(ad);
        return dizinYok && ad.startsWith('k/') ? null : D[ad];
      }
    }),
    p = G.page;
  const ac = async () => {
    await p.evaluate(() => document.getElementById('bYerAra').click());
    await p.waitForSelector('#ovAra.open');
  };
  /* Yazar, sonucu bekler. Boşaltılan kutu listeyi hemen sıfırlar: bekleme önceki aramanın sonucuna takılmaz. "Akaryakıt" gibi kategori ve özellik
     satırları sayılmaz */
  const yaz = async q => {
    await p.fill('#mAra', '');
    const t = Date.now();
    await p.fill('#mAra', q);
    await p.waitForFunction(() => /sonuç|bulunamadı|Bağlantı yok|yapılamadı/i.test(document.getElementById('araDurum').textContent));
    const ms = Date.now() - t,
      L = await p.$$eval('#mAraSon .liste:not(.ara-ozellik) .satir', L =>
        L.map(b => [b.querySelector('.satir-ad').textContent, (b.querySelector('.satir-alt') || {}).textContent || ''])
      );
    return { L, ms };
  };
  const metin = s => p.evaluate(s => document.querySelector(s).textContent, s);
  const yazili = L =>
    L.slice(0, 3)
      .map(x => x.join(' | '))
      .join(' ; ') || 'hiç satır yok';

  // 1) söz dizini telefonda yokken ve bağlantı kesikken: telefondaki bölgelerde (yakındaki eczane arandı, bölgesi indi) yine bulunur
  await ac();
  const e = await yaz('eczane');
  dogrula(e.L[0] && e.L[0][0] === 'Kuyubaşı Eczanesi', 'en yakın eczane ilk satırda değil: ' + yazili(e.L));
  await G.context.setOffline(true);
  const b = await yaz('bim');
  dogrula(b.L[0] && b.L[0].join() === 'BİM,Market · Akhisar, Manisa', 'bağlantı yokken telefondaki yer bulunamadı: ' + yazili(b.L));
  dogrula(
    /Yalnız telefonda kayıtlı yerler arandı/.test(await metin('#mAraSon')),
    'bağlantı yokken aramanın eksik olabileceği yazmıyor: ' + (await metin('#mAraSon')).slice(0, 200)
  );
  if (resim) await resim(G, 'arama-genis', 'baglantisiz');
  dizinYok = false;
  await G.context.setOffline(false);
  await p.click('#mAraSon [data-is="yeniden"]');
  await p.waitForFunction(() => /\d+ sonuç/.test(document.getElementById('araDurum').textContent));

  // 2) aramalar
  const yanlis = [];
  let sure = 0;
  for (const [q, ad, alt] of SORGULAR) {
    const { L, ms } = await yaz(q);
    sure += ms;
    if (!L[0] || !ad.test(L[0][0]) || !alt.test(L[0][1])) yanlis.push('"' + q + '" → ' + yazili(L));
    if (q === 'opet' && resim) await resim(G, 'arama-genis', 'opet');
  }
  dogrula(!yanlis.length, yanlis.length + ' aramada ilk satır beklenen yer değil:\n  ' + yanlis.join('\n  '));
  // sınırın dışındaki aynı ad da listededir, yakındaki öndedir
  const o = await yaz('opet');
  dogrula(o.L.length === 2 && /Bornova/.test(o.L[1][1]), 'iki Opet de listelenmeliydi: ' + yazili(o.L));
  dogrula(!/en yakın benzerleri/.test(await metin('#mAraSon')), 'bulunan yer "benzeri" diye yazıldı');
  // yazılanın bütünü hiçbir yerde yoksa listenin üstünde bu yazar: başka ilçedeki yer, aranan sanılmasın
  await yaz('opet kocapınar lastikçi');
  dogrula(
    /^Tam uyan yer yok, en yakın benzerleri/.test((await metin('#mAraSon')).trim()),
    'benzer yerlerin başlığı yok: ' + (await metin('#mAraSon')).slice(0, 160)
  );
  // caddenin adı yer sayılmaz: Kocapınar Mahallesi'ndeki başka cadde listelenmez
  const c = await yaz('kocapınar caddesi');
  dogrula(c.L.length && c.L.every(x => /Kocapınar/.test(x[0])), 'aranan caddenin yerine başka cadde yazıldı: ' + yazili(c.L));
  const y = await yaz('qzxwvb');
  dogrula(!y.L.length && /Sonuç bulunamadı/.test(await metin('#mAraSon')), 'olmayan yer için sonuç yazıldı: ' + yazili(y.L));
  // koordinat bugünkü gibi
  const k = await yaz('38.925, 27.845');
  dogrula(k.L.length >= 1 && /38[.,]925/.test(k.L[0].join(' ')), 'koordinat satırı yok: ' + yazili(k.L));

  // 3) sonuca dokununca yerin kartı açılır, son aramalara yazılır
  await yaz('opet bornova');
  await p.locator('#mAraSon .liste:not(.ara-ozellik) .satir').first().click();
  await p.waitForSelector('#ovPoi.open');
  dogrula(/Opet · Tepeören Akaryakıt/.test(await metin('#pdBas')), 'yer kartında ad yok: ' + (await metin('#pdBas')));
  dogrula(
    (await p.getAttribute('#pdTel', 'href')) === 'tel:+902320000000' && /24 saat açık/.test(await metin('#pdIc')),
    'yer kartında telefon ya da çalışma saati yok: ' + (await metin('#pdIc'))
  );
  const son = (await G.depoOku('it_sonAra')) || [];
  dogrula(son[0] && son[0].ad === 'Opet · Tepeören Akaryakıt', 'son aramalara yazılmadı: ' + JSON.stringify(son[0]));
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('#ovPoi.open'));

  // 4) "Güzergahı düzenle"deki yer kutusu aynı aramayı kullanır
  await p.evaluate(() => document.getElementById('bDuzenle').click());
  await p.waitForSelector('#ovDz.open');
  await p.fill('#dzAra', 'migros karşıyaka');
  await p.waitForFunction(() => /Migros · Karataş/.test((document.querySelector('#dzSonuc .yrS') || {}).textContent || ''));

  // 5) yazılan hiçbir yere gitmedi: dış yer servisine istek yok, kendi sitemizden yalnız sabit adlı dosyalar istendi
  const dis = sunucu.istekBul({ telefon: 'G', tur: 'dis', islem: 'yer' });
  dogrula(!dis.length, 'güvenli modda yer servisine istek gitti: ' + dis.map(x => x.yol).join(' | '));
  const garip = istenen.filter(a => !/^(bas|ulke|tur|yerlesim|b\/\d+|k\/\d+)\.gz$/.test(a));
  dogrula(!garip.length, 'beklenmeyen dosya istendi: ' + garip.join(', '));
  return { n: SORGULAR.length, ms: Math.round(sure / SORGULAR.length) };
}
