/* ===== HİSAR Asistan: eller serbest sesli komut, yazılı sohbet, hatırlatma, öneri ===== */
const AS = {
  r: null /* konuşma tanıma */,
  dinle: false,
  bas: false /* bas-konuş kipi */,
  tur: 0 /* sohbet kipinde art arda dinleme sayısı */,
  turNo: 0 /* her yeni tur ve kullanıcı kapatması artırır: eski turun geç gelen cevabı yazılmaz */,
  aktif: 0,
  sesli: false /* bu tur sesle başladı: cevap okunur, pencere kendiliğinden kapanır */,
  konus: 0 /* okuma sayacı: kesilen okumanın bitişi yok sayılır */,
  konusuyor: false,
  isBitti: true,
  devTip: '',
  kapatSn: -1,
  kapatMs: 3500,
  kapT: null,
  devT: null,
  onayT: null,
  hatT: null,
  bekle: null /* geri sayım: { k, z, isle } */,
  onay: null /* yapay zekânın önerdiği, onay bekleyen işlem: { k, ham, dinlendi } */,
  araBalon: null,
  sonBalon: null,
  gecici: null,
  dokundu: false,
  oto: false,
  yzBekle: false,
  yzAc: null,
  kur: false
};
// Türkçe harfleri sadeleştirir, harf/rakam dışını boşluğa çevirir (komut tanıma için)
function asKatla(s) {
  const M = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'i̇': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
  return String(s || '')
    .toLocaleLowerCase('tr-TR')
    .split('')
    .map(c => (M[c] != null ? M[c] : /[a-z0-9:]/.test(c) ? c : ' '))
    .join('');
}
// Katlanmış ve tek boşluklu metin
function asSade(s) {
  return asKatla(s).replace(/\s+/g, ' ').trim();
}
/* metni komuta çevirir (saf işlev: sınanabilir) */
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
    [/kaza/, 'Kaza var'],
    [/(ariza|bozul|arizalan|motor stop|lastik patla|patlak)/, 'Araç arızası'],
    [/(yol\w* kapal|kapali yol|yol kapan|kapanmis)/, 'Yol kapalı'],
    [/(saglik|ambulans|yarali|doktor|sihhiye|hasta\b|tibbi)/, 'Sağlık desteği gerekli'],
    [/(polis|jandarma|trafik ekibi)\w*( \w+)? (kontrol|cevirme|uygulama)|cevirme var/, 'Jandarma/polis kontrolü'],
    [/\bradar\w* var|\bradar\w* (bildir|haber)/, 'Radar var']
  ];
  const soru = /\s(mi|mu|mı|mü)(\s|$)/.test(s) && !/(bildir|haber ver|rapor)/.test(s);
  const bildirFiil = !soru && /(bildir|haber ver|rapor|ilet|var\b|oldu|lazim|gerek|yasandi|acil|kapali|arizali|arizalandi|bozuldu)/.test(s);
  for (const [r, et] of BT) {
    if (r.test(s) && (bildirFiil || /komutan/.test(s)) && !/(hastane|en yakin|nerede)/.test(s)) return { tip: 'bildir', etiket: et };
  }
  // konaklama (252): "burada konaklayacağız", "geceyi burada geçireceğiz, sabah altıda çıkacağız"; sürerken yalnız kalkış saati de söylenir
  const kalk = AS_SORU.test(s) ? 0 : asKalkis(s, Date.now()),
    bitis = /(mola|konakla)\w*\s*(bitti|bitir|sona|tamam|bit\b|son\b)/.test(s);
  if (!bitis && !AS_SORU.test(s) && AS_KONAK.test(s) && !/konaklamaya?[cm]a|yok\b|iptal|vazgec|verme|yapma/.test(s))
    return { tip: 'konakla', kalk };
  // söylenen saat şimdiyse ("saat yedide yola çıkıyoruz") yola devam edilmiştir
  if (kalk && kalk - Date.now() < 22.5 * 3600e3 && /kalkis|cikis|cikaca|cikari|cikiyor|hareket ed|devam ed/.test(s))
    return { tip: 'kalkis', kalk };
  // "on dakika sonra hareket ediyoruz", "birazdan yola çıkıyoruz": mola daha bitmedi
  const sonra = /(dakika|dk|saat)\w* (sonra|icinde)|(^| )(birazdan|az sonra|yarin)( |$)/.test(s);
  if (bitis || (!sonra && /(yola|harekete|intikale)\s*devam|devam ediyoruz|hareket ediyoruz|yola cikiyoruz|moladan cik/.test(s)))
    return { tip: 'molaBit' };
  if (/^mola$|mola\w*\s*(ver|basla|yap)\w*/.test(s) && !AS_SORU.test(s) && !/verme|yapma|yok/.test(s)) return { tip: 'molaVer' };
  if (/(hastane|acil servis|saglik ocagi|devlet hastanesi)/.test(s)) return { tip: 'yer', kat: 'Hastane' };
  if (/(benzin|akaryakit|yakit|mazot|motorin|dizel|petrol|istasyon|pompa)/.test(s)) return { tip: 'yer', kat: 'Benzinlik' };
  if (/eczane/.test(s)) return { tip: 'yer', kat: 'Eczane' };
  /* "hava durumu nasıl" / "yol durumu ne" konvoy sorusu değildir (aşağıda hava) */
  if (
    !/\bhava\b|yol durumu/.test(s) &&
    /(konvoy\w*|araclar\w*|araclarin)\s*(durum\w*|nerede|ne durumda|nasil)|durum\w* (ne|nasil)|kim nerede|konvoy durumu/.test(s)
  )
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
/* asistan penceresindeki örnek komut çipleri (dokununca çalışır; "…" ile bitenler yazma alanını doldurur) */
const AS_IPUCU = [
  'Sıradaki nokta',
  'Ne zaman varırız',
  'Özet ver',
  'Kim geride kaldı',
  'Son mesajları oku',
  '10 dakika sonra hatırlat …',
  'Bilgi notunu oku',
  'Ne önerirsin',
  'Kaza bildir'
];
// İntikal açık mı (yayıncı ya da uzaktan izleyen)
function asIntikalVar() {
  return R.length && WPD.length && (watchId != null || CS.izle);
}
// Metre → okunur uzaklık ("1,4 kilometre", "300 metre")
function asKm(m) {
  return m >= 10000
    ? Math.round(m / 1000) + ' kilometre'
    : m >= 1000
      ? (Math.round(m / 100) / 10).toString().replace('.', ',') + ' kilometre'
      : Math.round(m / 10) * 10 + ' metre';
}
/* sesli komut zaten açık bir istektir: o işlem için ekrandaki onay sorusu atlanır */
async function asOnaysiz(fn) {
  await onaysiz(fn);
}
/* ---- ek komutlar (saf işlev) ---- */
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
// Rakamla ya da yazıyla söylenen sayıyı çözer ("on beş" → 15)
function asSayi(t) {
  t = String(t || '').replace(/\s+/g, '');
  if (/^\d+$/.test(t)) return +t;
  if (AS_SAYI[t] != null) return AS_SAYI[t];
  for (const a of ['onbes', 'yirmi', 'otuz', 'kirk', 'elli', 'on'])
    if (t.startsWith(a) && AS_SAYI[t.slice(a.length)] != null) return AS_SAYI[a] + AS_SAYI[t.slice(a.length)];
  return null;
}
const AS_KONAK = /konakla|gecele(y|m)|gece\w* burada|burada (bu )?(gece\w*|sabahla\w*|yatac\w*|yatiyor\w*|uyuyac\w*)|sabaha kadar bura/;
/* Sözdeki kalkış saati (ms; yoksa 0): "sabah altıda", "yarın sekiz buçukta", "kalkış 06:30", "akşam dokuzda". s: asSade metni. Süre ("iki
   saat sonra", "on dakika") kalkış saati değildir. En az 3 saat sonrası alınır; "iki gece" günü ileri atar */
