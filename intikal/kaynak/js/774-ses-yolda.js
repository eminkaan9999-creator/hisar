/* ===== Asistan: yolda sorulanlar (v269) =====
   Direksiyondaki kişi ekrana bakmadan sorar: "nereden döneceğim", "tekrar söyle", "yol ne kadar uzadı", "koordinatımı söyle"; "herkese geldik yaz",
   "konumumu komutana gönder" der. asistanAnla (770) özellik adlarından (772) sonra buraya bakar, 780 asistanYap cevabı buradan alır.
   s: asSade metni */
const AY_DONUS = [
    /(^| )(sirada\w*|sonraki|yaklasan|onumuzdeki|gelecek|ilk) (donus|manevra|sapa[kg]|kavsa[kg]|ayrim)\w*( |$)/,
    // "nereden döneceğim", "hangi yöne sapacağız"; "nereden döndük" sorulan dönüş değildir
    /(^| )(nere(de|den|ye)|nerd[ea]n?|ne (tarafa|tarafta|yone|yana)|(hangi|kacinci) (taraf|yon|yan|yol|cikis|sapa[kg]|kavsa[kg])\w*) (simdi |artik )?(don(?!d|mus|us)|sap(?!t|mis|a[kg]))\w*/,
    // "kaçıncı çıkıştan çıkacağım", "nereden gideceğiz"
    /(^| )(nereden|nerden|ne (tarafa|yone)|(hangi|kacinci) (taraf|yon|yol|cikis|sapa[kg]|kavsa[kg])\w*) (simdi |artik )?(cik|gir|gid|git|devam)(?!is|ti|di|mis)\w*/,
    /(^| )(sirada\w*|sonraki|yaklasan|onumuzdeki) cikis(a|i|ta)?( |$)/,
    /(^| )(sag|sol)(a|dan)? m[iu]( |$)|(^| )duz m[iu] (gid|git|devam)/,
    /(^| )donus(e|ume|umuze)?( daha)? (ne kadar|kac (km|kilometre|metre))(?!.* sur)|(^| )(sapaga|kavsaga|gobege|ayrima)( daha)? (ne kadar|kac )|(^| )cikisa( daha)? kac (km|kilometre|metre)/,
    /^(bana |bize )?yolu? tarif (et|ed|ver)\w*( m[iu]\w*)?$|(^| )(tarif|yon)(i|u|imi|umu)? (tekrar(la\w*)?|yeniden|bir daha|soyle(r|yin|sene|yiver)?|oku(r|yun|sana)?)( |$)|(tekrar|yeniden|bir daha) (yolu? |yonu )?tarif\w*/
  ],
  AY_TEKRAR =
    /^((lutfen|asistan|hisar|bir|onu|bunu|sunu|son|sozu|cumleyi|uyariyi|anonsu|soyledigini|dedigini|az once|demin|simdi) )*(tekrar(la\w*| (et|de|der|(ed|soyle|oku)\w*))?|(bir daha|yeniden|tekrar) (de|der|(soyle|oku|sor|tekrarla)\w*)|ne (dedin|dedi|soyledin)(iz)?|(duya|anlaya)madi[mk]|(duy|anla)madi[mk]|anlasilmadi|efendim|pardon)( (m[iu]s[iu]n\w*|lutfen|asistan|komutanim|tekrar(la\w*| (et|de|der|(ed|soyle|oku)\w*))?|bir daha soyle\w*|ne dedin(iz)?))*$/,
  AY_FARK =
    /(^| )(yol|guzergah|mesafe)\w* (\w+ ){0,3}(uza(di|mis|t[tm]i\w*)|uzuyor|kisal(di|mis))( |$)|(kac (km|kilometre)|ne kadar) (fazla|uzun|eksik|kisa) (yol )?(git|gid|yap|gel)\w*|(^| )yol farki/,
  AY_GEC =
    /(^| )gec (m[iu] )?kal\w*|(^| )planlanan\w* (\w+ )?(geri|ileri|gec|erken)\w*|(^| )(vaktinde|zamaninda|vaktine) .*(var|yetis|ulas|orada)|(^| )gecik(tik|ecek|ir|iyor|me)\w*/,
  AY_KIM =
    /(^| )konvoyda\w* (\w+ )?(kim|kac)|(^| )(kim|kimler|kac (arac|kisi)) (var )?konvoyda|^(toplam )?kac arac(iz|imiz var|( daha)? var|la \w+)?$/,
  // sözün istek eki: "yaz", "yazıver", "yazalım", "yazsana", "yazar mısın", "yazabilir misiniz", "yazılsın"
  AY_ISTEK =
    '(?:y?[iu]n(?:[iu]z)?|y?[iu]ver(?:in)?|s[ae]n[ae]|y?[ae][ly][iu]m|(?:[iu]l|n)s[iu]n|(?:y?[ae]b[iu]l)?[iaeu]?r m[iu]s[iu]n\\w*)?(?: lutfen| hemen| simdi| acil| acilen)?',
  AY_BILDIR =
    '(?:yaz|soyle|ilet|bildir|duyur|arz e[td]|(?:haber|bilgi|tekmil|rapor) ver|mesaj\\w* (?:at|gonder|yaz|ilet|yolla|cek)|bilgilendir|haberdar e[td])',
  AY_FIIL = new RegExp('(^| )(' + AY_BILDIR + '|de|diy(?=[ae]))' + AY_ISTEK + '$'),
  // "komutana haber ver molaya geçtik"; "haber ver diye hatırlat" hatırlatmadır
  AY_HABER = new RegExp('(^| )((?:haber|bilgi|tekmil|rapor) ver)' + AY_ISTEK + ' (?:ki )?(?!(?:diye|m[iu]|d[ae])(?: |$)|.*hatirlat)(.+)$'),
  AY_HABERME = new RegExp(
    '(?:^| )(?:konvoya|gruba|herkese|araclara|komutan\\w*[ae]) (?:.* )?(?:' +
      AY_BILDIR +
      '|de)m[ae](?:y[iu]n(?:[iu]z)?|s[ae]n[ae]|y[ae]l[iu]m)?(?: lutfen)?$'
  ),
  AY_DEVRIK = new RegExp(
    '^(.+ )?(' + AY_BILDIR + AY_ISTEK + ') (?:konvoya|gruba|herkese|araclara|(?:\\w+ ){0,3}?komutan(?!d[ae]$)\\w*[ae])$'
  ),
  // sözde bir şey anlatmayan kelimeler: "hemen komutana haber ver"
  AY_BAS = /^(hemen|lutfen|hadi|haydi|peki|tamam|evet|hisar|asistan|neyse|hele)$/,
  AY_BOS =
    /^(?:(?:hemen|lutfen|hadi|haydi|peki|tamam|evet|hisar|asistan|neyse|hele|simdi|su an|su anda|bu arada|o zaman|artik|acil|acilen|bir|sen|ya|abi|komutanim|bizim|benim|kendi|sayin|bunu|sunu|onu|da|de|ki|diye|yine|yeniden|tekrar|bugun|beklemeden|gecikmeden|(?:vakit |zaman )?kaybetmeden) )*$/,
  AY_SONU = /^(hemen|lutfen|simdi|acil|acilen|da|de|bunu|sunu|onu|bir|diye|ki|hadi|haydi|yine|yeniden|tekrar)$/,
  AY_MAKAM =
    /^(tabur|bolu[kg]|tugay|tumen|kolordu|ordu|takim|alay|birli[kg]|batarya|filo|manga|tim|konvoy|kafile|arac|tank|karargah|garnizon|bolge)([iu]n?|n[iu]n)?$/,
  /* Yüklem: "yakıt bitti komutana haber ver"de sözün, "geldik Murat komutana yaz"da adın nerede başladığını gösterir. "Sadık", "Nedim", "Hamdi",
     "Durmuş", "Yasin" de yüklem gibi biter */
  AY_YUKLEM =
    /^(?!(?:sadik|sidik|siddik|nedim|kadim|hatim|artuk|artik|didim|hamdi|mehdi|hadi|sadi|vecdi|mecdi|necdi|ferdi|abdi|mahdi|vahdi|rustu|rusdu|zuhtu|zuhdu|batu|gumus|yemis|durmus|yetmis|altmis|yasin|tahsin|dursun|tursun|ersin|gulsun|aysun|nursin|gulsin|muhsin|husnu)$)(?:\w+[dt][iu](?:[km]|l[ae]r)?|\w+[iu]yor\w*|\w+[ae]c[ae](?:k|g[iu][mz]|kl[ae]r)|\w+m[iu]s(?:[iu][mz]|l[ae]r)?|\w+d[ae]y[iu][mz]|\w+t[ae]y[iu][mz]|\w+(?:[dt][iu]|[ae]c[ae])g[iu]\w*|\w+m[ae]l[iu](?:y[iu][mz])?|\w+[ae]b[iu]l[iu]r\w*|\w+r[iu]z|\w+m[ae]y[iu](?:z|n(?:[iu]z)?)|\w{2,}s[iu]n(?:l[ae]r)?|\w+(?:m[iu]s|[ae]c[ae]k|m[ae]kt[ae]|tamam|hazir|var|yok)[dt][iu]r|(?:var|yok|lazim|gerek|gerekli|tamam|tam|hazir|kapali|acik|az|dolu|bos|kayip|eksik|bozuk|arizali|kazali|yarali|hasta|yikik|kirik|patlak|kotu|iyi|yavas|yogun|musait|guvenli|temiz|serbest|yasak|buzlu|karli|sisli|kaygan|tikali|sorunlu|sorunsuz|mahsur|degil)(?:[iu][mz]|y[iu][mz]|y[dt][iu])?|durum\w*)$/,
  // komutandan önce tek başına söylenince ad sanılmayanlar: "acil yardım komutana haber ver"
  AY_ISIM =
    /^(yardim|destek|ikmal|yakit|mazot|benzin|su|yemek|kumanya|lastik|cekici|doktor|yangin|sel|heyelan|firtina|deprem|saldiri|temas|catisma|mola|varis|cikis|hareket|kalkis|gecikme|selam|konum\w*|yerim\w*|kopru|yol|arac|konvoy|trafik|kaza|ariza|hava|hepsi|herkes)$/,
  // "varınca geldik yaz": söz ancak varınca doğrudur
  AY_VARINCA = /^(\w+ ){0,3}?\w+([iu]nc[ae]|[dt][iu]g[iu]m([iu]z)?d[ae]|[aeiou]rs[ae]k?) (geldi|vardi|ulasti)(k|gim\w*)$/,
  // istek kipi: "gönder", "gönderir misin", "gönderelim"; "gönderme" olumsuzdur; "gönderen", "bildirimi" istek değildir
  AY_KONUM =
    /(^| )(konumumu\w*|konumu|konum|yerimi\w*|koordinat\w*|nerede oldugumu\w*) (\S+ ){0,3}(gonder|yolla|ilet|bildir|at)(?:(m[ae])(?:yin|sene)?|in|iver\w*|sene|sana|y?[ae]l[iı]m|y?[ae]y[iı]m|(?:r|er|ir|ar|abilir|ebilir|yabilir) m[iu]s[iu]n\w*)?( |$)/,
  AY_RAKIM =
    /(^| )rakim\w*( |$)|^((su an|simdi|burada|burasi|buranin|bulundugum\w*|yerin|deniz\w*) )*yuksekli[kg]\w*( (ne|kac|nedir|ne kadar|metre|soyle))*$/;
