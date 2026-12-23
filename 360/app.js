/* HİSAR 360 · internetsiz spor uygulaması. Ağ isteği yapmaz (index.html'deki CSP connect-src 'none'); kayıtlar depo.js ile
 * yalnız bu cihazda durur. Kullanıcının yazdığı metin sayfaya her zaman metin olarak girer (innerHTML kullanılmaz). */
import * as H from './hesap.js';
import * as D from './depo.js';

const SURUM = '1.0';
const $ = (s, r = document) => r.querySelector(s);
const SVG = 'http://www.w3.org/2000/svg';
const sirala = new Intl.Collator('tr', { sensitivity: 'base', numeric: true });
const V = { kisiler: [], belgeler: [], sonuc: new Map() }; // sonuc: kişi → sonuçlar (yeni → eski)

function el(ad, oz = {}, ...cocuk) {
  const n = document.createElement(ad);
  for (const [k, d] of Object.entries(oz)) {
    if (d === undefined || d === null || d === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), d);
    else if (k === 'metin') n.textContent = d;
    else if (k in n && typeof d !== 'string') n[k] = d;
    else n.setAttribute(k, d === true ? '' : d);
  }
  n.append(...cocuk.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return n;
}
const CIZIM = {
  kisiler: 'M9 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5M2.5 20c.4-3.6 3-5.6 6.5-5.6s6.1 2 6.5 5.6M16 4.6a3.6 3.6 0 0 1 0 6.6M18 14.9c2 .8 3.2 2.5 3.5 5.1',
  branslar: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16M12 9v4.2l2.6 1.6M9.5 2h5M18.4 5.4l1.5 1.5',
  standart: 'M3 16.5 16.5 3 21 7.5 7.500 21zM7 12.500l2 2M10 9.500l3 3M13 6.500l2 2',
  okuyucu: 'M12 6.200C10 4.700 7 4.200 3.500 4.500v14c3.500-.3 6.500.2 8.500 1.700 2-1.500 5-2 8.500-1.700v-14C17 4.200 14 4.700 12 6.200zM12 6.200v14',
  geri: 'm14.500 5-7 7 7 7', arti: 'M12 5v14M5 12h14', ayar: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400M9 19.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400',
  gecti: 'm5 12.500 4.500 4.500L19 7.500', kaldi: 'M6.500 6.500l11 11M17.500 6.500l-11 11', sil: 'M4.500 6.500h15M9.500 6V4h5v2M6.500 6.500 7.500 20h9l1-13.500M10 10.500v5.500M14 10.500v5.500',
  belge: 'M14 3H6.500v18h11V6.500zM14 3v3.500h3.500M9.500 12h5M9.500 15.500h5', paylas: 'M12 14.500V3.500M8 7l4-3.800L16 7M8 10.500H5.500v10h13v-10H16'
};
function simge(ad, sinif = '') {
  const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `i ${sinif}`); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', CIZIM[ad]); s.append(p);
  return s;
}
const bugun = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const tarihYaz = (t) => t.split('-').reverse().join('.');
const adSoyad = (k) => `${k.ad} ${k.soyad}`;
const cinsYaz = (c) => (c === 'K' ? 'kadın' : 'erkek');
const kisi = (id) => V.kisiler.find((k) => k.id === id);
const sonuclari = (id) => V.sonuc.get(id) || [];
const sonlar = (id) => { const m = {}; for (const s of sonuclari(id)) m[s.brans] ??= s; return m; };
const karari = (s) => H.karar(s.brans, s.deger, s.yas, s.cins);
const DURUM = { gecti: 'Geçti', kaldi: 'Kaldı' };

function sonucKoy(s) { const l = sonuclari(s.kisi).filter((x) => x.id !== s.id); l.push(s); l.sort((a, b) => b.tarih.localeCompare(a.tarih) || b.an - a.an); V.sonuc.set(s.kisi, l); }
function sonucAl(s) { V.sonuc.set(s.kisi, sonuclari(s.kisi).filter((x) => x.id !== s.id)); }
async function yukle() {
  const t = await D.hepsi();
  V.kisiler = t.kisiler.sort((a, b) => sirala.compare(adSoyad(a), adSoyad(b))); V.belgeler = t.belgeler.sort((a, b) => b.an - a.an); V.sonuc = new Map();
  for (const s of t.sonuclar) { if (!V.sonuc.has(s.kisi)) V.sonuc.set(s.kisi, []); V.sonuc.get(s.kisi).push(s); }
  for (const l of V.sonuc.values()) l.sort((a, b) => b.tarih.localeCompare(a.tarih) || b.an - a.an);
}

