/* HİSAR 360 · internetsiz spor uygulaması. Ağ isteği yapmaz (index.html'deki CSP connect-src 'none'); kayıtlar depo.js ile
 * yalnız bu cihazda durur. Kullanıcının yazdığı metin sayfaya her zaman metin olarak girer (innerHTML kullanılmaz). */
import * as H from './hesap.js';
import * as D from './depo.js';
import * as G from './gorsel.js';
import { ornekVeri } from './ornek.js';

const SURUM = '2.1';
const $ = (s, r = document) => r.querySelector(s);
const sirala = new Intl.Collator('tr', { sensitivity: 'base', numeric: true });
const V = { kisiler: [], belgeler: [], sonuc: new Map() }; // sonuc: kişi → sonuçlar (yeni → eski)

function el(ad, oz = {}, ...cocuk) {
  const n = document.createElement(ad);
  for (const [k, d] of Object.entries(oz)) {
    if (d === undefined || d === null || d === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), d);
    else if (k === 'metin') n.textContent = d;
    else if (k === 'degisken') for (const [a, v] of Object.entries(d)) n.style.setProperty(a, v);
    else if (k in n && typeof d !== 'string') n[k] = d;
    else n.setAttribute(k, d === true ? '' : d);
  }
  n.append(...cocuk.flat().filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
  return n;
}
const CIZIM = {
  ozet: 'M12 3a9 9 0 1 0 9 9M12 7.500a4.500 4.500 0 1 0 4.500 4.500M12 12l7.500-7.500', branslar: 'M4 20V11M9.300 20V5M14.700 20v-6.500M20 20V8', standart: 'M3 16.500 16.500 3 21 7.500 7.500 21zM7 12.500l2 2M10 9.500l3 3M13 6.500l2 2',
  okuyucu: 'M12 6.200C10 4.700 7 4.200 3.500 4.500v14c3.500-.3 6.500.2 8.500 1.700 2-1.500 5-2 8.500-1.700v-14C17 4.200 14 4.700 12 6.200zM12 6.200v14',
  geri: 'm14.500 5-7 7 7 7', ileri: 'm9.500 5 7 7-7 7', kapat: 'M6 6l12 12M18 6 6 18', arti: 'M12 5v14M5 12h14', ayar: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400M9 19.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400',
  sil: 'M4.500 6.500h15M9.500 6V4h5v2M6.500 6.500 7.500 20h9l1-13.500M10 10.500v5.500M14 10.500v5.500', geriSil: 'M9 5.500h11.500v13H9L3 12zM11.800 9.300l5.400 5.400M17.200 9.300l-5.400 5.400', tarih: 'M4.500 6h15v14h-15zM8 3.500V8M16 3.500V8M4.500 10.500h15',
  belge: 'M14 3H6.500v18h11V6.500zM14 3v3.500h3.500M9.500 12h5M9.500 15.500h5', paylas: 'M12 14.500V3.500M8 7l4-3.800L16 7M8 10.500H5.500v10h13v-10H16', tamam: 'm5 12.500 4.500 4.500L19 7.500', kisi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.500 20.500c.6-4 3.700-6.200 7.500-6.200s6.900 2.200 7.500 6.200',
  pushups: 'M19 10a1.800 1.800 0 1 0 0-3.600A1.800 1.800 0 0 0 19 10M16.800 11.200 4 16.800M15 12v4.800M2.500 19.500h19', situps: 'M8 8.200a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600M9 10l3.800 6.200 4.700-5.400 3.200 6M2.500 19.500h19',
  pullups: 'M3 4h18M8 4l2 6.500M16 4l-2 6.500M12 11.600a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600M12 13.200v4.300M10 21l2-3.500 2 3.500', run_seconds: 'M14.800 6.200a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600M7.500 9.300l4.300-1.700 2.200 2.200 3.500.700M12.600 8l-1.900 5.200 3.300 2.600-.700 5.200M10.700 13.200l-1.700 3.300-4.500.500',
  sprint_seconds: 'M13.500 3 5.500 13.500H11L10 21l8.500-11H13z', agility_seconds: 'M3.500 6.500H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h11M17 15.300l3.200 3.200-3.200 3.200', throw_distance: 'M3 20.500h18M4.500 17C7 8.500 14 5.500 19.500 12M19.700 7.700 19.500 12l-4.300-.2', throw_hits: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9M12 12v.1',
  mekik_kosusu: 'M3.500 4.500v15M20.500 4.500v15M7 9h9.500M13.700 6.200 16.500 9l-2.800 2.800M17 15.500H7.500M10.300 12.700l-2.800 2.800 2.800 2.800', olcu: 'M12 6.300a1.900 1.900 0 1 0 0-3.800 1.900 1.900 0 0 0 0 3.800M8.500 21V9.500h7V21M12 14.500V21M3.500 5v14M3.500 5H5.500M3.500 12h1.500M3.500 19h2'
};
const simge = (ad, sinif = '') => G.sv('svg', { class: `i ${sinif}`, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, G.sv('path', { d: CIZIM[ad] }));
const bugun = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const tarihYaz = (t) => t.split('-').reverse().join('.');
const kisaTarih = (t) => { const [y, a, g] = t.split('-'); return `${g}.${a}${y === bugun().slice(0, 4) ? '' : `.${y.slice(2)}`}`; };
const buyuk = (m) => m.replace(/^./, (c) => c.toLocaleUpperCase('tr'));
const adSoyad = (k) => `${k.ad} ${k.soyad}`;
const basHarf = (k) => (/^\d/.test(k.soyad) ? k.soyad.slice(0, 2) : (k.ad[0] + (k.soyad[0] || '')).toLocaleUpperCase('tr'));
const cinsYaz = (c) => (c === 'K' ? 'kadın' : 'erkek');
const virgul = (n, b = 1) => String(H.yuvarla(n, b)).replace('.', ',');
const kisi = (id) => V.kisiler.find((k) => k.id === id);
const sonuclari = (id) => V.sonuc.get(id) || [];
const bransSonuclari = (id, b) => sonuclari(id).filter((s) => s.brans === b);
const sonlar = (id) => { const m = {}; for (const s of sonuclari(id)) m[s.brans] ??= s; return m; };
const karari = (s) => H.karar(s.brans, s.deger, s.yas, s.cins);
const DURUM = { gecti: 'Geçti', sinirda: 'Sınırda', kaldi: 'Kaldı', yok: 'Sonuç yok' };
/** Küçük olan mı iyi (süreler)? */
const azIyi = (b) => b.tur === 'sure' || b.k === 'sprint_seconds';
const HAREKET = { pushups: 'sinav', situps: 'mekik', run_seconds: 'kosu', sprint_seconds: 'kosu', agility_seconds: 'kosu', mekik_kosusu: 'kosu' };

/* ── Kayıt: örnek gezintide hiçbir şey yazılmaz ── */
let ornek = false;
const Y = Object.fromEntries(['kisiYaz', 'kisiSil', 'sonucYaz', 'sonucSil', 'kalici'].map((a) => [a, (...x) => (ornek ? Promise.resolve() : D[a](...x))]));
const sonucSirasi = (a, b) => b.tarih.localeCompare(a.tarih) || b.an - a.an;
function sonucKoy(s) { const l = sonuclari(s.kisi).filter((x) => x.id !== s.id); l.push(s); l.sort(sonucSirasi); V.sonuc.set(s.kisi, l); }
function sonucAl(s) { V.sonuc.set(s.kisi, sonuclari(s.kisi).filter((x) => x.id !== s.id)); }
function yerlestir(kisiler, sonuclar) {
  V.kisiler = kisiler.sort((a, b) => sirala.compare(adSoyad(a), adSoyad(b))); V.sonuc = new Map();
  for (const s of sonuclar) { if (!V.sonuc.has(s.kisi)) V.sonuc.set(s.kisi, []); V.sonuc.get(s.kisi).push(s); }
  for (const l of V.sonuc.values()) l.sort(sonucSirasi);
}
async function yukle() { const t = await D.hepsi(); yerlestir(t.kisiler, t.sonuclar); V.belgeler = t.belgeler.sort((a, b) => b.an - a.an); }
function git(h) { if (location.hash === h) ciz(); else location.hash = h; }
function ornekAc() { ornek = true; sonOzet = null; suz = null; kaydirma.clear(); yerlestir(...ornekVeri(bugun())); git('#ozet'); }
async function ornekKapat() { ornek = false; sonOzet = null; suz = null; kaydirma.clear(); await yukle(); git('#ozet'); }

/* ── Bildirim, sayfa (alttan açılan pencere), onay ── */
let bildirimSaati = 0;
function bildir(metin, dugme, is) {
  $('.bildirim')?.remove(); clearTimeout(bildirimSaati);
  const n = el('div', { class: 'bildirim', role: 'status' }, el('span', { metin }), dugme && el('button', { type: 'button', metin: dugme, onclick: () => { n.remove(); is(); } }));
  (document.querySelector('dialog[open]') || document.body).append(n);
  bildirimSaati = setTimeout(() => n.remove(), dugme ? 7000 : 3500);
}
const hataBildir = (e) => bildir(e?.name === 'QuotaExceededError' ? 'Telefonda yer kalmadı. Kayıt yapılamadı.' : `İşlem yapılamadı. ${e?.message || ''}`.trim());
/** Pencere: solda kapatma, ortada başlık, sağda isteğe bağlı ana iş ya da ek denetim. icerik(kapat) gövdeyi, dip(kapat) alttaki sabit bölümü verir. */
function sayfa(baslik, { is, isAdi = 'Kaydet', kapat = 'Vazgeç', sag, dip, sinif = '', kapaninca }, icerik) {
  const d = el('dialog', { class: `sayfa ${sinif}`, 'aria-label': baslik });
  const bitir = () => { if (!d.open) return; d.classList.add('kapaniyor'); const son = () => { d.close(); }; G.az() ? son() : setTimeout(son, 200); };
  const form = el('form', { class: 'sayfa-ic', noValidate: true, onsubmit: (e) => { e.preventDefault(); is?.(bitir); } }), govde = el('div', { class: 'sayfa-govde' });
  form.append(el('header', { class: 'sayfa-ust' }, el('button', { type: 'button', class: 'yazi-d', metin: kapat, onclick: bitir }), el('h2', { metin: baslik }), sag || (is && !dip ? el('button', { type: 'submit', class: 'yazi-d ana', metin: isAdi }) : el('span'))), govde);
  if (dip) form.append(el('footer', { class: 'sayfa-dip' }, dip(bitir)));
  d.append(form); d.addEventListener('cancel', (e) => { e.preventDefault(); bitir(); }); d.addEventListener('click', (e) => { if (e.target === d) bitir(); });
  d.addEventListener('close', () => { kapaninca?.(); d.remove(); });
  document.body.append(d); govde.append(...[icerik(bitir)].flat().filter(Boolean)); d.showModal(); ($('[data-odak]', d) || $('button', d)).focus({ preventScroll: true });
  return d;
}
function onayla(baslik, metin, dugme, sinif = 'tehlike') {
  return new Promise((tamam) => {
    const d = el('dialog', { class: 'onay', 'aria-label': baslik }, el('h2', { metin: baslik }), el('p', { metin }),
      el('div', { class: 'onay-d' }, el('button', { type: 'button', class: 'd', metin: 'Vazgeç', onclick: () => d.close('') }), el('button', { type: 'button', class: `d ${sinif}`, metin: dugme, onclick: () => d.close('evet') })));
    d.addEventListener('close', () => { d.remove(); tamam(d.returnValue === 'evet'); }); document.body.append(d); d.showModal();
  });
}

/* ── Ortak parçalar ── */
const rozet = (durum, metin = DURUM[durum]) => el('span', { class: 'rozet', 'data-durum': durum }, G.isaret(durum), el('span', { metin }));
/** Karar yazısı: işaret + "Geçti, 6 fazla". */
const kararYazi = (r) => el('span', { class: 'karar', 'data-durum': H.goster(r) }, G.isaret(H.goster(r)), el('span', { metin: [DURUM[r.durum], r.metin].filter(Boolean).join(', ') }));
/** Sınır cetveli: dolu çubuk sonuç, dik çizgi sınırdır. Tekrarda çizgiyi geçmek, sürede çizgiden önce bitirmek geçer. */
function cetvel(v, s, once, eski) {
  const enAz = s.yon === 'min', alt = enAz ? 0 : s.esik * 0.6, ust = enAz ? Math.max(s.esik * 1.45, v * 1.06, 1) : Math.max(s.esik * 1.3, v * 1.04), yer = (n) => Math.min(1, Math.max(0, (n - alt) / (ust - alt)));
  const sinir = `${(yer(s.esik) * 100).toFixed(2)}%`;
  if (eski) { eski.dataset.durum = H.goster(s); eski.style.setProperty('--v', yer(v)); eski.style.setProperty('--s', sinir); return eski; }
  const c = el('span', { class: 'cetvel', 'data-durum': H.goster(s), 'aria-hidden': 'true', degisken: { '--v': once ? 0 : yer(v), '--s': sinir } }, el('i'), el('b'));
  if (once) requestAnimationFrame(() => requestAnimationFrame(() => c.style.setProperty('--v', yer(v))));
  return c;
}
const avatar = (k, o, sinif = '') => el('span', { class: `avatar ${sinif}`, 'data-durum': o.genel, 'data-halka': k.id, 'aria-hidden': 'true' }, G.halka({ r: 21, kalin: 3.5, oran: o.n ? o.gecen / o.n : 0, once: o.n ? o.gecen / o.n : 0 }), el('span', { metin: basHarf(k) }));
const baslikYap = (metin, sag, alt) => el('header', { class: 'ust' }, el('img', { src: 'simge/arma.webp', width: 40, height: 40, alt: '' }), el('div', { class: 'ust-ad' }, el('h1', { tabindex: '-1', metin }), alt && el('p', { metin: alt })), sag);
const simgeDugme = (ad, etiket, is, sinif = '') => el('button', { type: 'button', class: `simge-d ${sinif}`, 'aria-label': etiket, onclick: is }, simge(ad));
const dugme = (metin, is, { sinif = '', s, tur = 'button' } = {}) => el('button', { type: tur, class: `d ${sinif}`, onclick: is }, s && simge(s), el('span', { metin }));
const bosDurum = (baslik, metin, ...d) => el('section', { class: 'bos' }, el('h2', { metin: baslik }), el('p', { metin }), ...d);
const bolumBas = (metin, sag) => el('div', { class: 'bolum-bas' }, el('h2', { metin }), sag);
function bolumlu(secenekler, secili, sec, etiket) {
  const g = el('div', { class: 'bolumlu', role: 'group', 'aria-label': etiket });
  g.append(...secenekler.map(([d, ad]) => el('button', { type: 'button', 'aria-pressed': String(d === secili), metin: ad, onclick: (e) => { for (const b of g.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); sec(d); } })));
  return g;
}
/** Hareket figürü: doğru hareketi ve sık yapılan hatayı gösterir. */
const figurler = new Set();
function figur(tur, { secim = true, sinif = '' } = {}) {
  const kap = el('div', { class: 'figur' }), yazi = el('p', { class: 'figur-yazi', role: 'status' }), n = el('div', { class: `figur-kart ${sinif}` }, kap, yazi);
  const ad = { sinav: 'Vücut baştan topuğa düz, göğüs yere yaklaşır.', mekik: 'Dirsek uyluğa değer, sırt yere iner.', kosu: 'Adım gövdenin altına düşer.' }[tur];
  let f = null; const kur = () => { if (!f && kap.isConnected && kap.clientWidth > 40) { f = window.HisarFigur.bagla(kap, { hareket: tur }); $('canvas', kap).setAttribute('aria-label', { sinav: 'Şınav hareketi', mekik: 'Mekik hareketi', kosu: 'Koşu hareketi' }[tur]); figurler.add([n, f]); } };
  yazi.textContent = ad; requestAnimationFrame(() => requestAnimationFrame(kur));
  if (secim) n.append(bolumlu([[false, 'Doğru hareket'], [true, 'Sık yapılan hata']], false, (h) => { kur(); f?.degistir(tur, h); n.toggleAttribute('data-hatali', h); yazi.textContent = h ? { sinav: 'Kalça düşüyor, vücut çizgisi kırılıyor.', mekik: 'Dirsek uyluğa değmiyor, hareket yarım kalıyor.', kosu: 'Adım çok uzun, topuk gövdenin önüne düşüyor.' }[tur] : ad; }, 'Hareket örneği'));
  return n;
}
function figurTemizle() { for (const x of figurler) if (!x[0].isConnected) { x[1].birak(); figurler.delete(x); } }

/* ── Özet: başarı radarı, durum kartları, personel ── */
let arama = '', suz = null, sonOzet = null; const kaydirma = new Map(); // sayfa → kaydırma yeri
const ozetleri = () => new Map(V.kisiler.map((k) => [k.id, H.kisiOzeti(sonlar(k.id))]));
function ornekSerit() { return ornek && el('div', { class: 'ornek' }, el('p', {}, el('b', { metin: 'Örnek veri.' }), ' Kişiler uydurma, hiçbir şey kaydedilmez.'), el('button', { type: 'button', class: 'yazi-d ana', metin: 'Çık', onclick: ornekKapat })); }
function ozetEkrani() {
  const bas = baslikYap('HİSAR 360', simgeDugme('ayar', 'Ayarlar', ayarlar), 'Spor');
  if (!V.kisiler.length) {
    sonOzet = null;
    return [bas, el('section', { class: 'ilk' }, figur(['sinav', 'mekik', 'kosu'][new Date().getDate() % 3], { secim: false }), el('h2', { metin: 'Önce personel ekleyin' }),
      el('p', { metin: 'Adı, soyadı ve yaşı yazın. Branşı seçip sonucu girince uygulama standarda göre geçti ya da kaldı der.' }), dugme('Personel ekle', () => kisiFormu(), { sinif: 'dolu genis', s: 'arti' }), dugme('Örnek veriyle gez', ornekAc, { sinif: 'genis' }), el('p', { class: 'dip', metin: 'Kayıtlar yalnız bu telefonda durur.' }))];
  }
  const oz = ozetleri(), say = { gecti: 0, sinirda: 0, kaldi: 0, yok: 0 }; for (const o of oz.values()) say[o.genel]++;
  const n = V.kisiler.length, olculen = n - say.yok, gecen = say.gecti + say.sinirda, yuzde = olculen ? (gecen / olculen) * 100 : 0, sayi = el('span');
  G.say(sayi, yuzde, { once: sonOzet?.yuzde ?? 0 });
  const radar = el('section', { class: 'radar', 'aria-label': olculen ? `Başarı yüzde ${Math.round(yuzde)}. Sonucu olan ${olculen} kişiden geçen ${gecen}. Toplam ${n} kişi.` : `Henüz sonuç yok. Toplam ${n} kişi.` },
    G.radar({ olculen: olculen / n, basari: yuzde / 100, isaretler: [...oz.values()].map((o) => o.genel).filter((d) => d === 'kaldi' || d === 'sinirda') }, sonOzet && { olculen: sonOzet.olculen, basari: sonOzet.yuzde / 100 }),
    !sonOzet && !G.az() && el('div', { class: 'tarama', 'aria-hidden': 'true' }, el('i')),
    el('div', { class: 'radar-orta', 'aria-hidden': 'true' }, el('p', { class: 'dev-sayi' }, olculen ? [el('small', { metin: '%' }), sayi] : '–'), el('p', { class: 'radar-ad', metin: 'Başarı' }), el('p', { class: 'radar-alt', metin: olculen ? `${gecen} / ${olculen} kişi geçti` : 'Henüz sonuç yok' })));
  const lejant = el('p', { class: 'lejant radar-lejant', 'aria-hidden': 'true' }, el('span', { class: 'l-mavi', metin: `Sonucu olan ${olculen} / ${n}` }), el('span', { class: 'l-yesil', metin: `Geçen ${gecen} / ${olculen}` }));
  sonOzet = { yuzde, olculen: olculen / n };
  const kartlar = el('div', { class: 'durumlar', role: 'group', 'aria-label': 'Duruma göre süz' }), liste = el('div', { class: 'kisiler' }), durum = el('p', { class: 'dip', role: 'status' });
  const kartCiz = () => kartlar.replaceChildren(...['gecti', 'sinirda', 'kaldi', 'yok'].map((d) => el('button', { type: 'button', 'data-durum': d, 'aria-pressed': String(suz === d), onclick: () => { suz = suz === d ? null : d; kartCiz(); listeCiz(); } }, G.isaret(d), el('b', { metin: String(say[d]) }), el('span', { metin: DURUM[d] }))));
  const listeCiz = () => {
    const a = arama.toLocaleLowerCase('tr').trim(), l = V.kisiler.filter((k) => (!suz || oz.get(k.id).genel === suz) && adSoyad(k).toLocaleLowerCase('tr').includes(a));
    liste.replaceChildren(...l.map((k) => { const o = oz.get(k.id); return el('a', { class: 'kisi', href: `#kisi/${k.id}`, 'data-durum': o.genel }, avatar(k, o), el('span', { class: 'ad' }, el('b', { metin: adSoyad(k) }), el('small', { metin: `${k.yas} yaş, ${cinsYaz(k.cins)}` })), el('span', { class: 'sag' }, rozet(o.genel), o.n > 0 && el('small', { metin: `${o.gecen} / ${o.n} branş` }))); }));
    durum.textContent = l.length ? (l.length === V.kisiler.length ? '' : `${l.length} kişi gösteriliyor.`) : a ? 'Bu adla kimse yok.' : `“${DURUM[suz]}” durumunda kimse yok.`;
  };
  kartCiz(); listeCiz();
  return [bas, ornekSerit(), radar, lejant, kartlar, dugme('Sonuç gir', bransSec, { sinif: 'dolu genis', s: 'arti' }),
    bolumBas(`Personel (${V.kisiler.length})`, dugme('Kişi ekle', () => kisiFormu(), { sinif: 'kisa', s: 'arti' })),
    V.kisiler.length > 7 && el('input', { type: 'search', class: 'ara', placeholder: 'Ad ya da soyad ara', 'aria-label': 'Personel ara', value: arama, oninput: (e) => { arama = e.target.value; listeCiz(); } }), liste, durum];
}
function bransSec() {
  sayfa('Hangi branş?', { kapat: 'Kapat' }, (kapat) => el('div', { class: 'brans-sec' }, H.BRANSLAR.map((b) => { const t = V.kisiler.length, l = V.kisiler.map((k) => bransSonuclari(k.id, b.k)[0]).filter(Boolean), n = l.filter((s) => s.tarih === bugun()).length;
    return el('button', { type: 'button', onclick: () => { kapat(); setTimeout(() => siraliGiris(b.k), G.az() ? 0 : 210); } }, simge(b.k), el('b', { metin: b.ad }), el('small', { metin: n === t ? 'Bugün tamam' : n ? `Bugün ${n} / ${t} kişi` : l.length ? `${l.length} / ${t} kişide sonuç var` : 'Sonuç yok' })); })));
}
function kisiFormu(k) {
  const y = { cins: k?.cins || 'E' }; let devam = false;
  const alan = (ad, etiket, oz) => { const i = el('input', { name: ad, autocomplete: 'off', ...oz }); y[ad] = i; return el('label', { class: 'alan' }, el('span', { metin: etiket }), i); };
  const uyari = el('p', { class: 'uyari', role: 'alert' });
  const kaydet = async (kapat) => {
    const ad = y.ad.value.trim().replace(/\s+/g, ' '), soyad = y.soyad.value.trim().replace(/\s+/g, ' '), yas = Number(y.yas.value), sonra = devam; devam = false;
    if (!ad || !soyad) { uyari.textContent = 'Adı ve soyadı yazın.'; (ad ? y.soyad : y.ad).focus(); return; }
    if (!/^\d+$/.test(y.yas.value.trim()) || yas < 17 || yas > 70) { uyari.textContent = 'Yaşı yazın (17 ile 70 arası).'; y.yas.focus(); return; }
    const n = { ...(k || { id: D.kimlik(), an: Date.now() }), ad, soyad, yas, cins: y.cins };
    try { await Y.kisiYaz(n); } catch (e) { hataBildir(e); return; }
    V.kisiler = [...V.kisiler.filter((x) => x.id !== n.id), n].sort((a, b) => sirala.compare(adSoyad(a), adSoyad(b))); Y.kalici();
    if (sonra) { uyari.textContent = ''; y.ad.value = y.soyad.value = y.yas.value = ''; y.ad.focus(); ciz(); bildir(`${adSoyad(n)} eklendi.`); return; }
    kapat(); if (k) ciz(); else location.hash = `#kisi/${n.id}`;
  };
  sayfa(k ? 'Personeli düzenle' : 'Yeni personel', { is: kaydet }, (kapat) => [
    alan('ad', 'Ad', { value: k?.ad || '', maxLength: 60, autocapitalize: 'words', enterkeyhint: 'next', 'data-odak': true, onkeydown: sonraki }), alan('soyad', 'Soyad', { value: k?.soyad || '', maxLength: 60, autocapitalize: 'words', enterkeyhint: 'next', onkeydown: sonraki }),
    alan('yas', 'Yaş', { value: k ? String(k.yas) : '', inputmode: 'numeric', maxLength: 2, enterkeyhint: 'done' }),
    el('div', { class: 'alan' }, el('span', { metin: 'Cinsiyet' }), bolumlu([['E', 'Erkek'], ['K', 'Kadın']], y.cins, (c) => { y.cins = c; }, 'Cinsiyet')), uyari,
    k ? el('p', { class: 'dip', metin: 'Yaşı değiştirirseniz yeni sonuçlar yeni yaşa göre değerlendirilir; eski sonuçlar girildikleri yaşla kalır.' }) : dugme('Kaydet, bir kişi daha ekle', () => { devam = true; }, { sinif: 'genis', tur: 'submit' }),
    k && dugme('Personeli sil', async () => { const s = sonuclari(k.id); if (!await onayla('Personel silinsin mi?', `${adSoyad(k)}${s.length ? ` ve ${s.length} sonucu` : ''} bu telefondan silinir. Geri alınamaz.`, 'Sil')) return;
      try { await Y.kisiSil(k.id, s.map((x) => x.id)); } catch (e) { hataBildir(e); return; } V.kisiler = V.kisiler.filter((x) => x.id !== k.id); V.sonuc.delete(k.id); kapat(); location.hash = '#ozet'; bildir(`${adSoyad(k)} silindi.`); }, { sinif: 'genis tehlike' })]);
}
const sonraki = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const l = [...e.target.form.querySelectorAll('input:not([type=date])')]; l[l.indexOf(e.target) + 1]?.focus(); };

