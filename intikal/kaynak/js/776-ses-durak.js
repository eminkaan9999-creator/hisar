/* ===== Asistan: durak ve mola yeri (v270) =====
   "Opet'te mola verelim", "Shell'e uğrayalım", "ilk benzinlikte duralım", "yarım saat sonra mola verelim", "nerede mola verelim", "başka yer
   öner", "mola yerini kaldır", "durağı atla", "Taşköprü üzerinden gidelim". Yer hep gidilen yolun üstünden seçilir (470 yolYerleri): yol tarifi ya
   da hızlı konvoy ekrandaysa yola durak eklenir (510 ytDurakEkle), intikalin güzergahında konvoyun mola yeri olur (455 myBildir). Yol yoksa
   yol tarifi açılır ya da en yakındaki söylenir.
   Adıyla söylenen mola yeri geri sayımla bildirilir; uygulamanın seçtiği yer ("yarım saat sonra") ve "uğrayalım" önce sorulur. Araç o yerde
   duruyorsa "Opet'te mola verelim" molayı başlatır.
   asistanAnla (770) özellik adlarından da önce buraya bakar: "durağı çıkar" orada güzergah düzenleyicisiydi, "mola yerini konvoya bildir" mesaj.
   Süren ve verilmiş mola ("Opet'te mola veriyoruz"), durum sorusu ("mola yeri nerede") ve yazılacak haber buranın işi değildir. s: asSade metni */
// Yerin türü → 520 KAT adı; türün son sözü geçerlidir ("otel lokantası")
const AU_TUR = {
    Benzinlik: /^(benzinl\w*|benzinci\w*|akaryakit\w*|petrol(e|de|den|cu\w*)?|istasyon\w*)$/,
    Restoran: /^(lokanta|restoran|restorant|restaurant|corbaci|kebapci|kofteci|donerci|pideci|yemekci)\w*$/,
    Dinlenme: /^(tesis|dinlenme)\w*$/,
    Kafe: /^(kafe|cayci|kahveci|kahvehane|kiraathane)\w*$/,
    Market: /^(market|supermarket|bakkal)\w*$/,
    AVM: /^avm\w*$/,
    Hastane: /^hasta(ha)?ne\w*$/,
    Eczane: /^ecza(ha)?ne\w*$/,
    Cami: /^(cami|mesci[td])\w*$/,
    WC: /^(tuvalet|lavabo|wc)\w*$/,
    ATM: /^(atm|banka)\w*$/,
    Polis: /^(karakol|polis)\w*$/,
    Tamir: /^(tamirci|lastikci)\w*$/,
    Otel: /^(otel|pansiyon)\w*$/,
    Şarj: /^sarj\w*$/
  },
  // yolda o tür yoksa yerine bakılanlar: tuvalet her tesiste ve istasyonda vardır
  AU_YEDEK = {
    Market: ['Benzinlik', 'Dinlenme'],
    Dinlenme: ['Benzinlik', 'Restoran'],
    WC: ['Dinlenme', 'Benzinlik'],
    Kafe: ['Dinlenme', 'Restoran'],
    Restoran: ['Dinlenme']
  },
  // yerin adından sayılmayan sözler
  AU_DOLGU =
    /^(bir|ilk|en|yakin\w*|sonraki|siradaki|ondeki|onumuz\w*|karsimiz\w*|cikan|cikacak|gelen|olan|var|yol(da|umuz\w*|un|ustu\w*)?|ustu(nde\w*|muz\w*)?|uzerinde\w*|kenar\w*|ileri(de\w*)?|ilerde\w*|uygun|musait|guvenli|sakin|rahat|guzel|iyi|temiz|yeni|biraz|ara|biz|bize|bizim|hadi|haydi|hisar|asistan|once|simdi|birazdan|lutfen|komutanim|arkadaslar|cocuklar|su|bu|o|artik|hemen|sonra|icinde|gidip|girip|ugrayip|durup|giderken|gecerken|yer|yeri|yerde|mola\w*|icin|olarak|diye|kisa|kucuk|uzun|konvoy\w*|herkes\w*|hep|hepimiz|bana|birlikte|beraber|topluca|dakika\w*|dk|saat\w*|km|kilometre|tamam|peki|yani|iste|e|a|ya|ye|na|ne)$/,
  // molanın ne için olduğu yer adı değildir: "Opet'te yemek molası verelim"
  AU_NE_ICIN = /^(yemek|yemegi|ogle|oglen|aksam|sabah|gece|cay|kahve|ihtiyac|tuvalet|namaz|kahvalti|dinlenme|yakit|benzin|sigara)$/,
  // ilçenin adından sonra gelenler: "Ilgaz çıkışında duralım"
  AU_SEMT = /^(merkez|ilce|sehir|sehr|kasaba|mevki|cikis|giris|civar|cevre|yakin|taraf|kavsa[kg])\w*$/,
  // aranacak yer olmayanlar: "ışıkta duralım", "yolun sağında duralım"
  AU_DEGIL =
    /^(isi[gk]|kavsa[gk]|kopru|(oto)?yol|otoban|sag|sol|kenar|serit|emniyet|golge|park|otopark|rampa|tunel|viraj|donemec|gise|nizamiye|kisla|birli[gk]|karargah|gorev|is|ev|okul|komutan\w*|sehi?r|kasaba|ilce|koy|merkez|bahce|su|nere|sure|kapi|donus|gidis|varis|yari(si)?|orta(si)?|cikis|giris|inis|yokus|duzluk|tepe|on|arka|orta|bas|son|dis|ic|asagi|yukari|yan|karsi|konvoy|aksam|gece|sabah|ogle|sinir|yaka|taraf|bos|uzak|alan|saha|meydan|cep|gun|hafta|zaman|kez|defa|hal)(l[ae]r)?(s?[iu])?n?$/,
  // bunlardan bir adın sonunda gelebilenler
  AU_AD_SONU =
    /^(kopru|golge|park|otopark|ev|okul|koy|merkez|bahce|su|kapi|yokus|duzluk|tepe|yaka|alan|saha|meydan|gun|aksam|sabah|\d+)(l[ae]r)?(s?[iu])?n?$/,
  AU_SAYI = Object.assign({}, AS_SAYI, { yetmis: 70, seksen: 80, doksan: 90, yuz: 100, yarim: 0.5, ceyrek: 0.25 }),
  // aranan hâl: e "Opet'e", de "Opet'te", den "Opet'ten", in "Taşköprü'nün (üzerinden)", i "Opet'i"
  AU_EK = { e: 'y?[ae]|n[ae]', de: 'n?d[ae]|t[ae]', den: 'n?d[ae]n|t[ae]n', in: 'n?[iu]n', i: '[yn]?[iu]', '': '$^' },
  AU_VER =
    '(?:ver|yap)(?:elim|alim|ebil\\w*|abil\\w*|sek|sak|[ae]ce[gk]\\w*|[ae]ca[gk]\\w*|[ae]c[ae]z|meli\\w*|mali\\w*|[ae]?r (?=m[iu]y[iu]z))',
  AU_DUR = /^dur((s[ae]k|alim|acagiz|acaz|abil\w*|maliyiz|mamiz|mak|uver\w*|ur|un|unuz))?$/,
  AU_UGRA =
    /^(ugr(a(yalim|yacag\w*|yacaz|yayim|yin|yiniz|yiver\w*|yabil\w*|yip|r|riz|rim|sak|sana|maliyiz|mamiz|mam|mak)?|uyoruz)|gir(elim|sek|ebil\w*|eceg\w*|ecez|iyoruz|meliyiz))$/,
  AU_GIT = /^(git(elim|sek)?|gid(elim|iyoruz|ecegiz)|gotur\w*|surelim|tarifi)$/,
  AU_OLMAZ = /^((ugra|dur)ma(yalim|yacag\w*|yacaz|yin|yiz|sak)?|girme(yelim|yeceg\w*|yecez|yin|yiz|sek)?)$/,
  // "Opet yerine…", "Opet'ten vazgeç…": ardından istenen yer söylenir (auYerine)
  AU_BIRAK =
    /^(yerine|degil|iptal|ver|vazgec(elim|ti[km]|iyoruz)?|bosver(elim|in)?|birak(alim|in)?|sil(elim)?|cikar(alim)?|kaldir(alim)?|atla(yalim)?|degistir(elim)?|gec(elim)?|(ugra|dur)ma(yalim|yacag\w*|yacaz|yin|yiz|sak)?|girme(yelim|yeceg\w*|yecez|yin|yiz|sek)?)$/,
  // sesli soruda adı yeten markalar: "en yakın Opet", "yolda Shell var mı"; öbürleri "uğrayalım", "duralım" ile (yvMarka)
  AU_MARKA =
    /(^| )(opet|shell|bp|total( ?energies)?|petrol ofisi|po|aytemiz|turkiye petrolleri|tp|lukoil|kadoil|alpet|sunpet|moil|teco|starbucks|migros|bim|a ?101|carrefour\w*|burger king|mc ?donald ?s|kofteci yusuf|simit sarayi)(?= |$)/,
  // "… olsun"dan önce söylenen, yer adı olmayan sözler (auOlsun)
  AU_DILEK =
    /^((boyle|oyle|soyle|su|sag|saglik|hepsi|ikisi|ayni\w*|fark\w*|kolay|gecmis|hayirli\w*|afiyet|helal|kismet|nasip|feda|kurban|emanet|haber\w*|ucuz|pahali|temiz|guzel|iyi|kotu|yavas|kisa|uzun|buyuk|kucuk|acik|kapali|hazir|rahat|sakin|serin|sicak|soguk|bos|dolu|genis|dar|bol|az|cok|erken|gec|acil|cabuk|tek|cift|(ben|sen|biz|siz|on|onlar|herkes|kendi)[dt]en|(ben|sen|biz|on|onlar|siz)im|ne\w*|kim\w*|hangi\w*|ilki|son\w*|\w+[iu]nc[iu]s[iu]|daha|baska\w*|digeri?|oteki|oburu?)( \w+)?|\w{2,}(l[iu]|s[iu]z)|(arac|ses|ekran|harita|gorunum|tema|hiz|plaka|parola|sifre|baslik|isim|ad[iu]|cikis|baslangic|kalkis|konvoy|sinir|arali[kg]|mesafe|takip|rapor|mesaj|lastik|far|telsiz)\w* .+)$/,
  // "Ilgaz'ı geçince", "Ilgaz'dan sonra" (1), "Ilgaz'a varınca" (0), "Kastamonu'ya varmadan", "Kastamonu'dan önce" (-1): [söz, yerin eki, yönü]
  AU_YERE_GORE = [
    [/^gec(ince|ip|tikten|er)$/, 'i', 1],
    [/^cik(inca|tiktan)$/, 'den', 1],
    [/^sonra$/, 'den', 1],
    [/^(varinca|gelince|girince|ulasinca|varir|vardi(k|gimiz)[dt]a(n)?|geldi(k|gimiz)[dt]e(n)?|ulasti(k|gimiz)[dt]a(n)?)$/, 'e', 0],
    [/^(varmadan|gelmeden|girmeden|ulasmadan)$/, 'e', -1],
    [/^gecmeden$/, 'i', -1],
    [/^cikmadan$/, 'den', -1],
    [/^once$/, 'den', -1]
  ],
  AU_SAAT = new RegExp('(^| )' + AS_VAKIT_SAAT + '(?= |$)'),
  // son önerilen yer: "başka yer öner" ondan sonrakini bulur
  AU = { son: null };
const auSayiMi = w => /^\d+(:\d\d)?$/.test(w || '') || AU_SAYI[w] != null || w === 'bucuk',
  auTuru = w => Object.keys(AU_TUR).find(k => AU_TUR[k].test(w || '')) || '';