function asKalkis(s, an) {
  if (!/(^| )(sabah|sabahleyin|aksam|gece|ogle\w*|yarin|saat|kalkis\w*)( |$)/.test(s)) return 0;
  const K = s.split(' '),
    soy = w => w.replace(/(da|de|ta|te|ya|ye)$/, ''),
    sayi = w => (/^\d+$/.test(w) ? +w : AS_SAYI[w] != null ? AS_SAYI[w] : AS_SAYI[soy(w)]);
  let sa = -1,
    dk = 0,
    gece = 0;
  for (let i = 0; i < K.length; i++) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(K[i]);
    let x = m ? +m[1] : sayi(K[i]),
      n = i + 1,
      d = m ? +m[2] : 0;
    if (x == null || x > 23) continue;
    if (!m && x >= 10 && x % 10 === 0 && sayi(K[n]) < 10 && !/^\d/.test(K[n])) x += sayi(K[n++]); // "on bir", "yirmi iki"
    if (/^bucuk/.test(K[n] || '')) d = K[n++] ? 30 : 0;
    else if (!m && /^[0-5]\d$/.test(K[n] || '')) d = +K[n++];
    const son = K[n] || '';
    if (/^gece/.test(son)) {
      gece = x;
      continue;
    }
    if (
      /^(dakika|dk|kilometre|km|metre|arac\w*|kisi\w*|gun\w*)$/.test(son) ||
      (son === 'saat' && /^(sonra|icinde|var)/.test(K[n + 1] || ''))
    )
      continue;
    sa = x;
    dk = d;
  }
  if (sa < 0 && gece > 1 && gece < 8) return konakOneri(an) + (gece - 1) * 86400e3; // "iki gece buradayız": saat söylenmedi
  if (sa < 0 || dk > 59) return 0;
  if (sa < 12 && (/aksam|ogleden sonra/.test(s) || (/(^| )gece( |$)/.test(s) && sa > 7 && !/sabah/.test(s)))) sa += 12;
  const d = new Date(an);
  d.setHours(sa, dk, 0, 0);
  if (/(^| )yarin( |$)/.test(s) && new Date(an).getHours() > 3) d.setDate(d.getDate() + 1);
  while (d.getTime() < an + (/kalkis|cikis|saat|sabah|aksam|ogle|yarin/.test(s) ? 60000 : 3 * 3600e3)) d.setDate(d.getDate() + 1);
  if (gece > 1 && gece < 8) d.setDate(d.getDate() + gece - 1);
  return d.getTime();
}
/* özgün metinden (Türkçe harfli) parça al: katlanmış metindeki konumlar özgünle aynı uzunlukta */
function asOzgun(ham, s, bas, son) {
  const ow = String(ham)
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
// Ad sonundaki yönelme ekini atar ("Ahmet'e" → "Ahmet")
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
// Soru sözleri: "hangi noktaları geçtik", "mola yerine ne kadar kaldı" bir iş yaptırmaz
const AS_SORU = /(^|\s)(mi|mu|ne|nerede|nerde|nereye|hangi\w*|kac\w*|nasil|kim\w*|niye|neden)(\s|$)/;
const AS_DUR = /^(hemen|simdi|lutfen|bir|acil|acilen|bana|sen|bu|su|o)$/;
// Ek komutları tanır (öneri, hatırlatma, bilgi notu, özet, mesaj, geçiş, harita, yol tarifi…); tanımazsa null
function asAnla2(ham, s) {
  const soru = AS_SORU.test(s);
  /* öneri */
  if (/(ne oneri\w*|oneri\w* (var|ne)|ne yapmali\w*|tavsiye)/.test(s)) return { tip: 'oneri' };
  /* hatırlatıcıyı iptal et */
  if (/hatirlat/.test(s) && /(iptal|sil\b|silin|kaldir|vazgec|unut|istemiyorum)/.test(s))
    return {
      tip: 'hatirlatIptal',
      hepsi: /(hepsi|hepsini|tum|butun)/.test(s),
      metin: s
        .replace(
          /\b(hatirlat\w*|iptal\w*|et\w*|sil\w*|kaldir\w*|vazgec\w*|unut\w*|istemiyorum|hepsi\w*|tum\w*|butun\w*|bana|lutfen|ya|da|de)\b/g,
          ' '
        )
        .replace(/\s+/g, ' ')
        .trim()
    };
  /* hatırlatıcı */
  if (/hatirlat/.test(s)) {
    let dk = null,
      abs = null;
    const m = /(\d+|[a-z]+(?: ?[a-z]+)?) (dakika|dk|saat)( sonra)?/.exec(s);
    if (/yarim saat/.test(s)) dk = 30;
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
    const metin = String(ham)
      .toLocaleLowerCase('tr-TR')
      .replace(
        /yarım saat( sonra)?|(\d+|[a-zçğıöşü]+(?: [a-zçğıöşü]+)?) (dakika|dk|saat)( sonra)?|saat \d{1,2}([:.]\d{2})?(\s?'?(da|de|ta|te)(?![\p{L}]))?|hatırlat[\p{L}]*/gu,
        ' '
      )
      .replace(/(^|[^\p{L}])(?:bana|lütfen|mısın|misin|musun|ya|da|de)(?![\p{L}])/gu, '$1 ')
      .replace(/^[\s,:.]+|[\s,:.]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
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
    const h = m ? m[1].split(' ').filter(w => !AS_DUR.test(w) && !/^(konvoy|grup|herkes|arac)/.test(w)) : [];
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
/* ---- arama yardımcıları ---- */
// İki adın benzerliği (0–1): sözcük başları ve ortak önekler
function asBenzer(a, b) {
  a = asSade(a);
  b = asSade(b);
  if (!a || !b) return 0;
  if ((' ' + b + ' ').includes(' ' + a + ' ')) return 1; // sözcük olarak: "Ali", "Halil"in içinde sayılmaz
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
// Rehberde söylenen ada en çok benzeyen kişi ("komutan" → komutan rolündeki kişi)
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
// Konvoyda plakası, adı ya da komutanı söylenen araç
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
// Aracın güzergahta bize göre konumu (metre; eksi = geride); güzergah dışıysa null
function asGoreli(o) {
  try {
    if (!R.length || !o.ll) return null;
    const x = projeKonvoy(o.ll);
    if (x.off > 5000) return null;
    return x.d - prog;
  } catch (_) {
    return null;
  }
}
// Yer adını önce yerel kayıtlarda, sonra OpenStreetMap aramasında bulur; güvenli modda (001) ve bağlantı yokken aranan yer dışarıya
// gönderilmez, telefondaki yer dizininde aranır (515)
async function asYerBul(q, ikinci) {
  const L_ = yerYerel(q);
  if (L_ && L_.length) return { ad: L_[0].ad, ll: L_[0].ll };
  if (GUV || navigator.onLine === false)
    try {
      const D = await yaAra(q);
      if (D.length) return { ad: D[0].ad, ll: D[0].ll };
    } catch (_) {}
  else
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
// Bu telefonun bilinen son konumu (yoksa güzergahtaki yeri)
function asBenLL() {
  try {
    return lastFix || (R.length && prog ? pointAt(prog) : null);
  } catch (_) {
    return null;
  }
}

/* ===== Asistan penceresi ===== */
// Pencerenin olaylarını ve örnek çiplerini bir kez kurar
function asPanelKur() {
  if (AS.kur) return;
  AS.kur = true;
  const ov = $('asPanel'),
    g = $('asGirdi'),
    govde = $('asGovde'),
    sr = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  $('asCipler').innerHTML = AS_IPUCU.map(
    (x, i) => '<button type="button" class="cip" data-is="ornek" data-no="' + i + '">' + esc(x) + '</button>'
  ).join('');
  yaz(
    $('asBosMetin'),
    sr
      ? 'Mikrofona dokunup konuşun ya da yazın. Örneğin: “Sıradaki nokta”, “Ne zaman varırız”.'
      : 'Yazarak sorun ya da aşağıdaki örneklerden birine dokunun.'
  );
  gizle($('asMik'), !sr);
  asBasKonusBagla($('asMik'));
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-is]');
    if (!b || !ov.contains(b)) return;
    const is = b.dataset.is;
    if (is === 'ornek') asOrnek(+b.dataset.no);
    else if (is === 'bekleIptal') asBekleIptal();
    else if (is === 'onayEvet') asOnayCevap(true);
    else if (is === 'onayHayir') asOnayCevap(false);
    else if (is === 'hatirlatSil') asHatirlatSil(+b.dataset.no);
  });
  $('asYazma').addEventListener('submit', asYaziGonder);
  g.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $('asYazma').requestSubmit();
    }
  });
  // yazı alanına dokunan kullanıcı yazmayı seçmiştir: açık mikrofon kapanır
  g.addEventListener('focus', () => {
    AS.dokundu = true;
    clearTimeout(AS.kapT);
    clearTimeout(AS.devT);
    if (AS.dinle && AS.r) {
      AS.r._iptal = true;
      try {
        AS.r.abort();
      } catch (_) {}
    }
  });
  // kullanıcı kaydırıyorsa pencere kendiliğinden kapanmaz
  const ilgi = () => {
    AS.dokundu = true;
    clearTimeout(AS.kapT);
  };
  govde.addEventListener('touchmove', ilgi, { passive: true });
  govde.addEventListener('wheel', ilgi, { passive: true });
  $('asYzAcik').checked = !store.get('it_yzKapali');
  $('asYzAcik').addEventListener('change', e => {
    if (e.target.checked) store.del('it_yzKapali');
    else store.set('it_yzKapali', 1);
    toast(e.target.checked ? 'Yapay zekâ ile sohbet açıldı' : 'Yapay zekâ ile sohbet kapatıldı; yalnız komutlar çalışır');
  });
  ov.addEventListener('pencere:acildi', () => {
    asHatirlarCiz();
    asAsagi();
  });
  ov.addEventListener('pencere:kapandi', asKapandi);
}
// Asistan penceresini açar (içerik ilk açılışta kurulur)
function asPanelAc() {
  asPanelKur();
  if (!pencereAcikMi('asPanel')) {
    AS.dokundu = false;
    pencereAc('asPanel');
  }
}
// Pencereyi betikten kapatır (başka pencereye geçerken ya da sesli tur bitince)
function asKapat() {
  if (!pencereAcikMi('asPanel')) return;
  AS.oto = true;
  try {
    pencereKapat('asPanel');
  } finally {
    AS.oto = false;
  }
}
// Sesli tur bitince pencereyi kapatır: kullanıcı ilgileniyorsa ya da yanıt bekleniyorsa açık kalır
function asOtoKapat() {
  const g = $('asGirdi');
  if (AS.dinle || AS.bekle || AS.onay || AS.dokundu || AS.konusuyor || AS.yzBekle) return;
  if (g && (g.value.trim() || document.activeElement === g)) return;
  asKapat();
}
// Pencere hangi yolla kapanırsa kapansın: dinleme, geri sayım ve onay sorusu durur; kullanıcı kapattıysa okuma da susar
function asKapandi() {
  const kullanici = !AS.oto;
  clearTimeout(AS.kapT);
  clearTimeout(AS.devT);
  if (AS.dinle && AS.r) {
    AS.r._iptal = true;
    try {
      AS.r.abort();
    } catch (_) {}
  }
  if (AS.bekle) {
    asBekleBitir();
    toast('Gönderim iptal edildi');
  }
  if (AS.onay) asOnayKapat();
  if (kullanici) {
    AS.turNo++; /* bu turun geç gelen cevabı pencereyi yeniden açmaz */
    if (AS.yzAc) AS.yzAc.abort();
    if (AS.konusuyor) {
      AS.konus++;
      AS.konusuyor = false;
      sesKes();
    }
  }
  asDurumYaz();
}
// Yeni bir tur başlatır (eski turların geç gelen cevapları yok sayılır)
function asTurBaslat() {
  AS.aktif = ++AS.turNo;
  clearTimeout(AS.kapT);
  clearTimeout(AS.devT);
}
// Bu tur hâlâ geçerli mi (kullanıcı pencereyi kapatmadı, yeni tur başlamadı)
function asTurGecerli() {
  return AS.aktif === AS.turNo;
}
// Başlıktaki durum etiketi ve mikrofon düğmeleri, asistanın o anki hâlinden: dinliyor > konuşuyor > düşünüyor > (gizli)
function asDurumYaz() {
  const d = AS.dinle ? 'dinliyor' : AS.konusuyor ? 'konusuyor' : AS.yzBekle ? 'dusunuyor' : '',
    e = $('asDurumEt'),
    T = {
      dinliyor: ['vurgu', '<i class="nokta vurgu canli"></i>Dinliyor'],
      dusunuyor: ['bilgi', '<i class="nokta bilgi"></i>Düşünüyor'],
      konusuyor: ['olumlu', ik('hoparlor') + 'Konuşuyor']
    },
    x = T[d];
  if (e) {
    gizle(e, !x);
    if (x) {
      sinifYaz(e, 'vurgu', d === 'dinliyor');
      sinifYaz(e, 'bilgi', d === 'dusunuyor');
      sinifYaz(e, 'olumlu', d === 'konusuyor');
      htmlYaz(e, x[1]);
    }
  }
  const m = $('asMik'),
    k = $('fAsist');
  if (m) {
    sinifYaz(m, 'on', d === 'dinliyor');
    sinifYaz(m, 'ana', d === 'dinliyor');
    m.setAttribute('aria-pressed', d === 'dinliyor' ? 'true' : 'false');
  }
  if (k) {
    for (const x_ of ['dinliyor', 'dusunuyor', 'konusuyor']) sinifYaz(k, x_, d === x_);
    k.setAttribute('aria-pressed', d === 'dinliyor' ? 'true' : 'false');
  }
  const gn = $('asGonder');
  if (gn) {
    gn.disabled = AS.yzBekle;
    gn.setAttribute('aria-busy', AS.yzBekle ? 'true' : 'false');
  }
}
// Sohbet akışını en alta kaydırır
function asAsagi() {
  const g = $('asGovde');
  if (g && pencereAcikMi('asPanel')) g.scrollTop = g.scrollHeight;
}
// Sohbete balon ekler; en fazla 40 balon tutulur (liste baştan çizilmez).
// tur: 'ben' | 'yanit' | 'yz' (yapay zekâ cevabı) | 'hata' | 'bekle' (düşünüyor) | 'gecici' (dinlenen söz)
function asBalon(tur, metin, sec) {
  sec = sec || {};
  const akis = $('asAkis');
  let h =
    '<div class="balon' +
    (tur === 'ben' || tur === 'gecici' ? ' giden' : '') +
    (tur === 'gecici' || tur === 'bekle' ? ' as-gecici' : '') +
    '">';
  if (tur === 'yz') h += '<b class="balon-kim bilgi">Yapay zekâ</b>';
  if (tur === 'hata') h += '<b class="balon-kim uyari">' + esc(sec.baslik || 'Yapılamadı') + '</b>';
  if (tur === 'bekle') h += '<span class="donen as-donen" aria-hidden="true"></span>';
  h += '<span class="as-metin">' + esc(metin) + '</span>';
  if (tur === 'yz' && sec.komut) h += '<span class="balon-alt">' + ik('simsek') + esc('İşlem: ' + sec.komut) + '</span>';
  akis.insertAdjacentHTML('beforeend', h + '</div>');
  const b = akis.lastElementChild;
  while (akis.childElementCount > 40) akis.firstElementChild.remove();
  gizle($('asBos'), true);
  if (tur !== 'ben' && tur !== 'gecici' && tur !== 'bekle') {
    if (AS.sonBalon && AS.sonBalon !== b) AS.sonBalon.classList.remove('as-son');
    b.classList.add('as-son');
    AS.sonBalon = b;
  }
  asAsagi();
  return b;
}
// Dinlenirken söylenen sözü geçici balonda gösterir
function asGeciciYaz(t) {
  if (!AS.gecici || !AS.gecici.isConnected) AS.gecici = asBalon('gecici', '');
  yaz(AS.gecici.querySelector('.as-metin'), t);
  asAsagi();
}
// Geçici balonu kesinleştirir (metin varsa) ya da kaldırır
function asGeciciBitir(t) {
  const b = AS.gecici;
  AS.gecici = null;
  if (!b) return t ? asBalon('ben', t) : null;
  if (!t) return b.remove();
  yaz(b.querySelector('.as-metin'), t);
  b.classList.remove('as-gecici');
}
// Asistanın cevabı: balon olarak yazılır, sesle başlayan turda okunur. kapatSn: 0 → pencere kendiliğinden kapanmaz.
// sec: { ara: "aranıyor…" ara balonu, tur: 'yz' | 'hata', baslik, komut, sessiz: okunmaz, penceresiz: pencereyi açmaz }.
// Okuma bitince true, kesilirse false döner.
function asKonus(t, kapatSn, sec) {
  sec = sec || {};
  if (!asTurGecerli()) return Promise.resolve(false);
  t = String(t == null ? '' : t);
  if (sec.penceresiz) asPanelKur();
  else asPanelAc();
  let b = AS.araBalon;
  AS.araBalon = null;
  if (b && b.isConnected && !sec.tur) {
    yaz(b.querySelector('.as-metin'), t);
    asAsagi();
  } else {
    if (b && b.isConnected) b.remove();
    b = asBalon(sec.tur || 'yanit', t, sec);
  }
  if (sec.ara) AS.araBalon = b;
  AS.kapatSn = kapatSn == null ? -1 : kapatSn;
  AS.kapatMs = sec.sessiz || !('speechSynthesis' in window) ? (kapatSn > 0 ? kapatSn : Math.min(14, 4 + t.length / 14)) * 1000 : 3500;
  clearTimeout(AS.kapT);
  if (!AS.sesli || sec.sessiz) {
    asDurumYaz();
    setTimeout(asSonra, 0);
    return Promise.resolve(true);
  }
  const no = ++AS.konus;
  AS.konusuyor = true;
  asDurumYaz();
  return new Promise(coz => {
    sesOku(t, () => {
      if (no !== AS.konus) return coz(false);
      AS.konusuyor = false;
      asDurumYaz();
      coz(true);
      setTimeout(asSonra, 0);
    });
  });
}
// Bir tur bitince: onay bekleniyorsa evet/hayır dinler; sohbet kipinde yeniden dinler; değilse sesli turda pencereyi kapatır
function asSonra() {
  clearTimeout(AS.kapT);
  if (!AS.sesli || !AS.isBitti || !asTurGecerli() || AS.konusuyor || AS.dinle || AS.bekle || !pencereAcikMi('asPanel')) return;
  if (AS.onay) {
    if (!AS.onay.dinlendi) {
      AS.onay.dinlendi = true;
      AS.devT = setTimeout(() => {
        if (AS.onay && !AS.dinle) asistanBaslat({ onay: true });
      }, 300);
    }
    return;
  }
  if (asDevamPlanla()) return;
  if (AS.kapatSn === 0 || AS.dokundu) return;
  AS.kapT = setTimeout(asOtoKapat, AS.kapatMs);
}
// Dışarıdan gelen sesli duyuru (hatırlatma): yeni tur olarak yazılır ve okunur
function asBildir(t, kapatSn) {
  asTurBaslat();
  AS.sesli = true;
  AS.devTip = '';
  AS.isBitti = true;
  return asKonus(t, kapatSn);
}
// Örnek çipine dokunuldu: komutu çalıştırır ("…" ile bitenler yazma alanını doldurur)
function asOrnek(i) {
  const x = AS_IPUCU[i];
  if (!x) return;
  if (/…$/.test(x)) {
    const g = $('asGirdi');
    g.value = x.replace(/\s*…$/, ' ');
    g.focus();
    return;
  }
  asIsle(x, { sesli: false });
}
// Yazma alanından gönderilen metin (yazılan soruların cevabı okunmaz, pencere açık kalır)
function asYaziGonder(e) {
  e.preventDefault();
  const g = $('asGirdi'),
    t = g.value.trim();
  if (!t) return g.focus();
  if (AS.yzBekle) return toast('Önceki soru yanıtlanıyor, biraz bekleyin');
  g.value = '';
  if (AS.dinle && AS.r) {
    AS.r._iptal = true;
    try {
      AS.r.abort();
    } catch (_) {}
  }
  asIsle(t, { sesli: false });
}
// Yan etkili sesli komut için geri sayım: süre dolunca işler, "İptal" ile vazgeçilir
function asBekleBaslat(yazi, sn, isle) {
  asBekleBitir();
  AS.bekle = { k: sn, z: null, isle };
  yaz($('asSayacMetin'), yazi);
  const tik = () => {
    const b = AS.bekle;
    if (!b) return;
    if (b.k <= 0) {
      asBekleBitir();
      Promise.resolve()
        .then(isle)
        .catch(() => asKonus('Gönderilemedi. Bağlantıyı kontrol edip yeniden deneyin.', 4));
      return;
    }
    yaz($('asSayacSayi'), String(b.k));
    b.k--;
    b.z = setTimeout(tik, 1000);
  };
  tik();
  gizle($('asSayac'), false);
  asAsagi();
}
// Geri sayımı durdurur ve kartı gizler
function asBekleBitir() {
  if (AS.bekle) clearTimeout(AS.bekle.z);
  AS.bekle = null;
  gizle($('asSayac'), true);
}
// "İptal" düğmesi
function asBekleIptal() {
  if (!AS.bekle) return;
  asBekleBitir();
  asKonus('İptal edildi.', 2.5);
}
// Yapay zekânın önerdiği yan etkili işlemi kullanıcıya sorar (ekranda "Evet, yap" / "Vazgeç"; sesli turda evet/hayır da dinlenir)
function asOnaySor(k, ham, aciklama) {
  AS.onay = { k, ham, dinlendi: false };
  yaz($('asOnayMetin'), aciklama);
  gizle($('asOnay'), false);
  clearTimeout(AS.onayT);
  AS.onayT = setTimeout(() => {
    if (!AS.onay) return;
    asOnayKapat();
    asKonus('Onay gelmediği için işlem yapılmadı.', 4);
  }, 30000);
  asAsagi();
}
// Onay kartını kapatır
function asOnayKapat() {
  clearTimeout(AS.onayT);
  AS.onay = null;
  gizle($('asOnay'), true);
}
// Onay cevabı: evet → işlem yapılır (geri sayımsız, ekrandaki onay sorusu atlanır); hayır → yapılmaz
async function asOnayCevap(evet) {
  const o = AS.onay;
  if (!o) return;
  asOnayKapat();
  if (AS.dinle && AS.r) {
    AS.r._iptal = true;
    try {
      AS.r.abort();
    } catch (_) {}
  }
  asTurBaslat();
  AS.devTip = '';
  if (!evet) return asKonus('Tamam, yapmıyorum.', 3);
  o.k.onayli = true;
  AS.isBitti = false;
  try {
    await asistanYap(o.k, o.ham);
  } catch (_) {
    asKonus('Bu işlem şu an yapılamadı.', 4);
  }
  AS.isBitti = true;
  asSonra();
}
// Kısa sesli cevabı çözer: evet → true, hayır → false, başka → null
function asEvetHayir(t) {
  const s = asSade(t);
  if (/^(evet|tamam|olur|onayl\w*|yap\b|yap\w*|gonder\w*|tabii|tabi|peki)( |$)/.test(s)) return true;
  if (/^(hayir|vazgec\w*|iptal\w*|yapma|dur\b|gonderme|istemiyorum|yok)( |$)/.test(s)) return false;
  return null;
}

/* ===== Hatırlatmalar: it_hatirlat = [{ t: zaman (ms), metin }] (v220 biçimi). Uygulama açıkken zamanında okunur ve bildirilir. ===== */
// Bir sonraki hatırlatma için tek zamanlayıcı kurar (hatırlatma yoksa zamanlayıcı da yok)
function asHatirlatPlanla() {
  clearTimeout(AS.hatT);
  const L = (store.get('it_hatirlat') || []).filter(h => h && +h.t);
  if (!L.length) return;
  const en = Math.min(...L.map(h => +h.t));
  AS.hatT = setTimeout(asHatirlatKontrol, Math.max(500, Math.min(en - Date.now(), 60000)));
}
// Zamanı gelen hatırlatmaları okur, titreştirir, bildirir ve listeden çıkarır
function asHatirlatKontrol() {
  const L = store.get('it_hatirlat') || [],
    now = Date.now(),
    kal = [],
    gelen = [];
  L.forEach(h => (h && +h.t <= now ? gelen : kal).push(h));
  if (gelen.length) {
    store.set('it_hatirlat', kal);
    const t = gelen.map(h => 'Hatırlatma: ' + (h.metin || 'zamanı geldi') + '.').join(' ');
    try {
      asBildir(t, 8);
    } catch (_) {}
    try {
      titret([200, 100, 200]);
    } catch (_) {}
    try {
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden)
        new Notification('HİSAR hatırlatma', { body: gelen.map(h => h.metin || 'Zamanı geldi').join(' · ') });
    } catch (_) {}
    toast('Hatırlatma: ' + gelen.map(h => h.metin || 'zamanı geldi').join(' · '));
  }
  asHatirlarCiz();
  asHatirlatPlanla();
}
// Asistan penceresindeki bekleyen hatırlatmalar listesi (silme düğmeli)
function asHatirlarCiz() {
  const k = $('asHatirlar');
  if (!AS.kur || !k) return;
  const L = (store.get('it_hatirlat') || []).filter(h => h && +h.t).sort((a, b) => a.t - b.t),
    bugun = new Date().toDateString();
  gizle(k, !L.length);
  htmlYaz(
    k,
    L.length
      ? '<h3 class="bolum-bas">Hatırlatmalar</h3><div class="liste">' +
          L.map(
            h =>
              '<div class="satir sikisik"><span class="satir-ik uyari">' +
              ik('saat') +
              '</span><span class="satir-govde"><span class="satir-ad kes">' +
              esc(h.metin || 'Hatırlatma') +
              '</span><span class="satir-alt">' +
              (new Date(+h.t).toDateString() === bugun ? 'Bugün ' : 'Yarın ') +
              hm(+h.t) +
              '</span></span><button type="button" class="dugme-ik" data-is="hatirlatSil" data-no="' +
              +h.t +
              '" aria-label="Hatırlatmayı sil">' +
              ik('cop') +
              '</button></div>'
          ).join('') +
          '</div>'
      : ''
  );
}
// Listeden bir hatırlatmayı (sorarak) siler
async function asHatirlatSil(t) {
  const L = store.get('it_hatirlat') || [],
    i = L.findIndex(h => h && +h.t === t);
  if (i < 0) return asHatirlarCiz();
  if (!(await onay('Hatırlatma silinsin mi?', (L[i].metin || 'Hatırlatma') + ' · saat ' + hm(t), { evet: 'Sil', tehlike: true }))) return;
  const Y = store.get('it_hatirlat') || [],
    j = Y.findIndex(h => h && +h.t === t);
  if (j >= 0) Y.splice(j, 1);
  store.set('it_hatirlat', Y);
  asHatirlarCiz();
  asHatirlatPlanla();
  toast('Hatırlatma silindi');
}
asHatirlatPlanla();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(asHatirlatKontrol, 800);
});