/* ── Bildirim, sayfa (alttan açılan pencere), onay ── */
let bildirimSaati = 0;
function bildir(metin, dugme, is) {
  $('.bildirim')?.remove(); clearTimeout(bildirimSaati);
  const n = el('div', { class: 'bildirim', role: 'status' }, el('span', { metin }), dugme && el('button', { type: 'button', metin: dugme, onclick: () => { n.remove(); is(); } }));
  (document.querySelector('dialog[open]') || document.body).append(n);
  bildirimSaati = setTimeout(() => n.remove(), dugme ? 7000 : 3500);
}
const hataBildir = (e) => bildir(e?.name === 'QuotaExceededError' ? 'Telefonda yer kalmadı. Kayıt yapılamadı.' : `İşlem yapılamadı. ${e?.message || ''}`.trim());
/** Üst çubuklu pencere: solda kapatma, sağda tek ana iş. icerik(govde, kapat) doldurur. */
function sayfa(baslik, { is, isAdi = 'Kaydet', kapat = 'Vazgeç' }, icerik) {
  const d = el('dialog', { class: 'sayfa', 'aria-label': baslik });
  const bitir = () => { if (!d.open) return; d.classList.add('kapaniyor'); const son = () => { d.close(); d.remove(); }; matchMedia('(prefers-reduced-motion:reduce)').matches ? son() : setTimeout(son, 180); };
  const form = el('form', { class: 'sayfa-ic', noValidate: true, onsubmit: (e) => { e.preventDefault(); is?.(bitir); } });
  const govde = el('div', { class: 'sayfa-govde' });
  form.append(el('header', { class: 'sayfa-ust' }, el('button', { type: 'button', class: 'yazi-d', metin: kapat, onclick: bitir }), el('h2', { metin: baslik }), is ? el('button', { type: 'submit', class: 'yazi-d ana', metin: isAdi }) : el('span')), govde);
  d.append(form); d.addEventListener('cancel', (e) => { e.preventDefault(); bitir(); }); d.addEventListener('click', (e) => { if (e.target === d) bitir(); });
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
/** Sınır cetveli: dolu çubuk sonuç, dik çizgi sınırdır. Tekrarda çizgiyi geçmek, sürede çizgiden önce bitirmek geçer. */
function cetvel(k, v, s) {
  const enAz = s.yon === 'min', alt = enAz ? 0 : s.esik * 0.6, ust = enAz ? Math.max(s.esik * 1.45, v * 1.06, 1) : Math.max(s.esik * 1.3, v * 1.04);
  const yer = (n) => `${Math.min(100, Math.max(0, ((n - alt) / (ust - alt)) * 100)).toFixed(2)}%`;
  const c = el('span', { class: 'cetvel', 'aria-hidden': 'true' }, el('i'), el('b'));
  c.style.setProperty('--v', yer(v)); c.style.setProperty('--s', yer(s.esik));
  return c;
}
/** Karar yazısı: işaret + "Geçti, 6 fazla". Renk tek başına anlam taşımaz. */
function kararYazi(r) {
  const m = [DURUM[r.durum], r.metin].filter(Boolean).join(', ');
  return el('span', { class: `karar ${r.durum}` }, r.durum !== 'bilgi' && simge(r.durum), el('span', { metin: m }));
}
/** Çetele: her çizgi bir EK-7 branşı, hep aynı sırada. */
function cetele(id, k) {
  const son = sonlar(id), n = el('span', { class: 'cetele', 'aria-hidden': 'true' }); let gecti = 0, kaldi = 0;
  for (const b of H.BRANSLAR) {
    if (!b.ek7 || (!son[b.k] && !H.sinir(b.k, k.yas, k.cins))) continue;
    const d = son[b.k] ? karari(son[b.k]).durum : 'yok'; if (d === 'gecti') gecti++; if (d === 'kaldi') kaldi++;
    n.append(el('i', { class: d }));
  }
  const metin = gecti + kaldi ? [gecti && `${gecti} geçti`, kaldi && `${kaldi} kaldı`].filter(Boolean).join(', ') : 'sonuç yok';
  return { n, metin };
}
const baslikYap = (metin, sag, ust) => el('header', { class: 'bas' }, ust, el('div', { class: 'bas-satir' }, el('h1', { tabindex: '-1', metin }), sag));
const bosDurum = (baslik, metin, ...dugme) => el('section', { class: 'bos' }, el('h2', { metin: baslik }), el('p', { metin }), ...dugme);
function bolumlu(secenekler, secili, sec, etiket) {
  const g = el('div', { class: 'bolumlu', role: 'group', 'aria-label': etiket });
  g.append(...secenekler.map(([d, ad]) => el('button', { type: 'button', 'aria-pressed': String(d === secili), metin: ad, onclick: (e) => { for (const b of g.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); sec(d); } })));
  return g;
}

/* ── Personel listesi ── */
let arama = '';
function kisilerEkrani() {
  const marka = el('div', { class: 'marka' }, el('img', { src: 'simge/arma.webp', width: 48, height: 48, alt: 'Birlik arması' }), el('b', { metin: 'HİSAR 360' }), el('button', { type: 'button', class: 'simge-d', 'aria-label': 'Ayarlar', onclick: ayarlar }, simge('ayar')));
  if (!V.kisiler.length) {
    return [marka, el('section', { class: 'bos ilk' }, el('img', { src: 'simge/arma.webp', width: 168, height: 168, alt: '' }), el('h1', { tabindex: '-1', metin: 'Personel ekleyin' }),
      el('p', { metin: 'Adı, soyadı ve yaşı yazın. Branşı seçip sonucu girince uygulama standarda göre değerlendirir.' }), el('button', { type: 'button', class: 'd dolu', metin: 'Personel ekle', onclick: () => kisiFormu() }), el('p', { class: 'dip', metin: 'Kayıtlar yalnız bu telefonda durur.' }))];
  }
  const liste = el('div', { class: 'kutu liste' }), durum = el('p', { class: 'dip', role: 'status' });
  const ciz = () => {
    const a = arama.toLocaleLowerCase('tr').trim(), l = V.kisiler.filter((k) => adSoyad(k).toLocaleLowerCase('tr').includes(a));
    liste.replaceChildren(...l.map((k) => { const c = cetele(k.id, k); return el('a', { class: 'satir', href: `#kisi/${k.id}` }, el('span', { class: 'ad' }, el('b', { metin: adSoyad(k) }), el('small', { metin: `${k.yas} yaş, ${cinsYaz(k.cins)}` })), el('span', { class: 'sag' }, c.n, el('small', { metin: c.metin }))); }));
    liste.hidden = !l.length; durum.textContent = l.length ? `${l.length} kişi` : 'Bu adla kimse yok.';
  };
  ciz();
  return [marka, baslikYap('Personel', el('button', { type: 'button', class: 'd dolu kisa', onclick: () => kisiFormu() }, simge('arti'), 'Ekle')),
    V.kisiler.length > 7 && el('input', { type: 'search', class: 'ara', placeholder: 'Ad ya da soyad ara', 'aria-label': 'Personel ara', value: arama, oninput: (e) => { arama = e.target.value; ciz(); } }), liste, durum];
}
function kisiFormu(k) {
  const y = { cins: k?.cins || 'E' }; let devam = false;
  const alan = (ad, etiket, oz) => { const i = el('input', { name: ad, autocomplete: 'off', ...oz }); y[ad] = i; return el('label', { class: 'alan' }, el('span', { metin: etiket }), i); };
  const uyari = el('p', { class: 'uyari', role: 'alert' });
  const kaydet = async (kapat) => {
    const ad = y.ad.value.trim().replace(/\s+/g, ' '), soyad = y.soyad.value.trim().replace(/\s+/g, ' '), yas = Number(y.yas.value);
    if (!ad || !soyad) { uyari.textContent = 'Adı ve soyadı yazın.'; (ad ? y.soyad : y.ad).focus(); return; }
    if (!/^\d+$/.test(y.yas.value.trim()) || yas < 17 || yas > 70) { uyari.textContent = 'Yaşı yazın (17 ile 70 arası).'; y.yas.focus(); return; }
    const n = { ...(k || { id: D.kimlik(), an: Date.now() }), ad, soyad, yas, cins: y.cins };
    try { await D.kisiYaz(n); } catch (e) { hataBildir(e); return; }
    V.kisiler = [...V.kisiler.filter((x) => x.id !== n.id), n].sort((a, b) => sirala.compare(adSoyad(a), adSoyad(b))); D.kalici();
    if (devam) { devam = false; uyari.textContent = ''; y.ad.value = y.soyad.value = y.yas.value = ''; y.ad.focus(); ciz(); bildir(`${adSoyad(n)} eklendi.`); return; }
    kapat(); if (k) ciz(); else location.hash = `#kisi/${n.id}`;
  };
  sayfa(k ? 'Personeli düzenle' : 'Yeni personel', { is: kaydet }, (kapat) => [
    alan('ad', 'Ad', { value: k?.ad || '', maxLength: 60, autocapitalize: 'words', enterkeyhint: 'next', 'data-odak': true, onkeydown: sonraki }), alan('soyad', 'Soyad', { value: k?.soyad || '', maxLength: 60, autocapitalize: 'words', enterkeyhint: 'next', onkeydown: sonraki }),
    alan('yas', 'Yaş', { value: k ? String(k.yas) : '', inputmode: 'numeric', maxLength: 2, enterkeyhint: 'done' }),
    el('div', { class: 'alan' }, el('span', { metin: 'Cinsiyet' }), bolumlu([['E', 'Erkek'], ['K', 'Kadın']], y.cins, (c) => { y.cins = c; }, 'Cinsiyet')), uyari,
    k ? el('p', { class: 'dip', metin: 'Yaşı değiştirirseniz yeni sonuçlar yeni yaşa göre değerlendirilir; eski sonuçlar girildikleri yaşla kalır.' }) : el('button', { type: 'submit', class: 'd genis', metin: 'Kaydet, bir kişi daha ekle', onclick: () => { devam = true; } }),
    k && el('button', { type: 'button', class: 'd genis tehlike', metin: 'Personeli sil', onclick: async () => { const s = sonuclari(k.id); if (!await onayla('Personel silinsin mi?', `${adSoyad(k)}${s.length ? ` ve ${s.length} sonucu` : ''} bu telefondan silinir. Geri alınamaz.`, 'Sil')) return;
      try { await D.kisiSil(k.id, s.map((x) => x.id)); } catch (e) { hataBildir(e); return; } V.kisiler = V.kisiler.filter((x) => x.id !== k.id); V.sonuc.delete(k.id); kapat(); location.hash = '#kisiler'; bildir(`${adSoyad(k)} silindi.`); } })]);
}
const sonraki = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const l = [...e.target.form.querySelectorAll('input:not([type=date])')]; l[l.indexOf(e.target) + 1]?.focus(); };

