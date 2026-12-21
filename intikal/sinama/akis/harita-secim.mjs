#!/usr/bin/env node
// "harita" alanı: harita türü seçiminin kuralları (sahibin kesin kararı). v221 düzeltmesinin elle çalıştırılan sınamasının
// (duzeltme/dene.js, 28 denetim) kalıcı karşılığıdır; güzergah sinama/dunya.mjs'deki uydurma ORNEK_NOKTALAR'dır.
//   · ilk kurulum uydu; v220'nin "oto"ya aldığı telefon ve eski sürümlerin kendiliğinden yazdığı "gece" BİR KEZ uyduya döner (it_vkGeri)
//   · elle seçilen tür (Uydu · Yol haritası · Gece · Otomatik) yeniden açılışta kalır; tür yalnız kullanıcı eylemiyle değişir
//   · gece görüşü (otomatik ya da elle) haritanın türünü değiştirmez, yalnız kısar (filtre yok)
//   · hiçbir zamanlayıcı türü değiştirmez; "Otomatik" yalnız seçilince gün ışığına göre değişir ve bunu bildirir
// Saat sabitlenir (Playwright saati): gündüz 12.00, gece 23.00 (İstanbul). Görünen harita karo adreslerinden okunur.
//
//   node derle.mjs && node sinama/akis/harita-secim.mjs
//   --kapi=8824 (uygulama sunucusunun kapısı) · --v220=<v220 kökü> (karşılaştırma: özgün v220 aynı durumda geceye geçiyor mu)
// Çıkış kodu: 0 geçti · 1 en az bir denetim tutmadı ya da beklenmeyen hata.

import { dunyaKur, kurulumUret, tarayiciAc, telefonAc, uygulamaSun, bekle, ORNEK_NOKTALAR } from '../dunya.mjs';

const arg = ad => {
  const a = process.argv.find(x => x.startsWith('--' + ad + '='));
  return a ? a.split('=').slice(1).join('=') : null;
};
const KAPI = +(arg('kapi') || 8824);
const V220 = arg('v220');
const GUNDUZ = new Date('2026-12-17T09:00:00Z'),
  GECE = new Date('2026-12-17T20:00:00Z'); /* güzergahın bulunduğu yerde öğle ve gece yarısına yakın */
const bas = Date.now();
let gecen = 0,
  kalan = 0;
const yaz = (ad, ok, ek) => {
  if (ok) gecen++;
  else kalan++;
  console.log(
    '[' + ((Date.now() - bas) / 1000).toFixed(1).padStart(5) + ' sn] ' + (ok ? 'TAMAM ' : 'HATA  ') + ad + (ok || !ek ? '' : ' → ' + ek)
  );
};

const kurulum = kurulumUret({ noktalar: ORNEK_NOKTALAR, kanalli: false });
const dunya = await dunyaKur({ kurulum, uygulama: { port: KAPI } });
const { sunucu } = dunya;
const eskiUygulama = V220 ? await uygulamaSun({ kok: V220, port: KAPI + 1 }) : null;
const tarayici = await tarayiciAc({ proxy: { server: 'http://127.0.0.1:8829', bypass: '127.0.0.1,localhost' } });

/** Bir telefon açar: yerel depo tohumu, sabit saat, isteğe göre güzergah (it_cfg). */
async function ac({ tohum = {}, saat = GUNDUZ, rota = false, url = dunya.url, saatKur = false } = {}) {
  const T = await telefonAc(tarayici, sunucu, {
    url,
    kurulum: rota ? kurulum : null,
    kurulumYolu: rota ? 'yerel' : 'yok',
    depo: tohum,
    ac: false
  });
  if (saatKur) await T.context.clock.install({ time: saat });
  else await T.context.clock.setFixedTime(saat);
  await T.git('');
  await T.page.waitForTimeout(800);
  return T;
}
/** Kayıtlı seçim, işaretli katman düğmesi ve ekranda görünen harita (karo adresinden). */
const durum = T =>
  T.page.evaluate(() => {
    const g = k => {
      try {
        return JSON.parse(localStorage.getItem(k));
      } catch (_) {
        return null;
      }
    };
    const on = document.querySelector('#altlik button.on');
    const kap = document.getElementById('mapw');
    const src = [...document.querySelectorAll('#map .leaflet-tile-pane img')].map(i => i.src).join(' ');
    const gorunen = kap.classList.contains('vk')
      ? 'cizim'
      : /World_Imagery/.test(src)
        ? 'uydu'
        : /Dark_Gray|dark_all/.test(src)
          ? 'gece'
          : /World_Street_Map|openstreetmap|voyager/.test(src)
            ? 'harita'
            : '?';
    return {
      altlik: g('it_altlik'),
      geri: g('it_vkGeri'),
      elle: g('it_altlikElle'),
      dugme: on ? on.dataset.a : null,
      gorunen,
      gg: document.body.classList.contains('gg')
    };
  });
