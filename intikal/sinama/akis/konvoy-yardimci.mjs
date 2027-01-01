// konvoy alanının sınama yardımcıları.
//
// dunya.mjs'teki hizliKonvoyKur, aracOlarakKatil, konvoyDurumuAc ve konvoydaAracBekle yardımcıları konvoy ekranlarının yeni
// işaretlemesiyle burada AYNI AD VE İMZAYLA yeniden yazıldı (README: "bir yardımcı bozulursa"); kimliklere ve data-* niteliklerine
// tutunurlar. Birleştirmede dunya.mjs'e taşınmaları istenir. Ayrıca: Android geri tuşu, pencere/onay, taşma ve kare döngüsü
// ölçümleri, v220 derlemesinden bilgi notu işlevlerini çıkarma.
import { menuSec, MENU, bekle, dogrula, panelAc, pencereKapat } from '../dunya.mjs';

/** Konvoy ekranlarının seçicileri (kimlik ve data-* nitelikleri). */
export const KONVOY = {
  // "Yol tarifi"nin ekranıdır (v267; body.ytKon): üstte çıkış, duraklar, varış; altta yollar, araç satırı, "Kaydet" ve "Yola çık"
  hizli: {
    ekran: 'body.ytKon #ytAlt',
    ozet: '#ytOzet',
    cikis: '#ytNok [data-is="sec"][data-no="0"]',
    noktalar: '#ytNok .yt-alan',
    durakEkle: '#ytEkle',
    durakSil: '#ytNok [data-is="sil"]',
    yol: '#ytOzet .yt-sec',
    secili: '#ytOzet .yt-sec.secili',
    bant: '#hzBant',
    bantVazgec: '#hzBantX',
    aracSatiri: '#ytAracSec',
    aracPenceresi: '#ovHizli',
    tip: '#hzTip',
    plaka: '#hzPl',
    personel: '#hzPer',
    kaydet: '#ytKay',
    basla: '#ytGit',
    kapatEkran: '#ytKapat',
    tamam: '#ovHizliOk',
    tamamAlt: '#hzOkAlt',
    paylasIzle: '#hzPaylasIzle',
    paylasArac: '#hzPaylasArac',
    kapat: '#hzKapat2'
  },
  arac: {
    kart: '#arcKart',
    katil: '#arcKatil',
    duzenle: '#arcDuzenle',
    ayril: '#arcAyril',
    link: '#arcLink',
    pencere: '#ovArac',
    liste: '#arcListe',
    plaka: '#arcPl',
    plakaHata: '#arcPlHata',
    tip: '#arcTipAra',
    tipKutu: '#arcTipKutu',
    gorev: '#arcGorev',
    tur: '#arcTur',
    varis: '#arcVaris',
    komutan: '#arcKom',
    tel: '#arcTel',
    kaydet: '#arcKaydet',
    gorevPenceresi: '#ovGorev',
    ozet: '#arcListeAna',
    ozetSatir: '#kdAcB',
    detay: '#ovAracD'
  },
  kd: { pencere: '#ovKd', icerik: '#kdIc', ozet: '#kdOzet', liste: '#kdListe', satir: '#kdIc [data-arac]', uyari: '#kdUy' },
  hz: {
    pencere: '#ovHz',
    liste: '#hzListe',
    satir: '#hzListe [data-is="ihlal"]',
    toplu: '#hzListe [data-is="toplu"]',
    isaret: '#hzListe [data-is="isaret"]',
    hepsi: '#hzListe [data-is="hepsi"]',
    topluSil: '#ovHz .p-alt [data-is="toplu-sil"]',
    topluBirak: '#ovHz .p-alt [data-is="toplu-birak"]',
    sinirAc: '#hzAyar [data-is="lim-ac"]',
    sinir: '#hzLimI',
    sinirKaydet: '#hzLimK',
    sinirHata: '#hzLimHata',
    detay: '#ovHzD'
  },
  tekrar: { panel: '#tkPanel', oynat: '#tkOy', kaydirici: '#tkSl', saat: '#tkSaat', yol: '#tkKmV', hiz: '#tkHzV', kapat: '#tkX' },
  // planlar penceresi güzergah alanının: eski (.plK, data-x) ve yeni (.kart, data-is="plBaslatB") işaretlemenin ikisine de tutunur
  plan: {
    pencere: '#ovPlan',
    duzenleyici: '#ovDz',
    ac: '#dzPlanB',
    satir: '#ovPlan [data-id]',
    baslat: ':is([data-x="baslat"], [data-is="baslat"], [data-is="plBaslatB"])'
  }
};