/* ── Kişi: bütün branşlar, sınırları ve son sonuçları ── */
function kisiEkrani(id) {
  const k = kisi(id); if (!k) { location.replace('#kisiler'); return []; }
  const son = sonlar(id), f = H.fydtNotu(son), fydtVar = ['pushups', 'situps', 'run_seconds', 'mekik_kosusu', 'olcu'].some((b) => son[b]);
  const grup = H.YAS_GRUPLARI.find((g) => k.yas >= g.alt && k.yas <= g.ust);
  const satirlar = H.BRANSLAR.map((b) => {
    const s = son[b.k], r = s && karari(s), sinir = H.sinirYaz(b.k, k.yas, k.cins);
    return el('button', { type: 'button', class: 'satir brans', 'data-brans': b.k, onclick: () => sonucSayfasi(k, b.k) },
      el('span', { class: 'brans-ust' }, el('b', { metin: b.ad }), s ? el('span', { class: 'deger', metin: H.degerYaz(b.k, s.deger) }) : el('span', { class: 'ekle' }, simge('arti'), 'Sonuç')),
      s && r.esik !== undefined && cetvel(b.k, s.deger, r),
      el('span', { class: 'brans-alt' }, s ? kararYazi(r) : el('small', { metin: sinir ? sinir[0].toLocaleUpperCase('tr') + sinir.slice(1) : b.ek7 ? 'Bu yaş ve cinsiyet için sınır yok' : b.tur === 'olcu' ? 'VKİ ve risk puanı için' : 'Yalnız FYDT puanı hesaplanır' }), s && el('small', { metin: r.puan !== null && r.puan !== undefined ? `${r.puan} puan` : tarihYaz(s.tarih) })));
  });
  return [el('header', { class: 'bas' }, el('div', { class: 'gez' }, el('a', { class: 'geri', href: '#kisiler' }, simge('geri'), 'Personel'), el('button', { type: 'button', class: 'yazi-d', metin: 'Düzenle', onclick: () => kisiFormu(k) })), el('h1', { tabindex: '-1', metin: adSoyad(k) }), el('p', { class: 'alt', metin: `${k.yas} yaş, ${cinsYaz(k.cins)}${grup ? `. Sınırlar ${grup.ad} yaş grubundan` : ''}` })),
    el('div', { class: 'kutu liste' }, satirlar),
    fydtVar && el('section', { class: 'kutu fydt' }, el('div', { class: 'brans-ust' }, el('b', { metin: 'FYDT notu' }), f.not !== null && el('span', { class: 'deger', metin: String(f.not).replace('.', ',') })), f.not !== null ? cetvel('fydt', f.not, { esik: 60, yon: 'min' }) : '',
      f.not !== null ? kararYazi({ durum: f.gecti ? 'gecti' : 'kaldi', metin: 'sınır 60' }) : el('small', { metin: f.eksik.length ? `Not için eksik: ${f.eksik.join('; ')}` : `${f.puansiz.join(' ve ')} sonucu puan çizelgesinin altında, not hesaplanmadı` }))];
}