/* ===== Akıllı öneriler: bağlama duyarlı tek satır (kural tabanlı, ağsız) ===== */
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
// Şu anki öneriler: geride kalan araç, yaklaşan nokta, uzun süre molasız, gün batımından sonra varış
function onerHesap() {
  const L_ = [];
  if (!asIntikalVar()) return L_;
  const now = Date.now();
  try {
    (AR.L || []).forEach(o => {
      if (o.tur === 'bagimsiz' || o.tur === 'kisi' || !o.t || now - o.t > 10 * 60000) return;
      const g = asGoreli(o);
      if (g != null && g < -5000) {
        const k = Math.round(-g / 1000),
          ad_ = o.plaka || o.ad || 'Bir araç';
        L_.push({
          k: 'gr' + o.c + '_' + Math.floor(k / 5),
          ik: 'kamyon',
          ton: 'uyari',
          ad: ad_ + ' ' + k + ' km geride',
          alt: 'Haritada göster',
          m: ad_ + ' ' + k + ' km geride',
          is: () => {
            aracHaritadaGoster(o.ll);
          }
        });
      }
    });
  } catch (_) {}
  try {
    const n = nextIdx();
    if (n >= 0) {
      const d = WPD[n] - prog;
      if (d > 250 && d < 3000) {
        const ad_ = kod(n) + ' ' + ad(n) + ' ' + asKm(d).replace(' kilometre', ' km').replace(' metre', ' m') + ' sonra';
        L_.push({
          k: 'yk' + n,
          ik: 'bayrak',
          ton: 'bilgi',
          ad: ad_,
          alt: 'Geçişe hazırlanın',
          m: ad_ + ' · geçişe hazırlanın',
          is: () => {
            aracHaritadaGoster(noktaYeri(n));
          }
        });
      }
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
          ik: 'kahve',
          ton: 'uyari',
          ad: sa + ' saattir mola verilmedi',
          alt: 'Mola önerilir · başlatmak için dokunun',
          m: sa + ' saattir mola verilmedi · mola önerilir',
          is: molaSor
        });
      }
    }
  } catch (_) {}
  try {
    // gün ışığı satırıyla (210 varisKaranlik) aynı koşul
    const o = varisKaranlik(asBenLL(), now);
    if (o && o.bat)
      L_.push({
        k: 'kr' + new Date().toDateString(),
        ik: 'ay',
        ton: 'bilgi',
        ad: 'Varış gün batımından sonra (' + hm(o.bat) + ')',
        alt: 'Farları kontrol edin',
        m: 'Varış gün batımından sonra (' + hm(o.bat) + ') · farları kontrol edin',
        is: () => {}
      });
  } catch (_) {}
  return L_.filter(x => !ONR.g.has(x.k));
}
// Öneriyi bu oturumda bir daha göstermez
function onerBitir(k) {
  ONR.g.add(k);
  try {
    sessionStorage.setItem('it_onerG', JSON.stringify([...ONR.g].slice(-60)));
  } catch (_) {}
  onerCiz();
}
// Panelin üstündeki öneri satırını çizer (değişmediyse dokunmaz)
function onerCiz() {
  const P = $('panel');
  let el = $('asOneri');
  if (!el) {
    if (!P) return;
    el = document.createElement('div');
    el.id = 'asOneri';
    el.hidden = true;
    const t = $('tutamak');
    if (t && t.parentNode === P) t.after(el);
    else P.prepend(el);
  }
  if (!el._bagli) {
    el._bagli = 1;
    el.classList.add('liste', 'as-oneri');
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-is]'),
        x = ONR.su;
      if (!b || !x) return;
      onerBitir(x.k);
      if (b.dataset.is === 'oneriYap')
        try {
          x.is();
        } catch (_) {}
    });
  }
  const x = onerHesap()[0];
  ONR.su = x || null;
  gizle(el, !x);
  if (!x) return;
  htmlYaz(
    el,
    '<div class="satir sikisik"><button type="button" class="as-oneri-is" data-is="oneriYap"><span class="satir-ik ' +
      x.ton +
      '">' +
      ik(x.ik) +
      '</span><span class="satir-govde"><span class="satir-ad">' +
      esc(x.ad) +
      '</span><span class="satir-alt">' +
      esc(x.alt) +
      '</span></span></button><button type="button" class="dugme-ik" data-is="oneriKapat" aria-label="Öneriyi kapat">' +
      ik('kapat') +
      '</button></div>'
  );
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