/* ── Kişi: halka, FYDT notu, branş kartları ── */
const sonGorulen = new Map(); // kişi → {oran, not}: kayıttan sonra halka eski yerinden yenisine gider
function bransKarti(k, b, vurgu) {
  const l = bransSonuclari(k.id, b.k), s = l[0], sinir = H.sinirYaz(b.k, k.yas, k.cins), bas = el('span', { class: 'kart-ad' }, simge(b.k), el('span', { metin: b.ad }));
  if (!s) return el('button', { type: 'button', class: 'kart bos-kart', 'data-brans': b.k, onclick: () => girisSayfasi({ k, bk: b.k }) }, bas, el('small', { metin: sinir ? buyuk(sinir) : b.ek7 ? 'Bu yaş ve cinsiyet için sınır yok' : b.tur === 'olcu' ? 'VKİ ve risk puanı için' : 'FYDT puanı hesaplanır' }), el('span', { class: 'ekle' }, simge('arti'), 'Sonuç gir'));
  const r = karari(s), d = H.goster(r), once = l[1], fark = once && b.tur !== 'olcu' ? H.yuvarla(s.deger - once.deger) : 0, iyi = azIyi(b) ? fark < 0 : fark > 0;
  const deger = b.tur === 'olcu' ? [virgul(H.risk(s.deger, s.cins).vki), 'VKİ'] : [H.degerYaz(b.k, s.deger), b.tur === 'sure' ? '' : b.birim];
  return el('button', { type: 'button', class: `kart${vurgu === b.k ? ' yeni' : ''}`, 'data-brans': b.k, 'data-durum': d, onclick: () => bransSayfasi(k.id, b.k) }, bas,
    el('span', { class: 'kart-deger' }, el('b', { metin: deger[0] }), deger[1] && el('small', { metin: deger[1] })), d === 'bilgi' ? el('span', { class: 'kart-bilgi', metin: b.tur === 'olcu' ? buyuk(H.risk(s.deger, s.cins).ad.toLocaleLowerCase('tr')) : r.metin || 'FYDT puanı' }) : rozet(d),
    el('small', { metin: d === 'bilgi' ? (r.puan !== null && r.puan !== undefined ? `${r.puan} puan` : tarihYaz(s.tarih)) : `sınır ${H.degerYaz(b.k, r.esik)}, ${r.metin}` }),
    fark !== 0 && el('small', { class: iyi ? 'yukari' : 'asagi', metin: `${iyi ? '▲' : '▼'} önceki ${H.degerYaz(b.k, once.deger)}` }), l.length > 1 && b.tur !== 'olcu' && G.kivilcim(l.slice(0, 6).reverse().map((x) => x.deger), r.esik, d));
}
let vurgulu = null;
function kisiEkrani(id) {
  const k = kisi(id); if (!k) { location.replace('#ozet'); return []; }
  const son = sonlar(id), o = H.kisiOzeti(son), f = H.fydtNotu(son), fydtVar = ['pushups', 'situps', 'run_seconds', 'mekik_kosusu', 'olcu'].some((b) => son[b]), grup = H.YAS_GRUPLARI.find((g) => k.yas >= g.alt && k.yas <= g.ust);
  const oran = o.n ? o.gecen / o.n : 0, once = sonGorulen.get(id), sayi = el('b'), not = el('b', { class: 'not' }), v = vurgulu; vurgulu = null;
  G.say(sayi, o.gecen, { once: once ? Math.min(once.gecen, o.gecen) : 0, sure: 700 }); if (f.not !== null) G.say(not, f.not, { once: once?.not ?? 0, bicim: (x) => virgul(x) });
  sonGorulen.set(id, { oran, gecen: o.gecen, not: f.not });
  return [el('header', { class: 'gez' }, el('a', { class: 'geri', href: '#ozet' }, simge('geri'), 'Özet'), el('button', { type: 'button', class: 'yazi-d', metin: 'Düzenle', onclick: () => kisiFormu(k) })),
    el('section', { class: `kisi-kart${o.n && o.gecen === o.n && once && once.oran < 1 ? ' kutla' : ''}`, 'data-durum': o.genel },
      el('div', { class: 'buyuk-halka', 'data-halka': id }, G.halka({ r: 50, kalin: 10, oran, once: once?.oran ?? 0 }), el('div', { class: 'halka-ic' }, o.n ? el('p', { class: 'oran' }, sayi, el('span', { metin: `/${o.n}` })) : el('p', { class: 'oran', metin: basHarf(k) }), el('small', { metin: o.n ? 'branş geçti' : 'sonuç yok' }))),
      el('div', { class: 'kisi-bilgi' }, el('h1', { tabindex: '-1', metin: adSoyad(k) }), el('p', { class: 'alt' }, `${k.yas} yaş, ${cinsYaz(k.cins)}`, grup && el('small', { metin: `${grup.ad} yaş grubu` })), rozet(o.genel))),
    fydtVar && el('section', { class: 'fydt', 'data-durum': f.not === null ? 'yok' : f.gecti ? 'gecti' : 'kaldi' }, f.not !== null && el('div', { class: 'gosterge-kap' }, G.gosterge(f.not, f.gecti ? 'gecti' : 'kaldi', once?.not ?? 0), not),
      el('div', {}, el('h2', { metin: 'FYDT notu' }), f.not !== null ? kararYazi({ durum: f.gecti ? 'gecti' : 'kaldi', metin: 'sınır 60' }) : el('p', { class: 'dip', metin: f.eksik.length ? `Not için eksik: ${f.eksik.join('; ')}.` : `${f.puansiz.join(' ve ')} sonucu puan çizelgesinin altında, not hesaplanmadı.` }))),
    bolumBas('Branşlar', el('small', { metin: 'Son sonuçlar' })), el('div', { class: 'kartlar' }, H.BRANSLAR.map((b) => bransKarti(k, b, v)))];
}