/* ── Sonuç girme ve silme ── */
/** siradaki: branş ekranından açıldıysa aynı branşta sonucu girilmemiş sıradaki kişiyi verir. */
function sonucSayfasi(k, bk, siradaki, gun = bugun()) {
  const b = H.brans(bk), sinir = H.sinirYaz(bk, k.yas, k.cins); let ham = b.tur === 'olcu' ? {} : '', devam = null;
  const canli = el('div', { class: 'canli', 'aria-live': 'polite' }), gecmis = el('div'), tarih = el('input', { type: 'date', value: gun, max: bugun(), 'aria-label': 'Tarih' });
  const tazele = () => {
    const c = H.coz(bk, ham); canli.replaceChildren();
    if (c.hata) { canli.append(el('p', { class: 'uyari', metin: c.hata })); return; }
    if (c.deger === undefined) { canli.append(el('p', { class: 'bekler', metin: sinir ? `Geçme sınırı ${sinir}.` : b.tur === 'olcu' ? 'VKİ ve bel çevresinden risk puanı hesaplanır.' : b.ek7 ? 'Bu yaş ve cinsiyet için sınır yok; sonuç yine kaydedilir.' : 'Bu branşta yalnız FYDT puanı hesaplanır.' })); return; }
    const r = H.karar(bk, c.deger, k.yas, k.cins);
    canli.append(...[r.esik !== undefined && cetvel(bk, c.deger, r), el('p', { class: 'canli-yazi' }, kararYazi(r), r.puan !== null && r.puan !== undefined && el('small', { metin: `${r.puanAdi} ${r.puan}` }))].filter(Boolean));
  };
  function giris() {
    if (b.tur === 'olcu') return el('div', { class: 'uclu' }, [['boy', 'Boy (cm)'], ['kilo', 'Kilo (kg)'], ['bel', 'Bel (cm)']].map(([a, e], i) => el('label', { class: 'alan' }, el('span', { metin: e }), el('input', { inputmode: 'decimal', autocomplete: 'off', maxLength: 6, 'data-odak': i === 0, onkeydown: sonraki, oninput: (o) => { ham = { ...ham, [a]: o.target.value }; tazele(); } }))));
    if (b.tur === 'secim') return bolumlu(b.secenek.map((x) => [x, String(x)]), null, (x) => { ham = String(x); tazele(); }, b.ad);
    const i = el('input', { class: 'dev', inputmode: b.tur === 'ondalik' ? 'decimal' : 'numeric', autocomplete: 'off', maxLength: 6, placeholder: b.tur === 'sure' ? '0:00' : '0', 'aria-label': `${b.ad} sonucu${b.tur === 'sure' ? ', dakika ve saniye' : ''}`, 'data-odak': true,
      oninput: () => { if (b.tur === 'sure') { const d = i.value.replace(/\D/g, '').replace(/^0+/, '').slice(-4); i.value = d.length > 2 ? `${d.slice(0, -2)}:${d.slice(-2)}` : d; } ham = i.value; tazele(); } });
    return el('label', { class: 'dev-alan' }, i, el('span', { metin: b.birim }));
  }
  const gecmisCiz = () => {
    const l = sonuclari(k.id).filter((s) => s.brans === bk);
    gecmis.replaceChildren(...(l.length ? [el('h3', { metin: 'Kayıtlı sonuçlar' }), el('div', { class: 'kutu liste' }, l.map((s) => el('div', { class: 'satir kayit' }, el('span', { class: 'ad' }, el('b', { metin: H.birimli(bk, s.deger) }), el('small', { metin: tarihYaz(s.tarih) })), kararYazi(karari(s)), el('button', { type: 'button', class: 'simge-d sil', 'aria-label': `${tarihYaz(s.tarih)} tarihli sonucu sil`, onclick: () => sil(s) }, simge('sil')))))] : []));
  };
  async function sil(s) {
    try { await D.sonucSil(s.id); } catch (e) { hataBildir(e); return; }
    sonucAl(s); gecmisCiz(); ciz(); bildir('Sonuç silindi.', 'Geri al', async () => { try { await D.sonucYaz(s); } catch (e) { hataBildir(e); return; } sonucKoy(s); gecmisCiz(); ciz(); });
  }
  const kaydet = async (kapat) => {
    const c = H.coz(bk, ham), sonra = devam; devam = null;
    if (c.deger === undefined) { if (!c.hata) canli.replaceChildren(el('p', { class: 'uyari', metin: 'Önce sonucu girin.' })); $('[data-odak]', d)?.focus(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih.value) || tarih.value > bugun()) { canli.append(el('p', { class: 'uyari', metin: 'Tarihi kontrol edin.' })); return; }
    const s = { id: D.kimlik(), kisi: k.id, brans: bk, deger: c.deger, tarih: tarih.value, yas: k.yas, cins: k.cins, an: Date.now() };
    try { await D.sonucYaz(s); } catch (e) { hataBildir(e); return; }
    sonucKoy(s); D.kalici(); ciz();
    // Sıradaki pencere eskisi kalkmadan odaklanır; iPhone'da klavye kapanmaz.
    if (sonra) { sonucSayfasi(sonra, bk, siradaki, s.tarih); d.remove(); } else { kapat(); bildir(`${b.ad} kaydedildi.`); }
  };
  tazele(); gecmisCiz();
  const s = siradaki?.(k, gun);
  const d = sayfa(b.ad, { is: kaydet, kapat: 'Kapat' }, () => [el('p', { class: 'kim' }, el('b', { metin: adSoyad(k) }), `${k.yas} yaş, ${cinsYaz(k.cins)}`), giris(), canli,
    s ? el('button', { type: 'submit', class: 'd genis dolu', metin: `Kaydet, sıradaki ${adSoyad(s)}`, onclick: () => { devam = s; } }) : null, el('label', { class: 'alan yatay' }, el('span', { metin: 'Tarih' }), tarih), gecmis]);
}