// "otuz", "yüz yirmi", "bir buçuk", "1,5" → sayı (0: yok). i: son sözü
function auSayi(W, i) {
  let b = 0,
    j;
  if (/^bucuk/.test(W[i])) {
    b = 0.5;
    i--;
  }
  if (/^\d+$/.test(W[i] || '')) return /^\d$/.test(W[i]) && /^\d$/.test(W[i - 1] || '') ? +(W[i - 1] + '.' + W[i]) : +W[i] + b;
  for (j = i; j >= 0 && i - j < 3 && AU_SAYI[W[j]] != null; j--);
  return W.slice(j + 1, i + 1).reduce((t, w) => (w === 'yuz' ? (t || 1) * 100 : t + AU_SAYI[w]), 0) + (j < i ? b : 0);
}
/* Molanın ne kadar sonra olacağı: "30 kilometre sonra" { m }, "yarım saat sonra", "yirmi dakikaya", "saat onda" { t: o an (en çok 12 saat) },
   "ileride", "birazdan" { m: 5 km }, "Ilgaz'ı geçince" { yer: "Ilgaz", yon: 1 } (AU_YERE_GORE); söylenmediyse ya da yarınsa null */
function auSonra(ham, s) {
  if (/(^| )(yarin|haftaya|dun|ertesi)( |$)/.test(s)) return null;
  const my = /(^| )mola yeri(nden|mizden) (sonra|once)( |$)/.exec(s);
  if (my) return { yer: 'mola yeri', yon: my[3] === 'sonra' ? 1 : -1 };
  s = s.replace(/ykn ?\d+/g, 'ykn');
  for (const [rx, ek, yon] of AU_YERE_GORE) {
    const i = asKelime(ham, asSade(ham)).W.findIndex(w => rx.test(w)),
      p = i > 0 && auYer(ham, asSade(ham), 0, i, ek);
    if (p && p.yer && !p.kat) return { yer: p.yer, yon };
  }
  if (/\w(ince|inca|unca|unce)( |$)|[dt][iu]kt[ae]n sonra/.test(s)) return null;
  const W = s.split(' '),
    i = W.findIndex(
      (w, j) =>
        (/^(km|kilometre|dakika|dk|saat)$/.test(w) && /^(sonra\w*|icinde|ileri\w*|ilerde\w*)$/.test(W[j + 1] || '')) ||
        /^(dakika|saat|kilometre)(y?[ae]|d[ae])$/.test(w)
    ),
    an = Date.now();
  if (i > 0) {
    const n = auSayi(W, i - 1);
    return !(n > 0) ? null : /^k/.test(W[i]) ? { m: n * 1000 } : { t: an + n * (/^saat/.test(W[i]) ? 3600e3 : 60000) };
  }
  if (/(^| )(ileride|ilerde|birazdan|(az|biraz) sonra)( |$)/.test(s)) return { m: 5000 };
  if (/(^| )(yolu(muzu)?n (yarisi|ortasi)nda|yari yolda)( |$)/.test(s)) return { yari: 1 };
  // "sekizde", "8'de", "saat onda"; "bir sonraki tesiste"nin biri saat değildir
  if (!AU_SAAT.test(s)) return null;
  let t = asKalkis(/(^| )saat( |$)/.test(s) ? s : 'saat ' + s, an);
  while (t - an > 12 * 3600e3) t -= 12 * 3600e3;
  return t - an > 5 * 60000 ? { t } : null;
}
/* W[a..b) sözlerinde, ek hâliyle söylenen yer: { yer: "Opet" }, türü { kat: 'Benzinlik' }, ikisi { yer: "Shell", kat } ("Shell benzinliğinde",
   "Ilgaz'daki benzinlikte"), { ora: 1 } ("oraya"); yoksa null. belki: türün önündeki, yer adı sayılmayan sözler ("Güneş Restoran", "Yayla 42
   Dinlenme Tesisi"): yolda o adda bir yer varsa odur */
function auYer(ham, s, a, b, ek) {
  const { W, O } = asKelime(ham, s),
    EK = new RegExp('^(?:' + AU_EK[ek] + ')$'),
    dolgu = i =>
      (AU_DOLGU.test(W[i]) && !(W[i] === 'yeri' && /[iu]n$/.test(W[i - 1] || ''))) || // "Hasan'ın Yeri"
      (auSayiMi(W[i]) && W[i - 1] !== 'ykn') ||
      AU_SAYI[(/^(\w+)[dt][ae]$/.exec(W[i]) || [])[1]] != null || // "sekizde"
      (!/^de/.test(ek) && /^d[ae]$/.test(W[i]));
  let n = b,
    ekli = false;
  while (n > a && (dolgu(n - 1) || (ek === 'de' && AU_NE_ICIN.test(W[n - 1]))) && !(EK.test(W[n - 1]) && n - 1 > a)) n--;
  while (n - 1 > a && EK.test(W[n - 1])) {
    n--;
    ekli = true;
  }
  if (n <= a) return null;
  const son = W[n - 1];
  if (/\w(m[ae]d[ae]n|[dt][iu]kt[ae]n)$/.test(son)) return null; // "yola çıkmadan", "geçtikten"
  if (/^ora(ya|da|dan)?$/.test(son)) return { ora: 1 };
  if (/^(ykn\d*|nokta)/.test(son) || W[n - 2] === 'ykn') {
    const y = asYerAyir(ham, s, a, b, ek === 'e' ? 'e' : '');
    return /^(YKN-|sıradaki)/.test(y) ? { yer: y } : null;
  }
  // bitişik ek: "opette", "tesisinde"; "keskinde"deki n adındır
  let uz = son.length;
  const m = !ekli && ek && ek !== 'i' && new RegExp('^(\\w{2,}?)(?:' + AU_EK[ek] + ')$').exec(son);
  if (m) {
    uz = m[1].length;
    if (son[uz] === 'n' && (asIlceMi(son.slice(0, uz + 1)) || !/[iu]$/.test(m[1]))) uz++;
    ekli = true;
  }
  // "Ilgazı geçince"
  if (ek === 'i' && !ekli) {
    const x = /^(\w{3,}?)[yn]?[iu]$/.exec(son);
    if (x && !asIlceMi(son) && asIlceMi(x[1])) uz = x[1].length;
  }
  // sondaki tür sözleri [t, n), önündeki ad [i, t); "servis alanı", "tır parkı" dinlenme tesisidir
  const alan =
    n - 1 > a &&
    ((/^alan/.test(son) && /^(dinlenme|servis|park|mola)$/.test(W[n - 2])) || (/^park/.test(son) && /^(tir|kamyon)$/.test(W[n - 2])));
  let t = alan ? n - 2 : n;
  while (t > a && auTuru(W[t - 1])) t--;
  const kat = alan ? 'Dinlenme' : t === n ? '' : auTuru(/^istasyon/.test(son) && n - t > 1 ? W[n - 2] : son);
  if (!kat && !ekli && /^de/.test(ek)) return null; // "Opet duralım"
  let i = t;
  const ki = /^(n?d[ae]|t[ae])ki$/;
  while (i > a && t - i < 5 && !dolgu(i - 1) && (!AY_YUKLEM.test(W[i - 1]) || asIlceMi(W[i - 1])) && !AU_NE_ICIN.test(W[i - 1])) i--;
  const B = O.slice(Math.max(a, t - 4), t),
    turu = B.map(asSade).some(x => !AU_DOLGU.test(x) && !AU_NE_ICIN.test(x) && !auSayiMi(x)) ? { kat, belki: B.join(' ') } : { kat };
  // "Ilgaz'da bir benzinlikte"
  if (kat && i === t) {
    let j = t - 1;
    while (j > a && AU_DOLGU.test(W[j]) && !/^(d[ae]|t[ae])$/.test(W[j])) j--;
    if (j > a && /^(d[ae]|t[ae])$/.test(W[j]) && asIlceMi(W[j - 1])) return { yer: O[j - 1], kat };
    const x = j >= a && /^(\w{3,})(d[ae]|t[ae])$/.exec(W[j]);
    if (x && asIlceMi(x[1])) return { yer: O[j].slice(0, x[1].length), kat };
  }
  let A = [];
  for (let j = i; j < t; j++) {
    if (ki.test(W[j])) continue;
    const x = /^(\w{3,}?)(n?d[ae]|t[ae])ki$/.exec(W[j]);
    A.push([W[j], j === n - 1 ? O[j].slice(0, uz) : x && asIlceMi(x[1]) ? O[j].slice(0, x[1].length) : O[j]]);
  }
  while (A.length > 1 && AU_SEMT.test(A[A.length - 1][0])) A.pop();
  if (!A.length) return kat ? turu : null;
  const ad_ = A.map(x => x[1]).join(' '),
    k = asSade(A[A.length - 1][1]),
    degil = w => AS_YER_DEGIL.test(w) || AU_DEGIL.test(w) || AS_ZAMAN.test(w) || AU_NE_ICIN.test(w) || auSayiMi(w),
    // "Tepe Tesisleri", "Merkez Camii": tür sözü iyelikliyse önündeki, adın parçasıdır
    parca =
      kat &&
      /^(tepe|koy|merkez|sehir|bahce|su|kopru|park|tunel|kapi|okul|yokus)$/.test(k) &&
      /([iu]|leri)(n(d[ae]n?|[ae])|y[ae])?$/.test(W[t]);
  if (!kat && ad_.length < 3 && !asIlceMi(k) && !AU_MARKA.test(k)) return null; // "köye"
  // "Karaağaç Köyü"
  if (!kat && A.length > 1 && /^koyu$/.test(k)) return { yer: ad_ };
  /* yer adı olmayan sözle biten ad: önündeki söz bir ad ise adın parçasıdır ("Çamlık Park", "Yeşil Tepe"); "yolun sağında", "kasaba girişinde"
     yer değildir. Büyük harfle yazılan söz de adındır */
  if (
    ad_.length < 2 ||
    (!parca &&
      degil(k) &&
      !((AU_AD_SONU.test(k) || /^[A-ZÇĞİÖŞÜ]/.test(A[A.length - 1][1])) && A.slice(0, -1).some(x => !degil(asSade(x[1])))))
  )
    return kat ? turu : null;
  return kat ? { yer: ad_, kat } : { yer: ad_ };
}
/* Sözün durak ya da mola yeri isteği; değilse null.
   { tip: 'ugra', ne: 'mola' | 'durak' | '' (yol tarifi açıksa durak, değilse mola), yer, kat, ora: söylenen yer · sonra: ne kadar sonra (auSonra) ·
   oner: yeri uygulama seçer · soru: önce sorulur · sil: kaldırılır · uz: yolun dışında da olsa eklenir · yeni: süren soruyu kapatan yeni istek ·
   cik: hangi durağın yerine (auYerine) } */
