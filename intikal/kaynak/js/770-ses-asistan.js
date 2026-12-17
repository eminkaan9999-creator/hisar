/* ===== HİSAR Asistan: eller serbest sesli komut ===== */
const AS = { r: null, dinle: false, bekle: null, kapT: null, son: '' };
function asKatla(s) {
  const M = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'i̇': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
  return String(s || '')
    .toLocaleLowerCase('tr-TR')
    .split('')
    .map(c => (M[c] != null ? M[c] : /[a-z0-9:]/.test(c) ? c : ' '))
    .join('');
}
function asSade(s) {
  return asKatla(s).replace(/\s+/g, ' ').trim();
}
/* metni komuta çevirir (saf fonksiyon: test edilebilir) */
function asistanAnla(ham) {
  const n = asKatla(ham),
    s = n.replace(/\s+/g, ' ').trim();
  if (!s) return { tip: 'bos' };
  if (
    /^(ne haber|naber|nbr|nasilsin|nasil gidiyor|merhaba|selam|selamun aleykum|gunaydin|iyi aksamlar|iyi geceler|tesekkur|sag ol|eyvallah|kimsin|sen kimsin|adin ne|saka yap|fikra|canim sikildi|sohbet edelim|konusalim)/.test(
      s
    )
  )
    return { tip: 'sohbet' };
  {
    const v2 = asAnla2(ham, s);
    if (v2) return v2;
  }
  const metinAl = i =>
    String(ham)
      .slice(i)
      .replace(/^[\s:,.-]+/, '')
      .trim();
  let m =
    /(konvoya|gruba|herkese|araclara)\s+(mesaj\w*\s*(gonder\w*|at\w*|yaz\w*|ilet\w*)?|yaz\w*|ilet\w*|de\s+ki|soyle\w*|duyur\w*)\s*:?/.exec(
      n
    ) || /(^|\s)mesaj\w*\s*(gonder\w*|at\w*|yaz\w*|ilet\w*)?\s*:?/.exec(n);
  if (m) {
    let x = metinAl(m.index + m[0].length);
    if (!x) {
      const on = String(ham).slice(0, m.index).trim();
      if (on.split(/\s+/).length >= 2) x = on;
    }
    return { tip: 'mesaj', metin: x };
  }
  const BT = [
    [/kaza/, 'Kaza var', '💥'],
    [/(ariza|bozul|arizalan|motor stop|lastik patla|patlak)/, 'Araç arızası', '🔧'],
    [/(yol\w* kapal|kapali yol|yol kapan|kapanmis)/, 'Yol kapalı', '⛔'],
    [/(saglik|ambulans|yarali|doktor|sihhiye|hasta\b|tibbi)/, 'Sağlık desteği gerekli', '🚑']
  ];
  const soru = /\s(mi|mu|mı|mü)(\s|$)/.test(s) && !/(bildir|haber ver|rapor)/.test(s);
  const bildirFiil = !soru && /(bildir|haber ver|rapor|ilet|var\b|oldu|lazim|gerek|yasandi|acil|kapali|arizali|arizalandi|bozuldu)/.test(s);
  for (const [r, et, ik] of BT) {
    if (r.test(s) && (bildirFiil || /komutan/.test(s)) && !/(hastane|en yakin|nerede)/.test(s))
      return { tip: 'bildir', etiket: et, ikon: ik };
  }
  if (
    /mola\w*\s*(bitti|bitir|sona|tamam|bit\b|son\b)|(yola|harekete|intikale)\s*devam|devam ediyoruz|hareket ediyoruz|yola cikiyoruz|moladan cik/.test(
      s
    )
  )
    return { tip: 'molaBit' };
  if (/mola/.test(s)) return { tip: 'molaVer' };
  if (/(hastane|acil servis|saglik ocagi|devlet hastanesi)/.test(s)) return { tip: 'yer', kat: 'Hastane' };
  if (/(benzin|akaryakit|yakit|mazot|motorin|dizel|petrol|istasyon|pompa)/.test(s)) return { tip: 'yer', kat: 'Benzinlik' };
  if (/eczane/.test(s)) return { tip: 'yer', kat: 'Eczane' };
  if (/(konvoy\w*|araclar\w*|araclarin)\s*(durum\w*|nerede|ne durumda|nasil)|durum\w* (ne|nasil)|kim nerede|konvoy durumu/.test(s))
    return { tip: 'konvoy' };
  if (
    /(ne zaman|saat kac\w*|kacta|ne vakit)\s*.*(var\w*|ulas\w*|gel\w*)|(varis|ulasis)\w*\s*(saat\w*|ne zaman|kac)|tahmini varis|ne zaman varir/.test(
      s
    )
  )
    return { tip: 'varis' };
  if (
    /(sirada\w*|sonraki|bir sonraki|gelecek|yaklasan)\s*(kontrol\w*|nokta\w*|ykn)|(kontrol nokta\w*|noktaya)\s*(ne kadar|kac|kal)|^nokta/.test(
      s
    )
  )
    return { tip: 'sonraki' };
  if (
    /(ne kadar|kac (km|kilometre)|kalan|mesafe)\s*.*(kal\w*|yol\w*|var\b|mesafe)|kalan yol|ne kadar yol|daha ne kadar|kac km kaldi/.test(s)
  )
    return { tip: 'kalan' };
  if (/(hiz\w*|kacla|kac ile|ne kadar hizli|sur\w* kac)/.test(s)) return { tip: 'hiz' };
  if (/(hava|yagmur|yagis|kar\b|kar yag|sis|gorus|buzlan|yol durumu|sicaklik|derece|soguk|kapali|kaza)/.test(s)) return { tip: 'hava' };
  if (/(yardim|ne yapabilir|neler (soy|yap)|komut)/.test(s)) return { tip: 'yardim' };
  return { tip: 'bilinmiyor' };
}
const AS_IPUCU = [
  'Sıradaki nokta',
  'Özet ver',
  'Kim geride kaldı',
  'Son mesajları oku',
  '10 dk sonra hatırlat …',
  'Bilgi notunu oku',
  'Kaza bildir',
  'Ne önerirsin'
];
function asPanel() {
  let p = $('asPanel');
  if (p) return p;
  p = document.createElement('div');
  p.id = 'asPanel';
  p.innerHTML =
    '<div class="asUst"><div class="asDalga">' +
    '<i></i>'.repeat(7) +
    '</div><small>HİSAR ASİSTAN</small><button aria-label="Kapat">✕</button></div><div class="asMetin bos"></div><div class="asCevap"></div><div class="asIpucu"></div><div class="asBekle" hidden></div>';
  p.querySelector('.asUst button').onclick = asKapat;
  document.body.appendChild(p);
  return p;
}
function asDurum(cls, metin, cevap, ipucu) {
  const p = asPanel();
  p.className = 'on ' + (cls || '');
  clearTimeout(AS.kapT);
  if (metin != null) {
    const m = p.querySelector('.asMetin');
    m.textContent = metin || 'Dinliyorum…';
    m.classList.toggle('bos', !metin);
  }
  if (cevap != null) p.querySelector('.asCevap').textContent = cevap;
  p.querySelector('.asIpucu').innerHTML = ipucu ? AS_IPUCU.map(x => '<span>' + esc(x) + '</span>').join('') : '';
}
function asKapat() {
  clearTimeout(AS.kapT);
  clearTimeout(AS.devT);
  AS.tur = 9;
  if (AS.bekle) {
    clearInterval(AS.bekle.iv);
    AS.bekle = null;
  }
  try {
    AS.r && AS.r.abort();
  } catch (_) {}
  AS.dinle = false;
  const b = $('fAsist');
  if (b) b.classList.remove('dinle');
  const p = $('asPanel');
  if (p) {
    p.className = '';
    p.querySelector('.asBekle').hidden = true;
  }
}
function asKonus(t, kapatSn) {
  const p = asPanel();
  asDurum('konusuyor', null, t);
  try {
    speechSynthesis.cancel();
  } catch (_) {}
  const m = konusmaMetni(t);
  if (PS.hazir && !store.get('it_sesAdi')) {
    PS.kuyruk.length = 0;
    PS.kuyruk.push(m);
    psCal();
  } else tarayiciSoyle(m);
  const sn = kapatSn == null ? Math.min(14, 4 + t.length / 14) : kapatSn;
  if (sn > 0)
    AS.kapT = setTimeout(() => {
      if (!AS.bekle && !AS.dinle) asKapat();
    }, sn * 1000);
}
function asIntikalVar() {
  return R.length && WPD.length && (watchId != null || CS.izle);
}
function asKm(m) {
  return m >= 10000
    ? Math.round(m / 1000) + ' kilometre'
    : m >= 1000
      ? (Math.round(m / 100) / 10).toString().replace('.', ',') + ' kilometre'
      : Math.round(m / 10) * 10 + ' metre';
}
function asBekleBaslat(yazi, sn, isle) {
  const p = asPanel(),
    b = p.querySelector('.asBekle');
  let k = sn;
  b.hidden = false;
  const ciz = () => {
    b.innerHTML = '<span class="asSay">' + k + '</span><b>' + esc(yazi) + '</b><button>İptal</button>';
    b.querySelector('button').onclick = () => {
      clearInterval(AS.bekle.iv);
      AS.bekle = null;
      b.hidden = true;
      asKonus('İptal edildi.', 2.5);
    };
  };
  ciz();
  AS.bekle = {
    iv: setInterval(async () => {
      k--;
      if (k > 0) {
        ciz();
        return;
      }
      clearInterval(AS.bekle.iv);
      AS.bekle = null;
      b.hidden = true;
      try {
        await isle();
      } catch (e) {
        asKonus('Gönderilemedi.', 3);
      }
    }, 1000)
  };
}
/* sesli komut zaten açık bir istektir: o işlem için ekrandaki onay sorusu atlanır */
async function asOnaysiz(fn) {
  const e = onay;
  onay = () => Promise.resolve(true);
  try {
    await fn();
  } finally {
    onay = e;
  }
}
/* ---- HİSAR Asistan v2: ek komutlar (saf fonksiyon) ---- */
const AS_SAYI = {
  bir: 1,
  iki: 2,
  uc: 3,
  dort: 4,
  bes: 5,
  alti: 6,
  yedi: 7,
  sekiz: 8,
  dokuz: 9,
  on: 10,
  onbes: 15,
  yirmi: 20,
  yirmibes: 25,
  otuz: 30,
  kirk: 40,
  kirkbes: 45,
  elli: 50,
  altmis: 60,
  doksan: 90
};
function asSayi(t) {
  t = String(t || '').replace(/\s+/g, '');
  if (/^\d+$/.test(t)) return +t;
  if (AS_SAYI[t] != null) return AS_SAYI[t];
  for (const a of ['onbes', 'yirmi', 'otuz', 'kirk', 'elli', 'on'])
    if (t.startsWith(a) && AS_SAYI[t.slice(a.length)] != null) return AS_SAYI[a] + AS_SAYI[t.slice(a.length)];
  return null;
}
/* özgün metinden (Türkçe harfli) parça al: katlanmış metindeki konumlar özgünle aynı uzunlukta */
function asOzgun(ham, s, bas, son) {
  const ow =
      String(ham).toLocaleLowerCase('tr-TR') === ''
        ? []
        : String(ham)
            .split(/[^\p{L}\p{N}:]+/u)
            .filter(Boolean),
    sw = s.split(' ');
  if (ow.length !== sw.length) return s.slice(bas, son).trim();
  let c = 0,
    wb = -1,
    we = 0;
  for (let j = 0; j < sw.length; j++) {
    const a = c,
      b = c + sw[j].length;
    if (b > bas && a < son) {
      if (wb < 0) wb = j;
      we = j + 1;
    }
    c = b + 1;
  }
  return wb < 0 ? '' : ow.slice(wb, we).join(' ');
}
function asEkSil(t) {
  const w = String(t || '')
    .replace(/['’]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!w.length) return '';
  const son = asKatla(w[w.length - 1]).trim();
  if (w.length > 1 && /^(a|e|ya|ye|na|ne|ın|in|un|ün)$/.test(son)) w.pop();
  else if (son.length > 5 && /(ya|ye)$/.test(son)) w[w.length - 1] = w[w.length - 1].slice(0, -2);
  return w.join(' ');
}
const AS_DUR = /^(hemen|simdi|lutfen|bir|acil|acilen|bana|sen|bu|su|o)$/;
function asAnla2(ham, s) {
  const soru = /\s(mi|mu)(\s|$)/.test(s + ' ');
  /* öneri */
  if (/(ne oneri\w*|oneri\w* (var|ne)|ne yapmali\w*|tavsiye)/.test(s)) return { tip: 'oneri' };
  /* hatırlatıcı */
  if (/hatirlat/.test(s)) {
    let dk = null,
      abs = null;
    let m = /(\d+|[a-z]+(?: ?[a-z]+)?) (dakika|dk|saat)( sonra)?/.exec(s);
    const yarim = /yarim saat/.test(s);
    if (yarim) dk = 30;
    else if (m) {
      const v = asSayi(m[1].split(' ').slice(-2).join('')) ?? asSayi(m[1].split(' ').pop());
      if (v != null) dk = v * (m[2] === 'saat' ? 60 : 1);
    }
    const a = /saat (\d{1,2})(?:[: ](\d{2}))?/.exec(s);
    if (dk == null && a) {
      const d = new Date();
      d.setHours(+a[1], +(a[2] || 0), 0, 0);
      if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
      abs = d.getTime();
    }
    let metin = String(ham)
      .toLocaleLowerCase('tr-TR')
      .replace(
        /yarım saat( sonra)?|(\d+|[a-zçğıöşü]+(?: [a-zçğıöşü]+)?) (dakika|dk|saat)( sonra)?|saat \d{1,2}([:.]\d{2})?(\s?'?(da|de|ta|te)(?![\p{L}]))?|hatırlat[\p{L}]*|(?<![\p{L}])(bana|lütfen|mısın|misin|musun|ya|da|de)(?![\p{L}])/gu,
        ' '
      )
      .replace(/^[\s,:.]+|[\s,:.]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (m && dk == null) metin = metin;
    return { tip: 'hatirlat', dk, abs, metin };
  }
  /* bilgi notu */
  if (/bilgi not/.test(s)) {
    if (/(oku|dinle|soyle)/.test(s)) return { tip: 'notOku' };
    if (/(gonder|paylas|ilet|yolla|at\b)/.test(s)) return { tip: 'notGonder' };
    return { tip: 'notHazirla' };
  }
  /* özet / brifing */
  if (
    /(ozet|brifing|bugun ne kadar|kac km (yaptik|gittik|geldik)|ne kadar yol (yaptik|gittik|geldik)|kac kilometre (yaptik|gittik|geldik)|mola\w* ne kadar sur|kac mola|toplam mola|ortalama hiz)/.test(
      s
    )
  )
    return { tip: 'brifing', alt: /mola/.test(s) ? 'mola' : /(km|kilometre|yol)/.test(s) ? 'km' : '' };
  /* sesli mesaj */
  if (/sesli (mesaj|not)|ses kaydi|ses kaydet|kayda basla/.test(s)) {
    const m = /^(.+?) (sesli|ses kaydi)/.exec(s);
    let h = m ? m[1].split(' ').filter(w => !AS_DUR.test(w) && !/^(konvoy|grup|herkes|arac)/.test(w)) : [];
    return { tip: 'sesliMesaj', hedef: h.length ? asEkSil(asOzgun(ham, s, 0, m[1].length)) : '' };
  }
  /* son mesajları oku */
  if (/(mesaj\w*\s*(oku|neler|ne var|var mi|geldi)|yeni mesaj|son mesaj|okunmamis)/.test(s) && !/(gonder|yaz|ilet)/.test(s))
    return { tip: 'mesajOku' };
  /* kişiye mesaj: "Ahmet'e mesaj: ..." / "Ahmet Yılmaz'a yaz ..." */
  {
    const m = /^(.+?) (mesaj\w*(?: (?:gonder\w*|at\w*|yaz\w*|ilet\w*))?|yaz\w*|ilet\w*|de ki|soyle\w*) ?:? ?(.*)$/.exec(s);
    if (m && !/(konvoy|grup|gruba|herkes|arac|komutan(a|im)? (bildir|haber))/.test(m[1])) {
      const w = m[1].split(' ').filter(x => !AS_DUR.test(x));
      if (w.length && w.length <= 4 && m[3] && !/(konvoy|herkese)/.test(m[1])) {
        const hedef = asEkSil(
          asOzgun(ham, s, 0, m[1].length)
            .split(/\s+/)
            .filter(x => !AS_DUR.test(asKatla(x).trim()))
            .join(' ')
        );
        const bas = s.length - m[3].length;
        const metin = asOzgun(ham, s, bas, s.length).replace(/^[\s:]+/, '');
        return { tip: 'kisiMesaj', hedef, metin };
      }
    }
  }
  /* geçildi */
  if (
    !soru &&
    /(gecildi|gectik|gecis\w* (yap|isaretle|kaydet|yaz)|noktayi gectik|kontrol\w* (noktasini )?gectik|isaretle gecildi|gecti olarak)/.test(
      s
    )
  )
    return { tip: 'gecildi' };
  /* harita */
  if (/(yakinlas|zoom|buyut|yaklas)/.test(s) && !/uzaklas/.test(s)) return { tip: 'harita', is: 'yak' };
  if (/(uzaklas|kucult)/.test(s)) return { tip: 'harita', is: 'uzak' };
  if (/(ortala|konumuma git|beni goster|neredeyim (goster|haritada)|haritada beni)/.test(s)) return { tip: 'harita', is: 'orta' };
  if (/(gece mod|gece harita|karanlik (mod|harita))/.test(s)) return { tip: 'katman', a: 'gece' };
  if (/(uydu|gunduz harita|gunduz mod)/.test(s)) return { tip: 'katman', a: 'uydu' };
  if (/(sokak harita|normal harita|duz harita|yol haritasi)/.test(s)) return { tip: 'katman', a: 'harita' };
  /* geride kalan */
  if (/(kim geride|geride (kalan|kim|arac)|geri\w* kal(an|di)|kopan arac|en geride)/.test(s)) return { tip: 'geride' };
  /* konvoy/biz neredeyiz */
  if (/(konvoy nerede|neredeyiz|su an neredeyiz|biz nerede|hangi (il|ilce|sehir)dey)/.test(s)) return { tip: 'konvoyNerede' };
  /* yol tarifi / uzaklık */
  {
    let m =
      /^(.+?) (?:icin )?(yol tarif\w*|nasil gide\w*|nasil gid\w*|rota\w* (olustur|ciz|hesapla)\w*|git\b|gidelim|navigasyon)/.exec(s) ||
      /^(?:yol tarifi|navigasyon|rota) (.+?)(?: (?:icin|a|e))?$/.exec(s);
    if (m && !/(hastane|benzin|akaryakit|eczane|en yakin)/.test(m[1])) {
      const h = asEkSil(
        asOzgun(ham, s, s.indexOf(m[1]), s.indexOf(m[1]) + m[1].length)
          .replace(/\b(bana|lütfen|en kısa)\b/gi, '')
          .trim()
      );
      if (h.length >= 2) return { tip: 'yolTarifi', hedef: h };
    }
    m = /^(.+?) (ne kadar uzak\w*|kac (km|kilometre) (uzak\w*|var|mesafe\w*)|uzaklig\w*|mesafe\w*)/.exec(s);
    if (m && !/(sirada|sonraki|kontrol|varis|hastane|benzin|eczane|en yakin)/.test(m[1])) {
      const h = asEkSil(
        asOzgun(ham, s, 0, m[1].length)
          .replace(/\b(buradan|bize|bana)\b/gi, '')
          .trim()
      );
      if (h.length >= 2) return { tip: 'uzaklik', hedef: h };
    }
  }
  /* "[araç/kişi] nerede" */
  {
    const m = /^(.+?) (nerede|nerde|ne tarafta|hangi noktada)/.exec(s);
    if (m && !/(hastane|benzin|akaryakit|eczane|en yakin|konvoy|kim\b|araclar)/.test(m[1]))
      return { tip: 'aracNerede', hedef: asOzgun(ham, s, 0, m[1].length) };
  }
  return null;
}
/* ---- v2 yardımcıları ---- */
function asBenzer(a, b) {
  a = asSade(a);
  b = asSade(b);
  if (!a || !b) return 0;
  if (b.includes(a)) return 1;
  const A = a.split(' '),
    B = b.split(' ');
  let p = 0;
  A.forEach(x => {
    if (x.length < 2) return;
    const en = Math.max(
      ...B.map(y => {
        if (y === x) return 1;
        if (y.startsWith(x) || x.startsWith(y)) return 0.85;
        let o = 0;
        for (let i = 0; i < Math.min(x.length, y.length); i++)
          if (x[i] === y[i]) o++;
          else break;
        return o >= 3 ? o / Math.max(x.length, y.length) : 0;
      })
    );
    p += en;
  });
  return p / A.length;
}
function asKisiBul(hedef) {
  const K = MS.kisi || {};
  let en = null,
    es = 0;
  if (/komutan/.test(asSade(hedef))) {
    const x = Object.values(K).find(k => k && /komutan/i.test(asSade((k.rol || '') + ' ' + (k.gorev || ''))));
    if (x) return x;
  }
  Object.values(K).forEach(k => {
    if (!k || !k.ad) return;
    const sc = asBenzer(hedef, String(k.ad).replace(/^[A-ZÇĞİÖŞÜa-zçğıöşü.]*\.\s*/, '')) * 1 + asBenzer(hedef, k.ad) * 0.2;
    if (sc > es) {
      es = sc;
      en = k;
    }
  });
  return es >= 0.6 ? en : null;
}
function asAracBul(hedef) {
  const L_ = (typeof AR !== 'undefined' && AR.L) || [];
  let en = null,
    es = 0;
  const hs = asSade(hedef).replace(/\s+/g, '');
  L_.forEach(o => {
    let sc = 0;
    const pl = asSade(o.plaka || '').replace(/\s+/g, '');
    if (pl && hs && (pl.includes(hs) || hs.includes(pl))) sc = 1;
    else if (pl && hs.length >= 2 && pl.endsWith(hs)) sc = 0.9;
    sc = Math.max(sc, asBenzer(hedef, o.ad || ''), asBenzer(hedef, o.kom || ''), asBenzer(hedef, o.plaka || ''));
    if (sc > es) {
      es = sc;
      en = o;
    }
  });
  return es >= 0.6 ? en : null;
}
function asGoreli(o) {
  try {
    if (!R.length || !o.ll) return null;
    const x = project(o.ll);
    if (x.off > 5000) return null;
    return x.d - prog;
  } catch (_) {
    return null;
  }
}
async function asYerBul(q, ikinci) {
  const L_ = yerYerel(q, { id: 'mAra' });
  if (L_ && L_.length) return { ad: L_[0].ad, ll: L_[0].ll };
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=tr&accept-language=tr&q=' + encodeURIComponent(q)
    );
    const j = await r.json();
    if (j && j[0]) return { ad: j[0].display_name.split(',')[0], ll: [+j[0].lat, +j[0].lon] };
  } catch (_) {}
  if (!ikinci) {
    const q2 = String(q).replace(/(ya|ye|na|ne|a|e)$/i, '');
    if (q2 !== q && q2.length >= 3) return asYerBul(q2, true);
  }
  return null;
}
function asBenLL() {
  try {
    return lastFix || (R.length && prog ? pointAt(prog) : null);
  } catch (_) {
    return null;
  }
}
/* hatırlatıcılar: yerelde saklanır, uygulama açıkken zamanında sesli + bildirim */
function asHatirlatKontrol() {
  const L_ = store.get('it_hatirlat') || [];
  if (!L_.length) return;
  const now = Date.now(),
    kal = [];
  L_.forEach(h => {
    if (h.t <= now) {
      const t = 'Hatırlatma: ' + (h.metin || 'zamanı geldi') + '.';
      try {
        asKonus(t, 8);
      } catch (_) {}
      try {
        navigator.vibrate && navigator.vibrate([200, 100, 200]);
      } catch (_) {}
      try {
        if ('Notification' in window && Notification.permission === 'granted' && document.hidden)
          new Notification('⏰ HİSAR hatırlatma', { body: h.metin || 'Zamanı geldi' });
      } catch (_) {}
      toast('⏰ ' + (h.metin || 'Hatırlatma'));
    } else kal.push(h);
  });
  if (kal.length !== L_.length) store.set('it_hatirlat', kal);
}
setInterval(asHatirlatKontrol, 15000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(asHatirlatKontrol, 800);
});
/* ---- Akıllı öneriler: bağlama duyarlı tek satır (kural tabanlı, ağsız) ---- */
const ONR = {
  g: new Set(
    (() => {
      try {
        return JSON.parse(sessionStorage.getItem('it_onerG') || '[]');
      } catch (_) {
        return [];
      }
    })()
  ),
  su: null
};
function onerHesap() {
  const L_ = [];
  if (!asIntikalVar()) return L_;
  const now = Date.now();
  try {
    (AR.L || []).forEach(o => {
      if (o.tur === 'bagimsiz' || o.tur === 'kisi' || !o.t || now - o.t > 10 * 60000) return;
      const g = asGoreli(o);
      if (g != null && g < -5000) {
        const k = Math.round(-g / 1000);
        L_.push({
          k: 'gr' + o.c + '_' + Math.floor(k / 5),
          ik: '🚛',
          m: (o.plaka || o.ad || 'Bir araç') + ' ' + k + ' km geride',
          is: () => {
            try {
              navOrtala(o.ll, 13);
            } catch (_) {
              map.setView(o.ll, 13);
            }
          }
        });
      }
    });
  } catch (_) {}
  try {
    const n = nextIdx();
    if (n >= 0) {
      const d = WPD[n] - prog;
      if (d > 250 && d < 3000)
        L_.push({
          k: 'yk' + n,
          ik: '🚩',
          m: kod(n) + ' ' + ad(n) + ' ' + asKm(d).replace(' kilometre', ' km').replace(' metre', ' m') + ' sonra · geçişe hazırlanın',
          is: () => {
            try {
              navOrtala(pointAt(WPD[n]), 14);
            } catch (_) {}
          }
        });
    }
  } catch (_) {}
  /* hava riski zaten 'YOLDA' satırında gösteriliyor: öneri olarak tekrarlanmaz */
  try {
    if (watchId != null && !yolMola()) {
      const v = raporVeri();
      let ref = v.t0 || 0;
      (v.ml || []).forEach(m => {
        if (m.bit && m.bit > ref) ref = m.bit;
      });
      const ts = EV.filter(e => e.ts)
        .map(e => e.ts)
        .sort((a, b) => a - b);
      for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] > 3 * 3600e3 && ts[i] > ref) ref = ts[i];
      const g = now - ref;
      if (ref && g >= 2 * 3600e3 && g < 14 * 3600e3) {
        const sa = Math.floor(g / 3600e3);
        L_.push({
          k: 'ml' + Math.floor(g / (2 * 3600e3)) + '_' + ref,
          ik: '☕',
          m: sa + ' saattir mola verilmedi · mola önerilir',
          is: () => yolMolaBaslat()
        });
      }
    }
  } catch (_) {}
  try {
    const e = EV.filter(x => x.t === 'gec' && x.ts && now - x.ts < 3 * 60000).sort((a, b) => b.ts - a.ts)[0];
    if (e) L_.push({ k: 'nt' + e.ts, ik: '📝', m: kod(e.k) + ' geçişi bilgi notuna eklendi · paylaş', is: () => notAc() });
  } catch (_) {}
  try {
    const ll = asBenLL();
    if (ll && watchId != null) {
      const o = gunOlaylari(ll[0], ll[1], now),
        et = eta(last());
      if (o.bat && now < o.bat && et > o.bat + 10 * 60000)
        L_.push({
          k: 'kr' + new Date().toDateString(),
          ik: '🌙',
          m: 'Varış gün batımından sonra (' + hm(o.bat) + ') · farları kontrol edin',
          is: () => {}
        });
    }
  } catch (_) {}
  return L_.filter(x => !ONR.g.has(x.k));
}
function onerBitir(k) {
  ONR.g.add(k);
  try {
    sessionStorage.setItem('it_onerG', JSON.stringify([...ONR.g].slice(-60)));
  } catch (_) {}
  onerCiz();
}
function onerCiz() {
  let el = $('asOneri');
  const P = $('panel');
  if (!P) return;
  if (!el) {
    el = document.createElement('div');
    el.id = 'asOneri';
    el.hidden = true;
    const t = $('tutamak');
    if (t && t.nextSibling) P.insertBefore(el, t.nextSibling);
    else P.prepend(el);
  }
  const x = onerHesap()[0];
  ONR.su = x || null;
  if (!x) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.innerHTML =
    '<span class="onIk">' + x.ik + '</span><span class="onM">' + esc(x.m) + '</span><button class="onX" aria-label="Kapat">✕</button>';
  el.onclick = ev => {
    if (ev.target.closest('.onX')) {
      onerBitir(x.k);
      return;
    }
    onerBitir(x.k);
    try {
      x.is();
    } catch (_) {}
  };
}
setInterval(() => {
  if (!document.hidden)
    try {
      onerCiz();
    } catch (_) {}
}, 20000);
setTimeout(() => {
  try {
    onerCiz();
  } catch (_) {}
}, 6000);
