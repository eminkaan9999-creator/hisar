// ===== Sesli okuma · söyleniş: yazıyı okunacak söze çevirir =====
// Sayı, saat, tarih, plaka, kısaltma ve rütbeler burada söze çevrilir; uygulamanın sesine de telefonun sesine de yalnız harf ve
// noktalama gider: hangi ses okursa okusun aynı söylenir. Ses motorunda ayrıca metin düzeltmesi yoktur (iki düzeltme karışmaz).
//   "YKN-2" → "Yeke ne iki" · "80 km/sa" → "seksen kilometre saat" · "23.45" → "yirmi üç kırk beş" · "%5" → "yüzde beş"
//   "06 DNM 245" → "sıfır altı de ne me iki yüz kırk beş" · "Tnk.Yzb. Kemal AYDIN" → "Tank Yüzbaşı Kemal Aydın"
// Bu dosya sayfaya, depoya ve ağa bağlı değildir. Sınama: node sinama/soylenis.mjs
const SOY = {
  bir: ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'],
  on: ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'],
  bolum: ['', 'bin', 'milyon', 'milyar', 'trilyon'],
  ay: ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'],
  ayK: ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'],
  // sıra sayısında son sözcük
  sira: Object.fromEntries(
    (
      'sıfır sıfırıncı bir birinci iki ikinci üç üçüncü dört dördüncü beş beşinci altı altıncı yedi yedinci sekiz sekizinci dokuz dokuzuncu ' +
      'on onuncu yirmi yirminci otuz otuzuncu kırk kırkıncı elli ellinci altmış altmışıncı yetmiş yetmişinci seksen sekseninci ' +
      'doksan doksanıncı yüz yüzüncü bin bininci milyon milyonuncu milyar milyarıncı'
    )
      .match(/\S+ \S+/g)
      .map(x => x.split(' '))
  ),
  harf: Object.fromEntries(
    'A:a B:be C:ce Ç:çe D:de E:e F:fe G:ge Ğ:yumuşak-ge H:he I:ı İ:i J:je K:ke L:le M:me N:ne O:o Ö:ö P:pe Q:kü R:re S:se Ş:şe T:te U:u Ü:ü V:ve W:çift-ve X:iks Y:ye Z:ze'
      .split(' ')
      .map(x => x.replace('-', ' ').split(':'))
  ),
  // kontrol noktası kodları (harfleri birleşik okunur)
  kod: { YKN: 'Yeke ne', YÇN: 'Yeçe ne', YBN: 'Yebe ne' },
  // sesli harfi olduğu hâlde harf harf okunanlar (sesli harfi olmayan kısaltmalar zaten harf harf okunur; "AFAD", "TEM" sözcük gibi)
  harfHarf: new Set(['AÜB', 'ODTÜ', 'İETT', 'İTÜ', 'EAH', 'AB', 'ID', 'IP', 'USB']),
  // kısa kısaltma söylenemiyorsa ("MTA", "İBB", "AVM") harf harf okunur: sözcük bu iki ünsüzden başkasıyla başlamaz, bitmez
  bas: /^(?:[AEIİOÖUÜÂÎÛ]|[^AEIİOÖUÜÂÎÛ][AEIİOÖUÜÂÎÛ]|[BDFGKPT]R|[BCFGKPS]L|S[KMNPT])/,
  son: /(?:[AEIİOÖUÜÂÎÛ].?|[LNRSŞ][ÇKPTJ]|[LR][FMSŞV]|NS|RN|RZ|[FHVY][KTH]|Y[LMNR]|KS|KT|PT|LL|MB|[^AEIİOÖUÜÂÎÛ][AEIİOÖUÜÂÎÛ](?:M[PT]|[NRY]D|NZ|[NR]G|[LR][BH]|GG|T[TRH]))$/,
  kural: null
};
// Türkçe küçük harf
const soyKucuk = s => s.toLocaleLowerCase('tr-TR');
// 1–999 → söz
function soyYuz(n) {
  const y = Math.floor(n / 100);
  return [y ? (y > 1 ? SOY.bir[y] + ' ' : '') + 'yüz' : '', SOY.on[Math.floor((n % 100) / 10)], SOY.bir[n % 10]].filter(Boolean).join(' ');
}
// Rakam rakam: "245" → "iki dört beş"
const soyRakam = d => [...String(d)].map(x => SOY.bir[+x] || 'sıfır').join(' ');
// Rakam dizisi → söz. Baştaki sıfırlar da okunur: "05" → "sıfır beş", "00" → "sıfır sıfır"; çok uzun sayı rakam rakam
function soySayi(d) {
  d = String(d);
  const s = d.replace(/^0+/, ''),
    L = [];
  if (s.length > 15) return soyRakam(d);
  for (let n = +s, i = 0; n > 0; n = Math.floor(n / 1000), i++) {
    const p = n % 1000;
    if (p) L.unshift(((i === 1 && p === 1 ? '' : soyYuz(p) + ' ') + SOY.bolum[i]).trim());
  }
  return Array(d.length - s.length)
    .fill('sıfır')
    .concat(L)
    .join(' ');
}
// Sıra sayısı: 4 → "dördüncü", 172 → "yüz yetmiş ikinci"
function soySira(d) {
  const L = soySayi(d).split(' '),
    s = L.pop();
  return L.concat(SOY.sira[s] || s).join(' ');
}
// Sayı yazısı → söz: "4.2" → "dört virgül iki", "2,5" → "iki buçuk", "0,5" → "yarım", "1.250" → "bin iki yüz elli"
function soyOndalik(s) {
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  const m = /^(\d+)[.,](\d+)$/.exec(s);
  if (!m) return soySayi(s);
  if (/^0+$/.test(m[2])) return soySayi(m[1]);
  if (m[2] === '5') return +m[1] ? soySayi(m[1]) + ' buçuk' : 'yarım';
  return soySayi(m[1]) + ' virgül ' + (m[2].length > 3 ? soyRakam(m[2]) : soySayi(m[2]));
}
// Kesme işaretinden sonraki eki söze bağlar: ("iki", "nci") → "ikinci", ("beş", "te") → "beşte", ("dört", "e") → "dörde"
function soyEk(soz, ek) {
  if (!ek) return soz;
  ek = soyKucuk(ek);
  if (/^[ıiuü]?nc[ıiuü]/.test(ek)) {
    const L = soz.split(' '),
      s = L.pop();
    return L.concat((SOY.sira[s] || s) + ek.replace(/^[ıiuü]?nc[ıiuü]/, '')).join(' ');
  }
  return /dört$/.test(soz) && /^[aeıioöuü]/.test(ek) ? soz.slice(0, -1) + 'd' + ek : soz + ek;
}
// Romen rakamı: "IV" → 4
const soyRomen = s => [...s].reduce((t, h, i, L) => t + (h === 'I' && /[VX]/.test(L[i + 1] || '') ? -1 : { I: 1, V: 5, X: 10 }[h]), 0);
// Harf harf: "DNM" → "de ne me"
const soyHarf = s =>
  [...s.toLocaleUpperCase('tr-TR')]
    .map(h => SOY.harf[h] || '')
    .filter(Boolean)
    .join(' ');