/* ── Branş ayrıntısı: figür, gelişim, kayıtlı sonuçlar ── */
function bransSayfasi(id, bk) {
  const b = H.brans(bk), govde = el('div', { class: 'ayrinti' });
  const ciz2 = () => {
    const k = kisi(id), l = bransSonuclari(id, bk); if (!k || !l.length) { d.close(); return; }
    const secili = el('p', { class: 'secili', role: 'status' }), ters = [...l].reverse().slice(-12), son = karari(l[0]);
    govde.replaceChildren(...[el('p', { class: 'kim' }, el('b', { metin: adSoyad(k) }), `${k.yas} yaş, ${cinsYaz(k.cins)}`),
      b.tur !== 'olcu' && el('section', { class: 'kutu' }, el('div', { class: 'grafik-bas' }, el('h3', { metin: 'Gelişim' }), son.esik !== undefined && el('p', { class: 'lejant' }, el('span', { class: 'l-sinir', metin: `sınır ${H.degerYaz(bk, son.esik)}` }))), G.gelisim(ters.map((s) => ({ ...s, durum: H.goster(karari(s)) })), { esik: son.esik, yon: son.yon, bicim: (v) => H.degerYaz(bk, v), tarih: kisaTarih, sec: (i) => { const s = ters[i]; secili.replaceChildren(el('b', { metin: H.birimli(bk, s.deger) }), el('span', { metin: tarihYaz(s.tarih) }), kararYazi(karari(s))); } }), secili),
      HAREKET[bk] && figur(HAREKET[bk]),
      el('h3', { metin: 'Kayıtlı sonuçlar' }), el('div', { class: 'kutu liste' }, l.map((s) => el('div', { class: 'satir kayit' }, el('span', { class: 'ad' }, el('b', { metin: H.birimli(bk, s.deger) }), el('small', { metin: tarihYaz(s.tarih) })), kararYazi(karari(s)), simgeDugme('sil', `${tarihYaz(s.tarih)} tarihli sonucu sil`, () => sil(s), 'sil'))))].filter(Boolean));
  };
  async function sil(s) {
    try { await Y.sonucSil(s.id); } catch (e) { hataBildir(e); return; }
    sonucAl(s); ciz2(); ciz(); bildir('Sonuç silindi.', 'Geri al', async () => { try { await Y.sonucYaz(s); } catch (e) { hataBildir(e); return; } sonucKoy(s); if (d.open) ciz2(); ciz(); });
  }
  const d = sayfa(b.ad, { kapat: 'Kapat', kapaninca: () => setTimeout(figurTemizle), dip: (kapat) => dugme('Yeni sonuç gir', () => { kapat(); setTimeout(() => girisSayfasi({ k: kisi(id), bk }), G.az() ? 0 : 210); }, { sinif: 'dolu genis', s: 'arti' }) }, () => govde);
  ciz2();
}