/* ── Branş: aynı branşta bütün kişiler ── */
let secBrans = 'pushups';
function branslarEkrani(k) {
  if (H.brans(k)) secBrans = k;
  const b = H.brans(secBrans), say = { gecti: 0, kaldi: 0, yok: 0 };
  const siradaki = (su, gun) => { const i = V.kisiler.indexOf(kisi(su.id)), l = [...V.kisiler.slice(i + 1), ...V.kisiler.slice(0, Math.max(i, 0))]; return l.find((x) => !sonuclari(x.id).some((s) => s.brans === secBrans && s.tarih === gun)); };
  const satirlar = V.kisiler.map((x) => {
    const s = sonlar(x.id)[b.k], r = s && karari(s); if (!s) say.yok++; else if (say[r.durum] !== undefined) say[r.durum]++;
    return el('button', { type: 'button', class: 'satir brans', onclick: () => sonucSayfasi(x, b.k, siradaki) }, el('span', { class: 'brans-ust' }, el('b', { metin: adSoyad(x) }), s ? el('span', { class: 'deger', metin: H.degerYaz(b.k, s.deger) }) : el('span', { class: 'ekle' }, simge('arti'), 'Sonuç')),
      s && r.esik !== undefined && cetvel(b.k, s.deger, r), el('span', { class: 'brans-alt' }, s ? kararYazi(r) : el('small', { metin: H.sinirYaz(b.k, x.yas, x.cins).replace(/^./, (c) => c.toLocaleUpperCase('tr')) || `${x.yas} yaş, ${cinsYaz(x.cins)}` }), s && el('small', { metin: tarihYaz(s.tarih) })));
  });
  const ozet = [say.gecti && `${say.gecti} geçti`, say.kaldi && `${say.kaldi} kaldı`, say.yok && `${say.yok} kişinin sonucu yok`].filter(Boolean).join(', ');
  const secim = el('nav', { class: 'secim', 'aria-label': 'Branşlar' }, H.BRANSLAR.map((x) => el('a', { href: `#branslar/${x.k}`, 'aria-current': x.k === b.k ? 'true' : undefined, metin: x.ad })));
  requestAnimationFrame(() => { const a = $('[aria-current]', secim); if (a) secim.scrollLeft = a.offsetLeft - (secim.clientWidth - a.offsetWidth) / 2; });
  return [baslikYap('Branşlar', V.kisiler.length ? el('button', { type: 'button', class: 'simge-d', 'aria-label': 'Çizelgeyi yazdır ya da paylaş', onclick: cikti }, simge('paylas')) : null), secim,
    ...(V.kisiler.length ? [el('p', { class: 'alt', metin: ozet }), el('div', { class: 'kutu liste' }, satirlar)] : [bosDurum('Personel yok', 'Sonuç girmek için önce personel ekleyin.', el('button', { type: 'button', class: 'd dolu', metin: 'Personel ekle', onclick: () => kisiFormu() }))])];
}