function asUgraSozu(ham, s) {
  const soru = asYolSorusu(ham, s); // 779
  if (soru) return soru;
  if (
    /hatirlat|bilgi not|(^| )(yarin|haftaya|dun|mesaj\w*|not (al|et|yaz))( |$)/.test(s) ||
    AS_KONAK.test(s) ||
    AS_KALIN.test(s) ||
    AS_YATACAK.test(s)
  )
    return null;
  // yazılacak haber: "konvoya Opet'te mola vereceğiz yaz"; mola yerini bildirmek haber değil, işin kendisidir
  const ileti = /(^| )(yaz|ilet|soyle|duyur|bildir|haber|anons|de ki|diyor)\w*( |$)/.test(s),
    y = (!ileti && !asKisiSozu(s) && (auYerine(ham, s) || auVaris(ham, s) || auOlsun(ham, s))) || auMolaYeri(ham, s, ileti);
  if (y || ileti || asKisiSozu(s)) return y || null;
  const vermem = /(^| )mola\w* (ver|yap)m[ae](y[ae]l[iu]m|y[ae]c[ae]\w*|y[iu]n|sin(ler)?|kt[ae]n vazgec\w*)?$/.test(s) && !asSoruMu(s),
    q = vermem && auMolaUg(ham, s);
  if (q && (q.yer || q.kat)) return auIs('', q, { sil: 1 });
  return (
    auMolayi(ham, s) ||
    ysSozu(ham, s) ||
    auBaska(s) ||
    auMolaVer(ham, s) ||
    auDurak(ham, s) ||
    auUzerinden(ham, s) ||
    auUgra(ham, s) ||
    auIhtiyac(ham, s)
  );
}
const auIs = (ne, p, x) => Object.assign({ tip: 'ugra', ne }, p, x);
/* "Opet yerine Shell'e uğrayalım", "Opet'ten vazgeç, Shell olsun", "Opet durağını sil, Shell'i ekle", "Opet'i Shell'le değiştir", "Ilgaz'a değil
   Taşköprü'ye gidelim": istenen ikincisidir; ilki (cik) yol tarifinin durağıysa yeni durak onun yerine konur (auEkle). Mola yeri bir tanedir,
   yenisi bildirilince eskisi kalkar. İkinci parça anlaşılmıyorsa null: söz eskisi gibi okunur */
function auYerine(ham, s) {
  const W = s.split(' '),
    bas = n => W.slice(0, n).join(' ').length + (n ? 1 : 0),
    al = (a, b) => asOzgun(ham, s, bas(a), bas(b) - (b < W.length ? 1 : 0), true),
    ile = /^(ile|y?l[ea]|olarak)$/.test(W[W.length - 2]) && /^degistir\w*$/.test(W[W.length - 1]),
    // "Opet'i | Shell ile değiştir"
    i = ile
      ? W.findIndex(
          (w, n) => n && n < W.length - 3 && /^([yn]?[iu]|dura[gk]\w+|yer\w+)$/.test(w) && !/^([yn]?[iu]|dura[gk]\w+)$/.test(W[n + 1])
        )
      : W.findIndex((w, n) => n < W.length - 1 && AU_BIRAK.test(w) && (!/^gec/.test(w) || (n && auBilinen(al(0, n))))),
    bosVer = i > 0 && W[i] === 'ver' && W[i - 1] === 'bos';
  if (i < 0 || (W[i] === 'ver' && !bosVer)) return null;
  // vazgeçilen: [a, e)
  let a = 0,
    e = ile ? i + 1 : bosVer ? i - 1 : i,
    j = i + 1;
  while (a < e && /^(hayir|yok|tamam|peki|hadi|haydi|hisar|asistan|biz|konvoy\w*)$/.test(W[a])) a++;
  const mola = W[a] === 'mola' && /^yer/.test(W[a + 1] || '');
  if (mola) a += 2;
  while (e > a && /^([yn]?[iu]n?|n?[dt][ae]n?|[yn]?[ae]|dura[gk]\w*|yer\w*)$/.test(W[e - 1])) e--;
  // istenen: [j, sonu)
  while (j < W.length && /^(et|edelim|edin|ettik|ver|da|de|ve|sonra|artik|hadi|haydi|simdi|biz|onun|bunun|yerine)$/.test(W[j])) j++;
  const Z = ile ? al(j, W.length - 2) : al(j, W.length);
  if (!Z || (a >= e && !mola && !/^(vazgec|bosver|birak|iptal|ver)/.test(W[i]))) return null;
  const z = asSade(Z),
    n = z.split(' ').length,
    ol = !asSoruMu(z) && /^(.+) (olsun|sec(elim)?|yap(alim)?|koy(alim)?|ekle(yelim)?|al(alim)?)$/.exec(z),
    p = ile ? auYer(Z, z, 0, n, '') : ol && auYer(Z, z, 0, n - 1, 'i'),
    x = al(a, e),
    kat = e - a === 1 && auTuru(W[a]),
    cik =
      a >= e
        ? null
        : /^((on|bun|sun)(un)?|bu|su|o|[ob]ra(nin|si|sinin)?|bura(nin|si|sinin)?)$/.test(W[e - 1])
          ? { son: 1 }
          : kat
            ? { kat }
            : { yer: x };
  // "varış yerini Ilgaz yerine Taşköprü yap"
  if (/^varis/.test(W[a] || ''))
    return p && p.yer ? auVaris('varış yeri ' + p.yer + ' olsun', asSade('varış yeri ' + p.yer + ' olsun')) : null;
  let k = ile ? null : asUgraSozu(Z, z);
  if (k && k.tip === 'yolSec') return k;
  if (!k || k.tip !== 'ugra' || !(k.yer || k.kat) || k.sil || k.bilgi) k = p && !p.ora ? auIs('', p) : null;
  if (!k && !mola && !ile) {
    const t = asistanAnla(Z);
    // yol tarifinin durağının yerine söylenen yer de duraktır; öbürleri yeni varış
    if (t.tip === 'yolTarifi' && t.hedef) k = cik && cik.yer && auCikan(cik) ? auIs('durak', { yer: t.hedef }, { uz: 1 }) : t;
  }
  return !k || k.tip !== 'ugra' ? k : Object.assign(k, mola ? { ne: 'mola' } : null, { yeni: 1, cik });
}
/* Uygulama bir yer önerdikten ya da sorduktan sonra: "Shell olsun", "hayır, Tepe Tesisleri olsun", "orası olsun" (önerilen). Önerisiz de
   anlaşılan söz ("eski yol olsun", "hız 80 olsun") kendi işidir. Adı bilinmeyen yer sözün tamamıysa yerdir: "ses erkek olsun", "aralık 50 metre
   olsun", "dikkatli olsun" değildir. "Shell dedim", yalnız "Shell" ve "lokanta" da öyledir */
function auOlsun(ham, s) {
  const son = AU.son;
  if (!son || Date.now() - son.t > 5 * 60000 || asSoruMu(s)) return null;
  const yalin = /^((?:(?:hayir|yok|ben|sana) )*)(.+?)( [dt][ae])?( dedim| diyorum)?$/.exec(s),
    ad_ = yalin && yalin[2];
  // yalnız türü ya da markası; "hayır Tepe Tesisleri": adı türüyle biten yer ("arkadaki benzinlik", "Merkez Eczanesi" değil)
  const N = (ad_ || '').split(' '),
    adli =
      N.length > 1 &&
      N.length < 5 &&
      !yalin[3] &&
      !N.some(w => AU_DILEK.test(w) || /^((bu|su|o)ra|bu|su|o|arka|geri|once|gec|yolda|karsi|diger|obur|hangi)/.test(w)) &&
      /^(Benzinlik|Restoran|Otel|Dinlenme|Kafe|Market|AVM)$/.test(auTuru(N[N.length - 1]));
  if (ad_ && (adli || (AU_MARKA.exec(ad_) || [])[0] === ad_ || (ad_ !== 'mola' && N.every(auTuru)))) {
    const a = yalin[1].split(' ').filter(Boolean).length,
      p = auYer(
        ham.replace(/ (dedim|diyorum)[.!]*$/i, ''),
        s.replace(/ (dedim|diyorum)$/, ''),
        a,
        a + N.length + (yalin[3] ? 1 : 0),
        yalin[3] ? 'de' : ''
      ),
      // soru ekrandayken söylenen ad onun cevabıdır; sonradan söylenen sorulur
      sor = adli && !AU_MARKA.test(ad_) && !(AS.onay && AS.onay.tip === 'ugra');
    if (p && !p.ora && (p.yer || !adli || N.every(auTuru))) return auIs(son.ne, p, p.yer && !sor ? { yeni: 1 } : { yeni: 1, soru: 1 });
  }
  // "Çınar Lokantası'nda verelim", "orada verelim": önerilen molanın yeri
  const v =
      son.ne === 'mola' && /^((?:(?:hayir|yok|tamam|olur|evet|peki|hadi|o zaman|biz) )*)(.+) (?:ver|yap)(?:elim|ilsin|alim|ilsin)$/.exec(s),
    vy =
      v &&
      !/(^| )mola/.test(s) &&
      auYer(asOzgun(ham, s, v[1].length, v[1].length + v[2].length, true), v[2], 0, v[2].split(' ').length, 'de');
  if (vy && (vy.ora || vy.kat || AU_MARKA.test(asSade(vy.yer)) || asIlceMi(asSade(vy.yer)) || asNoktaBul(vy.yer) > 0))
    return auIs(son.ne, vy, { yeni: 1 });
  const m = /^(?:(?:hayir|yok|tamam|evet|peki|o zaman) )*(.+?)( [dt][ae])? olsun$/.exec(s);
  if (!m || /(^| )(gece|ycn|ykn|ybn)( |$)/.test(m[1])) return null;
  if (/^((ora|bura|sura)si|o|bu|o yer|bu yer)$/.test(m[1])) return auIs(son.ne, { ora: 1 }, { yeni: 1 });
  AU.son = null;
  const t = asistanAnla(ham);
  AU.son = son;
  if ((t.tip === 'ugra' && !t.baska) || t.ug) return Object.assign(t, { yeni: 1 }); // "mola yeri Shell olsun", "mola Opet'te olsun"
  if (!/^(bilinmiyor|yer)$/.test(t.tip)) return null;
  const e = s.length - 6, // " olsun"
    a = e - m[1].length - (m[2] || '').length,
    p = auYer(asOzgun(ham, s, a, e, true), s.slice(a, e), 0, s.slice(a, e).split(' ').length, m[2] ? 'de' : 'i');
  if (!p || p.ora) return null;
  const k = asSade(p.yer || ''),
    marka = AU_MARKA.test(k),
    // yerin önünde söylenenler: "yemek Opet", "temiz bir lokanta" olur; "konvoyun adı Yıldırım" olmaz
    W = m[1].split(' '),
    on = k ? m[1].slice(0, Math.max(0, m[1].indexOf(k))).split(' ') : W.slice(0, W.findIndex(auTuru));
  if (/\d/.test(m[1]) && !marka) return null;
  if (!on.every(w => !w || AU_DOLGU.test(w) || AU_NE_ICIN.test(w) || AU_DILEK.test(w) || /^(mola|durak|bence|biz|yer)\w*$/.test(w)))
    return null;
  return p.kat ||
    marka ||
    asIlceMi(k) ||
    asNoktaBul(p.yer) > 0 ||
    auBenzer(p.yer, son.ad || '') ||
    (k === m[1] && !AU_DILEK.test(k) && (!/ (?!koyu$)/.test(k) || p.yer.split(' ').every(w => /^[A-ZÇĞİÖŞÜ]/.test(w))))
    ? auIs(son.ne, p, { yeni: 1 })
    : null;
}
/* "varış yeri Taşköprü olsun", "varışı Taşköprü yap", "varışı değiştir": "Taşköprü'ye gidelim" demektir; ekranda hızlı konvoy varsa onun varışı.
   Süren intikalin varışı güzergah düzenlenerek değişir */