// Harf harf okunan kısaltmaya gelen ek: "GPS'i" → "ge pe seyi", "GPS'in" → "ge pe senin"
const soyHarfEk = (soz, ek) => (ek ? soz + (/^[aeıioöuü]/i.test(ek) ? (/^[ıiuü]n$/i.test(ek) ? 'n' : 'y') : '') + soyKucuk(ek) : soz);
// Saat: ("08", "05") → "sıfır sekiz sıfır beş"
const soySaat = (s, d) => soySayi(s) + ' ' + soySayi(d);
// Büyük harfle yazılmış sözcük: kısaltmaysa harf harf ("GPS"), değilse sıradan yazım ("AKPINAR" → "Akpınar")
function soyBuyuk(w, ek) {
  if (SOY.kod[w]) return soyHarfEk(SOY.kod[w], ek);
  if (SOY.harfHarf.has(w) || !/[AEIİOÖUÜÂÎÛ]/.test(w) || (w.length < 5 && !(SOY.bas.test(w) && SOY.son.test(w))))
    return soyHarfEk(soyHarf(w), ek);
  return w.charAt(0) + soyKucuk(w.slice(1) + (ek || ''));
}
// "2. Araç" sıra sayısı mı, "Hız 80. Araç durdu" gibi cümlenin sonu mu? w: noktadan sonraki sözcük, sonra: onun ardı, once: sayının önü.
// Küçük harfle cümle başlamaz; adda ("75. Yıl Caddesi") sonraki sözcük de büyüktür; cümle yalnız bir sayıdan ibaret olmaz
function soySiraMi(w, sonra, once) {
  if (/^\p{Ll}/u.test(w)) return !/^yol/.test(w) || /^\s+ayr/.test(sonra);
  if (/^(?:Sıradaki|Yol[^u])/.test(w)) return false;
  return /^\s*(?:$|[,(/–-]|\p{Lu})/u.test(sonra) || /(?:(?:^|[.!?:;,(])\s*|(?:^|\s)(?:ve|ile|veya|\p{L}+(?:ki|[ıiuü]n))\s+)$/u.test(once);
}
// Kurallar: [desen, karşılık, bayrak]; yazılış sırasıyla uygulanır, ilk okumada bir kez derlenir. Desenin önüne "sözcük başı"
// koşulu yakalanan bir önekle eklenir (geriye bakan desen eski iPhone'larda yoktur; okuma orada sessizce düşerdi).
// Karşılık, kendi yakaladıklarından sonra eşleşmenin yerini ve yazının tamamını da alır.
function soyKurallar() {
  const SON = '(?![\\p{L}\\p{N}])',
    EK = "(?:'(\\p{L}+))?",
    SAYI = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d+)?)',
    SS = '([01]\\d|2[0-3])[.:]([0-5]\\d)',
    RUTBE = '(?=(?:Kd\\.\\s*)?(?:Asteğm|Atğm|Tğm|Ütğm|Yzb|Bnb|Yb|Alb|Tuğg|Tümg|Korg|Org|Asts?b|Uzm|Onb|[BÜ]?çvş)\\.)',
    HIZ = 'km\\s*\\/\\s*(?:saat|sa|s|h)|kmh',
    // birim: desen → söz (uzun olan önce)
    BIRIM = [
      [HIZ, 'kilometre saat'],
      ['m\\s*\\/\\s*sn?', 'metre saniye'],
      ['km', 'kilometre'],
      ['cm', 'santimetre'],
      ['mm', 'milimetre'],
      ['m', 'metre'],
      ['kg', 'kilogram'],
      ['gr?', 'gram'],
      ['lt?', 'litre'],
      ['dk', 'dakika'],
      ['sn', 'saniye'],
      ['sa', 'saat'],
      ['°\\s*[cf]?', 'derece'],
      ['hpa', 'hektopaskal'],
      ['tl|₺', 'lira']
    ],
    BIRIMLER = '(?:' + BIRIM.map(b => b[0]).join('|') + '|kilometre|metre|dakika|saat|araç|kişi)' + SON,
    // "2. çıkış", "3. durağa", "75. Yıl Caddesi", "1254. Sok.": bu sözlerin önündeki sayının noktası sıra sayısıdır (büyük harfle yazılmışı
    // da). SIRA her yerde öyledir; SIRAYA yeni cümlenin başı da olabilir ("Hız sınırı 90. Yol kaygan."): soySiraMi bakar
    buyuk = s => s.replace(/ı/g, '[ıI]').replace(/i/g, '[iİ]'),
    SOKAK = '(?:soka[kğ]|(?:sok|sk|cad|cd)' + SON + '|cadde|bulvar)',
    SIRA = buyuk('(?:' + SOKAK + '|bölü[kğ]|tabur|tugay|alay|tümen|kolordu|ordu|takım|manga)'),
    SIRAYA = buyuk(
      '(?:çıkış|dura[kğ]|yol|küme|mevzi|kilometre|km|kat|sıra|kontrol|nokta|ara[çc]|konvoy|kafile|ekip|gru[pb]|gün|hafta|saat|kez|defa|' +
        'kademe|kısı?m|bölge|şube|sayfa|madde|sefer|viyadük|tünel|köprü|kavşa[kğ]|sapa[kğ]|dönüş|gişe|kapı|yıl(?!d|maz)|yüzyıl|dünya|sınıf|' +
        'derece|etap|çıkmaz|geçi[td]|aralı[kğ]|(?:ara|el|kolu?)' +
        SON +
        '|çevre|organize|sanayi|san\\.|blok|kordon)'
    ),
    duz = o => Object.entries(o);
  const L = [
    // adres, koordinat, MGRS, tarih-saat grubu (121600 ARA C 26), tarih, telefon numarası
    ['(?:https?:\\/\\/|www\\.)\\S+', () => 'bağlantı', 'i'],
    ['[\\w.+-]+@[\\w-]+\\.[\\w.]+', () => 'e-posta adresi'],
    ['-?\\d{1,3}[.,]\\d{4,}\\s*[,;]?\\s*-?\\d{1,3}[.,]\\d{4,}', () => 'koordinatı ekranda'],
    [
      '(\\d{1,2})\\s?([C-X])\\s?([A-Z]{2})\\s?(\\d{2,5})\\s(\\d{2,5})' + SON,
      (a, b, c, d, e) => soySayi(a) + ' ' + soyHarf(b) + ', ' + soyHarf(c) + ', ' + soyRakam(d) + ', ' + soyRakam(e)
    ],
    [
      '(\\d{2})(\\d{2})(\\d{2})\\s?(' + SOY.ayK.join('|') + ')(?:\\s[A-Z]' + SON + ')?(?:\\s(\\d{4}|\\d{2})' + SON + ')?',
      (g, s, d, a, y) =>
        soySayi(+g) + ' ' + SOY.ay[SOY.ayK.indexOf(a)] + (y ? ' ' + soySayi(y.length < 4 ? '20' + y : y) : '') + ', saat ' + soySaat(s, d)
    ],
    [
      '(0?[1-9]|[12]\\d|3[01])[./](0?[1-9]|1[0-2])[./](\\d{4})' + EK,
      (g, a, y, ek) => soySayi(+g) + ' ' + SOY.ay[a - 1] + ' ' + soyEk(soySayi(y), ek)
    ],
    [
      '(0\\d{3}|\\+?90\\s?\\d{3})[\\s-]?(\\d{3})[\\s-]?(\\d{2})[\\s-]?(\\d{2})' + SON,
      (a, b, c, d) => [a.replace(/^\+?90\s?/, '0'), b, c, d].map(soySayi).join(', ')
    ],
    ['~\\s?(?=\\d)', () => 'yaklaşık '],
    // plaka (06 DNM 245), plakası altı rakam olan araç
    [
      '(0[1-9]|[1-7]\\d|8[01])\\s?(?!(?:KM|DK|SA|SN|CM|MM|KG|TL|LT|M)\\s?\\d)([A-ZÇĞİÖŞÜ]{1,3})\\s?(\\d{2,5})' + EK,
      (il, h, n, ek) => soySayi(il) + ' ' + soyHarf(h) + ' ' + soyEk(soySayi(n), ek)
    ],
    ['(\\d{3})\\s?(\\d{3})(?=\\s+plaka)', (a, b) => soySayi(a) + ' ' + soySayi(b)],
    // kontrol noktası kodu
    ['(YKN|YÇN|YBN)(?:\\s?-?\\s?(\\d+))?' + EK, (k, n, ek) => (n ? SOY.kod[k] + ' ' + soyEk(soySayi(n), ek) : soyHarfEk(SOY.kod[k], ek))],
    // sınıf yalnız ardından rütbe gelirse okunur ("P.Ütğm." → "Piyade Üsteğmen")
    ...duz({
      'Tnk': 'Tank ',
      'P': 'Piyade ',
      'Top': 'Topçu ',
      'Mu': 'Muhabere ',
      'İs': 'İstihkâm ',
      'İsth?': 'İstihbarat ',
      'Ulş': 'Ulaştırma ',
      'Ord': 'Ordonat ',
      'Lv': 'Levazım ',
      'Hrt': 'Harita ',
      'Tbp': 'Tabip ',
      'Mly': 'Maliye ',
      'Per': 'Personel ',
      'J': 'Jandarma ',
      'Ks': '',
      'Hv\\.\\s*S(?:av|vn)': 'Hava Savunma '
    }).map(([k, v]) => [k + '\\.\\s*' + RUTBE, () => v, 'i']),
    // yol, okul, hastane adlarındaki unvanlar ("Şht. Uzm. Çvş. …", "Ord. Prof. Dr. …"); noktası unutulmuş olabilir ("!": nokta şart)
    ...duz({
      '[ŞS]ht': 'Şehit ',
      '![ŞS]h': 'Şehit ',
      'Ord(?=\\.\\s*Prof)': 'Ordinaryüs ',
      'Pro?f': 'Profesör ',
      'Doç': 'Doçent ',
      'Dr': 'Doktor ',
      '!Op(?=\\.\\s*Do?k?t?o?r)': 'Operatör ',
      '!Av': 'Avukat ',
      'Öğrt?|Öğt': 'Öğretmen ',
      '!Müh': 'Mühendis ',
      'Plt': 'Pilot ',
      '!Jan': 'Jandarma ',
      'Uzm|Uz(?=\\.\\s*Çvş)': 'Uzman ',
      'Pyd': 'Piyade ',
      'Kdz': 'Karadeniz ',
      '!Eğt': 'Eğitim ',
      '!Arşt?': 'Araştırma ',
      'Ast\\.?\\s*Sb|Asts?b': 'Astsubay ',
      'Mrşl': 'Mareşal ',
      '!Gn': 'General ',
      '!Yrd': 'Yardımcı ',
      '!Bl(?=\\.\\s*Kom)': 'Bölük '
    }).map(([k, v]) => ['(?:' + k.replace('!', '') + ')(?:\\.' + (k[0] === '!' ? '' : '|' + SON) + ')\\s*(?=\\p{L})', () => v, 'i']),
    [
      SAYI + '\\s?([kMG]?)hz' + SON,
      (n, k) => soyOndalik(n) + ' ' + ({ k: 'kilo', m: 'mega', g: 'giga' }[k.toLowerCase()] || '') + 'hertz',
      'i'
    ],
    ['(\\d+)\\s?st' + SON + '\\.?', n => soySayi(n) + ' saat'], // "2 st sonra"
    ...duz({ '[Hh]z|HZ': 'Hazreti ', 'St|ST': 'Sen ', 'Pls|PLS': 'Polis ' }).map(([k, v]) => [
      '(?:' + k + ')(?:\\.|' + SON + ')\\s*(?=\\p{L})',
      () => v
    ]),
    ...duz({
      'Tnk\\.\\s*': 'Tank ',
      'Dvl\\.\\s*Me\\.': 'Devlet Memuru',
      'Astsb\\.\\s*': 'Astsubay ',
      'Kd\\.\\s*(?=\\p{Lu})': 'Kıdemli ',
      '(?:Tb\\.\\s*)K\\.\\s?lığı': 'Tabur Komutanlığı',
      '(?:Bl\\.\\s*)K\\.\\s?lığı': 'Bölük Komutanlığı',
      'K\\.\\s?lığı': 'Komutanlığı',
      'K\\.\\s?nı': 'Komutanı',
      'K\\.\\s*K\\.\\s*': 'Kara Kuvvetleri ',
      'Zh\\.\\s*': 'Zırhlı ',
      'Tug\\.\\s*': 'Tugay ',
      'Tb\\.\\s*K\\.': 'Tabur Komutanı',
      'Bl\\.\\s*K\\.': 'Bölük Komutanı',
      'Tk\\.\\s*K\\.': 'Takım Komutanı',
      'No\\s?[.:]\\s*(?=\\d)': 'numara ',
      'vb\\.': 've benzeri',
      'vs\\.': 'vesaire',
      'örn\\.': 'örneğin'
    }).map(([k, v]) => [k, () => v]),
    ...duz({
      'Asteğm|Atğm': 'Asteğmen',
      'Ütğm': 'Üsteğmen',
      'Tğm': 'Teğmen',
      'Yzb': 'Yüzbaşı',
      'Bnb': 'Binbaşı',
      'Yb|Yrb': 'Yarbay',
      'Alb': 'Albay',
      'Tuğg': 'Tuğgeneral',
      'Tümg': 'Tümgeneral',
      'Korg': 'Korgeneral',
      'Org': 'Orgeneral',
      'Üçvş|Üst?\\.\\s*Çvş': 'Üstçavuş',
      'Bçvş|B(?:a?ş)?\\.\\s*Çvş': 'Başçavuş',
      'Çvş': 'Çavuş',
      'Onb': 'Onbaşı'
    }).map(([k, v]) => ['(?:' + k + ')\\.(?=(\\p{L})?)', h => v + (h ? ' ' : ''), 'i']),
    ['Çvş' + SON, () => 'Çavuş', 'i'],
    ['Yzb' + SON, () => 'Yüzbaşı', 'i'],
    ['(\\d+)\\/(\\d+)\\.\\s*(?=' + SIRA + '|' + SIRAYA + ')', (a, b) => soySayi(a) + ' bölü ' + soySira(b) + ' ', 'i'], // 25/1. Sokak
    ['([a-zçğıöşü])\\s?-?\\s?(\\d+)\\.\\s*(?=' + SOKAK + ')', (h, n) => soyHarf(h) + ' ' + soySira(n) + ' ', 'i'], // C311. Sokak
    // "1. ve 2. Bölük", "3., 4. Takım", "Uygulama Okulu 1. 2. Kademe" (yazının başındaysa ilki maddenin numarasıdır)
    [
      '(\\d+)\\.(?=(?:(?:\\s*(,|ve|ile|veya)\\s*|\\s+)\\d+\\.)+\\s*(?:' + SIRA + '|' + SIRAYA + '))',
      (n, bag, k) => (bag ? soySira(n) : k ? soySira(n) + ',' : n + '.'),
      'i'
    ],
    ['(\\d+[.:])?(\\d+)\\s?\\.\\s*(?=' + SIRA + ')', (o, n) => (o ? o + n + '. ' : soySira(n) + ' '), 'i'], // "14.20. Takım durdu" saattir
    [
      '(\\d+[.:])?(\\d+)(\\s?\\.\\s*)(?=(' + SIRAYA + '\\p{L}*))',
      (o, n, ara, w, k, t) => {
        const b = t.indexOf(n + ara, k),
          sira = !o && soySiraMi(w, t.slice(b + n.length + ara.length + w.length), t.slice(0, b));
        return sira ? soySira(n) + ' ' : (o || '') + n + '. ';
      },
      'i'
    ],
    // "II. Abdülhamit Caddesi", "V. Cadde", "Sanayi III"
    ['(X{0,3}(?:VI{1,3}|I[VX]|I{2,3}))\\.\\s*(?=\\p{L})', r => soySira(soyRomen(r)) + ' '],
    ['([IVX])\\.\\s*(?=(?:Cad|Sok|Bulvar|Bölge|Etap|Çevre))', r => soySira(soyRomen(r)) + ' '],
    ['(VI{1,3}|I[VX]|I{2,3})' + SON, r => soySayi(soyRomen(r))],
    ['(\\d+)\\s?san' + SON + '\\.?', n => soySayi(n) + ' saniye', 'i'],
    // adres kısaltmaları, noktasız da
    ...duz({
      'Cad|Cd': 'Caddesi',
      'Sk': 'Sokak',
      'Bulv|Blv': 'Bulvarı',
      'Mah|Mh': 'Mahallesi',
      'Çk|Çkm': 'Çıkmazı',
      'Kvş': 'Kavşağı',
      'Şb': 'Şubesi',
      'Koop': 'Kooperatifi',
      'Apt': 'Apartmanı',
      'Hst|Hast(?=\\.)': 'Hastanesi',
      'Üniv(?=\\.)|Univ|[ÜU]nv': 'Üniversitesi',
      'Mrk': 'Merkezi',
      'Bşk': 'Başkanlığı',
      'Bld': 'Belediyesi',
      'Gç': 'Geçidi',
      'Ykş': 'Yokuşu',
      'Fbr': 'Fabrikası',
      'San(?=\\.)': 'Sanayi',
      'Md(?=\\.)': 'Müdürlüğü',
      'Ptt': 'pe te te'
    }).map(([k, v]) => ['(?:' + k + ')(?:\\.|' + SON + ')(?=(\\p{L})?)', h => v + (h ? ' ' : ''), 'i']),
    // sözcük olanı da var: "garaja sok.", "aracı bul."
    ['(?:Sok|SOK)(?:\\.|' + SON + ')(?=(\\p{L})?)', h => 'Sokak' + (h ? ' ' : '')],
    ['sok\\.?(?=\\s*(?:\\d|[Nn]o' + SON + '))', () => 'Sokak '],
    ['(?:Bul|BUL)\\.(?=(\\p{L})?)', h => 'Bulvarı' + (h ? ' ' : '')],
    ['No\\.\\s?lu' + SON, () => 'nolu', 'i'],
    // "M.T.A. Sokak", "T.C.", "O. S. B.", "A.v.m"
    [
      '(\\p{Lu}(?:\\.\\s?\\p{Lu}|\\.\\p{Ll})+)(?:\\.|' + SON + ')' + EK,
      (s, ek) => soyHarfEk(soyHarf(s.replace(/[^\p{L}]/gu, '')), ek) + ' '
    ],
    // yüzde, aralık, birimli sayı ("4.2 km": nokta burada ondalık ayırıcıdır), tek başına birim
    ['%\\s?' + SAYI + '\\s?-\\s?%?' + SAYI + EK, (a, b, ek) => 'yüzde ' + soyOndalik(a) + ' ile ' + soyEk(soyOndalik(b), ek)],
    ['%\\s?' + SAYI + EK, (n, ek) => 'yüzde ' + soyEk(soyOndalik(n), ek)],
    [SAYI + '\\s?%' + EK, (n, ek) => 'yüzde ' + soyEk(soyOndalik(n), ek)],
    ['([2-6])G' + SON, n => soySayi(n) + ' ge'],
    [SAYI + '\\s?-\\s?(?=' + SAYI + '\\s?' + BIRIMLER + ')', n => soyOndalik(n) + ' ile ', 'i'],
    ...BIRIM.map(([d, s]) => [
      '([-−]?)' + SAYI + '\\s?(?:' + d + ')' + EK + SON,
      (e, n, ek) => (e ? 'eksi ' : '') + soyOndalik(n) + ' ' + soyEk(s, ek),
      'i'
    ]),
    ['(?:' + HIZ + ')' + SON, () => 'kilometre saat', 'i'],
    ['km' + SON, () => 'kilometre', 'i'],
    ['dk' + SON, () => 'dakika', 'i'],
    // saat: 09.00-17.00 · 23.45 · 23:45'te · saat 9.05
    [SS + '\\s?-\\s?' + SS + EK, (a, b, c, d, ek) => soySaat(a, b) + ' ile ' + soyEk(soySaat(c, d), ek)],
    [SS + EK + '(?![.,:]?\\d)', (s, d, ek) => soyEk(soySaat(s, d), ek)],
    ['(saat\\s+)(\\d)[.:]([0-5]\\d)' + EK + SON, (o, s, d, ek) => o + soyEk(soySaat(s, d), ek), 'i'],
    ['(\\d):([0-5]\\d)' + EK + SON, (s, d, ek) => soyEk(soySaat(s, d), ek)],
    // harf ve sayı birlikte: D750, E-90, O-21, M113, 2A4
    [
      '(\\p{Lu}{1,4})\\s?[-.]?\\s?(\\d+)(?:-(\\d+))?' + EK,
      (h, n, m, ek) => (h.length < 3 ? soyHarf(h) : soyBuyuk(h)) + ' ' + soyEk(soySayi(n) + (m ? ' ' + soySayi(m) : ''), ek)
    ],
    ['(\\d+)(\\p{Lu}{1,3})(\\d*)' + SON, (n, h, m) => soySayi(n) + ' ' + soyHarf(h) + (m ? ' ' + soySayi(m) : '')],
    // kalan sayılar
    ['(\\d+)\\/(\\d+)' + SON, (a, b) => soySayi(a) + ' bölü ' + soySayi(b)],
    ['[-−]' + SAYI + EK, (n, ek) => 'eksi ' + soyEk(soyOndalik(n), ek)],
    [SAYI + EK, (n, ek) => soyEk(soyOndalik(n), ek)],
    ['(\\p{Lu}{2,})' + EK + SON, soyBuyuk],
    ['(?!(?:By|My|Gym|Sky)' + SON + ')([B-DF-HJ-NP-TV-ZÇĞŞ][b-df-hj-np-tv-zçğş]{1,4})' + EK + SON, (s, ek) => soyHarfEk(soyHarf(s), ek)], // "Mng Kargo", "Lpg": sesli harfi yok
    ['(\\p{Lu})\\.\\s?(?=\\p{Lu}\\p{Ll})', h => soyHarf(h) + ' '] /* adın baş harfi: cümle bitmiş sayılmasın */,
    ['([B-DF-HJ-NP-TV-ZÇĞŞ])' + EK + SON, (h, ek) => soyHarfEk(soyHarf(h), ek)] // "B Blok", "D/G"
  ];
  return L.map(([d, f, b]) => [new RegExp('(^|[^\\p{L}\\p{N}])(?:' + d + ')', 'gu' + (b || '')), f]);
}
// Yolun, yerin adı söz içinde: "2. Gül Sokak" → "ikinci Gül Sokak" (cümlede sayıdan sonraki nokta cümlenin sonu olabilir, adda olamaz),
// "Burdur - Karamanlı Yolu" arada durmadan okunur
const soyYolAdi = ad =>
  String(ad || '')
    .replace(/(^|[\s,(])(\d{1,5})\.\s*(?=\p{L})/gu, (_, b, n) => b + soySira(n) + ' ')
    .replace(/(\p{L})\s+[-–]\s+(?=\p{L})/gu, '$1 ')
    .replace(/([\p{L}\d])\s+sok(?:\.|(?![\p{L}\d]))/gu, '$1 Sok.');
// Yazı → okunacak söz (yalnız harf, boşluk ve . , ! ? :)
function konusmaMetni(t) {
  if (!SOY.kural) SOY.kural = soyKurallar();
  t = String(t == null ? '' : t)
    .normalize('NFC')
    // simgeler, oklar, görünmez işaretler
    .replace(
      /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200B}-\u{200F}\u{AD}]/gu,
      ' '
    )
    .replace(/[’‘`´]/g, "'")
    .replace(/["“”„«»*_#|^]/g, ' ')
    .replace(/[\u00A0\u2007\u2009\u202F]/g, ' ')
    // numaralı liste (bilgi notu): satır başındaki sayı maddenin numarasıdır, "4. Konvoy hareket etti" dördüncü konvoy değildir
    .replace(/^[ \t]*1[.)][ \t]*[^\s\d][\s\S]*(?:\n|[.!?] )[ \t]*2[.)][ \t]*[^\s\d][\s\S]*$/m, l =>
      l.replace(/(^|\n|[.!?] )[ \t]*(\d{1,2})[.)](?=[ \t]*[^\s\d])/g, '$1$2: ')
    )
    .replace(/([^\s.!?:;,])[ \t]*\n+/g, '$1. ')
    .replace(/(\d)(?=[ıiuü]?nc[ıiuü])/g, "$1'") /* "2nci" */
    .replace(/(\p{Ll})(?=\d)/gu, '$1 ');
  for (const [r, f] of SOY.kural) t = t.replace(r, (_, once, ...g) => once + f(...g));
  return t
    .replace(/\d+/g, d => ' ' + soySayi(d) + ' ') /* sözcüğe bitişik kalan rakam */
    .replace(/'/g, '')
    .replace(/\s*[·•–—()[\]{}]\s*|\s-+\s/g, ', ')
    .replace(/&/g, ' ve ')
    .replace(/…|\.{2,}/g, '.')
    .replace(/;/g, ',')
    .replace(/[^\p{L}\s.,!?:]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(?:\s*[.,!?:])+/g, m => (/[!?]/.exec(m) || /\./.exec(m) || /:/.exec(m) || [','])[0]) /* art arda noktalama: en güçlüsü */
    .replace(/([.,!?:])(?=\p{L})/gu, '$1 ')
    .replace(/(metre sonra )(\p{Lu})(?=\p{Ll})/gu, (_, a, h) => a + soyKucuk(h)) /* "300 metre sonra Sağa dönün" */
    .replace(/^[\s.,!?:]+|[\s,:]+$/g, '');
}