/** Planlar penceresini kullanıcının yolundan açar: Menü → Güzergah düzenle → Planlar (menüdeki "Planlar" öğesi v220'den beri gizli). */
export async function planlarAc(telefon) {
  const p = telefon.page,
    P = KONVOY.plan;
  await menuSec(telefon, 'bDuzenle');
  await p.waitForSelector(P.duzenleyici + '.open');
  await p.click(P.ac);
  await p.waitForSelector(P.pencere + '.open');
}

/** Açık duran arama penceresinde (yer seçme kipi) `ad`ı arar ve adında o geçen ilk satırı seçer. */
export async function yerSec(telefon, ad) {
  const p = telefon.page;
  await p.waitForSelector('#ovAra.open');
  await p.fill('#mAra', ad);
  await p.locator('#mAraSon [data-is="sec"]', { hasText: ad }).filter({ hasNotText: 'Haritadan seç' }).first().click({ timeout: 20000 });
  await p.waitForSelector('#ovAra:not(.open)', { state: 'attached' });
}

/** Hızlı konvoyun yolları bulundu (ya da neden bulunamadığı yazdı). @returns {Promise<string[]>} satırların yazısı */
export async function hizliYollar(telefon, zamanAsimi = 30000) {
  const H = KONVOY.hizli;
  await telefon.page.waitForFunction(
    ([yol, ozet]) => document.querySelector(yol) || document.querySelector(ozet + ' .bildiri'),
    [H.yol, H.ozet],
    { timeout: zamanAsimi }
  );
  return telefon.page.$$eval(H.yol, L => L.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
}

/** Hızlı konvoy ekranındaki araç satırını doldurur ("Araç ve personel" penceresi). */
export async function hizliArac(telefon, { tip = '', plaka = '', personel = '' } = {}) {
  const p = telefon.page,
    H = KONVOY.hizli;
  await p.click(H.aracSatiri);
  await p.waitForSelector(H.aracPenceresi + '.open');
  if (tip) await p.selectOption(H.tip, tip);
  if (plaka) await p.fill(H.plaka, plaka);
  if (personel !== '') await p.fill(H.personel, String(personel));
  await p.click(H.aracPenceresi + ' .p-alt [data-kapat]');
  await p.waitForSelector(H.aracPenceresi + ':not(.open)', { state: 'attached' });
}

/**
 * Hızlı konvoy ekranını açar (Menü → Hızlı konvoy), varışı seçer, yolların bulunmasını bekler; "Yola çık"a basmaz.
 * @returns {Promise<string[]>} yol satırlarının yazısı
 */
export async function hizliKonvoyAc(telefon, { varis = 'Yeşiltepe', tip = '', plaka = '', personel = '' } = {}) {
  const p = telefon.page,
    H = KONVOY.hizli;
  await menuSec(telefon, MENU.hizliKonvoy);
  await p.waitForSelector(H.ekran);
  await yerSec(telefon, varis);
  await p.waitForFunction(([sec, ad]) => [...document.querySelectorAll(sec)].pop().textContent.includes(ad), [H.noktalar, varis]);
  const L = await hizliYollar(telefon);
  if (tip || plaka || personel !== '') await hizliArac(telefon, { tip, plaka, personel });
  return L;
}

/**
 * Hızlı konvoy kurar (Menü → Hızlı konvoy): bulunulan yerden `varis`a güzergah oluşturur, takibi başlatır.
 * Uygulama bu sırada sayfayı kendisi yeniler; adım, yenilemeden sonra açılan "Konvoy başladı" penceresine dek bekler.
 * @returns {Promise<{ ad: string, izlemeLinki: string|null }>}
 */
export async function hizliKonvoyKur(telefon, { varis = 'Yeşiltepe', tip = '', plaka = '', personel = '', linkPaylas = true } = {}) {
  const p = telefon.page,
    H = KONVOY.hizli;
  await hizliKonvoyAc(telefon, { varis, tip, plaka, personel });
  await telefon.yenilenmeBekle(() => p.click(H.basla));
  await p.waitForSelector(H.tamam + '.open', { timeout: 20000 });
  const sonuc = { ad: ((await telefon.depoOku('it_hizli')) || {}).ad || '', izlemeLinki: null };
  if (linkPaylas) {
    await p.click(H.paylasIzle);
    sonuc.izlemeLinki = await bekle(() => telefon.paylasilanLink(), { aciklama: telefon.ad + ': izleme linki paylaşılmadı' });
  }
  return sonuc;
}

/**
 * "Bu telefon bir araçta" penceresini açar: açık değilse araç kartındaki "Seç ve katıl" ya da düzenle düğmesiyle,
 * kart yoksa menüden. Davet linkiyle açılan telefonda uygulama pencereyi birkaç saniye içinde kendisi de açar; ikisi yarışmaz.
 */
export async function aracPenceresiAc(telefon) {
  const p = telefon.page,
    A = KONVOY.arac;
  const acik = () => p.locator(A.pencere + '.open').count();
  if (await acik()) return;
  const d = (await p.locator(A.katil).count()) ? A.katil : (await p.locator(A.duzenle).count()) ? A.duzenle : null;
  if (d) {
    try {
      await p.locator(d).click({ timeout: 4000 });
    } catch (e) {
      if (!(await acik())) throw e; // tıklarken uygulama pencereyi kendisi açtıysa sorun yok
    }
  } else await menuSec(telefon, MENU.aracKatil);
  await p.waitForSelector(A.pencere + '.open');
}

/** "Diğer bilgiler" bölümünü (görev, komutan, telefon) açar; pencere kapalı başlatır. */
export async function aracDiger(telefon) {
  if (!(await telefon.page.locator('#arcDiger').evaluate(d => d.open))) await telefon.page.click('#arcDiger > summary');
}

/**
 * Konvoya araç olarak katılır: araç kartındaki "Seç ve katıl" (davet linkiyle açıldıysa) ya da Menü → "Bu telefon bir araçta".
 * Plakayı yazar, kaydeder; araç satırının sunucuya yazılmasını bekler. Ardından açılan görev/izin formunu kapatır.
 * @returns {Promise<object>} araç satırını yazan isteğin kaydı (ek: 'v<hesap kodu>')
 */
export async function aracOlarakKatil(
  telefon,
  { plaka = '06 TNK 042', tip = '', gorev = 'Sürücü', tur = 'konvoy', varis = '', komutan = '', tel = '' } = {}
) {
  const p = telefon.page,
    S = telefon.sunucu,
    A = KONVOY.arac;
  await aracPenceresiAc(telefon);
  await p.fill(A.plaka, plaka);
  if (tip) {
    await p.fill(A.tip, tip);
    await p.keyboard.press('Escape'); // öneri listesini kapat (pencere açık kalır)
  }
  await aracDiger(telefon);
  await p.selectOption(A.gorev, gorev);
  await p.selectOption(A.tur, tur);
  if (varis) await p.fill(A.varis, varis);
  if (komutan) await p.fill(A.komutan, komutan);
  if (tel) await p.fill(A.tel, tel);
  const suz = { telefon: telefon.ad, ad: 'konum', islem: 'yaz', ek: /^v[0-9a-z]{6}$/ };
  const once = S.istekSay(suz);
  const basvuru = ((await telefon.depoOku('it_gorev')) || {}).durum;
  await p.click(A.kaydet);
  const k = await S.bekle(() => S.istekBul(suz)[once], {
    aciklama: telefon.ad + ': araç satırı sunucuya yazılmadı (konum alınabiliyor mu?)'
  });
  dogrula(k.durum === 200, telefon.ad + ': araç satırı reddedildi: ' + JSON.stringify(k.yanit));
  // hareket izni yoksa uygulama görev formunu açar; hızlı konvoyda izin beklenmez, form da açılmaz (v259, 670 izinGerekmez)
  if (!basvuru) {
    // güzergah bu sırada inebilir: ya form açılır ya da iznin beklenmediği anlaşılır
    await p.waitForFunction(s => izinGerekmez() || !!document.querySelector(s), A.gorevPenceresi + '.open');
    if (await p.locator(A.gorevPenceresi + '.open').count()) await pencereKapat(telefon, A.gorevPenceresi.slice(1));
  }
  await panelAc(telefon); // kartın düğmeleri küçük yaprakta görünmez
  await p.waitForSelector(A.ayril); // araç kartı "konvoydasınız" durumuna geçti
  return k;
}

/** "Konvoy durumu" penceresini açar (Menü → Konvoy durumu). Liste 10 sn'de bir kendiliğinden yenilenir. */
export async function konvoyDurumuAc(telefon) {
  const p = telefon.page;
  if (!(await p.locator(KONVOY.kd.pencere + '.open').count())) await menuSec(telefon, MENU.konvoyDurumu);
  await p.waitForSelector(KONVOY.kd.pencere + '.open');
  return p.locator(KONVOY.kd.icerik);
}

/** Konvoy durumu listesinde, metni (plaka, ad …) içeren araç satırının görünmesini bekler; satırın metnini döndürür. */
export async function konvoydaAracBekle(telefon, metin, { zamanAsimi = 25000 } = {}) {
  await konvoyDurumuAc(telefon);
  const satir = telefon.page.locator(KONVOY.kd.satir, { hasText: metin }).first();
  await satir.waitFor({ timeout: zamanAsimi });
  return (await satir.innerText()).replace(/\s+/g, ' ').trim();
}

// ─────────────────────────────── genel ───────────────────────────────

/** Süren geçiş canlandırmaları (sonsuz olanlar hariç) bitene dek bekler. */
export async function sakin(t) {
  await t.page
    .waitForFunction(
      () => document.getAnimations().every(a => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity),
      null,
      { timeout: 5000 }
    )
    .catch(() => {});
}
/** onay() kutusunda "Evet". */
export async function evet(t) {
  await t.page.waitForSelector('#ovOnay.open');
  await t.page.click('#onE');
  await t.page.waitForSelector('#ovOnay', { state: 'hidden' });
}
/** Android'in geri tuşu: tarayıcı geçmişinde bir adım geri; uygulamanın popstate işi bitene dek beklenir. */
export const geri = t =>
  t.page.evaluate(
    () =>
      new Promise(r => {
        addEventListener('popstate', () => setTimeout(r, 0), { once: true });
        history.back();
      })
  );
/** Açık katman sayısı tarayıcı geçmişine yazılana dek bekler (geri tuşu ancak ondan sonra o katmanı kapatır). */
export const gecmisBekle = (t, n) => t.page.waitForFunction(n => ((history.state && history.state.hk) || 0) === n, n);
/** Görünen bildirim şeridi (toast) metni verilen kalıba uyana dek bekler. */
export const toastBekle = (t, kalip, aciklama) =>
  bekle(async () => kalip.test(await t.toast()), { zamanAsimi: 10000, aciklama: aciklama || t.ad + ' bildirimi: ' + kalip });
/**
 * Öğenin görünen metni, boşlukları sadeleşmiş. CSS'in büyük harfe çevirmesi yok sayılır (yazılan metin döner): görünmeyen
 * (gizli ya da display:none) parçalar alınmaz; öğeler arasına boşluk konur.
 */
export const metin = (t, sec) => metinL(t.page.locator(sec).first());
/** `metin` gibi, ama bir Playwright konumlayıcısı (locator) için. */
export const metinL = loc =>
  loc.evaluate(el => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
      p = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.parentElement && n.parentElement.checkVisibility()) p.push(n.nodeValue);
    return p.join(' ').replace(/\s+/g, ' ').trim();
  });