/* ── Sonuç girme: tuş takımı ve anlık geçti/kaldı ── */
function siraliGiris(bk) {
  const kalan = V.kisiler.filter((k) => !bransSonuclari(k.id, bk).some((s) => s.tarih === bugun()));
  if (!V.kisiler.length) return;
  if (!kalan.length) { bildir(`Bugün herkesin ${H.brans(bk).ad} sonucu var.`); return; }
  girisSayfasi({ k: kalan[0], bk, sira: kalan });
}
function girisSayfasi({ k: ilk, bk, sira }) {
  const b = H.brans(bk), alanlar = b.tur === 'olcu' ? ['boy', 'kilo', 'bel'] : ['v'], girilen = []; let k = ilk, no = 0, ham = {}, alan = alanlar[0], son = 'bos', mesgul = false, kaydetAdi = 'Kaydet';
  const tarih = el('input', { type: 'date', value: bugun(), max: bugun(), 'aria-label': 'Test tarihi', onchange: () => { if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih.value) || tarih.value > bugun()) tarih.value = bugun(); tarihYazi.textContent = tarih.value === bugun() ? 'Bugün' : kisaTarih(tarih.value); } }), tarihYazi = el('span', { metin: 'Bugün' });
  const ust = el('div', { class: 'giris-kim' }), ekran = el('div', { class: 'ekran', 'data-durum': 'bos' }), deger = el('div', { class: 'ekran-deger' }), karar = el('div', { class: 'ekran-karar', 'aria-live': 'polite' }), olcek = el('div', { class: 'ekran-olcek' }), alt = el('div', { class: 'ekran-alt' }), ilerleme = sira && el('div', { class: 'ilerleme' });
  ekran.append(deger, karar, olcek, alt); let saat = 0;
  const sureMetni = (h) => { const d = h.replace(/^0+/, ''); return d.length > 2 ? `${d.slice(0, -2)}:${d.slice(-2)}` : `0:${d.padStart(2, '0')}`; };
  const coz = () => H.coz(bk, b.tur === 'olcu' ? ham : ham.v || '');
  // Yazılan sayı daha uzayacakken (15:10 yazarken 1:51) olası olmayan küçük değer için uyarı verilmez; Kaydet'te verilir.
  const erken = () => { const v = ham.v || '', n = b.tur === 'sure' ? Number(v.slice(0, -2) || 0) * 60 + Number(v.slice(-2)) : Number(v.replace(',', '.')); return b.tur === 'olcu' ? Number((ham[alan] || '').replace(',', '.')) < { boy: 120, kilo: 30, bel: 40 }[alan] : b.alt > 0 && n < b.alt; };
  const bosAlan = () => alanlar.find((a) => a !== alan && !ham[a]);
  // Tek hane yazılmışken (51 yazarken 5) kaldı denmez; devamı gelmezse az sonra denir.
  const belirsiz = (r) => b.tur === 'sayi' && r.durum === 'kaldi' && (ham.v || '').length === 1;
  const tazele = (kesin) => {
    clearTimeout(saat);
    const c = coz(), onceki = bransSonuclari(k.id, bk)[0], sinir = H.sinirYaz(bk, k.yas, k.cins); let durum = 'bos', r = null;
    if (b.tur === 'olcu') deger.replaceChildren(...[['boy', 'Boy', 'cm'], ['kilo', 'Kilo', 'kg'], ['bel', 'Bel', 'cm']].map(([a, ad, br]) => el('button', { type: 'button', class: 'olcu-kutu', 'aria-pressed': String(alan === a), onclick: () => { alan = a; tazele(); } }, el('small', { metin: ad }), el('b', { metin: ham[a] || '–' }), el('small', { metin: br }))));
    else deger.replaceChildren(el('output', { class: `ekran-sayi${ham.v ? '' : ' soluk'}`, metin: b.tur === 'sure' ? sureMetni(ham.v || '') : ham.v || '0' }), el('small', { metin: b.birim }));
    if (c.hata && (kesin || !erken())) { durum = 'hata'; karar.replaceChildren(); alt.replaceChildren(el('p', { class: 'uyari', role: 'alert', metin: c.hata })); }
    else if (c.deger === undefined || c.hata || (!kesin && belirsiz(H.karar(bk, c.deger, k.yas, k.cins)))) {
      if (c.deger !== undefined) saat = setTimeout(() => d.open && tazele(true), 700);
      karar.replaceChildren(); alt.replaceChildren(el('p', { metin: sinir ? `Geçme sınırı ${sinir}.` : b.tur === 'olcu' ? 'VKİ ve bel çevresinden risk puanı hesaplanır.' : b.ek7 ? 'Bu yaş ve cinsiyet için sınır yok; sonuç yine kaydedilir.' : 'Bu branşta yalnız FYDT puanı hesaplanır.' })); }
    else {
      r = H.karar(bk, c.deger, k.yas, k.cins); durum = H.goster(r);
      if (durum !== son || !karar.firstChild) karar.replaceChildren(...(r.durum === 'bilgi' ? [] : [G.isaret(durum, 'buyuk'), el('b', { metin: { gecti: 'GEÇTİ', sinirda: 'GEÇTİ', kaldi: 'KALDI' }[durum] })]));
      const fark = onceki && b.tur !== 'olcu' ? H.yuvarla(c.deger - onceki.deger) : 0, iyi = azIyi(b) ? fark < 0 : fark > 0;
      if (r.esik !== undefined) { const e = olcek.firstChild; if (!e) olcek.append(cetvel(c.deger, r, true)); else cetvel(c.deger, r, false, e); }
      alt.replaceChildren(...[el('p', { class: 'ekran-satir' }, el('span', { metin: durum === 'sinirda' ? `Sınırda, ${r.metin}` : r.durum === 'bilgi' ? r.metin : r.metin === 'tam sınırda' ? buyuk(r.metin) : `Sınıra göre ${r.metin}` }), r.puan !== null && r.puan !== undefined && el('span', {}, `${r.puanAdi} `, el('b', { metin: String(r.puan) }))),
        fark !== 0 && el('p', { class: iyi ? 'yukari' : 'asagi', metin: `${iyi ? '▲' : '▼'} önceki sonuç ${H.degerYaz(bk, onceki.deger)}` })].filter(Boolean));
    }
    kaydetD.lastChild.textContent = b.tur === 'olcu' && bosAlan() ? `Sonraki: ${{ boy: 'Boy', kilo: 'Kilo', bel: 'Bel' }[bosAlan()]}` : kaydetAdi;
    if (!r) olcek.replaceChildren();
    if (durum !== son) { ekran.dataset.durum = durum; if (durum === 'kaldi' || durum === 'gecti' || durum === 'sinirda') { ekran.classList.remove('oynat'); void ekran.offsetWidth; ekran.classList.add('oynat'); } son = durum; }
  };
  const bas = (t) => {
    if (mesgul) return; let h = ham[alan] || '';
    if (t === 'sil') h = h.slice(0, -1);
    else if (t === ',') { if (b.tur !== 'ondalik' && b.tur !== 'olcu' || h.includes(',')) return; h = `${h || '0'},`; }
    else { if (h.replace(',', '').length >= 4) return; if (/,\d\d$/.test(h)) return; h = h === '0' ? t : h + t; }
    ham = { ...ham, [alan]: h }; tazele();
  };
  const TUS = b.tur === 'ondalik' || b.tur === 'olcu' ? ',' : null;
  const tus = (t, ic, oz = {}) => el('button', { type: 'button', class: 'tus', 'data-tus': t, onclick: () => bas(t), ...oz }, ic);
  const takim = b.tur === 'secim' ? el('div', { class: 'secenek' }, b.secenek.map((x) => el('button', { type: 'button', class: 'tus', 'data-tus': String(x), onclick: () => { if (mesgul) return; ham = { v: String(x) }; tazele(); }, metin: String(x) })))
    : el('div', { class: 'takim' }, '123456789'.split('').map((t) => tus(t, t)), TUS ? tus(',', ',', { 'aria-label': 'Virgül' }) : el('span'), tus('0', '0'), tus('sil', simge('geriSil'), { 'aria-label': 'Sil' }));
  const kaydetD = dugme('Kaydet', null, { sinif: 'dolu genis', tur: 'submit' }), atlaD = sira && dugme('Kişiyi atla', () => ilerle(), { sinif: 'genis' });
  const kisiCiz = (kayar) => {
    ham = {}; alan = alanlar[0]; son = 'bos'; ekran.dataset.durum = 'bos'; ekran.classList.remove('oynat'); karar.replaceChildren();
    const onceki = bransSonuclari(k.id, bk)[0], o = H.kisiOzeti(sonlar(k.id));
    ust.replaceChildren(avatar(k, o), el('span', { class: 'ad' }, el('b', { metin: adSoyad(k) }), el('small', { metin: `${k.yas} yaş, ${cinsYaz(k.cins)}` })), onceki && b.tur !== 'olcu' && el('span', { class: 'sag' }, el('small', { metin: 'Önceki' }), el('b', { metin: H.degerYaz(bk, onceki.deger) })) || '');
    if (kayar && !G.az()) { ust.classList.remove('kayar'); void ust.offsetWidth; ust.classList.add('kayar'); }
    if (sira) { const s = sira[no + 1]; ilerleme.replaceChildren(el('span', { metin: `${no + 1} / ${sira.length} kişi` }), el('i', { degisken: { '--v': no / sira.length } })); kaydetAdi = s ? `Kaydet, sıradaki ${adSoyad(s)}` : 'Kaydet ve bitir'; atlaD.hidden = sira.length === 1; }
    tazele();
  };
  const ilerle = () => { if (mesgul) return; no++; if (no >= sira.length) { bitis(); return; } k = sira[no]; kisiCiz(true); };
  const bitis = () => {
    const n = girilen.length, ka = girilen.filter((x) => x.durum === 'kaldi').length, bi = girilen.filter((x) => x.durum === 'bilgi').length;
    if (!n) { d.close(); return; }
    d.classList.add('bitti'); $('.sayfa-govde', d).replaceChildren(el('section', { class: 'bitis' }, G.isaret('gecti', 'dev-isaret'), el('h2', { tabindex: '-1', metin: `${n} kişinin sonucu kaydedildi` }), el('p', { class: 'alt', metin: bi < n ? `${b.ad}: ${n - ka - bi} geçti, ${ka} kaldı${bi ? `, ${bi} kişi için sınır yok` : ''}.` : b.ad }),
      el('div', { class: 'kutu liste' }, girilen.map((x) => el('div', { class: 'satir' }, el('span', { class: 'ad' }, el('b', { metin: adSoyad(x.k) }), el('small', { metin: H.birimli(bk, x.deger) })), x.durum === 'bilgi' ? '' : rozet(x.durum))))));
    $('.sayfa-dip', d).replaceChildren(dugme('Bitti', () => d.close(), { sinif: 'dolu genis' })); $('h2[tabindex]', d).focus({ preventScroll: true });
  };
  const kaydet = async (kapat) => {
    if (mesgul || d.classList.contains('bitti')) return; const c = coz();
    if (c.hata) { tazele(true); ekran.classList.remove('oynat', 'salla'); void ekran.offsetWidth; ekran.classList.add('salla'); return; }
    if (b.tur === 'olcu' && ham[alan] && bosAlan()) { alan = bosAlan(); tazele(); return; }
    if (c.deger === undefined) { alt.replaceChildren(el('p', { class: 'uyari', role: 'alert', metin: b.tur === 'olcu' ? 'Boy, kilo ve beli girin.' : 'Önce sonucu girin.' })); ekran.classList.remove('salla'); void ekran.offsetWidth; ekran.classList.add('salla'); return; }
    if (son === 'bos') tazele(true);
    const s = { id: D.kimlik(), kisi: k.id, brans: bk, deger: c.deger, tarih: tarih.value, yas: k.yas, cins: k.cins, an: Date.now() }; mesgul = true;
    try { await Y.sonucYaz(s); } catch (e) { mesgul = false; hataBildir(e); return; }
    sonucKoy(s); Y.kalici(); girilen.push({ k, deger: s.deger, durum: H.goster(karari(s)) });
    ekran.classList.add('kaydedildi'); const sure = G.az() ? 0 : sira ? 420 : 520;
    setTimeout(() => { ekran.classList.remove('kaydedildi'); mesgul = false; if (sira) ilerle(); else { vurgulu = location.hash.startsWith('#kisi/') ? bk : null; kapat(); ciz(); bildir(`${b.ad} kaydedildi.`); } }, sure);
  };
  const d = sayfa(b.ad, { is: kaydet, kapat: 'Kapat', sinif: 'giris', sag: el('label', { class: 'tarih-d' }, simge('tarih'), tarihYazi, tarih), kapaninca: () => { clearTimeout(saat); setTimeout(figurTemizle); if (sira && girilen.length) ciz(); }, dip: () => [takim, el('div', { class: 'giris-d' }, atlaD, kaydetD)] },
    () => [ilerleme, ust, ekran, HAREKET[bk] && figur(HAREKET[bk], { secim: false, sinif: 'ince' })]);
  d.addEventListener('keydown', (e) => { if (e.target === tarih || e.metaKey || e.ctrlKey || d.classList.contains('bitti')) return; const t = /^\d$/.test(e.key) ? e.key : e.key === ',' || e.key === '.' ? ',' : e.key === 'Backspace' ? 'sil' : null;
    if (t) { e.preventDefault(); if (b.tur === 'secim') { if (b.secenek.includes(Number(t))) { ham = { v: t }; tazele(); } } else bas(t); } else if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); d.querySelector('form').requestSubmit(); } });
  kisiCiz(false);
}