function auVaris(ham, s) {
  const m =
    /^(?:(?:hayir|tamam|hadi|haydi|peki) )*varis(?:i|imiz|imizi)?(?: (?:yeri|noktasi)(?:ni|miz|mizi)?)? (?:(.+?) (?:olsun|yap\w*|sec\w*|(?:ile|y?l[ea]|olarak) degistir\w*)|degistir\w*|sec\w*)$/.exec(
      s
    );
  if (!m || asSoruMu(s) || AS_VAKIT_ICI.test(m[1] || '') || /(^| )(saat|saati|\d+)( |$)/.test(m[1] || '')) return null;
  if (!YT.acik && asIntikalVar()) return { tip: 'ozellik', L: ['bDuzenle'], ne: 'ac' };
  const b = m[1] ? s.indexOf(' ' + m[1] + ' ') + 1 : 0,
    p = m[1] && auYer(asOzgun(ham, s, b, b + m[1].length, true), m[1], 0, m[1].split(' ').length, '');
  return !m[1]
    ? { tip: 'ozellik', L: ['bYt'], ne: 'ac' }
    : p && p.yer
      ? { tip: 'yolTarifi', hedef: p.yer, kon: YT.acik && YT.kon ? 1 : 0 }
      : null;
}
// "başka yer öner", "sonrakini söyle": az önce önerilenden sonraki
function auBaska(s) {
  const taze = AU.son && Date.now() - AU.son.t < 5 * 60000;
  return (taze
    ? /^(hayir )?(baska|digeri?|oteki|oburu?|daha ileri\w*|daha uzak\w*|(ondan |bir )?sonraki\w*)( bir)?( yer\w*| tesis\w*| mola yer\w*)?( oner\w*| bul\w*| soyle\w*| olsun| var mi)?$/
    : /^baska( bir)?( yer\w*| tesis\w*| mola yer\w*) (oner|bul)\w*$/
  ).test(s)
    ? { tip: 'ugra', ne: '', baska: 1 }
    : null;
}
// "mola yeri Opet olsun", "Opet'i mola yeri yap", "mola yerini kaldır", "mola yeri öner", "mola yerini konvoya bildir"
function auMolaYeri(ham, s, ileti) {
  // "mola yerine geldik": mola
  if (/(^| )mola yeri(ne|mize|nde\w*|mizde\w*)( (geldik|vardik|ulastik|girdik))?$/.test(s) && /(ndeyiz|mizdeyiz|dik|tik)$/.test(s))
    return { tip: 'molaVer', yer: '', ug: null };
  // "mola yerini komutana gönder" (metni 780'de yazılır)
  const kisi = /^mola yer(?:ini|imizi) (.+?) (?:gonder|bildir|soyle|ilet|yaz|at|yolla)\w*$/.exec(s);
  if (kisi && !/^(konvoy|herkes|ekib|ekip|grub|arac|hep|bana|bize)/.test(kisi[1]) && /[ae]$/.test(kisi[1]))
    return {
      tip: 'kisiMesaj',
      hedef: asEkSil(asOzgun(ham, s, s.indexOf(kisi[1]), s.indexOf(kisi[1]) + kisi[1].length, true)),
      metin: 'Mola yerini'
    };
  // "mola yerine yol tarifi", "mola yerine gidelim"
  if (/(^| )mola yeri(ne|mize) (yol tarif|gotur|git|gid|sur|yonlendir|rota)\w*/.test(s) && !asSoruMu(s))
    return auIs('mola', null, { git: 1 });
  // "mola yeri neresi", "bana mola yerini söyle", "mola yerini söyle"
  if (
    /(^| )mola yeri(miz)? nere(si|de)?( acaba)?$/.test(s) ||
    /^((bana|bize|sen|hisar|lutfen) )*mola yeri(ni|mizi)( bana| bize)? (soyle|oku|de)(r misin|sene|yin|yiver)?$/.test(s)
  )
    return { tip: 'molaSoru', yer: true, kon: false };
  const M = /(^| )mola(mizin|nin)? (yer(i|imiz|ini|imizi|inden|imizden)?|noktasi(ni|ndan)?)(?= |$)/.exec(s);
  if (!M || /(^| )komutan\w*( |$)/.test(s)) return null;
  if (/inden|imizden|ndan$/.test(M[0]) && /^ (sonra|once)( |$)/.test(s.slice(M.index + M[0].length))) return null; // "mola yerinden sonra benzinlik"
  const W = s.split(' '),
    a = s.slice(0, M.index).split(' ').filter(Boolean).length,
    b = a + M[0].trim().split(' ').length,
    sil = /(^| )(kaldir|sil(?!if)|iptal|vazgec|temizle)\w*/;
  if (sil.test(s))
    return asOlumsuzMu(s, sil) ? { tip: 'olmaz', ne: 'koru' } : asSoruMu(s) ? null : auIs('mola', auYer(ham, s, 0, a, ''), { sil: 1 });
  if (asSoruMu(s) && !/(^| )var m[iu]( |$)/.test(s)) return null; // "mola yeri nerede"
  // "mola yerini göster": bildirilmiş olan; "mola yeri göster": öner
  if (/(^| )goster\w*( |$)/.test(s)) return auIs('mola', null, /yer(ini|imizi)/.test(M[0]) ? { goster: 1 } : { goster: 1, oner: 1 });
  const v = W.findIndex(
      (w, i) =>
        i >= b &&
        /^(olsun|olur|olacak|diye|al|var|(yap|sec|belirle|ayarla|degistir|bildir|duyur|ilet|gonder|yaz|soyle|oner|bul|ara|goster|ekle|isaretle|kaydet)\w*)$/.test(
          w
        )
    ),
    son = v < 0 ? W.length : v,
    // "konvoya mola yeri değişti yaz", "mola yeri kapalı" haberdir
    haber = W.slice(0, son).some((w, i) => (i < a || i >= b) && AY_YUKLEM.test(w));
  if (haber) return null;
  // "burayı mola yeri yap", "mola yeri burası": aracın durduğu yer; "orası": az önce söylenen
  const o = /(^| )([bso]u?ra)(si|yi)( olsun| olacak| yap\w*| sec\w*| olarak.*| bildir\w*)?$/.exec(
    s.replace(M[0], ' ').trim().replace(/ +/g, ' ')
  );
  if (o && (a === 0 || ileti || o.index === 0))
    return auIs('mola', o[2] === 'ora' ? { ora: 1 } : { bura: 1 }, !o[4] && !ileti ? { soru: 1 } : {});
  // "mola yeri Shell"; "konvoya söyle mola yeri Opet"
  const yalin = v < 0 && W[b] !== 'olarak' && auYer(ham, s, b, W.length, 'i');
  if (yalin && (a ? ileti : yalin.kat || AU_MARKA.test(asSade(yalin.yer)) || asIlceMi(asSade(yalin.yer)) || asNoktaBul(yalin.yer) > 0))
    return auIs('mola', yalin, a ? {} : { soru: 1 });
  const kesin = v < 0 ? W[b] === 'olarak' : !/^(var|oner|bul|ara|degis)/.test(W[v]),
    p =
      kesin &&
      (auYer(ham, s, b, son, 'i') || auYer(ham, s, 0, a, 'i') || auYer(ham, s, 0, a, '') || (v > 0 && auYer(ham, s, v + 1, W.length, 'i')));
  // "mola yerini Shell'e al": kesme işaretinden sonraki ek
  if (p && !(ileti && /^[ae]$|^y[ae]$/.test(W[a - 1] || ''))) return auIs('mola', p);
  if (v < 0 && W.every((w, i) => (i >= a && i < b) || AU_DOLGU.test(w))) return { tip: 'molaSoru', yer: true, kon: false }; // yalnız "mola yeri"
  if (p || v < 0) return null; // "Ahmet'e mola yerini bildir": kişiye mesajdır
  if (/^degis/.test(W[v])) return { tip: 'ugra', ne: 'mola', baska: 1 };
  const kat = auYer(ham, s, 0, a, '');
  return auIs('mola', kat && kat.kat && !kat.yer ? kat : null, { oner: 1, bildir: ileti ? 1 : 0 });
}
// "molayı Opet'te verelim", "yemek molası Ilgaz'da olsun", "molayı yarım saat sonra yapalım": "Opet'te mola verelim" gibi okunur
function auMolayi(ham, s) {
  const m =
    /^((?:(?:tamam|hadi|haydi|peki|artik|simdi|biz|o zaman|hisar|herkes|konvoy|araclar|bir|sonraki|siradaki) )*)(?:(\w+) )?mola(?:yi|mizi|miz|si|sini)? (.*(?:[dt][ae]|sonra)) (ver\w*|yap\w*|olsun|olacak)$/.exec(
      s
    );
  if (!m || asSoruMu(s)) return null;
  const b = s.length - m[4].length - 1,
    al = (i, j) => asOzgun(ham, s, i, j, true),
    k = asistanAnla(
      al(b - m[3].length, b) +
        ' ' +
        (m[2] ? al(m[1].length, m[1].length + m[2].length) + ' molası ' : 'mola ') +
        (/^ol/.test(m[4]) ? 'verelim' : al(b + 1, s.length))
    );
  return k.tip === 'bilinmiyor' ? null : k;
}
// "nerede mola verelim", "mola için yer öner", "ileride mola verelim", "Opet'te mola verelim mi", "yarım saat sonra bir tesiste mola verelim"
function auMolaVer(ham, s) {
  const nerede = '(^| )(nere(de|ye)|nerd[ea]|hangi (tesis|benzinlik|lokanta|yer)\\w*)( \\w+){0,3}? ';
  if (
    new RegExp(nerede + '(mola\\w*( \\w+){0,2} ' + AU_VER + '|dur(alim|sak|abil\\w*|maliyiz|acagiz))').test(s) ||
    new RegExp('(^| )mola\\w*( \\w+){0,2} nere(de|ye)( \\w+)? ' + AU_VER).test(s)
  )
    // "nerede mola vereceğiz" planı sorar (780 asMolaDurum)
    return /[ae]c[ae]([gk]|z)/.test(s) ? null : auIs('mola', auMolaTuru(s) ? { kat: auMolaTuru(s) } : null, { oner: 1 });
  const icin =
    /(^| )mola\w* (icin|verecek|verilecek|vermek icin|verebilecegimiz)( \w+){0,3} (yer|tesis|nokta|lokanta|restoran|benzinlik|istasyon)\w*/.exec(
      s
    );
  if (icin) return auIs('mola', auTuru(icin[4]) ? { kat: auTuru(icin[4]) } : null, { oner: 1 });
  const V = new RegExp('(^| )mola\\w* (\\w+ ){0,3}?' + AU_VER).exec(s);
  if (!V || asOlumsuzMu(s, /mola/)) return null;
  const W = s.split(' '),
    m = s.slice(0, V.index).split(' ').filter(Boolean).length,
    soru = /(^| )m[iu](y[iu]z)?( |$)|(s[ae]k|[ae]b[iu]l\w*)( |$)/.test(s.slice(V.index)),
    p = auMolaUg(ham, s),
    sonra = auSonra(ham, s);
  if (p && sonra) return auIs('mola', p, { sonra });
  if (p) return soru ? auIs('mola', p, { soru: 1 }) : null; // düz söz 770'te "mola ver"dir (ug)
  // "Kastamonu'ya varmadan mola verelim"; "ileride mola verelim", "uygun bir yerde mola verelim": önünde başka söz yoksa. Öbürleri 770'te
  // "sonraya"dır
  const bos = W.slice(0, m).every(w => AU_DOLGU.test(w));
  if (bos && !sonra && /(^| )(yerde|yer bul)( |$)/.test(s)) return auIs('mola', null, { oner: 1 });
  return sonra && (sonra.yari || sonra.yon < 0 || (sonra.m === 5000 && bos)) ? auIs('mola', null, { sonra }) : null;
}
// "Opet'te mola verelim", "mola verelim Ilgaz'da": molanın verileceği yer; söylenmediyse null (770)
function auMolaUg(ham, s) {
  const W = s.split(' '),
    m = W.findIndex(w => /^mola/.test(w)),
    v = W.findIndex((w, i) => i > m && /^(ver|yap)/.test(w));
  return m < 0
    ? null
    : auYer(ham, s, 0, m, 'de') || (v > m + 1 && auYer(ham, s, m + 1, v, 'de')) || (v > 0 && auYer(ham, s, v + 1, W.length, 'de')) || null;
}
// "Taşköprü'yü durak ekle", "durak ekle Taşköprü", "durağı sil", "Opet durağını atla", "ikinci duraktan vazgeç"
function auDurak(ham, s) {
  const W = s.split(' '),
    d = W.findIndex(w => /^dura[gk](?!sa)\w*$/.test(w));
  // yol tarifi ekrandayken "Opet'i ekle"
  if (d < 0) {
    const e = YT.acik && W.length > 2 && /^ekle(yelim|r misin)?$/.test(W[W.length - 1]) && /^[yn]?[iu]$/.test(W[W.length - 2]),
      p = e && auYer(ham, s, 0, W.length - 1, 'i');
    return p ? auIs('durak', p, { uz: 1 }) : null;
  }
  const sil = /(^| )(sil(?!if)|atla|cikar|kaldir|iptal|vazgec)\w*( |$)/,
    ekle = W.findIndex(w => /^(ekle|koy|yap|olsun|ilave)(y?elim|alim|yin|yiver\w*|r)?$/.test(w));
  if (sil.test(s)) {
    if (asOlumsuzMu(s, sil)) return { tip: 'olmaz', ne: 'koru' };
    const x = W.slice(0, d).find(w => AS_SIRA.includes(w) || /^[1-8]$/.test(w)),
      hep =
        /(^| )(butun|tum|hepsi\w*)( |$)|^dura(k|g)lar\w*|(^| )(iki|uc|dort|bes|\d)(si)? dura[gk]\w* d[ae]( |$)|(^| )her (iki|uc|\d) dura[gk]/.test(
          s
        )
          ? 1
          : 0,
      // az önce eklenen; "son durak" sıradaki sonuncudur
      eklenen = /(^| )(ekledig\w*|eklenen|ekledik\w*)( |$)/.test(s) ? 1 : 0,
      sonuncu = !x && !eklenen && /(^| )(en )?son(uncu)?( |$)/.test(W.slice(0, d).join(' '));
    return auIs('durak', x || hep || eklenen || sonuncu ? null : auYer(ham, s, 0, d, ''), {
      sil: 1,
      no: hep ? 0 : x ? AS_SIRA.indexOf(x) + 1 || +x : sonuncu ? -1 : 0,
      hep,
      eklenen
    });
  }
  if (ekle < 0 || asSoruMu(s) || asOlumsuzMu(s, /ekle|koy|yap/)) return null;
  // "ikinci durak Shell olsun", "Shell ikinci durak olsun": yolun sırası geçerlidir
  let n = d;
  while (n > 0 && (AS_SIRA.includes(W[n - 1]) || AU_DOLGU.test(W[n - 1]))) n--;
  const p = auYer(ham, s, 0, n, 'i') || auYer(ham, s, d + 1, ekle, 'i') || auYer(ham, s, Math.max(d, ekle) + 1, W.length, 'i');
  return p && !p.ora ? auIs('durak', p, { uz: 1 }) : YT.acik && !p ? auIs('durak', null, { bos: 1 }) : null;
}
// "Taşköprü üzerinden gidelim", "Taşköprü'den geçelim"; varış da söylendiyse ("Taşköprü üzerinden Ilgaz'a yol tarifi") o yol tarifinin durağıdır
function auUzerinden(ham, s) {
  const W = s.split(' '),
    u = W.indexOf('uzerinden'),
    g = u < 0 ? W.findIndex(w => /^(gec(elim|erek|ecegiz|ecez|ip|sek)|ugra(yarak|yip))$/.test(w)) : u;
  if (g < 1) return null;
  const p = auYer(ham, s, 0, g, u < 0 ? (/^gec/.test(W[g]) ? 'den' : 'e') : 'in');
  if (!p || !p.yer || p.kat || /^(YKN|sıradaki)/.test(p.yer)) return null;
  // yolun kendisi: "otoyol üzerinden", "eski yoldan geçelim"
  if (/(^| )(oto(yol|ban)\w*|paral\w*|ucret\w*|eski|baska|kestirme|sahil|cevre|d ?\d+|[eo] ?\d+)( |$)/.test(asSade(p.yer))) return null;
  const bas = s.indexOf(asSade(p.yer)),
    on = bas > 0 ? asOzgun(ham, s, 0, bas - 1, true) : '',
    kalan = asOzgun(ham, s, W.slice(0, g + 1).join(' ').length + 1, s.length, true),
    k = (on || kalan) && asistanAnla((on + ' ' + (kalan || 'gidelim')).trim());
  if (k && k.tip === 'yolTarifi' && k.hedef) return Object.assign(k, { via: p.yer });
  if (u < 0 && /(erek|arak|ip)$/.test(W[g])) return null;
  return !kalan || /^((git|gid|gec|devam|yola|cik|ol|don|var|ulas)\w*( |$)|m[iu]( |$))+$/.test(asSade(kalan))
    ? auIs('durak', p, { uz: 1, uzeri: 1 })
    : null;
}
// "Shell'e uğrayalım", "ilk benzinlikte duralım", "Opet'e uğramayalım"
function auUgra(ham, s) {
  const W = s.split(' '),
    // "Opet'ten vazgeç": yalnız durağın ya da bildirilen mola yerinin adıyla
    birak = W.findIndex(w => /^vazgec(elim|tik|iyoruz)?$/.test(w)),
    olmaz = birak < 0 ? W.findIndex(w => AU_OLMAZ.test(w)) : birak,
    i = olmaz >= 0 ? olmaz : W.findIndex(w => AU_UGRA.test(w) || AU_DUR.test(w));
  // "herkes Opet'te dursun", "konvoy Ilgaz'da duracak"
  if (/^(herkes|(butun )?(konvoy|araclar)|hep\w*) .* dur(sun|acak)$/.test(s)) {
    const p = auYer(ham, s, 1, W.length - 1, 'de');
    return p && auIs('mola', p);
  }
  if (i < 0) return auGit(ham, s, W);
  const dur = /^dur/.test(W[i]),
    ek = birak >= 0 ? 'den' : dur ? 'de' : 'e',
    p = auYer(ham, s, 0, i, ek) || auYer(ham, s, i + 1, W.length, ek),
    sonra = olmaz < 0 && auSonra(ham, s),
    soru = /(^| )m[iu](y[iu]z)?( |$)/.test(s) || /s[ae]k$|bil/.test(W[i]) ? 1 : 0;
  if (p && (olmaz >= 0 || asOlumsuzMu(s, /(^| )(ugra|dur|gir)/)))
    return p.ora || (birak >= 0 && !auBilinen(p.yer)) ? null : auIs('', p, { sil: 1 });
  if (p) return auIs('', p, sonra ? { soru, sonra } : { soru });
  const bos = W.slice(0, i).every(w => AU_DOLGU.test(w) || auSayiMi(w) || /^(dakika|saat|km|kilometre)\w*$/.test(w));
  // "yarım saat sonra duralım", "Ilgaz'ı geçince duralım", "ileride duralım", "uygun bir yerde duralım"; az önce söylenen yer için "uğrayalım"
  if (dur && sonra && (sonra.yer || bos)) return auIs('mola', null, { sonra });
  if (dur && olmaz < 0 && bos && /(^| )yerde( |$)/.test(s)) return auIs('mola', null, { oner: 1 });
  return !dur && olmaz < 0 && bos && i === W.length - 1 && auSonYer() ? auIs('', { ora: 1 }, { soru }) : null;
}
// "en yakın Opet'e git", "benzinliğe gidelim", "Shell'e yol tarifi": yalnız marka ve tür; hastane, karakol en yakındakidir (770)
function auGit(ham, s, W) {
  const i = W.findIndex(w => AU_GIT.test(w)),
    p = i > 0 && auYer(ham, s, 0, W[i] === 'tarifi' ? i - 1 : i, 'e');
  return p && !p.ora && !/^(Hastane|Polis|Eczane|Otel)$/.test(p.kat) && (p.kat || AU_MARKA.test(asSade(p.yer)))
    ? auIs('', p, { soru: 0 })
    : null;
}
// Az önce söylenen yer (10 dakika): "oraya uğrayalım", "oraya götür"
const auSonYer = () => (AS.sonYer && Date.now() - AS.sonYer.t < 600000 ? AS.sonYer : null),
  // Ad, yol tarifinin bir durağının ya da bildirilen mola yerinin adı mı
  auBenzer = (yer, ad_) => !yer || araKucuk(ad_).includes(araKucuk(yer)) || asBenzer(yer, ad_) > 0.79;