/**
 * Sayfadaki requestAnimationFrame çağrılarını `ms` boyunca sayar (kare döngüsü yalnız gerektiğinde mi çalışıyor).
 * `icerik` verilirse yalnız kaynak metninde bu dizgi geçen geri çağırmalar sayılır (ör. 'TK.oyn': tekrar oynatmanın
 * kare döngüsü; derleme adları kısaltmaz). Sayaç ilk çağrıda kurulur; uygulamanın kendi çağrıları aynen iletilir.
 */
export async function kareSay(t, ms = 1000, icerik = '') {
  return t.page.evaluate(
    ([ms, icerik]) =>
      new Promise(r => {
        if (!window.__kareSayaci) {
          const asil = window.requestAnimationFrame.bind(window),
            S = (window.__kareSayaci = { n: 0, suz: {} });
          window.requestAnimationFrame = f => {
            S.n++;
            for (const k in S.suz) if (String(f).includes(k)) S.suz[k]++;
            return asil(f);
          };
        }
        const S = window.__kareSayaci;
        if (icerik && !(icerik in S.suz)) S.suz[icerik] = 0;
        const oku = () => (icerik ? S.suz[icerik] : S.n),
          bas = oku();
        setTimeout(() => r(oku() - bas), ms);
      }),
    [ms, icerik]
  );
}