/* ── Branş: aynı branşta bütün kişiler ── */
let secBrans = 'pushups', sonBrans = null;
const ADIM = { sayi: [1, 2, 5, 10, 20, 50], sure: [5, 10, 15, 30, 60, 120, 300], ondalik: [0.5, 1, 2, 5, 10], secim: [1] };
function branslarEkrani(k) {
  if (H.brans(k)) secBrans = k;
  const b = H.brans(secBrans), veri = V.kisiler.map((x) => { const s = sonlar(x.id)[b.k]; return { x, s, r: s && karari(s) }; }), olan = veri.filter((v) => v.s), degerli = olan.filter((v) => v.r.durum !== 'bilgi'), gecen = degerli.filter((v) => v.r.durum === 'gecti');
  const secim = el('nav', { class: 'secim', 'aria-label': 'Branşlar' }, H.BRANSLAR.map((x) => el('a', { href: `#branslar/${x.k}`, 'aria-current': x.k === b.k ? 'true' : undefined }, simge(x.k), el('span', { metin: x.ad }))));
  requestAnimationFrame(() => { const a = $('[aria-current]', secim); if (a) secim.scrollLeft = a.offsetLeft - (secim.clientWidth - a.offsetWidth) / 2; });
  const bas = baslikYap('Branşlar', V.kisiler.length ? simgeDugme('paylas', 'Çizelgeyi yazdır ya da paylaş', cikti) : null);
  if (!V.kisiler.length) return [bas, secim, bosDurum('Personel yok', 'Sonuç girmek için önce personel ekleyin.', dugme('Personel ekle', () => kisiFormu(), { sinif: 'dolu', s: 'arti' }))];
  const pano = [];
  if (olan.length) {
    const oran = degerli.length ? gecen.length / degerli.length : 0, sayi = el('span'), sayilar = b.tur === 'olcu' ? olan.map((v) => H.risk(v.s.deger, v.s.cins).vki) : olan.map((v) => v.s.deger), ort = sayilar.reduce((t, n) => t + n, 0) / sayilar.length;
    const yaz = (v) => (b.tur === 'olcu' ? virgul(v) : H.degerYaz(b.k, b.tur === 'sure' || b.tur === 'sayi' ? Math.round(v) : H.yuvarla(v, 1))), en = b.tur === 'olcu' ? null : olan.reduce((e, v) => (azIyi(b) ? v.s.deger < e.s.deger : v.s.deger > e.s.deger) ? v : e), once = sonBrans?.k === b.k ? sonBrans.oran : 0;
    G.say(sayi, oran * 100, { once: once * 100, sure: 700 }); sonBrans = { k: b.k, oran };
    pano.push(el('section', { class: 'kutu pano' }, degerli.length > 0 && el('div', { class: 'pano-halka', 'data-durum': 'gecti' }, G.halka({ r: 44, kalin: 9, oran, once }), el('div', { class: 'halka-ic' }, el('p', { class: 'oran' }, el('small', { metin: '%' }), sayi), el('small', { metin: 'geçti' }))),
      el('dl', {}, [degerli.length && ['Geçen', `${gecen.length} / ${degerli.length} kişi`], [b.tur === 'olcu' ? 'Ortalama VKİ' : 'Ortalama', yaz(ort)], en && ['En iyi', `${H.degerYaz(b.k, en.s.deger)}, ${adSoyad(en.x)}`], V.kisiler.length > olan.length && ['Sonucu yok', `${V.kisiler.length - olan.length} kişi`]].filter(Boolean).map(([a, v]) => el('div', {}, el('dt', { metin: a }), el('dd', { metin: v }))))));
    if (degerli.length > 2) {
      const l = degerli.map((v) => ({ deger: v.s.deger, gecti: v.r.durum === 'gecti' })), d = l.map((v) => v.deger), genis = Math.max(...d) - Math.min(...d), adim = ADIM[b.tur].find((a) => genis / a <= 9) || ADIM[b.tur].at(-1);
      pano.push(el('section', { class: 'kutu' }, el('div', { class: 'grafik-bas' }, el('h3', { metin: 'Dağılım' }), el('p', { class: 'lejant' }, el('span', { class: 'l-gecti', metin: 'Geçti' }), el('span', { class: 'l-kaldi', metin: 'Kaldı' }))), G.dagilim(l, { bicim: (v) => H.degerYaz(b.k, H.yuvarla(v)), adim })));
    }
  }
  const satirlar = veri.map(({ x, s, r }) => el('button', { type: 'button', class: 'satir brans', 'data-durum': s ? H.goster(r) : 'yok', onclick: () => (s ? bransSayfasi(x.id, b.k) : girisSayfasi({ k: x, bk: b.k })) },
    el('span', { class: 'brans-ust' }, el('b', { metin: adSoyad(x) }), s ? el('span', { class: 'deger', metin: H.degerYaz(b.k, s.deger) }) : el('span', { class: 'ekle' }, simge('arti'), 'Sonuç')), s && r.esik !== undefined && cetvel(s.deger, r, true),
    el('span', { class: 'brans-alt' }, s ? kararYazi(r) : el('small', { metin: buyuk(H.sinirYaz(b.k, x.yas, x.cins)) || `${x.yas} yaş, ${cinsYaz(x.cins)}` }), s && el('small', { metin: tarihYaz(s.tarih) }))));
  return [bas, ornekSerit(), secim, ...pano, dugme('Sırayla sonuç gir', () => siraliGiris(b.k), { sinif: 'dolu genis', s: 'arti' }), bolumBas('Kişiler', el('small', { metin: `${V.kisiler.length} kişi` })), el('div', { class: 'kutu liste' }, satirlar)];
}