const hatasiz = (T, ad) => yaz(ad + ': sayfa hatası yok', T.hatalar().length === 0, T.hatalar().join(' | '));
/** Kullanıcı gibi: katman düğmesi → "Harita türü" penceresi → satır. */
async function katmanSec(T, a) {
  await T.page.evaluate(() => document.getElementById('bKatman').click()); // Menü → Diğer işler → Harita türü (v242)
  await T.page.waitForSelector('#ovKatman.open .satir[data-a="' + a + '"]');
  await T.page.click('#ovKatman .satir[data-a="' + a + '"]');
  await T.page.waitForFunction(() => !document.getElementById('ovKatman').classList.contains('open'));
  await T.page.waitForTimeout(300);
}

try {
  console.log('harita seçimi sınaması · ' + dunya.url);
  let T, d;

  // 1) ilk kurulum: uydu
  T = await ac();
  d = await durum(T);
  yaz('ilk kurulum: uydu', d.altlik === 'uydu' && d.dugme === 'uydu' && d.gorunen === 'uydu' && d.geri === 1, JSON.stringify(d));
  const atf = await T.page.evaluate(() => {
    const a = document.querySelector('#map .leaflet-control-attribution');
    return a ? Math.round(a.getBoundingClientRect().height) : -1;
  });
  yaz('kaynak yazısı ince (≤ 18 px)', atf > 0 && atf <= 18, 'yükseklik ' + atf);
  hatasiz(T, 'ilk kurulum');
  await T.kapat();

  // 2) v220'nin otomatiğe aldığı telefon: gündüz de gece de uyduya döner
  for (const [ad, saat] of [
    ['gündüz', GUNDUZ],
    ['gece', GECE]
  ]) {
    T = await ac({ tohum: { it_vkGoc: 1, it_altlik: 'oto' }, saat });
    d = await durum(T);
    yaz('v220 otomatiği → uydu (' + ad + ')', d.altlik === 'uydu' && d.dugme === 'uydu' && d.gorunen === 'uydu', JSON.stringify(d));
    hatasiz(T, '  v220 otomatiği (' + ad + ')');
    await T.kapat();
  }
  // 2b) daha önce elle uydu seçmiş, v220 yine de otomatiğe almış
  T = await ac({ tohum: { it_vkGoc: 1, it_altlik: 'oto', it_altlikElle: GECE.getTime() - 86400e3, it_gunduz: 'uydu' }, saat: GECE });
  d = await durum(T);
  yaz('eski elle seçim + v220 otomatiği → uydu', d.altlik === 'uydu' && d.dugme === 'uydu' && d.gorunen === 'uydu', JSON.stringify(d));
  await T.kapat();

  // 3) eski sürümün gece kendiliğinden yazdığı "gece" → uydu
  T = await ac({ tohum: { it_altlik: 'gece' } });
  d = await durum(T);
  yaz('kendiliğinden kalmış gece → uydu', d.altlik === 'uydu' && d.dugme === 'uydu' && d.gorunen === 'uydu', JSON.stringify(d));
  await T.kapat();

  // 4) elle seçilmiş yol haritası kalır
  T = await ac({ tohum: { it_vkGoc: 1, it_altlik: 'harita', it_gunduz: 'harita', it_altlikElle: GUNDUZ.getTime() - 3600e3 } });
  d = await durum(T);
  yaz('elle seçilmiş yol haritası kalır', d.altlik === 'harita' && d.dugme === 'harita' && d.gorunen === 'harita', JSON.stringify(d));
  hatasiz(T, '  yol haritası');
  await T.kapat();

  // 5) geçişten SONRA katman penceresinden elle seçilen tür kalır (geçiş yalnız bir kez); seçili satır işaretli
  //    (güzergâhlı açılır: kurulumsuz telefonda hesap penceresi haritanın önündedir)
  for (const sec of ['oto', 'gece', 'harita', 'uydu']) {
    T = await ac({ tohum: { it_vkGoc: 1, it_altlik: 'oto' }, saat: GECE, rota: true });
    await katmanSec(T, sec);
    const once = await durum(T);
    await T.yenile();
    await T.page.waitForTimeout(600);
    d = await durum(T);
    yaz(
      'elle "' + sec + '" seçimi yeniden açılışta kalır',
      once.altlik === sec && typeof once.elle === 'number' && d.altlik === sec && d.dugme === sec,
      JSON.stringify([once, d])
    );
    if (sec === 'oto' || sec === 'gece') yaz('  "' + sec + '" gece saatinde koyu harita gösterir', d.gorunen === 'gece', JSON.stringify(d));
    await T.page.evaluate(() => document.getElementById('bKatman').click()); // Menü → Diğer işler → Harita türü (v242)
    await T.page.waitForSelector('#ovKatman.open');
    const isaretli = await T.page.evaluate(() =>
      [...document.querySelectorAll('#ovKatman .satir[data-a]')]
        .filter(b => b.classList.contains('secili') && b.getAttribute('aria-checked') === 'true')
        .map(b => b.dataset.a)
    );
    yaz('  katman penceresinde yalnız "' + sec + '" işaretli', isaretli.length === 1 && isaretli[0] === sec, JSON.stringify(isaretli));
    hatasiz(T, '  elle ' + sec);
    await T.kapat();
  }

  // 6) gece + güzergah + gece görüşü otomatik: gece görüşü açılır, harita uyduda kalır (eski sürüm gece haritasına geçiyordu)
  T = await ac({ tohum: { it_vkGoc: 1, it_altlik: 'oto' }, saat: GECE, rota: true });
  await bekle(() => T.page.evaluate(() => document.body.classList.contains('gg')), { zamanAsimi: 20000 }).catch(() => {});
  await T.page.waitForTimeout(1200);
  d = await durum(T);
  yaz('gece + güzergah: gece görüşü açıldı', d.gg === true, JSON.stringify(d));
  yaz('gece + güzergah: harita uyduda kaldı', d.altlik === 'uydu' && d.dugme === 'uydu' && d.gorunen === 'uydu', JSON.stringify(d));
  const kisik = await T.page.evaluate(() => {
    const p = document.querySelector('#map .leaflet-tile-pane'),
      s = getComputedStyle(p),
      m = getComputedStyle(document.getElementById('map'));
    return { opaklik: +s.opacity, filtre: s.filter, haritaFiltre: m.filter };
  });
  yaz(
    'gece görüşü haritayı yalnız kısar (filtre yok)',
    kisik.opaklik < 1 && kisik.opaklik > 0.5 && kisik.filtre === 'none' && kisik.haritaFiltre === 'none',
    JSON.stringify(kisik)
  );
  hatasiz(T, '  gece + güzergah');
  await T.kapat();
  if (eskiUygulama) {
    // karşılaştırma (sınamanın ayırt ediciliği): özgün v220 aynı durumda gece haritasına geçiyor, ilk açılışta otomatiğe alıyor
    T = await ac({ url: eskiUygulama.url, tohum: { it_vkGoc: 1, it_altlik: 'uydu' }, saat: GECE, rota: true });
    await bekle(() => T.page.evaluate(() => document.body.classList.contains('gg')), { zamanAsimi: 20000 }).catch(() => {});
    await T.page.waitForTimeout(1500);
    d = await T.page.evaluate(() => ({
      altlik: JSON.parse(localStorage.getItem('it_altlik')),
      gg: document.body.classList.contains('gg')
    }));
    yaz('(karşılaştırma) özgün v220 aynı durumda geceye geçiyor', d.gg === true && d.altlik === 'gece', JSON.stringify(d));
    await T.kapat();
    T = await ac({ url: eskiUygulama.url, saat: GECE });
    d = await T.page.evaluate(() => JSON.parse(localStorage.getItem('it_altlik')));
    yaz('(karşılaştırma) özgün v220 ilk açılışta otomatik', d === 'oto', JSON.stringify(d));
    await T.kapat();
  } else console.log('        (karşılaştırma atlandı: --v220=<kök> verilmedi)');

  // 7) gece görüşü elle açılınca harita değişmez
  T = await ac({ tohum: { it_vkGoc: 1, it_altlik: 'oto' }, rota: true });
  await T.page.evaluate(() => document.getElementById('bGG').click());
  await T.page.waitForTimeout(400);
  d = await durum(T);
  yaz('gece görüşü elle açık: harita uyduda', d.gg === true && d.altlik === 'uydu' && d.gorunen === 'uydu', JSON.stringify(d));
  hatasiz(T, '  gece görüşü elle');
  await T.kapat();

  // 8) "Otomatik" yalnız seçilince: gündüz uydu (son gündüz haritası), gece koyu harita
  T = await ac({ tohum: { it_vkGeri: 1, it_vkGoc: 1, it_altlik: 'oto' }, saat: GUNDUZ, rota: true });
  d = await durum(T);
  yaz(
    'Otomatik + gündüz: uydu görüntüsü (yol haritası değil)',
    d.altlik === 'oto' && d.dugme === 'oto' && d.gorunen === 'uydu',
    JSON.stringify(d)
  );
  await T.kapat();
  T = await ac({ tohum: { it_vkGeri: 1, it_vkGoc: 1, it_altlik: 'oto' }, saat: GECE, rota: true });
  d = await durum(T);
  yaz(
    'Otomatik + gece: seçim Otomatik kalır, koyu harita görünür',
    d.altlik === 'oto' && d.dugme === 'oto' && d.gorunen === 'gece',
    JSON.stringify(d)
  );
  await T.kapat();

  // 9) zamanlayıcılar: uydu seçiliyken gün batsa da harita değişmez; Otomatik seçiliyken değişir ve bildirir
  T = await ac({ tohum: { it_vkGeri: 1, it_vkGoc: 1, it_altlik: 'uydu' }, saat: GUNDUZ, rota: true, saatKur: true });
  await T.context.clock.setSystemTime(GECE);
  await T.context.clock.fastForward(130000);
  await T.page.waitForTimeout(600);
  d = await durum(T);
  yaz('uydu seçiliyken gün batınca harita değişmez', d.altlik === 'uydu' && d.gorunen === 'uydu', JSON.stringify(d));
  await T.kapat();
  T = await ac({ tohum: { it_vkGeri: 1, it_vkGoc: 1, it_altlik: 'oto' }, saat: GUNDUZ, rota: true, saatKur: true });
  d = await durum(T);
  await T.context.clock.setSystemTime(GECE);
  await T.context.clock.fastForward(61000);
  const ileti = await bekle(() => T.toast(), { zamanAsimi: 5000 }).catch(() => '');
  await T.page.waitForTimeout(400);
  const d2 = await durum(T);
  yaz(
    'Otomatik: gün batınca koyu haritaya geçer ve bildirir',
    d.gorunen === 'uydu' && d2.altlik === 'oto' && d2.gorunen === 'gece' && /Gün battı/.test(ileti),
    JSON.stringify([d, d2, ileti])
  );
  hatasiz(T, '  zamanlayıcı');
  await T.kapat();

  const disIstek = sunucu.istekBul(k => k.engellendi && !/v220/.test(k.telefon || ''));
  if (!eskiUygulama)
    yaz(
      'taklit edilmeyen dış istek yok',
      disIstek.length === 0,
      disIstek
        .map(k => k.ad + k.yol)
        .slice(0, 8)
        .join(' | ')
    );
} catch (e) {
  kalan++;
  console.error('BEKLENMEYEN HATA:', (e && e.stack) || e);
} finally {
  await tarayici.close();
  await dunya.kapat();
  if (eskiUygulama) await eskiUygulama.kapat();
}
console.log('\n' + gecen + ' geçti, ' + kalan + ' kaldı');
process.exit(kalan ? 1 : 0);