/* ── Standartlar ── */
const sec = { cins: 'E', grup: 0, test: 'sinav' };
function standartEkrani() {
  const g = H.YAS_GRUPLARI[sec.grup], yas = Math.max(g.alt, 18), govde = el('div');
  const ek7 = H.BRANSLAR.filter((b) => b.ek7).map((b) => { const s = H.sinirYaz(b.k, yas, sec.cins); return el('div', { class: 'satir duz' }, el('b', { metin: b.ad }), el('span', { class: s ? 'sinir' : 'sinir yok', metin: s || 'sınır yok' })); });
  const tablo = H.fydtTablosu(sec.test, sec.cins, yas), [alt, ust] = sec.cins === 'K' ? [80, 88] : [94, 102];
  govde.append(el('h2', { metin: 'Geçme sınırları' }), el('div', { class: 'kutu liste' }, ek7), el('p', { class: 'dip', metin: 'Kaynak: EK-7, Diğer Birlikler çizelgesi.' }),
    el('h2', { metin: 'FYDT puanları' }), bolumlu([['sinav', 'Şınav'], ['mekik', 'Mekik'], ['kosu3000', '3000 m'], ['mekik_kosusu', 'Mekik koşusu']], sec.test, (t) => { sec.test = t; ciz(); }, 'FYDT testi'),
    el('div', { class: 'kutu puanlar' }, tablo.map((r) => el('div', {}, el('span', { metin: r.deger }), el('b', { metin: String(r.puan) })))), el('p', { class: 'dip', metin: 'Solda sonuç, sağda puan. En iyi sonucu aşan 100 puan sayılır. Kaynak: EK-1 Lahika-7, FYDT Konuları Değerlendirme Tabloları.' }),
    el('h2', { metin: 'Boy, kilo, bel puanı' }), el('div', { class: 'kutu kaydir' }, el('table', {}, el('thead', {}, el('tr', {}, ['VKİ', `Bel ${alt} cm altı`, `${alt}–${ust} cm`, `${ust} cm üstü`].map((m) => el('th', { scope: 'col', metin: m })))), el('tbody', {}, ['25’ten az', '25 ile 30 arası', '30 ve üstü'].map((m, i) => el('tr', {}, el('th', { scope: 'row', metin: m }), H.RISK[i].map((h) => el('td', {}, el('b', { metin: String(h.puan) }), el('small', { metin: h.ad })))))))),
    el('p', { class: 'dip', metin: 'FYDT notu bu puanla mekiğin %20’si, şınavın %20’si ve koşunun %40’ının toplamıdır. 60 ve üstü geçer. Koşu yapılmadıysa mekik koşusu sayılır.' }));
  return [baslikYap('Standartlar'), bolumlu([['E', 'Erkek'], ['K', 'Kadın']], sec.cins, (c) => { sec.cins = c; ciz(); }, 'Cinsiyet'),
    el('nav', { class: 'secim', 'aria-label': 'Yaş grubu' }, H.YAS_GRUPLARI.map((x, i) => el('button', { type: 'button', 'aria-current': i === sec.grup ? 'true' : undefined, metin: x.ad, onclick: () => { sec.grup = i; ciz(); } }))), govde];
}