/* ── Standartlar ── */
const sec = { cins: 'E', grup: 0, test: 'sinav' };
function standartEkrani() {
  const g = H.YAS_GRUPLARI[sec.grup], yas = Math.max(g.alt, 18), govde = el('div', { class: 'yigin' });
  const ek7 = H.BRANSLAR.filter((b) => b.ek7).map((b) => { const s = H.sinirYaz(b.k, yas, sec.cins); return el('div', { class: 'satir duz' }, simge(b.k), el('b', { metin: b.ad }), el('span', { class: s ? 'sinir' : 'sinir yok', metin: s || 'sınır yok' })); });
  const tablo = H.fydtTablosu(sec.test, sec.cins, yas), [alt, ust] = sec.cins === 'K' ? [80, 88] : [94, 102];
  govde.append(bolumBas('Geçme sınırları'), el('div', { class: 'kutu liste' }, ek7), el('p', { class: 'dip', metin: 'Kaynak: EK-7, Diğer Birlikler çizelgesi.' }),
    bolumBas('FYDT puanları'), bolumlu([['sinav', 'Şınav'], ['mekik', 'Mekik'], ['kosu3000', '3000 m'], ['mekik_kosusu', 'Mekik koşusu']], sec.test, (t) => { sec.test = t; ciz(); }, 'FYDT testi'), figur({ sinav: 'sinav', mekik: 'mekik' }[sec.test] || 'kosu'),
    el('div', { class: 'kutu puanlar' }, tablo.map((r) => el('div', {}, el('span', { metin: r.deger }), el('b', { metin: String(r.puan) })))), el('p', { class: 'dip', metin: 'Solda sonuç, sağda puan. En iyi sonucu aşan 100 puan sayılır. Kaynak: EK-1 Lahika-7, FYDT Konuları Değerlendirme Tabloları.' }),
    bolumBas('Boy, kilo, bel puanı'), el('div', { class: 'kutu kaydir' }, el('table', {}, el('thead', {}, el('tr', {}, ['VKİ', `Bel ${alt} cm altı`, `${alt}–${ust} cm`, `${ust} cm üstü`].map((m) => el('th', { scope: 'col', metin: m })))), el('tbody', {}, ['25’ten az', '25 ile 30 arası', '30 ve üstü'].map((m, i) => el('tr', {}, el('th', { scope: 'row', metin: m }), H.RISK[i].map((h) => el('td', {}, el('b', { metin: String(h.puan) }), el('small', { metin: h.ad })))))))),
    el('p', { class: 'dip', metin: 'FYDT notu bu puanla mekiğin %20’si, şınavın %20’si ve koşunun %40’ının toplamıdır. 60 ve üstü geçer. Koşu yapılmadıysa mekik koşusu sayılır.' }));
  return [baslikYap('Standartlar'), bolumlu([['E', 'Erkek'], ['K', 'Kadın']], sec.cins, (c) => { sec.cins = c; ciz(); }, 'Cinsiyet'),
    el('nav', { class: 'secim', 'aria-label': 'Yaş grubu' }, H.YAS_GRUPLARI.map((x, i) => el('button', { type: 'button', 'aria-current': i === sec.grup ? 'true' : undefined, metin: x.ad, onclick: () => { sec.grup = i; ciz(); } }))), govde];
}