function auBilinen(yer) {
  const y = myYer();
  return !!yer && ((YT.acik && YT.n.some((x, i) => i && x.ad && auBenzer(yer, x.ad))) || !!(y && auBenzer(yer, y.ad)));
}
// Yol tarifinin önümüzdeki durakları: YT.n'deki sıraları
function auDuraklar() {
  const s = YT.R[YT.sec];
  if (!YT.acik) return [];
  return YT.nav && s ? ytListe(s).flatMap(x => (x.dur && x.d > YT.yer && !x.soylendi ? [x.dur] : [])) : YT.n.map((_, i) => i).slice(1, -1);
}
// Yerine başkası istenen durak (YT.n'deki kaydı); yoksa null. "Benzinlik yerine", "onun yerine": az önce söylenen durak, yoksa tek durak
function auCikan(c) {
  const D = c ? auDuraklar().map(i => YT.n[i]) : [];
  return (
    (c && c.yer
      ? D.find(x => auBenzer(c.yer, x.ad))
      : D.find(x => c.son && AS.sonYer && x.ll && hav(x.ll, AS.sonYer.ll) < 150) || (D.length === 1 && D[0])) || null
  );
}
// "yemek molası", "çay molası verelim", "yemek için": molanın geçeceği yerin türü; söylenmediyse ''
function auMolaTuru(s) {
  const m = /(^| )(yemek|yemegi|ogle|oglen|aksam|kahvalti|cay|kahve|ihtiyac|tuvalet|namaz|yakit|benzin|dinlenme) (molasi|icin)( |$)/.exec(
    s
  );
  return !m
    ? ''
    : /^(yem|ogl|aks|kahvalti)/.test(m[2])
      ? 'Restoran'
      : { cay: 'Kafe', kahve: 'Kafe', namaz: 'Cami', yakit: 'Benzinlik', benzin: 'Benzinlik', dinlenme: 'Dinlenme' }[m[2]] || 'WC';
}
/* Yalnız türün adı: "dinlenme tesisi", "en yakın kafe", "tesise ne kadar var", "yolda lastikçi var mı" → en yakını (780 asYakinYerel); marka:
   "en yakın Opet", "yolda Shell var mı", "Opet'e kaç kilometre var" → yoldaki ilki (bilgi) */