/* ── Okuyucu ── */
const boyutYaz = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function okuyucuEkrani() {
  const dosya = el('input', { type: 'file', accept: 'application/pdf,.pdf', multiple: true, hidden: true, onchange: async () => { const l = [...dosya.files]; dosya.value = ''; for (const f of l) await belgeAl(f); } });
  const ekle = (sinif) => el('button', { type: 'button', class: sinif, onclick: () => dosya.click() }, simge('arti'), 'PDF ekle');
  if (!V.belgeler.length) return [baslikYap('Okuyucu'), dosya, bosDurum('PDF yok', 'Telefonunuzdaki bir PDF’yi ekleyin. Bir kez eklenen dosya burada internetsiz açılır, kaldığınız sayfa hatırlanır.', ekle('d dolu'))];
  return [baslikYap('Okuyucu', ekle('d dolu kisa')), dosya, el('div', { class: 'kutu liste' }, V.belgeler.map((b) => el('div', { class: 'satir belge' }, el('a', { href: `#oku/${b.id}` }, simge('belge'), el('span', { class: 'ad' }, el('b', { metin: b.ad }), el('small', { metin: `${b.sayfa} sayfa, ${boyutYaz(b.boyut)}${b.son > 1 ? `. Kaldığınız sayfa ${b.son}` : ''}` }))),
    el('button', { type: 'button', class: 'simge-d sil', 'aria-label': `${b.ad} dosyasını sil`, onclick: async () => { if (!await onayla('Dosya silinsin mi?', `“${b.ad}” uygulamadan silinir. Telefondaki asıl dosyaya dokunulmaz.`, 'Sil')) return; try { await D.belgeSil(b.id); } catch (e) { hataBildir(e); return; } V.belgeler = V.belgeler.filter((x) => x.id !== b.id); ciz(); } }, simge('sil')))))];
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
  const sayfaNo = el('button', { type: 'button', class: 'yazi-d', metin: `${b.son} / ${b.sayfa}`, 'aria-label': 'Sayfaya git' }), kucult = el('button', { type: 'button', class: 'simge-d', 'aria-label': 'Uzaklaştır', metin: '−' }), buyut = el('button', { type: 'button', class: 'simge-d', 'aria-label': 'Yakınlaştır', metin: '+' });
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
  document.body.append(el('section', { class: 'cikti', 'aria-hidden': 'true' }, el('h1', { metin: 'HİSAR 360 · Spor sonuçları' }), el('p', { metin: `${tarihYaz(bugun())} · ${V.kisiler.length} kişi · Her branşta son sonuç` }),
    el('table', {}, el('thead', {}, el('tr', {}, ['Ad soyad', 'Yaş', ...b.map((x) => x.ad), 'FYDT notu'].map((m) => el('th', { metin: m })))), el('tbody', {}, V.kisiler.map((k) => { const son = sonlar(k.id), f = H.fydtNotu(son); return el('tr', {}, el('th', { metin: adSoyad(k) }), el('td', { metin: `${k.yas} ${k.cins}` }), b.map((x) => { const s = son[x.k]; if (!s) return el('td', { metin: '' }); const r = karari(s); return el('td', { class: r.durum }, el('b', { metin: x.tur === 'olcu' ? `VKİ ${String(H.yuvarla(H.risk(s.deger, s.cins).vki, 1)).replace('.', ',')}` : H.degerYaz(x.k, s.deger) }), DURUM[r.durum] && el('small', { metin: DURUM[r.durum] })); }), el('td', { class: f.not === null ? '' : f.gecti ? 'gecti' : 'kaldi' }, f.not !== null && el('b', { metin: String(f.not).replace('.', ',') }), f.not !== null && el('small', { metin: f.gecti ? 'Geçti' : 'Kaldı' }))); })))));
  window.print();
}
function cikti() {
  sayfa('Çıktı al', { kapat: 'Kapat' }, (kapat) => el('div', { class: 'kutu liste' },
    el('button', { type: 'button', class: 'satir is', onclick: () => { kapat(); setTimeout(yazdir, 250); } }, el('span', { class: 'ad' }, el('b', { metin: 'Yazdır ya da PDF yap' }), el('small', { metin: 'Kişiler ve branşlar tek çizelgede, A4 yatay' }))),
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
  ciz(); bildir('Yedek yüklendi.');
}
function ayarlar() {
  sayfa('Ayarlar', { kapat: 'Kapat' }, (kapat) => {
    const dosya = el('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: () => { const f = dosya.files[0]; dosya.value = ''; if (f) yedekYukle(f); } }), satir = (ad, alt, is, sinif = '') => el('button', { type: 'button', class: `satir is ${sinif}`, onclick: is }, el('span', { class: 'ad' }, el('b', { metin: ad }), alt && el('small', { metin: alt })));
    return [dosya, el('div', { class: 'kutu liste' }, satir('Çıktı al', 'Yazdır, PDF ya da Excel', () => { kapat(); setTimeout(cikti, 220); }), satir('Yedek al', 'Kişileri ve sonuçları bir dosyaya yazar', () => dosyaVer(`hisar360-yedek-${damga()}.json`, 'application/json', JSON.stringify({ bicim: 'hisar360-spor-1', kisiler: V.kisiler, sonuclar: [...V.sonuc.values()].flat() })).catch(hataBildir)), satir('Yedekten yükle', '', () => dosya.click())),
      el('div', { class: 'kutu liste' }, satir('Bütün kişileri ve sonuçları sil', '', async () => { if (!V.kisiler.length) { bildir('Silinecek kayıt yok.'); return; } if (!await onayla('Bütün kayıtlar silinsin mi?', `${V.kisiler.length} kişi ve bütün sonuçları bu telefondan silinir. Yedeğiniz yoksa geri alınamaz.`, 'Hepsini sil')) return; try { await D.kayitlariSil(); } catch (e) { hataBildir(e); return; } V.kisiler = []; V.sonuc = new Map(); kapat(); location.hash = '#kisiler'; ciz(); }, 'tehlike')),
      el('p', { class: 'dip', metin: `Uygulama hiçbir yere veri göndermez. Kayıtlar yalnız bu telefondadır; telefon değişecekse önce yedek alın. Sürüm ${SURUM}` })];
  });
}

/* ── Yönlendirme ── */
const SEKME = [['kisiler', 'Personel'], ['branslar', 'Branşlar'], ['standart', 'Standartlar'], ['okuyucu', 'Okuyucu']];
const ana = $('#ana'), kaydirma = new Map(); let simdi = null;
function ciz() {
  const [yol, arg] = location.hash.slice(1).split('/'), ekran = { kisi: () => kisiEkrani(arg), branslar: () => branslarEkrani(arg), standart: standartEkrani, okuyucu: okuyucuEkrani, oku: () => okuEkrani(arg) }[yol] || kisilerEkrani, ad = `${yol || 'kisiler'}/${yol === 'branslar' ? '' : arg || ''}`;
  const yeni = ad !== simdi; if (yeni && simdi !== null) { kaydirma.set(simdi, scrollY); okumaKapat?.(); okumaKapat = null; }
  if (!yeni && yol === 'oku') return; // okurken arka plandaki değişiklik sayfayı yeniden kurmaz
  simdi = ad; const n = ekran().filter(Boolean); if (simdi !== ad) return;
  ana.replaceChildren(...n); document.body.dataset.ekran = yol || 'kisiler';
  const aktif = { kisi: 'kisiler', oku: 'okuyucu' }[yol] || yol || 'kisiler';
  $('#sekme').replaceChildren(...SEKME.map(([k, m]) => el('a', { href: `#${k}`, 'aria-current': k === aktif ? 'page' : undefined }, simge(k), el('span', { metin: m }))));
  if (yeni) { scrollTo(0, ['kisi', 'oku'].includes(yol) ? 0 : kaydirma.get(ad) || 0); if (gezildi) $('h1', ana)?.focus({ preventScroll: true }); }
}
let gezildi = false;
addEventListener('hashchange', () => { gezildi = true; for (const d of document.querySelectorAll('dialog[open]')) d.close(); ciz(); });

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
  document.addEventListener('visibilitychange', () => { if (!document.hidden && yenile && !document.querySelector('dialog[open]')) location.reload(); });
  return onceki ? 'onceden' : 'simdi';
})();
function kurulumEkrani() {
  const durum = el('p', { class: 'kurulum-durum', role: 'status', metin: 'Dosyalar indiriliyor…' });
  hazir.then((h) => { durum.textContent = h ? 'Dosyalar indi.' : 'İndirilemedi. İnternete bağlanıp sayfayı yenileyin.'; });
  const adimlar = ios ? [['paylas', 'Safari’de Paylaş düğmesine dokunun.'], ['arti', '“Ana Ekrana Ekle”yi seçin.'], ['gecti', 'Ana ekrandaki simgeden bir kez internet açıkken açın. Sonra internet gerekmez.']] : [['arti', 'Tarayıcı menüsünden “Uygulamayı yükle”yi seçin.'], ['gecti', 'Ana ekrandaki simgeden açın. Sonra internet gerekmez.']];
  document.body.dataset.ekran = 'kurulum';
  ana.replaceChildren(el('section', { class: 'bos ilk kurulum' }, el('img', { src: 'simge/arma.webp', width: 168, height: 168, alt: 'Birlik arması' }), el('h1', { metin: 'HİSAR 360’ı telefona kurun' }), el('ol', { class: 'kutu' }, adimlar.map(([s, m]) => el('li', {}, simge(s), el('span', { metin: m })))), durum,
    el('button', { type: 'button', id: 'yukle', class: 'd dolu', hidden: !yukleIstemi, metin: 'Yükle', onclick: () => yukleIstemi?.prompt() }), el('button', { type: 'button', class: 'yazi-d', metin: 'Kurmadan burada dene', onclick: ciz }), el('p', { class: 'dip', metin: 'Burada girilen kayıtlar kurulu uygulamaya geçmez.' })));
}

try {
  await yukle();
  if (!kurulu && (ios || android) && !V.kisiler.length && !location.hash) kurulumEkrani(); else ciz();
  if (kurulu) hazir.then((h) => { if (h === 'simdi') bildir('Kurulum bitti. Artık internet gerekmez.'); });
} catch (e) { ana.replaceChildren(el('p', { class: 'uyari', metin: `Uygulama açılamadı. ${e?.message || ''} Tarayıcı gizli sekmedeyse normal sekmede açın.` })); }