/* ── Okuyucu ── */
const boyutYaz = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function okuyucuEkrani() {
  const dosya = el('input', { type: 'file', accept: 'application/pdf,.pdf', multiple: true, hidden: true, onchange: async () => { const l = [...dosya.files]; dosya.value = ''; for (const f of l) await belgeAl(f); } });
  const ekle = (sinif) => dugme('PDF ekle', () => dosya.click(), { sinif, s: 'arti' });
  if (!V.belgeler.length) return [baslikYap('Okuyucu'), dosya, bosDurum('PDF yok', 'Telefonunuzdaki bir PDF’yi ekleyin. Bir kez eklenen dosya burada internetsiz açılır, kaldığınız sayfa hatırlanır.', ekle('dolu'))];
  return [baslikYap('Okuyucu', ekle('kisa')), dosya, el('div', { class: 'kutu liste' }, V.belgeler.map((b) => el('div', { class: 'satir belge' }, el('a', { href: `#oku/${b.id}` }, simge('belge'), el('span', { class: 'ad' }, el('b', { metin: b.ad }), el('small', { metin: `${b.sayfa} sayfa, ${boyutYaz(b.boyut)}${b.son > 1 ? `. Kaldığınız sayfa ${b.son}` : ''}` }))),
    simgeDugme('sil', `${b.ad} dosyasını sil`, async () => { if (!await onayla('Dosya silinsin mi?', `“${b.ad}” uygulamadan silinir. Telefondaki asıl dosyaya dokunulmaz.`, 'Sil')) return; try { await D.belgeSil(b.id); } catch (e) { hataBildir(e); return; } V.belgeler = V.belgeler.filter((x) => x.id !== b.id); ciz(); }, 'sil'))))];
}
async function belgeAl(f) {
  bildir(`“${f.name}” ekleniyor…`);
  try {
    const veri = await f.arrayBuffer(), { sayfaSay } = await import('./okuyucu.js'), b = { id: D.kimlik(), ad: f.name.replace(/\.pdf$/i, ''), boyut: f.size, sayfa: await sayfaSay(veri), son: 1, an: Date.now() };
    await D.belgeEkle(b, veri); V.belgeler.unshift(b); D.kalici(); ciz(); bildir(`“${b.ad}” eklendi.`);
  } catch (e) { bildir(e?.name === 'PasswordException' ? 'Bu PDF şifreli, açılamadı.' : e?.name === 'InvalidPDFException' ? 'Bu dosya PDF değil ya da bozuk.' : e?.name === 'QuotaExceededError' ? 'Telefonda bu dosya için yer yok.' : 'Dosya eklenemedi.'); }
}
let okumaKapat = null;
function okuEkrani(id) {
  const b = V.belgeler.find((x) => x.id === id); if (!b) { location.replace('#okuyucu'); return []; }
  const kap = el('div', { class: 'oku' }); let saat = 0;
  const sayfaNo = el('button', { type: 'button', class: 'yazi-d', metin: `${b.son} / ${b.sayfa}`, 'aria-label': 'Sayfaya git' }), kucult = el('button', { type: 'button', class: 'simge-d duz', 'aria-label': 'Uzaklaştır', metin: '−' }), buyut = el('button', { type: 'button', class: 'simge-d duz', 'aria-label': 'Yakınlaştır', metin: '+' });
  import('./okuyucu.js').then(async ({ okuyucuAc }) => {
    const o = await okuyucuAc(kap, await D.dosya(id), b.son, (n) => { b.son = n; sayfaNo.textContent = `${n} / ${b.sayfa}`; clearTimeout(saat); saat = setTimeout(() => D.belgeYaz(b).catch(() => {}), 400); });
    if (!kap.isConnected) { o.kapat(); return; }
    okumaKapat = () => { clearTimeout(saat); D.belgeYaz(b).catch(() => {}); o.kapat(); };
    kucult.onclick = () => o.yakinlik(-1); buyut.onclick = () => o.yakinlik(1);
    sayfaNo.onclick = () => { let i; sayfa('Sayfaya git', { is: (kapat) => { const n = Number(i.value); if (n >= 1 && n <= b.sayfa) { kapat(); o.git(n); } else i.select(); }, isAdi: 'Git' }, () => { i = el('input', { class: 'dev', inputmode: 'numeric', maxLength: 5, placeholder: String(b.son), 'aria-label': `Sayfa numarası, 1 ile ${b.sayfa} arası`, 'data-odak': true }); return el('label', { class: 'dev-alan' }, i, el('span', { metin: `/ ${b.sayfa}` })); }); };
  }).catch((e) => { kap.replaceChildren(el('p', { class: 'uyari', metin: `Dosya açılamadı. ${e?.message || ''}` })); });
  return [el('header', { class: 'oku-ust' }, el('a', { class: 'geri', href: '#okuyucu', 'aria-label': 'Okuyucuya dön' }, simge('geri')), el('h1', { tabindex: '-1', metin: b.ad }), kucult, buyut, sayfaNo), kap];
}