function auTurSorusu(ham, s) {
  // "Ilgaz'dan sonra benzinlik var mı", "30 kilometre sonra Opet var mı"
  const x = / (?:sonra\w*|once\w*|gecince|gectikten sonra|gecmeden|varmadan|varinca|icinde|yarisinda|ortasinda)(?= )/.exec(s),
    sonra = x && auSonra(ham, s);
  if (sonra) {
    const i = x.index + x[0].length + 1,
      k = auTurSorusu(asOzgun(ham, s, i, s.length, true), s.slice(i));
    return k && (k.kat || k.yer) ? auIs('', { yer: k.yer || '', kat: k.kat || '' }, { bilgi: 1, sonra }) : null;
  }
  if (/^(peki )?ora(ya|si)? (ne kadar|kac|ne zaman|nere)/.test(s) && auSonYer()) return auIs('', { ora: 1 }, { bilgi: 1 });
  if (/(^| )var(?! m[iu])( |$)/.test(s) && !/(^| )(kadar|kac)( |$)/.test(s)) return null; // "ileride polis var" bildirimdir (770)
  const mr = AU_MARKA.exec(s),
    W = (mr ? s.replace(mr[2], ' ') : s).split(' ').filter(Boolean),
    T = W.filter(auTuru),
    kat = auTuru(T[T.length - 1]);
  return (kat || mr) &&
    kat !== 'Şarj' &&
    !(asNoktaBul(mr ? mr[2] : T.join(' ')) > 0) && // güzergahın noktası: "Karakol nerede"
    W.every(
      w =>
        auTuru(w) ||
        AU_DOLGU.test(w) ||
        /^(nere(de|si|deyi\w*)|nerd[ea]|var|m[iu]|kac|kadar|daha|kal\w*|lazim|bul\w*|ara\w*|soyle|tarafta|mesafe\w*|uzak\w*|goster\w*|y[ae]|n[ae])$/.test(
          w
        )
    )
    ? mr
      ? auIs('', { yer: asOzgun(ham, s, mr.index + mr[1].length, mr.index + mr[0].length, true) }, { bilgi: 1 })
      : { tip: 'yer', kat: kat === 'WC' ? 'Dinlenme' : kat }
    : null;
}
// "yemek yiyelim", "acıktık", "yakıt alalım", "namaz kılalım", "tuvalete gidelim": yoldaki o türden yer; "burada" denmediyse
function auIhtiyac(ham, s) {
  // "burada duralım", "ihtiyaç molası": mola
  if (/^((tamam|hadi|haydi|simdi|artik|biraz|bir|biz) )*(burada|surada)( biraz| artik)? dur(alim|uyoruz|acagiz)$/.test(s))
    return { tip: 'molaVer', yer: '', ug: null };
  // "yola çıkmadan önce yakıt alalım": yoldaki değil en yakındaki istasyondur (770)
  if (/(^| )(bura|sura)(da|ya)( |$)|(^| )(yola|harekete) \w+m[ae]d[ae]n( |$)/.test(s)) return null;
  const tur = auMolaTuru(s);
  if ((tur || /(^| )sigara molasi$/.test(s)) && / molasi$/.test(s) && !asSoruMu(s)) return { tip: 'molaVer', yer: '', ug: null, tur };
  // "yemek için bir yer öner", "yemek yiyecek yer öner"
  if (/(^| )(yer|lokanta|restoran|tesis)\w* (\w+ )?oner\w*( |$)/.test(s) && (tur || /(^| )(yemek|kahvalti) y(iy|ap)/.test(s)))
    return auIs('', { kat: tur || 'Restoran' }, { oner: 1 });
  const W = s.split(' '),
    [, kat, ne, fiil] =
      [
        ['Restoran', /^(yemek|yemegi\w*|kahvalti\w*)$/, /^(yi(yelim|yebil\w*|yecegiz)|yesek|yap(alim|sak))$/],
        ['Kafe', /^(cay|kahve)\w*$/, /^ic(elim|sek|ebil\w*|ecegiz)$/],
        ['Benzinlik', /^(yakit|benzin|mazot|motorin|akaryakit)[iu]?$/, /^(al(alim|sak|abil\w*|acagiz)|dolduralim)$/],
        ['Cami', /^namaz\w*$/, /^kil(alim|sak|abil\w*|acagiz)$/],
        ['WC', /^tuvalet\w*$/, /^(gi(delim|tsek|debil\w*|decegiz|tmemiz)|ihtiyac\w*)$/],
        ['Market', /^(su|ekmek|yiyecek|icecek|alisveris)$/, /^(al(alim|sak|abil\w*|acagiz)|yap(alim|sak))$/]
      ]
        .map(x => [
          x[0],
          x[0],
          W.findIndex(w => x[1].test(w)),
          W.findIndex((w, i) => x[2].test(w) && W.slice(0, i).some(v => x[1].test(v)))
        ])
        .find(x => x[2] >= 0 && x[3] - x[2] < 5 && x[3] > 0) || [];
  if (/(^| )mola\w* (ver|yap|bit)/.test(s)) return null;
  const ac = !kat && /(^| )(acikti[mk]|karnimiz ac\w*)( |$)/.test(s);
  if (!kat && !ac) return auTurSorusu(ham, s);
  const son = ac ? W.length - 1 : fiil,
    // "Opet'te", "Opet'ten", "Opet'e girip"; "yemeği Ilgaz'da yiyelim"; "yakıt alalım Shell'den"
    p = [
      [0, ac ? son : ne],
      [ac ? son : ne + 1, son],
      [son + 1, W.length]
    ].reduce(
      (p, [a, b]) =>
        p ||
        (b > a &&
          (auYer(ham, s, a, b, 'de') ||
            auYer(ham, s, a, b, 'den') ||
            (/^(gir|ugray|gid)ip$/.test(W[b - 1]) && auYer(ham, s, a, b - 1, 'e')))),
      null
    ),
    sonra = auSonra(ham, s),
    tur_ = { kat: kat || 'Restoran' };
  return auIs('', p && p.yer ? Object.assign(tur_, p) : p || tur_, sonra ? { soru: 1, sonra } : { soru: 1 });
}

/* ---- yolda bulma ---- */
// Güzergah var ve üstünde gidiliyor (ya da gidilecek) mi: mola yeri ancak o zaman bildirilir
const auGuz = () => yolumVar() && !gzGecmis() && !varisVar() && !gorVaris() && !CS.baskaYol;
// "yarım saat sonra", "30 kilometre sonra" yolun kaçıncı metresi; yol ondan önce bitiyorsa -1
function auMetre(x, y) {
  const son = y.C[y.C.length - 1];
  if (x.yari) return (y.a + son) / 2;
  if (x.m) return y.a + x.m < son ? y.a + x.m : -1;
  if (y.varis(son) < x.t) return -1;
  let a = y.a,
    b = son;
  while (b - a > 200) {
    const o = (a + b) / 2;
    if (y.varis(o) < x.t) a = o;
    else b = o;
  }
  return a;
}
/* Sözde istenen yer (k: asUgraSozu) y yolunun neresinde: { ll, ad, d: metresi, off: yola uzaklığı, yer: 470'in kaydı } ya da bulunamadıysa
   { yok: söylenecek söz }. Tesis, tür ve marka yalnız önümüzdeki yolda aranır; duran araç hizasındakini de bulur */
async function auBul(k, y) {
  const son = y.C[y.C.length - 1],
    hz = benimHareket(),
    bas = Math.max(y.a + (hz.sp > 2 ? 300 : -200), k.atla ? k.atla + 1000 : 0),
    turu = ad_ => (KAT.find(x => x[1] === ad_) || [])[2] || [],
    kayit = p => ({ ll: p.ll, ad: poiAd(p), d: p.d, off: p.off, yer: p }),
    yeri = (ll, ad_) => Object.assign({ ll, ad: ad_ }, yoldakiYer(y, ll)),
    // güzergahın noktası, ilçe, köy ya da adıyla bilinen yer
    adli = async yer => {
      const my = yer === 'mola yeri' && myYer();
      if (my) return { ll: my.ll, ad: my.ad };
      const n = y.C === CUM ? asNoktaBul(yer) : -1;
      return n > 0
        ? { ll: noktaYeri(n), ad: ad(n) }
        : (await asYerBul(yer)) || (/[ıiuü]$/.test(yer) && asYerBul(yer.replace(/[yn]?[ıiuü]$/, '')));
    };
  let eksik = false,
    hedef = 0,
    arasi = [0, 0];
  if (k.sonra && k.sonra.yer) {
    // "Ilgaz'ı geçince", "Kastamonu'ya varmadan": o yerin ötesinde ya da berisinde, ona en yakını
    const { yer, yon } = k.sonra,
      x = await adli(yer),
      o = x && yeri(x.ll, x.ad);
    if (!o) return { yok: yer + ' bulunamadı.' };
    if (o.off > 25000) return { yok: o.ad + ' yolunuzda değil.' };
    if (o.d < y.a && yon < 1) return { yok: o.ad + ' geride kaldı.' };
    if (!yon) k = Object.assign({}, k, { yer: k.yer || (k.kat ? '' : yer) });
    hedef = Math.max(1, o.d + yon * 1500);
    arasi = yon > 0 ? [hedef, hedef + 60000] : yon ? [hedef - 60000, hedef] : [hedef - 10000, hedef + 10000];
  } else if (k.sonra) {
    hedef = auMetre(k.sonra, y);
    if (hedef < 0) return { yok: 'Ondan önce varılacak: varışa ' + asKm(son - y.a) + ' yol var.' };
    arasi = [hedef - 15000, hedef + 30000];
  }
  // yolun üstündekiler; etraf: yalnız bu metrenin çevresindekiler
  const ara = async (turler, op, etraf) => {
      const L = await yolYerleri(y, bas, turler, op);
      if (L.eksik) eksik = true;
      return L.filter(p => p.d >= bas && (etraf == null || Math.abs(p.d - etraf) < 12000));
    },
    // istenen uzaklığa en yakını; uzaklık söylenmediyse ilki. Dinlenme tesisi biraz sapmaya değer
    sec = L => {
      if (!hedef) return (k.oner && L.find(p => p.d > y.a + 3000)) || L[0];
      const puan = p => Math.abs(p.d - hedef) + (/^(services|rest_area)$/.test(p.tur) ? 0 : 6000);
      return L.filter(p => p.d > arasi[0] && p.d < arasi[1]).sort((a, b) => puan(a) - puan(b))[0];
    },
    turden = async (kat, etraf) => {
      for (const x of [kat].concat(AU_YEDEK[kat] || [])) {
        const p = sec(await ara(turu(x), null, etraf));
        if (p) return kayit(p);
      }
      return null;
    },
    // yolun üstündeki tesisin kendi adı
    adiyla = async ad_ => {
      const a = ' ' + araKucuk(ad_) + ' ',
        p = sec((await ara(k.kat ? turu(k.kat) : POI_TURLER)).filter(q => (' ' + araKucuk(q.ad || '') + ' ').includes(a)));
      return p && kayit(p);
    },
    yok = ad_ => ({ yok: eksik ? 'Yer listesi indirilemedi. Bağlantınızı kontrol edip yeniden sorun.' : ad_ });
  if (k.ora) {
    const o = auSonYer();
    return o ? yeri(o.ll, o.ad) : { yok: 'Hangi yer olduğunu söyleyin.' };
  }
  if (k.bura) {
    // yanındaki tesisin, yoksa ilçenin adıyla
    const ll = await asBenLL(),
      p = ll && (await ara(POI_TURLER)).filter(q => hav(q.ll, ll) < 300).sort((q, r) => hav(q.ll, ll) - hav(r.ll, ll))[0],
      n = p || !ll ? null : ilceYakin(ll);
    return !ll
      ? { yok: 'Konumunuz henüz alınamadı.' }
      : p
        ? kayit(p)
        : yeri(ll, n ? n.ad + (n.d < 3000 ? '' : ' yakını') : 'Bulunduğumuz yer');
  }
  if (!k.yer && !k.kat) {
    // yeri uygulama seçer: önce dinlenme tesisi, 150 km içinde yoksa istasyon ve lokanta
    const T = await ara([].concat(turu('Dinlenme'), turu('Benzinlik'), turu('Restoran'))),
      D = T.filter(p => turu('Dinlenme').includes(p.tur) && p.d < y.a + 150000),
      L = hedef ? T : k.atla ? (D.length ? D : T) : (D.length ? D : T).filter(p => p.d > y.a + 5000),
      p = sec(L) || (!hedef && T[0]);
    return p
      ? kayit(p)
      : yok(hedef ? 'Orada kayıtlı bir tesis yok.' : k.atla ? 'Kalan yolda başka tesis yok.' : 'Kalan yolda kayıtlı tesis yok.');
  }
  // "Güneş Restoran"; yalnız dolgu sözlerse ("güzel bir lokanta") ad değildir. O adda yer yoksa türünün ilki bildirilmez, sorulur
  const B = k.yer || !k.belki ? [] : k.belki.split(' '),
    adi = L => L.some(w => !AU_DOLGU.test(asSade(w)) && !auSayiMi(asSade(w)));
  for (let i = 0; i < B.length; i++) {
    const p = adi(B.slice(i)) && (await adiyla(B.slice(i).join(' ')));
    if (p) return p;
  }
  if (!k.yer) {
    const p = await turden(k.kat);
    return p ? Object.assign(p, { baskasi: adi(B) }) : yok((hedef ? 'Oralarda' : 'Kalan yolda') + ' kayıtlı ' + asKatAd(k.kat) + ' yok.');
  }
  // marka: "Opet", "Shell benzinliği", "Ilgaz Opet" (Ilgaz'daki)
  const S = yaTurSoz(k.yer).split(' ').filter(Boolean);
  for (let i = 0; i < S.length; i++) {
    const m = await yvMarka(S.slice(i).join(' '));
    if (!m) continue;
    const on = i && (await asYerBul(S.slice(0, i).join(' '))),
      etraf = on ? yoldakiYer(y, on.ll).d : null,
      uygun = L => L.filter(p => p.marka === m);
    let L = uygun(await ara(k.kat ? turu(k.kat) : POI_TURLER, null, etraf));
    if (!L.length) L = await ara(null, { marka: m }, etraf);
    const p = sec(L);
    return p ? kayit(p) : yok((on ? on.ad + ' çevresinde ' : hedef ? 'Oralarda ' : 'Kalan yolda ') + m + ' yok.');
  }
  // "Tepe Tesisleri", "Çınar Lokantası". İlçe adıysa önce ilçedir, yolun çok uzağındaysa yine tesis aranır
  const ilce = asIlceMi(asSade(k.yer)),
    tesis = (k.kat || !ilce) && (await adiyla(k.yer));
  if (tesis) return tesis;
  const x = await adli(k.yer);
  if (!x) return yok(k.kat ? 'Yolunuzda ' + k.yer + ' adlı ' + asKatAd(k.kat) + ' yok.' : k.yer + ' bulunamadı.');
  const o = yeri(x.ll, x.ad),
    t = ilce && !k.kat && o.off > 25000 && (await adiyla(k.yer));
  if (t) return t;
  if (k.kat && o.off < 20000) return (await turden(k.kat, o.d)) || yok(x.ad + ' çevresinde yolunuzda kayıtlı ' + asKatAd(k.kat) + ' yok.');
  return Object.assign(o, { ilce: asIlceMi(asSade(x.ad)) });
}
// İlçenin merkezi yoldan içerideyse mola yeri oradaki tesistir, yoksa yolun o ilçeye en yakın yeri
async function auIlceTesisi(o, y) {
  if (!o.ilce || o.off < 1500 || o.off > 25000) return o;
  const T = ['services', 'rest_area', 'fuel', 'restaurant'],
    L = (await yolYerleri(y, Math.max(y.a, o.d - 10000), T)).filter(p => Math.abs(p.d - o.d) < 10000),
    puan = p => Math.abs(p.d - o.d) + T.indexOf(p.tur) * 1500,
    p = L.sort((a, b) => puan(a) - puan(b))[0];
  return p ? { ll: p.ll, ad: poiAd(p), d: p.d, off: p.off, yer: p } : o;
}
// "Opet, Kocapınar, 22 kilometre ileride"
const auSoz = (p, y) =>
  myAdSoz(p.ad) +
  ', ' +
  (p.off > 40000
    ? 'yolunuzdan ' + asKm(p.off) + ' uzakta'
    : (Math.abs(p.d - y.a) < 300 ? (p.off > 500 ? 'bulunduğunuz yerde' : 'hemen yanınızda') : asKm(p.d - y.a) + ' ileride') +
      (p.off > 500 ? ', yoldan ' + asKm(p.off) + ' içeride' : ''));