/**
 * Verilen kutunun içinde yatay taşma yok: sayfa ve kaydırılan alanlar yatay kaymaz, (kırpılmadan) görünen hiçbir öğe
 * kutunun dışına çıkmaz, kısaltılmamış metin kendi kutusundan dışarı akmaz (harita içi: kenarda kırpılma olağandır).
 */
export async function tasmaYok(t, kok, ne) {
  const hata = await t.page.evaluate(sec => {
    const H = [],
      ad = el => el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].join('.') : '') + (el.id ? '#' + el.id : '');
    if (document.documentElement.scrollWidth > innerWidth + 1) H.push('sayfa yatay kayıyor (' + document.documentElement.scrollWidth + ')');
    const kutular = [...document.querySelectorAll(sec)];
    if (!kutular.length) return ['kutu yok: ' + sec];
    for (const k of kutular) {
      const kr = k.getBoundingClientRect();
      for (const el of [k, ...k.querySelectorAll('*')]) {
        if (el.closest('.leaflet-container')) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const cs = getComputedStyle(el),
          yazi = ' "' + (el.textContent || '').trim().slice(0, 32) + '"';
        if (/auto|scroll/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1)
          H.push(ad(el) + ' yatay kayıyor (' + el.scrollWidth + ' > ' + el.clientWidth + ')');
        if (el === k) continue;
        let sol = r.left,
          sag = r.right;
        for (let a = el.parentElement; a && a !== k; a = a.parentElement)
          if (getComputedStyle(a).overflowX !== 'visible') {
            const ar = a.getBoundingClientRect();
            sol = Math.max(sol, ar.left);
            sag = Math.min(sag, ar.right);
          }
        if (sag > sol && (sag > kr.right + 1 || sol < kr.left - 1))
          H.push(
            ad(el) +
              ' kutu dışında (' +
              Math.round(sol) +
              '–' +
              Math.round(sag) +
              ' / ' +
              Math.round(kr.left) +
              '–' +
              Math.round(kr.right) +
              ')' +
              yazi
          );
        else if (
          el.clientWidth &&
          el.scrollWidth > el.clientWidth + 1 &&
          cs.overflowX === 'visible' &&
          [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
        )
          H.push(ad(el) + ' metni taşıyor' + yazi);
      }
    }
    return H.slice(0, 8);
  }, kok);
  dogrula(!hata.length, ne + ' yatay taşıyor: ' + hata.join(' | '));
}