/* Sesle haber: "herkese geldik yaz", "komutana yola çıktığımızı bildir" (mesaj: "Yola çıktık"), "yakıt bitti, komutana haber ver", "komutana
   haber ver geldik". Kime olduğu sözün başında, sonunda ya da ortasındadır; "komutana ne zaman varacağımızı bildir" ve "komutana bilgi ver"
   durumu yollar (kalan yol, varış saati). Yolda bildirilenler (kaza, arıza, hasta…) kime söylenirse söylensin mesaj değil bildirimdir (770
   asOlaySozu). Zamanı söylenen haber ("varınca komutana haber ver") şimdi gitmez. "Ankara'ya ne kadar kaldı söyle" asistana sorudur */
function asHaberSozu(ham, s) {
  ham = String(ham);
  // "haber ver komutana", "geldiğimizi bildir herkese": kime olduğu fiilin önüne alınır
  const d = AY_DEVRIK.exec(s);
  if (d) {
    const a = (d[1] || '').length,
      b = a + d[2].length;
    ham = [a ? asOzgun(ham, s, 0, a - 1, 1) : '', asOzgun(ham, s, b + 1, s.length, 1), asOzgun(ham, s, a, b, 1)].filter(Boolean).join(' ');
    s = asSade(ham);
  }
  const f = AY_FIIL.exec(s) || AY_HABER.exec(s);
  if (!f) return AY_HABERME.test(s) ? asOlaySozu(s) || { tip: 'olmaz', ne: 'mesaj' } : null;
  const W = s.split(' '),
    K = [...ham.matchAll(/[\p{L}\p{N}:]+/gu)],
    n = f.index ? s.slice(0, f.index).split(' ').length : 0, // fiilden önceki kelimeler
    son = f[3] ? W.length - f[3].split(' ').length : W.length, // "haber ver"den sonra söylenen
    bilgi = /^(bilgilendir|haberdar)/.test(f[2]), // "komutanı bilgilendir": kime olduğu belirtme ekiyle
    sade = (a, b) => W.slice(a, b).join(' '),
    // iki kelimenin arasında yazan: "Ahmet'e" (kesme), "hasta var, komutana"
    ara = i => (K.length === W.length && i > 0 ? ham.slice(K[i - 1].index + K[i - 1][0].length, K[i].index) : ''),
    ek = i => /['’]/.test(ara(i)) && (bilgi ? /^(y|n)?[iu]$/ : /^(y|n)?[ae]$/).test(W[i]),
    soz = (a, b) => (K.length === W.length ? ham.slice(K[a].index, K[b - 1].index + K[b - 1][0].length) : sade(a, b)),
    bos = (a, b) => a >= b || AY_BOS.test(sade(a, b) + ' '),
    vakit = (a, b) => b > a && asVakit(sade(a, b)) === sade(a, b).length,
    hepsi = i =>
      (bilgi
        ? /^(konvoyu|grubu|ekibi|herkesi|araclari|arkadaslari|suruculeri|soforleri|personeli)$/
        : /^(konvoya|gruba|ekibe|herkese|araclara|arkadaslara|suruculere|soforlere|personele)$/
      ).test(W[i]),
    komutan = i => (bilgi ? /^komutan\w*[iu]$/ : /^komutan(?!d[ae]$)\w*[ae]$/).test(W[i]);
  if (!n || (f[2] === 'de' && /['’]/.test(ara(W.length - 1)))) return null; // "Keskin'de"
  let bas = 0,
    c = n,
    a,
    b,
    tur;
  while (bas < n - 1 && AY_BAS.test(W[bas])) bas++; // "hadi komutana haber ver"
  while (c > bas + 1 && AY_SONU.test(W[c - 1]) && !/['’]/.test(ara(c - 1))) c--; // "komutana hemen haber ver"
  // adın ilk kelimesi: yüklemden ("geldik Ahmet'e yaz") ve zamandan ("yarın Ahmet'e yaz") sonrası, en çok dört kelime; belli değilse -1
  const sinir = i =>
      i <= bas || AY_YUKLEM.test(W[i - 1]) || bos(i - 1, i) || /[,;!?]/.test(ara(i)) || (vakit(bas, i) && !vakit(bas, i - 1)),
    adBasi = e => {
      let i = e - 1;
      while (!sinir(i) && e - i < 4) i--;
      return sinir(i) ? i : -1;
    },
    ilk = [1, 2, 3, 4].map(i => bas + i).find(i => i < n && ek(i));
  let g = hepsi(c - 1) || komutan(c - 1) ? c - 1 : W.findIndex((_, i) => i >= bas && i < n && (hepsi(i) || komutan(i)));
  // "Ahmet'e komutana haber verdiğimizi yaz"
  if (g > ilk && g < c - 1 && !vakit(bas, g) && adBasi(ilk) === bas) g = -1;
  if (g >= 0) {
    a = g;
    b = g + 1;
    tur = hepsi(g) ? 'hepsi' : 'komutan';
  } else {
    const e = ek(c - 1) ? c - 1 : ilk;
    a = e ? adBasi(e) : -1;
    b = e + 1;
    tur = 'kisi';
    if (a >= 0 && (vakit(bas, c) || vakit(b, c)) && !asKisiBul(soz(a, e))) return null; // "Ilgaz'a varınca haber ver": yer adı, kişi değil
    /* "Ankara'ya ne kadar kaldı söyle", "… ne zaman varacağımızı söyle" asistana sorudur; "Ahmet'e yola çıktığımızı söyle", "Ahmet'e kaza
       olduğunu söyle" haberdir */
    if (
      a < 0 ||
      (f[2] === 'soyle' &&
        b < c &&
        !(
          /[dcg][iu](m|n|m[iu]z)[iu]$|\wm[ae](s|l[ae]r)[iu]n[iu]$/.test(W[c - 1]) &&
          !/(^| )(ne|kac\w*|kim\w*|nere\w*|hangi)( |$)/.test(sade(b, c))
        ))
    )
      return null;
  }
  if (W[a - 1] === 've' || W[b] === 've') return null; // "Ahmet'e ve komutana"
  if (tur === 'komutan') {
    // makamı ("1. bölük komutanına"), adı ("Murat komutana", "geldik Murat Demir komutana yaz")
    while (
      a > bas &&
      (AY_MAKAM.test(W[a - 1]) || (a < g && /^(ve|destek|inci|nci|uncu|ncu|\d+)$/.test(W[a - 1])) || (a < g && AS_SIRA.includes(W[a - 1])))
    )
      a--;
    let i = a;
    while (!sinir(i) && a - i < 2 && !AY_ISIM.test(W[i - 1])) i--;
    if (
      i < a &&
      sinir(i) &&
      ((a - i === 1 && i === bas) ||
        asKisiBul(soz(i, a)) ||
        (K.length === W.length && K.slice(i || 1, a).every(k => /^\p{Lu}/u.test(k[0]))))
    )
      a = i;
  }
  // söz: kime olduğunun önünde, arkasında ve "haber ver"den sonra söylenenler
  const M = [
      [bas, a],
      [b, c],
      [son, W.length]
    ]
      .map(([i, j]) => {
        while (j > i && /^(diye|ki|de|da)$/.test(W[j - 1]) && !/['’]/.test(ara(j - 1))) j--;
        while (j > i && /^(ki|de|da)$/.test(W[i]) && !/['’]/.test(ara(i))) i++;
        return bos(i, j) ? null : [i, j];
      })
      .filter(Boolean),
    ic = M.map(x => sade(...x)).join(' '),
    v = asVakit(ic);
  if (vakit(bas, a) || (ic && v === ic.length) || (v && AY_VARINCA.test(ic))) return { tip: 'sonraya', haber: 1 };
  if (/^(ne|nasil|neyi|hangisini)$/.test(ic)) return null; // "komutana ne diyeyim"
  const hedef = tur === 'hepsi' ? '' : soz(a, tur === 'kisi' ? b - 1 : b),
    tip = tur === 'hepsi' ? 'mesaj' : 'kisiMesaj';
  if (!ic) {
    if (/^(haber|bilgi|tekmil|rapor|arz)/.test(f[2])) return { tip, hedef, metin: '', durum: 1 };
    return bas ? { tip, hedef, metin: asDogrudan(soz(0, bas)) } : null; // "tamam herkese yaz"
  }
  // "kaza nedeniyle gecikeceğiz" kaza bildirimi değildir; "komutana kaza bildir" bildirimdir
  const neden = ic.replace(/\w+ (nedeniyle|yuzunden|sebebiyle|dolayisiyla)|\w+d[ae]n dolayi/g, ' '),
    olay =
      asOlaySozu(neden) ||
      (/^(bildir|haber|rapor|ilet|duyur)/.test(f[2]) && !ic.split(' ').some(w => AY_YUKLEM.test(w)) && asOlaySozu(neden + ' bildir'));
  if (olay && olay.tip === 'bildir') return olay;
  if (/(^| )not(u|umu|unu|lar\w*)?( |$)|(^| )rapor|foto|mesaj/.test(ic)) return null;
  if (/^(su an )?(nerede oldug|konum|yerimi|koordinat)\w*$/.test(ic)) return { tip: 'konumGonder', hedef };
  if (
    /^(ne zaman|kacta|saat kacta) \w+[iu]m([iu]z[iu]|[iu])$|^(tahmini )?varis\w*( (saat|zaman)\w*)?$|^kalan \w+$|^(ne kadar|kac) (\w+ )?(\w+ )?kald\w*[iu]n[iu]$|^((bu|son|konvoyun|intikalin) )*durum(u|umu|umuzu|unu)?$/.test(
      ic
    )
  )
    return { tip, hedef, metin: '', durum: 1 };
  return { tip, hedef, metin: asDogrudan(M.map(x => soz(...x)).join(', ')) };
}
// Dolaylı söz doğrudan yazılır: "yola çıktığımızı" → "Yola çıktık", "molada olduğumuzu" → "Moladayız", "varacağımızı" → "Varacağız"
function asDogrudan(t) {
  t = t
    .replace(/(\S*?([aeıioöuü])[^aeıioöuü\s]*) olduğum(uz)?u$/i, (_, w, u, biz) => {
      const i = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[[...w].reverse().find(c => 'aeıioöuü'.includes(c)) || u];
      return w + ('aeıioöuü'.includes(w.slice(-1)) ? 'y' : '') + i + (biz ? 'z' : 'm');
    })
    .replace(/([dt][ıiuü])ğ[ıiuü]m([ıiuü]z)?[ıiuü]$/, (_, k, biz) => k + (biz ? 'k' : 'm'))
    .replace(/([ae]c[ae]ğ[ıi])m([ıi]z)?[ıi]$/, (_, k, biz) => k + (biz ? 'z' : 'm'));
  /* başkasının yaptığı: "kaza olduğunu" → "Kaza oldu", "molanın bittiğini" → "Mola bitti", "2. aracın geride kaldığını" → "2. araç geride kaldı".
     Kimin yaptığı kesin ayrılamıyorsa ("kadının geldiğini") söylendiği gibi kalır */
  const b = /^(.*[dt][ıiuü])ğ[ıiuü]n[ıiuü]$/.exec(t);
  if (b) {
    const W = b[1].split(' '),
      i = W.findIndex((w, j) => j < W.length - 1 && /[ıiuü]n$/i.test(w) && w.toLocaleLowerCase('tr-TR') !== 'yarın'),
      m =
        i >= 0 &&
        (/^(.+)['’]n?[ıiuü]n$/.exec(W[i]) ||
          /^(yol|arac|trafiğ|konvoy|lastiğ|motor|yağmur|kar|sis|yakıt|mazot|asker|personel|komutan|teğmen|şoför|polis|ambulans|tank|otobüs|kamyon)[ıiuü]n$/i.exec(
            W[i]
          ) ||
          /^(mola|hava|araba|köprü|hasta|yaralı|çekici|sürücü|jandarma|toplantı)n[ıiuü]n$/i.exec(W[i]));
    if (i < 0 || m) {
      if (m) W[i] = m[1].replace(/c$/, 'ç').replace(/ğ$/, 'k');
      t = W.join(' ');
    }
  }
  // istenen iş: "beklemesini" → "Bekle", "durmalarını" → "Durun"
  t = t.replace(/(\S+?)m[ae](s[ıi]n[ıi]|l[ae]r[ıi]n[ıi])$/, (_, k, ek) => {
    if (ek[0] === 's') return k;
    if (/^(git|et)$/i.test(k)) k = k.slice(0, -1) + 'd';
    const u = [...k].reverse().find(c => 'aeıioöuü'.includes(c)) || 'i';
    return k + ('aeıioöuü'.includes(k.slice(-1)) ? 'y' : '') + { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }[u] + 'n';
  });
  return t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1);
}
// "komutana durumu bildir": gidecek yazı; süren intikal yoksa yol tarifininki, o da yoksa ''
function asDurumMetni() {
  if (!asIntikalVar()) {
    const y = YT.nav && asYtYer('');
    return y ? y.ad + ' varış noktasına ' + kmYaz(y.m) + ' yol kaldı, tahmini varış ' + saatSoz(y.var) + '.' : '';
  }
  const n = last();
  return (
    asYolBitti() ||
    (yolMola() ? 'Mola veriliyor. ' : '') +
      ad(n) +
      ' varış noktasına ' +
      kmYaz(kalanYol(WPD[n])) +
      ' yol kaldı, tahmini varış ' +
      saatSoz(eta(n)) +
      '.'
  );
}
// Rehberde bulunamayan kişi; söylenen makamda birden çok komutan varsa adı sorulur
function asKisiYok(hedef, oneri) {
  const L = /(^| )komutan/.test(asSade(hedef)) ? asKomutanlar(hedef) : [],
    ad_ = hedef.replace(/(komutan\S*?ı)na$|(komutan\S*?)a$/i, (_, a, b) => a || b);
  return asKonus(
    L.length > 1
      ? 'Rehberde ' +
          L.length +
          ' komutan var: ' +
          L.slice(0, 3)
            .map(k => adDuzelt(k.ad))
            .join(', ') +
          (L.length > 3 ? ' ve başkaları' : '') +
          '. Adını da söyleyin.'
      : ad_.charAt(0).toLocaleUpperCase('tr-TR') + ad_.slice(1) + ' rehberde bulunamadı. Konvoya göndermek için “' + oneri + '” deyin.'
  );
}
// Sorulan ya da istenen yol sözü; değilse null
function asYolSozu(ham, s) {
  const soru = asSoruMu(s);
  if (AY_TEKRAR.test(s)) return { tip: 'tekrar' };
  const haber = asHaberSozu(ham, s);
  if (haber) return haber;
  const m = AY_KONUM.exec(s);
  if (m && !/mesaj|(^| )not/.test(s)) {
    if (m[5]) return { tip: 'olmaz', ne: 'mesaj' }; // "konumumu gönderme"
    // "konumumu Ahmet'e gönder", "komutana konumumu gönder": kime
    const a = m.index + m[1].length,
      b = a + m[2].length + 1,
      c = m.index + m[0].lastIndexOf(' ' + m[4]) + 1;
    // "varınca konumumu gönder", "konumumu yarın komutana gönder": şimdi gitmez
    if (AS_VAKIT_ICI.test(s.slice(0, a) + s.slice(b, c) + s.slice(m.index + m[0].length))) return { tip: 'sonraya', haber: 1 };
    const ad_ = [asOzgun(ham, s, b, c), a ? asOzgun(ham, s, 0, a) : '']
      .map(x =>
        x
          .split(/\s+/)
          .filter(w => w && !AS_DUR.test(asSade(w)) && !/^(konvoy|grup|gruba|herkes|arac|de|da|ki)/.test(asSade(w)))
          .join(' ')
      )
      .find(Boolean);
    return { tip: 'konumGonder', hedef: ad_ ? asEkSil(ad_) : '' };
  }
  if (/^(bana |bize )?nerede oldugumu\w*( (soyle|goster)\w*)?$/.test(s)) return { tip: 'konvoyNerede' };
  if (AY_DONUS.some((r, i) => r.test(s) && (!i || !/saat|ne zaman|kacta/.test(s)))) return { tip: 'donusSoru' };
  if (AY_FARK.test(s)) return { tip: 'yolFark' };
  if (soru && AY_GEC.test(s)) return { tip: 'varis', hedef: '' };
  if (AY_KIM.test(s)) return { tip: 'konvoy' };
  const ist = soru || /(^| )(soyle|oku|goster|ver|ogren|bak)\w*( |$)/.test(s);
  if (/(^| )koordinat\w*( |$)/.test(s) && (ist || /^((benim|bulundugum\w*|yerin|su anki|simdiki|mgrs) )*koordinat\w*$/.test(s)))
    return { tip: 'yerim' };
  if (AY_RAKIM.test(s)) return { tip: 'yerim', rakim: 1 };
  return null;
}
/* ---- Ekrandaki yol tarifi ve hızlı konvoy (510) sesle ---- */
// Yolun varışı ('') ya da adı söylenen durağı: { ad, m: kalan yol, sn: kalan süre, var: varış anı, durak }; öyle bir yer yoksa null
function asYtYer(hedef) {
  const s = YT.acik && !YT.durum && !YT.hesapta && YT.R[YT.sec];
  if (!s) return null;
  const h = asSade(hedef || ''),
    yer = YT.nav ? YT.yer : 0,
    N = i => YT.n[i].ad,
    son = YT.n.length - 1,
    topSn = YT.nav ? ytKalanSn(s, yer) : s.s,
    ol = (i, m, sn, durak) => ({ ad: N(i), m, sn, var: Date.now() + sn * 1000, durak });
  if (!h || asBenzer(h, N(son)) > 0.79) return ol(son, YT.nav ? ytKalan(s, yer) : s.d, topSn);
  const D = YT.nav ? ytListe(s).filter(x => x.dur && x.d > yer) : [],
    x = /^((ilk|siradaki|sonraki|bir) )*dura[gk]\w*$/.test(h) ? D[0] : D.find(d => asBenzer(h, N(d.dur)) > 0.79);
  return x ? ol(x.dur, x.d - yer, topSn - ytKalanSn(s, x.d), 1) : null;
}
// "ne kadar kaldı", "ne zaman varırım", "durağa kaç kilometre": yol tarifi ekrandayken onun cevabı, yoksa ''
function asYtSoz(k) {
  const bekler = YT.acik && !k.hedef && YT.durum !== 'eksik' && (YT.durum || (YT.nav && YT.hesapta));
  if (bekler)
    return YT.nav || YT.durum === 'hesap'
      ? 'Yol hesaplanıyor.'
      : YT.durum === 'konum'
        ? 'Konumunuz henüz alınamadı.'
        : 'Yol hesaplanamadı.';
  const y = asYtYer(k.tip === 'sonraki' ? 'durak' : k.hedef) || (k.tip === 'sonraki' && asYtYer(''));
  return !y
    ? ''
    : YT.nav
      ? myAdSoz(y.ad) +
        (y.durak ? ' durağına ' : ' varış noktasına ') +
        asKm(y.m) +
        ' yol kaldı. Tahmini varış ' +
        saatSoz(y.var) +
        ', yaklaşık ' +
        sureSoz(y.sn * 1000) +
        ' sonra.'
      : myAdSoz(y.ad) + ' ' + asKm(y.m) + ', yaklaşık ' + sureSoz(y.sn * 1000) + ' sürer. Şimdi çıkılırsa varış ' + saatSoz(y.var) + '.';
}
// Süren intikal yokken "ne kadar sürer", "yol kaç kilometre": hazır güzergahın, ana ekranda da yazan uzunluğu ve süresi (560)
function asHazirSoz() {
  const top = PTS.length > 1 && R.length && !gzGizli() && !varisVar() && !arsivMi() && !rotaBekler() && kalanYol(CUM[CUM.length - 1]);
  return top
    ? 'İntikal başlamadı. ' +
        intikalUclar(ORD.map(i => PTS[i])).join(' – ') +
        ' ' +
        asKm(top) +
        ', yaklaşık ' +
        sureSoz((top / ortHiz(top)) * 1000) +
        ' sürer.'
    : 'Aktif bir intikal yok.';
}
// Ekrandaki yolun hesabı bitene dek bekler (en çok 20 sn); yol hazırsa true
async function asYtHazir() {
  for (let i = 0; i < 200 && YT.acik && (YT.durum === 'hesap' || HZ.arka); i++) await new Promise(r => setTimeout(r, 100));
  return YT.acik && !YT.durum && YT.R.length > 0;
}
const asYtOlmadi = () =>
  YT.durum === 'konum'
    ? asKonumYok()
    : asKonus((YT.durum === 'cevrimdisi' ? 'İnternet yok, yol' : 'Yol') + ' hesaplanamadı.', 4, { penceresiz: true });
/* Sesle istenen yol ekrana gelince uzunluğu ve süresi okunur, "başlasın mı" diye sorulur: sürücü düğmeye uzanmasın (yol seçilirken ses düğmesi de
   ekranda değildir). Bu arada ekrana dokunan yolunu kendi seçiyordur, ona sorulmaz. soz: okunmakta olan söz */
async function asYtSor(ham, soz, yolu) {
  const tur = AS.aktif,
    varis = YT.n[YT.n.length - 1];
  let dokundu = false;
  const bak = () => (dokundu = true);
  addEventListener('pointerdown', bak, true);
  await soz;
  const hazir = await asYtHazir();
  removeEventListener('pointerdown', bak, true);
  if (tur !== AS.aktif || !asTurGecerli() || dokundu || !YT.acik || YT.nav || YT.n[YT.n.length - 1] !== varis) return;
  if (!hazir) return asYtOlmadi();
  const secilmedi = yolu ? ysSec(yolu) : '', // "Ilgaz'a otoyoldan gidelim" (778)
    y = asYtYer(''),
    r = YT.R[YT.sec],
    soru = YT.kon ? 'Yola çıkılsın mı?' : 'Yol tarifi başlasın mı?',
    yolAdi = YT.R.length > 1 ? ysAd(r) : ''; // "otoyoldan", "otoyolsuz"
  asOnaySor({ tip: 'yolaCik', yt: 1 }, ham, soru, y.ad + ' · ' + kmYaz(y.m) + ' · ' + sureY(y.sn), YT.kon ? 'Yola çık' : 'Başla');
  return asKonus(
    (secilmedi && secilmedi + ' ') +
      myAdSoz(y.ad) +
      (yolAdi && ', ' + yolAdi) +
      ' ' +
      asKm(y.m) +
      ', ' +
      sureSoz(y.sn * 1000) +
      '. Varış ' +
      saatSoz(y.var) +
      '. ' +
      soru,
    0
  );
}
// Ekrandaki yol tarifini ya da hızlı konvoyu, düğmesine basılmış gibi başlatır
async function asYtBasla() {
  const eksik = YT.n.findIndex(x => !x.ben && !x.ll);
  asKapat();
  if (eksik >= 0) {
    ytNoktaSec(eksik);
    return asKonus('Önce gidilecek yeri seçin.', 4, { penceresiz: true });
  }
  if (!YT.kon) return (await asYtHazir()) ? ytNavBasla(2) : asYtOlmadi();
  asKonus('Konvoy kuruluyor.', 3, { penceresiz: true });
  if ((await asSoruluIs(hizliBasla)) && !HZ.gider && YT.durum === 'konum') return asKonumYok();
}
/* Sıradaki dönüş (512 YG.g; yol tarifinde 510): ekrandaki yeşil satırın sözü. Uzaktaysa önce ne kadar düz gidileceği, son dönüş geçildiyse varış */
function asDonusSoz() {
  const g = YT.nav || watchId != null || AR.w != null ? YG.g : null;
  if (!g) {
    const yolda = R.length > 1 && (watchId != null || AR.w != null);
    if (YT.nav) return YT.hesapta ? 'Yol yeniden hesaplanıyor.' : 'Konumunuz bekleniyor.';
    if (yolda && varisVar()) return asYolBitti();
    if (yolda && yolMola()) return asMolaDurum();
    if (yolda) return 'Buranın dönüşü daha bilinmiyor. Haritadaki çizgiyi izleyin.';
    return CS.izle ? 'Dönüşler, yoldaki aracın telefonunda söylenir.' : 'Süren bir intikal ya da yol tarifi yok.';
  }
  const { m, s, u } = g,
    yolu = ygYolu(m, 1),
    uzakta = ygMesafeSoz(Math.max(50, u)),
    yakin = u < 25 || m.t === 'b';
  if (m.t === 'e')
    return u < 60
      ? m.e + '.'
      : m.dur
        ? uzakta + ' sonra ' + ygKucuk(m.e) + '.'
        : 'Önünüzde dönüş yok. ' + uzakta + ' sonra ' + ygKucuk(m.e) + '.';
  if (u > 5000)
    return (
      (g.yol ? soyYolAdi(g.yol.split(' · ')[0]) + ' üzerinde ' : '') +
      uzakta +
      ' devam edin. Sonra ' +
      ygKucuk(m.e) +
      (yolu ? '. ' + yolu : '') +
      '.'
    );
  return (
    (yakin ? m.e : uzakta + ' sonra ' + ygKucuk(m.e)) +
    (yolu ? '. ' + yolu : '') +
    (s && s.t !== 'e' && s.d - m.d < 500 ? ', ardından ' + ygKucuk(s.e) : '') +
    '.'
  );
}
// Son okunan söz SES.dedi'dir (160); '' ise dönüş tarifiydi: "tekrar söyle" denince o anki uzaklığıyla yeniden söylenir
function asDonusYap() {
  const p = asKonus(asDonusSoz());
  SES.dedi = '';
  return p;
}
// Gidilen yola uyarlanan güzergah (393) hazırlanandan ne kadar uzun
function asYolFarki() {
  if (!asIntikalVar()) return 'Aktif bir intikal yok.';
  const g = syYon(),
    f = g ? g.y - g.m : 0;
  if (!g || !g.k) return 'Hazırlanan yoldan gidiliyor, yol uzamadı.';
  return (
    (Math.abs(f) < 1000
      ? 'Başka yoldan gidiliyor, uzunluğu aynı.'
      : 'Gidilen yol, hazırlanan yoldan ' + asKm(Math.abs(f)) + (f < 0 ? ' kısa.' : ' uzun.')) +
    ' Toplam ' +
    asKm(g.y) +
    '.'
  );
}
// "koordinatımı söyle": MGRS; "rakım kaç": telefonun ölçtüğü yükseklik
async function asYerimYap(k) {
  const tur = AS.aktif,
    ll = await asBenLL();
  if (tur !== AS.aktif) return;
  if (!ll) return asKonumYok();
  if (!k.rakim) return asKonus('Bulunduğunuz yer ' + mgrsDen(ll[0], ll[1], 5) + '.');
  const r = KNM.rk;
  return asKonus(
    r && Date.now() - r.t < 120000 ? 'Rakım yaklaşık ' + Math.round(r.m / 10) * 10 + ' metre.' : 'Telefon rakımı şu an ölçemiyor.'
  );
}
/* Sesle verilen iletiyi gönderir (h: kişi, yoksa konvoy; ne: "Mesaj", "Konumunuz"). Çekim yoksa kaybolmaz: bekleyen mesajlara girer, bağlantı
   gelince yazıldığı saatle gider (190 msjKuyruga) */
async function asIletiGonder(txt, h, ne) {
  const id = await haberGonder(txt, h ? h.c : ''),
    kime = h ? adDuzelt(h.ad) + ' kişisine' : 'konvoya',
    b = id && id !== true && !(await kuyrukGitti(id, 8000)) && MS.bekleyen.find(x => x.id === id);
  return asKonus(
    !id || (b && b.hata)
      ? ne + ' gönderilemedi.'
      : b
        ? 'Bağlantı yok. ' + ne + ' bağlantı gelince ' + kime + ' gönderilecek.'
        : ne + ' ' + kime + ' gönderildi.',
    3
  );
}
// "konumumu gönder": Mesajlar'daki "Konumumu gönder" iletisi (486), geri sayımla; kişi söylenmediyse konvoya
async function asKonumGonder(k, ham) {
  if (!hesapVar()) return asKonus('Konum göndermek için hesabınızla giriş yapın.');
  const h = k.hedef ? await asRehberdeBul(k.hedef) : null;
  if (k.hedef && !h) return asKisiYok(k.hedef, 'konumumu gönder');
  const kime = h ? adDuzelt(h.ad) + ' kişisine' : 'konvoya';
  if (!k.onayli) return asOnceSay('Konumunuz ' + kime + ' gönderilecek', k, ham);
  const ll = await konumumuAl();
  if (!ll) return asKonumYok();
  return asIletiGonder(konumMetni('konum', ll), h, 'Konumunuz');
}
/* Sesle başlatılan işin sorusu ("Önceki intikal tamamlanmış. Yeniden başlatılsın mı?") ekrandaki kutuda sessizce beklemez: asistan okur, cevabı
   sesle de alır (000 onay, 770 asOnaySor). Evet denince pencere çekilir, iş sürer. true: iş bitti ve bu konuşma sürüyor, sonucu söylenebilir */
async function asSoruluIs(is) {
  let tur = AS.aktif;
  const once = ONAY.sor;
  ONAY.sor = (t, p, s) => {
    if (tur !== AS.aktif || !asTurGecerli() || AS.onay) return null;
    const sec = [s.evet || 'Evet', s.hayir || 'Vazgeç'],
      alt = p.replace(/[.\s]*\n\s*/g, '. ');
    return new Promise(cevap => {
      asOnaySor({ tip: 'soru', cevap, sec, tehlike: s.tehlike }, '', t, alt || ' ', ...sec);
      AS.isBitti = true; // okununca cevap dinlenir
      // iki işten birini seçtiren soruda ikisi de okunur: "Yeni intikal ya da öncekini sürdür?"
      const iki = /^(Hayır|Vazgeç)/.test(sec[1])
        ? ''
        : ' ' + sec[0] + ' ya da ' + sec[1].charAt(0).toLocaleLowerCase('tr-TR') + sec[1].slice(1) + '?';
      asKonus(t, 0, { soz: t + (/[.?!]$/.test(t) ? ' ' : '. ') + alt + iki });
    }).then(v => {
      // cevap verilmediyse "Vazgeç"i olan soruda iş yapılmaz; iki işten birini seçtiren soru ("Yeni intikal" ya da "Öncekini sürdür") kutuda bekler
      tur = v || (v === false && s.hayir) ? AS.aktif : -1;
      if (v == null && s.hayir) return onayKutu(t, p, s);
      if (tur > 0) asKapat();
      return !!v;
    });
  };
  try {
    await is();
  } finally {
    ONAY.sor = once;
  }
  return tur === AS.aktif && asTurGecerli();
}