/* "Mola ver"in (780) yeri ileride mi: söylenen yer yolda aranır. Giderken söylenen "mola verelim", "yemek molası verelim" de şimdi başlayamaz:
   bildirilen mola yeri söylenir, yoksa yoldaki uygun yer önerilir. Araç duruyor ya da mola yerine girmek üzereyse null: mola başlar */
function auMolaNerede(k) {
  // yeri anlaşılmadı: mola başlamaz, söylenen yer aranır; "sonraki köyde", "yolun kenarında" yer adı değildir
  const x = asSade(k.yer || ''),
    ileri = /^(bir )?(sonra(ki)?|sira(daki)?|iler(i|de|deki|ideki)?|ondeki|onumuz(deki)?|ilk)( (yer|koy|kasaba|ilce|sehir))?$/.test(x),
    // "mola ver" yoldan çıkarken de söylenir; "sonraki köyde", araç dururken de ileridedir
    gider = ileri || benimHareket().sp > (k.emir ? 14 : 8),
    y = gider && myYer();
  if (k.ug && (auGuz() || YT.acik || (gider && !k.ug.yer))) return k.ug;
  const adsiz = !x || ileri || AU_DOLGU.test(x) || AU_DEGIL.test(x) || AS_ZAMAN.test(x);
  if (k.tur != null && !adsiz && auGuz()) return { yer: k.yer };
  if (k.tur == null || (x && !(adsiz && gider))) return null;
  return (YT.acik && watchId == null) || (gider && auGuz() && !(y && y.m < 1000)) ? { kat: k.tur, oner: 1 } : null;
}

/* ---- yapma ---- */
async function asUgra(k, ham) {
  if (k.p) return k.ne === 'mola' ? auBildir(k.p) : auEkle(k.p, ham); // geri sayım doldu ya da "evet" dendi
  if (k.sil) return auSil(k);
  if (k.baska) {
    // az önce önerilenden, yoksa bildirilmiş mola yerinden sonraki
    const x = !k.ne && AU.son && Date.now() - AU.son.t < 5 * 60000 ? AU.son : null,
      m = !x && auGuz() && myYer();
    k = Object.assign({ tip: 'ugra', ne: k.ne, oner: 1 }, x && x.k, { atla: x ? x.d : m ? m.d : 0, sonra: null, soru: 1 });
  }
  // yol tarifi ekrandayken yer onun durağıdır; intikal sürüyorsa "mola yeri" yine konvoyundur
  const guz = auGuz(),
    durak = YT.acik && (k.ne !== 'mola' || !guz || !(watchId != null || AR.w != null || CS.izle)),
    var_ = !durak && guz && k.ne !== 'durak' && myYer(),
    cikan = durak && k.cik ? auCikan(k.cik) : null;
  // bildirilmiş mola yerinin yerine söylenen yer de mola yeridir: bir daha sorulmaz
  if (var_ && k.cik && !k.ne && (k.cik.son || (k.cik.yer && auBenzer(k.cik.yer, var_.ad)))) k.ne = 'mola';
  if (k.bos) {
    asKapat();
    ytEkleSec();
    return;
  }
  // "mola yerine yol tarifi"
  if (k.git && guz && myYer()) {
    AS.sonYer = { ll: myYer().ll, ad: myYer().ad, t: Date.now() };
    return asistanYap({ tip: 'yolTarifi', hedef: 'oraya' }, ham);
  }
  if (k.git) return asistanYap({ tip: 'molaSoru', yer: true, kon: false }, ham);
  if (k.goster && var_) {
    asKapat();
    myKart();
    return asKonus('Mola yeri ' + auMolaSoz(var_) + '.', 4, { penceresiz: true });
  }
  if ((k.oner || k.goster) && var_ && !k.atla)
    return asKonus(
      'Mola yeri ' + auMolaSoz(var_) + '.' + (k.bildir ? ' Konvoya bildirildi.' : ' Değiştirmek için “mola yeri Opet olsun” deyin.')
    );
  if (k.goster && !k.oner) {
    const L = durak ? auDuraklar().map(i => myAdSoz(YT.n[i].ad)) : [];
    return !durak
      ? asistanYap({ tip: 'molaSoru', yer: true, kon: false }, ham)
      : asKonus(L.length ? 'Durağınız: ' + ykListe(L) + '.' : 'Yolda durak yok.');
  }
  if (!durak && k.ne === 'durak') return auGuzergaha(k, ham);
  // hastane, karakol mola yeri değildir: en yakını söylenir
  if (!durak && (!guz || /^(Hastane|Polis|Eczane)$/.test(k.yer ? '' : k.kat)))
    return k.bilgi
      ? auYakinMarka(k.yer)
      : k.ora
        ? asistanYap({ tip: 'yolTarifi', hedef: 'oraya' }, ham)
        : k.yer
          ? asistanYap({ tip: 'yolTarifi', hedef: k.yer }, ham)
          : asYakinYerel(k.kat || 'Dinlenme', ham);
  if (durak && !(await asYtHazir())) return asYtOlmadi();
  const y = durak ? yolum() : guzYol();
  if (!y) return asYtOlmadi();
  asKonus('Yolunuzda aranıyor…', 0, { ara: true });
  let p;
  try {
    p = await auBul(k, y);
    if (!durak && !p.yok) p = await auIlceTesisi(p, y);
  } catch (_) {
    p = { yok: 'Yer listesi indirilemedi. Bağlantınızı kontrol edip yeniden sorun.' };
  }
  if (!asTurGecerli()) return;
  if (p.yok) return asKonus(p.yok);
  AS.sonYer = { ll: p.ll, ad: p.ad, t: Date.now() };
  const soz = auSoz(p, y),
    // yoldan uzaktaki yerin varış saati bilinmez: oraya giden yol daha hesaplanmadı
    uzak = p.off > 2000,
    varis = uzak ? '' : ', varış ' + saatSoz(y.varis(p.d)),
    alt = [p.ad, kmYaz(Math.max(0, p.d - y.a)), uzak ? 'yoldan ' + kmYaz(p.off) : 'varış ' + saatGun(y.varis(p.d))].join(' · '),
    is = { ll: p.ll, ad: p.ad, yer: p.yer, cik: k.cik },
    sor = (ne, soru, evet) => {
      AU.son = { k, ne, d: p.d, ad: p.ad, t: Date.now() };
      asOnaySor({ tip: 'ugra', ne, p: is }, ham, soru, alt, evet, 'Vazgeç');
      return asKonus(soz + varis + '. ' + soru, 0);
    };
  if (k.bilgi) return asKonus(soz + varis + '.');
  if (p.d < y.a - 300 && p.off < MY_YAN) return asKonus(myAdSoz(p.ad) + ' geride kaldı.');
  if (durak) {
    if (YT.n.length >= 10 && !cikan) return asKonus('En çok 8 durak eklenebilir.', 4);
    if (YT.n.some((x, i) => i && x.ll && x !== cikan && hav(x.ll, p.ll) < 150))
      return cikan ? auSil({ ne: 'durak', yer: k.cik.yer || cikan.ad }) : asKonus(soz + '. Zaten yolunuzda.');
    if (cikan && cikan.ll && hav(cikan.ll, p.ll) < 150) return asKonus(soz + '. Zaten yolunuzda.');
    return k.soru || k.oner || k.sonra || p.baskasi || (p.off > MY_YAN && !k.uz)
      ? sor('durak', 'Durak eklensin mi?', 'Durak ekle')
      : auEkle(is, ham);
  }
  if (k.ne === 'mola' && !k.bura && watchId != null && !yolMola() && Math.abs(p.d - y.a) < 300 && p.off < 500 && !(benimHareket().sp > 2))
    return asistanYap({ tip: 'molaVer', yer: '' }, ham);
  if (p.off > MY_YAN) return asKonus(myAdSoz(p.ad) + ' yolunuzdan ' + asKm(p.off) + ' uzakta; mola yeri yolun üstünde olmalı.');
  if (myBurada(p.ll, 150)) return asKonus('Mola yeri zaten orası: ' + soz + '.');
  if (!myYetki()) return asKonus(soz + '. Mola yerini intikali yürüten ya da komutan bildirir.');
  const kesin = k.ne === 'mola' && !k.soru && !k.oner && !k.sonra && !p.baskasi;
  // "Shell dedim", "başka yer": geri sayımda ve sonrasında da değiştirilebilir
  if (kesin) AU.son = { k, ne: 'mola', d: p.d, ad: p.ad, t: Date.now() };
  return kesin
    ? asOnceSay('Mola yeri ' + soz + '. Konvoya bildirilecek', { tip: 'ugra', ne: 'mola', p: is }, ham)
    : sor('mola', 'Mola yeri olarak konvoya bildirilsin mi?', 'Bildir');
}
/* "Ilgaz'a ne kadar var", "Çınar Lokantası'na kaçta varırız" (780): yer yolun üstünde ve önümüzdeyse yoldan uzaklığı ve varış saati; yol
   yoksa ya da yer yolda değilse '' */