/* ===== Yüzen ses küresi ve pencerenin mikrofonu ===== */
// Dokun = bir kez dinle (dinlerken dokununca biter); basılı tut = bas-konuş, bırakınca gönderir
function asBasKonusBagla(b) {
  let bt = null,
    uzun = false;
  b.classList.add('as-bas');
  b.addEventListener('pointerdown', e => {
    e.stopPropagation();
    uzun = false;
    clearTimeout(bt);
    if (AS.dinle || !(window.SpeechRecognition || window.webkitSpeechRecognition)) return;
    try {
      b.setPointerCapture(e.pointerId);
    } catch (_) {}
    bt = setTimeout(() => {
      uzun = true;
      asistanBaslat({ bas: true });
    }, 350);
  });
  const birak = () => {
    clearTimeout(bt);
    if (uzun && AS.dinle && AS.bas && AS.r)
      try {
        AS.r.stop();
      } catch (_) {}
  };
  b.addEventListener('pointerup', birak);
  b.addEventListener('pointercancel', birak);
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('click', e => {
    if (uzun) {
      uzun = false;
      e.preventDefault();
      return;
    }
    asistanBaslat();
  });
}
// Yüzen ses küresini kurar (görünümü ve sürüklemesi: 765)
function asDugmeKur() {
  const b = $('fAsist');
  if (!b) return;
  b.setAttribute('aria-pressed', 'false');
  kureKur(
    b,
    () => AS.dinle || !(window.SpeechRecognition || window.webkitSpeechRecognition),
    bas => asistanBaslat(bas ? { bas: true } : undefined),
    () => {
      if (AS.dinle && AS.bas && AS.r)
        try {
          AS.r.stop();
        } catch (_) {}
    }
  );
  b.hidden = false;
}
asDugmeKur();