// ─────────────────────────────── v220 bilgi notu işlevleri ───────────────────────────────

/** Bilgi notu metnini üreten v220 işlevleri ve kullandıkları (hzNot → hzKanit, hzOzet, hzSure, hzSaat, hzIzLink, dtgNot, hav, AY_TSK). */
export const HZNOT_ADLARI = ['hzNot', 'hzKanit', 'hzOzet', 'hzSure', 'hzSaat', 'hzIzLink', 'dtgNot', 'hav', 'AY_TSK'];

/**
 * Derlenmiş bir sürümün (index.html) içinden adı verilen işlev ve sabitlerin kaynağını olduğu gibi çıkarır (parantez eşleyerek;
 * dizgi ve yorumların içindekiler sayılmaz). v220 derlemesi ad kısaltmadan küçültüldüğü için adlar bulunur.
 */
export function v220Cikar(html, adlar) {
  const s = html;
  const dizgiAtla = j => {
    const q = s[j];
    for (j++; s[j] !== q; j++) if (s[j] === '\\') j++;
    return j;
  };
  const kapanis = i => {
    const yigin = [];
    for (let j = i; j < s.length; j++) {
      const c = s[j];
      if (c === "'" || c === '"') j = dizgiAtla(j);
      else if (c === '`') {
        for (j++; s[j] !== '`'; j++) {
          if (s[j] === '\\') j++;
          else if (s[j] === '$' && s[j + 1] === '{') throw new Error('v220Cikar: şablon içi ifade desteklenmez (' + j + ')');
        }
      } else if (c === '/' && s[j + 1] === '/') j = s.indexOf('\n', j);
      else if (c === '/' && s[j + 1] === '*') j = s.indexOf('*/', j) + 1;
      else if (c === '{' || c === '(' || c === '[') yigin.push(c);
      else if (c === '}' || c === ')' || c === ']') {
        yigin.pop();
        if (!yigin.length) return j + 1;
      }
    }
    throw new Error('v220Cikar: kapanmayan parantez');
  };
  return adlar
    .map(ad => {
      const i = s.indexOf('function ' + ad + '(');
      if (i >= 0) return s.slice(i, kapanis(s.indexOf('{', kapanis(s.indexOf('(', i)))));
      const m = new RegExp('(?:const|let) ' + ad + '\\s*=').exec(s);
      if (!m) throw new Error('v220Cikar: bulunamadı: ' + ad);
      // ifade sonu: parantez dışındaki ilk ; , ya da satır sonu
      let j = s.indexOf('=', m.index) + 1;
      const yigin = [];
      for (; j < s.length; j++) {
        const c = s[j];
        if (c === "'" || c === '"') j = dizgiAtla(j);
        else if (c === '{' || c === '(' || c === '[') yigin.push(c);
        else if (c === '}' || c === ')' || c === ']') yigin.pop();
        else if ((c === ';' || c === ',' || c === '\n') && !yigin.length) break;
      }
      return (
        'const ' +
        s
          .slice(m.index, j)
          .replace(/^(?:const|let)\s+/, '')
          .trim() +
        ';'
      );
    })
    .join('\n');
}