/* ── Çıktı, yedek, ayarlar ── */
const damga = () => bugun().replaceAll('-', '');
async function dosyaVer(ad, tur, icerik) {
  const f = new File([icerik], ad, { type: tur });
  try { if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const u = URL.createObjectURL(f), a = el('a', { href: u, download: ad }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
function csv() {
  const h = (x) => { const s = String(x ?? ''); return `"${(/^[=+@\-\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`; };
  const l = [['Ad', 'Soyad', 'Yaş', 'Cinsiyet', 'Branş', 'Tarih', 'Sonuç', 'Birim', 'Sınır', 'Değerlendirme', 'FYDT / risk puanı']];
  for (const k of V.kisiler) for (const s of sonuclari(k.id)) { const r = karari(s), b = H.brans(s.brans); l.push([k.ad, k.soyad, s.yas, cinsYaz(s.cins), b.ad, tarihYaz(s.tarih), H.degerYaz(s.brans, s.deger), b.birim, r.esik !== undefined ? H.degerYaz(s.brans, r.esik) : '', DURUM[r.durum] || r.metin, r.puan ?? '']); }
  return '\ufeff' + l.map((r) => r.map(h).join(';')).join('\r\n');
}
function yazdir() {
  $('.cikti')?.remove();
  const b = H.BRANSLAR;
  document.body.append(el('section', { class: 'cikti', 'aria-hidden': 'true' }, el('h1', { metin: `HİSAR 360 · Spor sonuçları${ornek ? ' (örnek veri)' : ''}` }), el('p', { metin: `${tarihYaz(bugun())} · ${V.kisiler.length} kişi · Her branşta son sonuç` }),
    el('table', {}, el('thead', {}, el('tr', {}, ['Ad soyad', 'Yaş', ...b.map((x) => x.ad), 'FYDT notu'].map((m) => el('th', { metin: m })))), el('tbody', {}, V.kisiler.map((k) => { const son = sonlar(k.id), f = H.fydtNotu(son); return el('tr', {}, el('th', { metin: adSoyad(k) }), el('td', { metin: `${k.yas} ${k.cins}` }), b.map((x) => { const s = son[x.k]; if (!s) return el('td', { metin: '' }); const r = karari(s); return el('td', { class: r.durum }, el('b', { metin: x.tur === 'olcu' ? `VKİ ${virgul(H.risk(s.deger, s.cins).vki)}` : H.degerYaz(x.k, s.deger) }), DURUM[r.durum] && el('small', { metin: DURUM[r.durum] })); }), el('td', { class: f.not === null ? '' : f.gecti ? 'gecti' : 'kaldi' }, f.not !== null && el('b', { metin: virgul(f.not) }), f.not !== null && el('small', { metin: f.gecti ? 'Geçti' : 'Kaldı' }))); })))));
  window.print();
}
function cikti() {
  sayfa('Çıktı al', { kapat: 'Kapat', sinif: 'kisa-sayfa' }, (kapat) => el('div', { class: 'kutu liste' },
    el('button', { type: 'button', class: 'satir is', onclick: () => { kapat(); setTimeout(yazdir, 280); } }, el('span', { class: 'ad' }, el('b', { metin: 'Yazdır ya da PDF yap' }), el('small', { metin: 'Kişiler ve branşlar tek çizelgede, A4 yatay' }))),
    el('button', { type: 'button', class: 'satir is', onclick: () => dosyaVer(`spor-sonuclari-${damga()}.csv`, 'text/csv', csv()).catch(hataBildir) }, el('span', { class: 'ad' }, el('b', { metin: 'Excel dosyası' }), el('small', { metin: 'Bütün sonuçlar, sınırlar ve puanlar' })))));
}
async function yedekYukle(f) {
  let y; try { y = JSON.parse(await f.text()); } catch { y = null; }
  const metin = (x, n) => typeof x === 'string' && x.length > 0 && x.length <= n, sayi = (x) => typeof x === 'number' && Number.isFinite(x);
  const kisiOk = (k) => k && metin(k.id, 64) && metin(k.ad, 60) && metin(k.soyad, 60) && Number.isInteger(k.yas) && k.yas >= 17 && k.yas <= 99 && ['E', 'K'].includes(k.cins);
  const sonucOk = (s) => s && metin(s.id, 64) && metin(s.kisi, 64) && H.brans(s.brans) && /^\d{4}-\d{2}-\d{2}$/.test(s.tarih) && Number.isInteger(s.yas) && ['E', 'K'].includes(s.cins) && (s.brans === 'olcu' ? ['boy', 'kilo', 'bel'].every((a) => sayi(s.deger?.[a]) && s.deger[a] > 0) : sayi(s.deger) && s.deger >= 0);
  if (y?.bicim !== 'hisar360-spor-1' || !Array.isArray(y.kisiler) || !Array.isArray(y.sonuclar) || !y.kisiler.every(kisiOk) || !y.sonuclar.every(sonucOk)) { bildir('Bu dosya HİSAR 360 yedeği değil.'); return; }
  const kisiler = y.kisiler.map(({ id, ad, soyad, yas, cins, an }) => ({ id, ad, soyad, yas, cins, an: sayi(an) ? an : 0 })), idler = new Set([...kisiler, ...V.kisiler].map((k) => k.id));
  const sonuclar = y.sonuclar.filter((s) => idler.has(s.kisi)).map(({ id, kisi: ki, brans, deger, tarih, yas, cins, an }) => ({ id, kisi: ki, brans, deger: brans === 'olcu' ? { boy: deger.boy, kilo: deger.kilo, bel: deger.bel } : deger, tarih, yas, cins, an: sayi(an) ? an : 0 }));
  if (!await onayla('Yedek yüklensin mi?', `Yedekte ${kisiler.length} kişi ve ${sonuclar.length} sonuç var. Bu telefondaki kayıtlara eklenir; aynı kayıtlar yedektekiyle değişir.`, 'Yükle', 'dolu')) return;
  try { await D.topluYaz(kisiler, sonuclar); await yukle(); } catch (e) { hataBildir(e); return; }
  sonOzet = null; ciz(); bildir('Yedek yüklendi.');
}
const tema = { al() { try { return localStorage.getItem('hisar360-tema') || 'sistem'; } catch { return 'sistem'; } }, koy(t) { try { t === 'sistem' ? localStorage.removeItem('hisar360-tema') : localStorage.setItem('hisar360-tema', t); } catch { /* depo kapalı */ } tema.uygula(t); }, uygula(t) { if (t === 'sistem') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t; for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = (t === 'sistem' ? m.media.includes('dark') : t === 'koyu') ? '#080f18' : '#edf1f5'; } };
function ayarlar() {
  sayfa('Ayarlar', { kapat: 'Kapat' }, (kapat) => {
    const dosya = el('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: () => { const f = dosya.files[0]; dosya.value = ''; if (f) yedekYukle(f); } }), satir = (ad, alt, is, sinif = '') => el('button', { type: 'button', class: `satir is ${sinif}`, onclick: is }, el('span', { class: 'ad' }, el('b', { metin: ad }), alt && el('small', { metin: alt })));
    return [dosya, el('div', { class: 'alan' }, el('span', { metin: 'Görünüm' }), bolumlu([['sistem', 'Telefona göre'], ['acik', 'Açık'], ['koyu', 'Koyu']], tema.al(), tema.koy, 'Görünüm')),
      el('div', { class: 'kutu liste' }, satir('Çıktı al', 'Yazdır, PDF ya da Excel', () => { kapat(); setTimeout(cikti, 240); }), !ornek && satir('Yedek al', 'Kişileri ve sonuçları bir dosyaya yazar', () => dosyaVer(`hisar360-yedek-${damga()}.json`, 'application/json', JSON.stringify({ bicim: 'hisar360-spor-1', kisiler: V.kisiler, sonuclar: [...V.sonuc.values()].flat() })).catch(hataBildir)), !ornek && satir('Yedekten yükle', '', () => dosya.click()),
        ornek ? satir('Örnek veriden çık', 'Kendi kayıtlarınıza döner', () => { kapat(); ornekKapat(); }) : satir('Örnek veriyle gez', 'Uydurma 18 kişi; kayıtlarınız değişmez', () => { kapat(); setTimeout(ornekAc, 220); })),
      !ornek && el('div', { class: 'kutu liste' }, satir('Bütün kişileri ve sonuçları sil', '', async () => { if (!V.kisiler.length) { bildir('Silinecek kayıt yok.'); return; } if (!await onayla('Bütün kayıtlar silinsin mi?', `${V.kisiler.length} kişi ve bütün sonuçları bu telefondan silinir. Yedeğiniz yoksa geri alınamaz.`, 'Hepsini sil')) return; try { await D.kayitlariSil(); } catch (e) { hataBildir(e); return; } V.kisiler = []; V.sonuc = new Map(); suz = null; kapat(); git('#ozet'); }, 'tehlike')),
      el('p', { class: 'dip', metin: `Uygulama hiçbir yere veri göndermez. Kayıtlar yalnız bu telefondadır; telefon değişecekse önce yedek alın. Sürüm ${SURUM}` })];
  });
}

/* ── Yönlendirme ── */
const SEKME = [['ozet', 'Özet'], ['branslar', 'Branşlar'], ['standart', 'Standartlar'], ['okuyucu', 'Okuyucu']];
const ana = $('#ana'); let simdi = null;
function ciz() {
  const [yol, arg] = location.hash.slice(1).split('/'), ekran = { kisi: () => kisiEkrani(arg), branslar: () => branslarEkrani(arg), standart: standartEkrani, okuyucu: okuyucuEkrani, oku: () => okuEkrani(arg) }[yol] || ozetEkrani, bilinen = ['kisi', 'branslar', 'standart', 'okuyucu', 'oku'].includes(yol) ? yol : 'ozet', ad = `${bilinen}/${bilinen === 'branslar' || bilinen === 'ozet' ? '' : arg || ''}`;
  const yeni = ad !== simdi; if (yeni && simdi !== null) { kaydirma.set(simdi, scrollY); okumaKapat?.(); okumaKapat = null; }
  if (!yeni && yol === 'oku') return; // okurken arka plandaki değişiklik sayfayı yeniden kurmaz
  if (yeni && bilinen === 'kisi') sonGorulen.delete(arg);
  if (yeni && bilinen === 'branslar') sonBrans = null;
  simdi = ad; const n = ekran().filter(Boolean); if (simdi !== ad) return;
  ana.replaceChildren(...n); document.body.dataset.ekran = bilinen; figurTemizle();
  const aktif = { kisi: 'ozet', oku: 'okuyucu' }[bilinen] || bilinen;
  $('#sekme').replaceChildren(...SEKME.map(([k, m]) => el('a', { href: `#${k}`, 'aria-current': k === aktif ? 'page' : undefined }, simge(k), el('span', { metin: m }))));
  if (yeni) { scrollTo(0, ['kisi', 'oku'].includes(bilinen) ? 0 : kaydirma.get(ad) || 0); if (gezildi) $('h1', ana)?.focus({ preventScroll: true }); }
}
let gezildi = false;
/** Listeden kişiye geçerken kişinin küçük halkası büyük halkaya dönüşür (tarayıcı destekliyorsa). */
addEventListener('hashchange', (e) => {
  gezildi = true; for (const d of document.querySelectorAll('dialog[open]')) d.close();
  const id = (u) => (new URL(u).hash.match(/^#kisi\/(.+)$/) || [])[1], ortak = id(e.newURL) || id(e.oldURL), isaretle = () => { const n = ortak && [...document.querySelectorAll('#ana [data-halka]')].find((x) => x.dataset.halka === ortak); if (n) n.style.viewTransitionName = 'halka'; return n; };
  if (!ortak || !document.startViewTransition || G.az() || document.hidden) { ciz(); return; }
  isaretle(); const g = document.startViewTransition(() => { ciz(); isaretle(); });
  g.ready.catch(() => {}); g.finished.catch(() => {}).then(() => { for (const x of document.querySelectorAll('#ana [data-halka]')) x.style.viewTransitionName = ''; });
});

/* ── Kurulum: dosyalar bir kez iner, sonra ağ kullanılmaz ── */
const kurulu = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(navigator.userAgent);
let yukleIstemi = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); yukleIstemi = e; const b = $('#yukle'); if (b) b.hidden = false; });
const hazir = (async () => {
  if (!('serviceWorker' in navigator)) return false;
  const onceki = !!navigator.serviceWorker.controller;
  try { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; } catch { return false; }
  // Yeni sürüm kendiliğinden kurulur; açık iş bölünmesin diye uygulamaya geri dönülünce geçilir.
  let yenile = false; navigator.serviceWorker.addEventListener('controllerchange', () => { yenile = onceki; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && yenile && !document.querySelector('dialog[open]') && !ornek) location.reload(); });
  return onceki ? 'onceden' : 'simdi';
})();
function kurulumEkrani() {
  const durum = el('p', { class: 'kurulum-durum', role: 'status', metin: 'Dosyalar indiriliyor…' }), halka = G.halka({ r: 84, kalin: 5, oran: 0 });
  hazir.then((h) => { durum.textContent = h ? 'Dosyalar indi.' : 'İndirilemedi. İnternete bağlanıp sayfayı yenileyin.'; if (h) $('.yay', halka).style.setProperty('--v', 101); });
  const adimlar = ios ? [['paylas', 'Safari’de Paylaş düğmesine dokunun.'], ['arti', '“Ana Ekrana Ekle”yi seçin.'], ['tamam', 'Ana ekrandaki simgeden bir kez internet açıkken açın. Sonra internet gerekmez.']] : [['arti', 'Tarayıcı menüsünden “Uygulamayı yükle”yi seçin.'], ['tamam', 'Ana ekrandaki simgeden açın. Sonra internet gerekmez.']];
  document.body.dataset.ekran = 'kurulum';
  ana.replaceChildren(el('section', { class: 'kurulum' }, el('div', { class: 'arma-halka', 'data-durum': 'gecti' }, halka, el('img', { src: 'simge/arma.webp', width: 148, height: 148, alt: 'Birlik arması' })), el('h1', { metin: 'HİSAR 360’ı telefona kurun' }), el('ol', { class: 'kutu' }, adimlar.map(([s, m]) => el('li', {}, simge(s), el('span', { metin: m })))), durum,
    el('button', { type: 'button', id: 'yukle', class: 'd dolu', hidden: !yukleIstemi, metin: 'Yükle', onclick: () => yukleIstemi?.prompt() }), el('button', { type: 'button', class: 'yazi-d', metin: 'Kurmadan burada dene', onclick: ciz }), el('p', { class: 'dip', metin: 'Burada girilen kayıtlar kurulu uygulamaya geçmez.' })));
}

tema.uygula(tema.al());
try {
  await yukle();
  if (!kurulu && (ios || android) && !V.kisiler.length && !location.hash) kurulumEkrani(); else ciz();
  if (kurulu) hazir.then((h) => { if (h === 'simdi') bildir('Kurulum bitti. Artık internet gerekmez.'); });
} catch (e) { ana.replaceChildren(el('p', { class: 'uyari', metin: `Uygulama açılamadı. ${e?.message || ''} Tarayıcı gizli sekmedeyse normal sekmede açın.` })); }