async function auYolda(yer) {
  const y = YT.acik ? !YT.durum && yolum() : auGuz() && guzYol();
  if (!yer || !y) return '';
  const w = yer.split(' '),
    // "Çınar Lokantasına", "Tepe Tesislerine": ek kesmesiz yazıldıysa
    ad_ = auTuru(asSade(w[w.length - 1])) ? yer.replace(/([ıiuü])n[ae]$/, '$1') : yer,
    p = await auBul({ yer: ad_ }, y).catch(() => null);
  if (!p || p.yok || p.off > MY_YAN || p.d < y.a) return '';
  AS.sonYer = { ll: p.ll, ad: p.ad, t: Date.now() };
  return auSoz(p, y) + (p.off > 2000 ? '' : ', varış ' + saatSoz(y.varis(p.d))) + '.';
}
// Yol yokken "en yakın Opet": markanın en yakındaki yeri
async function auYakinMarka(yer) {
  const ll = await asBenLL();
  if (!asTurGecerli()) return;
  if (!ll) return asKonumYok();
  asKonus('En yakın ' + yer + ' aranıyor…', 0, { ara: true });
  let m = '',
    p = null;
  try {
    m = await yvMarka(yer);
    p = m && (await yvYakin(ll, POI_TURLER, 1, { sart: (K, i) => yvKayit(K, i).marka === m }))[0];
  } catch (_) {
    if (asTurGecerli()) return asKonus('Yer listesi indirilemedi. Bağlantınızı kontrol edip yeniden sorun.');
  }
  if (!asTurGecerli()) return;
  if (!p) return asKonus('Yakında ' + (m || yer) + ' yok.');
  AS.sonYer = { ll: p.ll, ad: poiAd(p), t: Date.now() };
  return asKonus('En yakın ' + m + ': ' + myAdSoz(poiAd(p)) + ', kuş uçuşu ' + asKm(p.uz) + ' uzakta. Gitmek için “oraya götür” deyin.');
}
// Bildirilmiş mola yeri, söylenişiyle: "Opet, Kocapınar, 22 kilometre ileride, sağda; varış saat 14.05"
const auMolaSoz = y =>
  myAdSoz(y.ad) +
  ', ' +
  (y.m > 100 ? asKm(myKalan(y)) + ' ileride' : 'hemen yanınızda') +
  (y.yan ? ', ' + y.yan : '') +
  '; varış ' +
  saatSoz(y.varis());
// "komutana mola yerini bildir": mesajın metni. Bildirilmiş mola yeri yoksa ''
function auMolaMetni(metin) {
  if (!/^mola yeri(ni|mizi|miz)?$/.test(asSade(metin))) return metin;
  const y = myYer();
  return y ? 'Mola yeri: ' + myAdSoz(y.ad) + ', tahmini varış ' + hm(y.varis()) + '.' : '';
}
async function auBildir(p) {
  const g = await myBildir(p);
  return asKonus(
    g === 1
      ? 'Mola yeri konvoya bildirildi.'
      : g
        ? 'Bağlantı yok. Mola yeri bağlantı gelince konvoya bildirilecek.'
        : 'Mola yeri bildirilemedi.',
    4
  );
}
// Ekrandaki yola durak ekler; giderken yeni varış saatini söyler, hazırlanırken "Yol tarifi başlasın mı?" diye sorar (774 asYtSor)
async function auEkle(p, ham) {
  const tur = AS.aktif,
    ekranda = { penceresiz: true },
    nav = YT.nav,
    n = YT.n.length;
  if (!YT.acik) return;
  const cikan = p.cik ? auCikan(p.cik) : null;
  asKapat();
  ytDurakEkle(p, cikan);
  if (YT.n.length <= n && !nav && !cikan) return;
  const metin = (cikan ? 'Durak değişti: ' : 'Durak eklendi: ') + myAdSoz(p.ad) + '.',
    var_ = () => YT.n.some(x => x.ll && hav(x.ll, p.ll) < 30);
  if (nav) return auYeniVaris(tur, metin, () => (var_() ? '' : cikan ? 'durak değişmedi' : 'durak eklenmedi'));
  const soz = asKonus(metin, 4, ekranda);
  return AS.sesli ? asYtSor(ham, soz) : soz;
}
// Giderken yol değişti: hesap bitince söylenir, yeni varış saatiyle. olmadi(): yol bulunamadığı için yapılamadıysa ne olduğu, yapıldıysa ''
async function auYeniVaris(tur, metin, olmadi) {
  for (let i = 0; i < 400 && YT.nav && (YT.hesapta || YT.durum === 'hesap'); i++) {
    if (i === 40 && tur === AS.aktif && asTurGecerli()) asKonus('Yol hesaplanıyor…', 0, { ara: true, penceresiz: true }); // çekim zayıf
    await new Promise(r => setTimeout(r, 100));
  }
  await 0; // sonucu ytYeniYol yazar
  if (tur !== AS.aktif || !asTurGecerli()) return;
  const yok = YT.nav && olmadi(),
    y = YT.nav && !yok && asYtYer('');
  return asKonus(
    yok ? 'Yol hesaplanamadı, ' + yok + '.' : metin + (y ? ' Yeni varış ' + saatSoz(y.var).replace(/^saat /, 'saati ') + '.' : ''),
    4,
    { penceresiz: true }
  );
}
// Yol tarifi açık değilken "Taşköprü üzerinden gidelim": hazır güzergaha nokta olarak eklenir, kaydetmesi ekrandadır (470 poiDurak gibi)
async function auGuzergaha(k, ham) {
  if (PTS.length < 2 || gzGizli() || varisVar())
    return k.yer ? asistanYap({ tip: 'yolTarifi', hedef: k.yer }, ham) : asKonus('Önce varış yerini söyleyin.', 4);
  if (!yerKapiAcik('bDuzenle')) return asKonus('Güzergahı düzenleme yetkiniz yok.', 4);
  if (!k.yer) return asOzellikYap({ L: ['bDuzenle'], ne: 'ac' }, ham);
  asKonus(k.yer + ' aranıyor…', 0, { ara: true });
  const n = asNoktaBul(k.yer),
    x = n > 0 ? null : await asYerBul(k.yer);
  if (!asTurGecerli()) return;
  if (n > 0) return asKonus(ad(n) + ' zaten güzergahınızda.');
  if (!x) return asKonus(k.yer + ' bulunamadı.');
  asKapat();
  dzAc();
  dzEkleTaslak(x.ll, x.ad);
  return asKonus(x.ad + ' eklendi. Güzergahı değiştirmek için Kaydet düğmesine dokunun.', 4, { penceresiz: true });
}
/* L'den türü kat olanlar ("benzinliğe uğramayalım" lokantayı silmez): yerin kaydından, adındaki türden ya da orada o türden bir yer
   bulunmasından. kat boşsa hepsi; al: L'deki öğenin yeri { ad, ll, yer } */
async function auTurden(L, kat, al) {
  L = L.filter(x => x != null);
  if (!kat) return L;
  const T = (KAT.find(x => x[1] === kat) || [])[2] || [],
    S = [];
  for (const x of L) {
    const y = al(x),
      ad_ = asSade(y.ad).split(' ').map(auTuru).filter(Boolean).pop();
    if (
      y.yer && y.yer.tur
        ? T.includes(y.yer.tur)
        : ad_ === kat || (await yvYakin(y.ll, T, 1).catch(() => [])).some(p => hav(p.ll, y.ll) < 150)
    )
      S.push(x);
  }
  return S;
}
// "durağı atla", "Opet durağını sil", "mola yerini kaldır", "Opet'e uğramayalım"
async function auSil(k) {
  const benzer = ad_ => auBenzer(k.yer, ad_);
  if (YT.acik && k.ne !== 'mola') {
    const D = auDuraklar(),
      son = k.eklenen ? YT.n.indexOf(auCikan({ son: 1 })) : -1,
      L = k.hep
        ? D
        : son > 0
          ? [son]
          : k.no < 0 || k.eklenen
            ? D.slice(-1)
            : k.no
              ? D.slice(k.no - 1, k.no)
              : (await auTurden(D, k.kat, i => YT.n[i])).filter(i => benzer(YT.n[i].ad)).slice(0, 1);
    if (!L.length)
      return asKonus(
        !D.length ? 'Yolda durak yok.' : k.yer ? k.yer + ' durağı yok.' : k.ne ? 'Böyle bir durak yok.' : 'Tamam, uğranmayacak.',
        4
      );
    const ad_ = L.length > 1 ? 'Duraklar' : myAdSoz(YT.n[L[0]].ad) + ' durağı',
      tur = AS.aktif,
      n = YT.n[L[0]];
    ytDurakCikar(L);
    return YT.nav
      ? auYeniVaris(tur, ad_ + ' çıkarıldı.', () => (YT.n.includes(n) ? (L.length > 1 ? 'duraklar' : 'durak') + ' kaldı' : ''))
      : asKonus(ad_ + ' çıkarıldı.', 3, { penceresiz: true });
  }
  if (k.ne === 'durak') return asOzellikYap({ L: ['bDuzenle'], ne: 'ac' }, '');
  const y = (await auTurden([myYer()], k.kat, x => x))[0];
  if (!y || (!k.ne && !benzer(y.ad))) return asKonus(k.ne ? 'Bildirilmiş mola yeri yok.' : 'Tamam, uğranmayacak.', 3);
  if (!benzer(y.ad)) return asKonus('Bildirilen mola yeri ' + myAdSoz(y.ad) + '; ' + k.yer + ' değil.');
  if (!myYetki()) return asKonus('Mola yerini intikali yürüten ya da komutan kaldırır.');
  if (!k.onayli) return asOnceSay('Mola yeri ' + myAdSoz(y.ad) + ' kaldırılacak', k, '');
  const g = await myBildir({ ll: y.ll, ad: y.ad }, 1);
  return asKonus(
    g === 1 ? 'Mola yeri kaldırıldı.' : g ? 'Bağlantı yok. Bağlantı gelince konvoya bildirilecek.' : 'Mola yeri kaldırılamadı.',
    4
  );
}
