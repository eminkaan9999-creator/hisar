/* ===== YOLDAKİ SORULAR VE İKİ ADIMLI MESAJ (v270) =====
   "ileride ne var", "ileride ışık var mı": önümüzdeki ışık, kamera, bildirim, mola yeri, benzinlik ve tesis, yakından uzağa.
   "kaçta çıktık", "kaç saattir yoldayız", "bugün günlerden ne".
   "komutana mesaj at" → "Ne yazayım?": sonra söylenen söz mesajın kendisidir (AS.metin); 3 saniyelik geri sayım yine sürer. */
const YR_ON = '(on(um|umuz|un|unuz)de|(biraz )?iler(i)?de|yol(um|umuz)?da|yolun (devaminda|ilerisinde))',
  YR_NE = new RegExp('^(peki |simdi )?(' + YR_ON + ' ne(ler)? var|ne(ler)? var ' + YR_ON + ')( (soyle|bakalim|acaba))?$'),
  YR_ISIK = /(^| )(trafik )?(isik(lar\w*)?|isig[ai]\w*)( |$)/,
  YR_CIKIS =
    /^(peki |biz |intikale? |intikalimiz |konvoy |yola )*((kacta|ne zaman|saat kac(ta)?) (yola )?(cikt\w*|cikmist\w*|hareket ett\w*|basladi\w*)|(kac saat|kac dakika|ne kadar( zaman)?|ne zaman)([td]ir)? (yoldayi\w*|yollardayi\w*|yol aliyor\w*))$|^(cikis|hareket) saati(miz)? (kac\w*|ne(ydi|dir)?)$/,
  YR_TARIH = /^(bugun )?(gunlerden ne|ayin kac\w*|tarih (ne|kac)|hangi gun\w*|ne gunu)$|^(bugunun )?tarih\w*( ne(dir)?)?$/;
// "komutana mesaj at", "Ahmet'e mesaj", "konvoya yaz": metni sonra sorulur
const YR_AT = '(?:at|gonder|yaz|yolla|ilet|cek|birak)(?:[ae]?[yl][iu]m|[iu]n|s[ae]n[ae]|[aeiu]r m[iu]s[iu]n\\w*)?',
  YR_MESAJ = new RegExp(
    '^(.+?)(?: bir)? mesaj(?: (' +
      YR_AT +
      '))?$|^((?:(?:tabur|boluk|takim|alay|tugay|birlik|arac|kol) )?komutan\\w*|konvoya|herkese|gruba) (?:bir sey(?:ler)? |yazi )?yaz(?:alim|ayim|sana|ar m[iu]s[iu]n\\w*)?$'
  ),
  // sorulan metin yerine söylenen vazgeçme: bütün sözleri bunlardandır ve içinde biri olumsuzdur
  YR_CAY = /(^| )(yok|hayir|neyse|bos ?ver\w*|vazgec\w*|iptal|istem(em|iyor\w*)|degil|kalsin|(yaz|gonder|at|yolla|ilet)m[ae]\w*)( |$)/,
  YR_CAY_SOZU =
    /^(yok|hayir|neyse|bos|ver\w*|bosver\w*|vazgec\w*|iptal|et\w*|istem(em|iyor\w*)|degil|kalsin|(yaz|gonder|at|yolla|ilet)m[ae]\w*|ya|aman|tamam|peki|artik|simdi|simdilik|sonra|daha|gerek|bir|hicbir|sey|mesaj\w*|ben|oyle|lutfen|olsun|sen|onu|bunu|hic)$/,
  YR_HEP = /^((butun|tum|diger|oteki) )?(konvoy|herkes|grub|grup|ekib|ekip|arac|hepsi|bizimkiler|arkadaslar|suruculer|soforler|personel)/;
function asYolSorusu(ham, s) {
  const m = YR_MESAJ.exec(s),
    kime = m && (m[1] || m[3]);
  if (
    kime &&
    /[ae]$/.test(kime) &&
    kime.split(' ').length < 6 &&
    !/(^| )diye( |$)/.test(kime) && // "konvoya hazır olun diye mesaj at"
    (!m[1] || m[2] || YR_HEP.test(kime) || /(^| )komutan\w*$| y?[ae]$/.test(kime)) && // fiilsiz: "komutana mesaj", "Ahmet'e mesaj"
    !AS_VAKIT_ICI.test(kime) &&
    !/(^| )(son|yeni|gelen|sesli|kac|hangi|ne|kim\w*|okunmamis|adina|yerine)( |$)/.test(s)
  )
    return YR_HEP.test(kime)
      ? { tip: 'mesaj', hedef: '', metin: '' }
      : {
          tip: 'kisiMesaj',
          hedef: (x => (/(^| )komutan\w*$/.test(kime) ? x : asEkSil(x)))(asOzgun(ham, s, 0, kime.length, true)),
          metin: ''
        };
  if (YR_NE.test(s)) return { tip: 'onumde' };
  if (
    YR_ISIK.test(s) &&
    !/kirmizi isik|kamera/.test(s) &&
    /(^| )(var m[iu]|kac|ne kadar|nerede)( |$)/.test(s) &&
    !/(^| )(farlar?|kapa\w*|ac|yak)( |$)/.test(s)
  )
    return { tip: 'onumde', isik: 1 };
  if (YR_CIKIS.test(s)) return { tip: 'cikisSoru' };
  return YR_TARIH.test(s) ? { tip: 'saat', gun: 1 } : null;
}
/* Kısa sorular: başka hiçbir kurala uymayan söz buraya gelir. "Kaç km", "çok mu kaldı", "geldik mi", "beşe yetişir miyiz", "burası neresi",
   "kaç yapıyorum", "ne zamandır duruyoruz", "herkes tamam mı", "sıradaki ilçe", "yollar nasıl"; "tamam", "sus": pencere sessizce kapanır */
const YR_DOLGU =
    '(peki|ee+|ya|yav|hisar|asistan|komutanim|abi|hocam|acaba|simdi|su an(da)?|biz|bizim|artik|bakalim|soyle\\w*|gosterir misin)',
  YR_BAS = new RegExp('^(' + YR_DOLGU + ' )+'),
  YR_SON = new RegExp('( ' + YR_DOLGU + ')+$'),
  YR_KALAN = [
    /^(kac (kilometre|km)|ne kadar( (kilometre|km|yol))?)( daha)?( (var|kal\w+|gid\w+))?$/,
    /^((var(isa|maya|mamiza)|hedefe|oraya|yolun sonuna) )?(daha )?(cok|az)( m[iu])?( yol\w*)?( (var|kaldi|kalmis))( m[iu])?$/,
    /^daha (var m[iu]|gidecek miyiz|gidiyor muyuz|gelmedik mi|varmadik mi)$/,
    /^(yaklas|gel|var|ulas)([dt]ik|medik|madik|iyor|mak uzere|mis)( say\w+)? (m[iu]|m[iu]y[iu]z)$/,
    /^((bu )?yol )?(bitti|bitmedi|biter|bitiyor|bitmez) m[iu]( (bu )?yol)?$/
  ],
  YR_YARI =
    /^((bu )?yol\w* )?(yarisi\w*|yari yol\w*|yarilad\w*|yuzde kac\w*|neresinde\w*|kacinci (kilometre|km)\w*)( (gel|gec|bit|kal|ol)[dt]\w*| m[iu]| m[iu]y[iu]z| var)*$/,
  YR_SURE = [
    /^(daha )?kac (saat|dakika|dk)( daha)?( (var|kal\w+|surer|suruyor|gid\w+))?$/,
    /^kac (saat|dakika)lik( bir)? yol\w*( (var|kaldi))?( m[iu])?$/,
    /^((bu )?yol )?(ne zaman|kacta) bit(er|ecek|iyor)( (bu )?yol)?$/,
    /^(saat )?(kaca( dogru)?|kaci|kac gibi) (var|ulas|gel|ol)\w+( orada\w*)?$/
  ],
  // "akşama", "beşe kadar", "saat beş buçuktan önce", "gece mi" + "varır mıyız"
  YR_VAR =
    /(^| )(((var|yetis|ulas)(ir|abilir|ebilir|iyor|mis olur)|orada olur|gelir) m[iu]y[iu]z|(var|yetis|ulas)(ir|iyor|acag|eceg)[iu]z|orada(yiz| oluruz))$/,
  YR_VAKIT =
    /^(saat|bu|bugun|yarin|en gec|(gece|gunduz|aksam|sabah|ogle|ikindi)\w*|yarisi\w*|bucu[kg]\w*|ceyre[kg]\w*|(bir|iki|uc|dor[td]|bes|alti|yedi|sekiz|dokuz|on|yirmi|otuz|kirk|elli)[a-z]{0,3}|\d{1,2}[a-z]{0,3}|y?[ae]|[dt][ae]n?|kadar|once|dogru|gibi|gec|erken|m[iu]|vaktinde|zamaninda)$/,
  YR_NERE =
    /^(bura(si|da|dan)?|bu (yol|koy|ilce|sehir|kasaba|yer|mevki|bolge)\w*|bu hangi|hangi (koy|mahalle|kasaba|mevki|bolge)\w*|nereye geldik|nere(ler)?de\w*|nere(si)?)( (neresi|nere|bura(si)?|ne|nedir|ad[iu]|ism?i|hangi|yol|ilce|il|sehir|koy))*$/,
  YR_GERI =
    /^((herkes|(diger )?arac\w*|konvoy|ekip|hepsi|hepimiz|arkadas\w*)( \w+)? (tamam|toplu|bir arada|yolda|arkada|arkamizda|pesimizde|geliyor|burada|yerinde|takipte)( mi\w*| mu\w*)|((en )?(arkada|sonda)\w*|en son|kuyruk\w*)( (arac|kim|hangisi|hangi|var|geliyor))+|kim (en )?(arkada|sonda))$/,
  YR_ARA =
    /^((arka|on)\w* arac\w*( ile)? )?(ara(miz|mizda)?|mesafe\w*|takip mesafe\w*|ne kadar (geride|ileride|uzakta))( (ne kadar|kac)( (metre|kilometre|km))?)?( (var|mesafe))?$/,
  YR_ILCE =
    /^(en yakin|yakindaki|siradaki|(bir )?sonraki|ilerideki|onumuzdeki|gelecek|yaklasan) (ilce|il|sehir|kasaba|koy|yerlesim)( merkez\w*)?( (ne(resi|dir|rede)?|hangi(si)?|ad[iu]|kac|ne kadar|var|uzakta|ileride|kilometre|km|m[iu]))*$/,
  YR_SUS =
    /^(tamam(dir)?|peki|anlad[iu]\w*|oldu|olur|sus|sessiz|ol|konusma|yeter\w*|bu|kadar|iyi|guzel|super|harika|aferin|bravo|cik|dur|ok|okey|gerek|yok|bir sey|hic|neyse|bos ver|bosver|vazgectim)$/;
// "sıradaki ilçe hangisi", "sonraki şehre ne kadar var" (770)
function asIlceSorusu(s) {
  const m = YR_ILCE.exec(s),
    yakin = m && /yakin/.test(m[1]);
  return !m
    ? null
    : !/koy|yerlesim/.test(m[3])
      ? Object.assign({ tip: 'ilce' }, /^il$|sehir/.test(m[3]) && { il: 1 }, yakin && { yakin: 1 })
      : yakin
        ? { tip: 'konvoyNerede' }
        : null;
}
function asKisaSoru(ham, s0) {
  const s = s0.replace(YR_BAS, '').replace(YR_SON, ''),
    W = s.split(' '),
    yol = /^(bu )?yol(lar|umuz)?( durumu)? (nasil|iyi|guzel|buzlu|islak|kaygan|karli|temiz|acik|tikali|kapan\w+)( m[iu])?$/.exec(s);
  if (yol) return /^(acik|tikali|kapan)/.test(yol[4]) ? { tip: 'yolSoru', no: 12 } : { tip: 'hava' };
  if (YR_KALAN.some(r => r.test(s))) return { tip: 'kalan' };
  if (YR_YARI.test(s)) return { tip: 'kalan', yari: 1 };
  if (YR_SURE.some(r => r.test(s))) return { tip: 'varis', hedef: '' };
  const v = YR_VAR.exec(s);
  if (
    v &&
    s
      .slice(0, v.index)
      .split(' ')
      .filter(Boolean)
      .every(w => YR_VAKIT.test(w))
  )
    return { tip: 'varis', hedef: '' };
  if (/^(karanlig|gece|aksam)\w* kal(ir|iyor|acak) m[iu]y[iu]z$|^(hava|gun\w*) (kacta|ne zaman) (karar|agar|aydinlan|bat|dog)\w*$/.test(s))
    return Object.assign({ tip: 'gunes' }, /kal/.test(s) && { varis: 1 });
  if (YR_NERE.test(s) && !/^(bu \w+|nere(si)?)$/.test(s)) return { tip: 'konvoyNerede' };
  if (/^kac(la)? (yap|bas)[iu]yor\w*$/.test(s)) return { tip: 'hiz' };
  if (/^((bura|yol)\w* )?(sinir|limit)\w* (kac|ne|ne kadar)( bura\w*)?$/.test(s)) return { tip: 'hizSinir' };
  if (/^(ne zaman|kac (dakika|saat)|ne kadar( zaman)?)[td]ir (dur|bekl|dinlen|molada|burada)\w*$/.test(s))
    return { tip: 'molaSoru', yer: false, kon: false };
  const son = /^(en )?(arka|on|son|bas)(daki|deki|taki)( arac\w*)? (kim\w*|hangi( arac)?|hangisi)$/.exec(s);
  if (son)
    return {
      tip: 'aracNerede',
      hedef: (son[1] ? 'en ' : '') + { arka: 'arkadaki', on: 'öndeki', son: 'sondaki', bas: 'baştaki' }[son[2]] + ' araç'
    };
  if (YR_GERI.test(s)) return { tip: 'geride' };
  if (YR_ARA.test(s)) return { tip: 'aracNerede', hedef: /^on/.test(s) ? 'öndeki araç' : 'arkadaki araç' };
  const i = asIlceSorusu(s);
  if (i) return i;
  if (/^(sesi|ses|sesini|biraz)( biraz| daha)? (kis|yukselt|ac|azalt|artir)\w*$/.test(s)) return { tip: 'olmaz', ne: 'ses' };
  if (/^devam( et\w*| edelim)?$/.test(s) && yolMola()) return { tip: 'molaBit', yola: true };
  return /^devam( et\w*| edelim)?$/.test(s) || W.every(w => YR_SUS.test(w)) ? { tip: 'kapan' } : null;
}
// "Sıradaki ilçe hangisi", "sonraki şehir": merkezinin yanından geçilecek ilk ilçe ya da il; "en yakın ilçe" kuş uçuşu en yakını
async function asIlceSoz(k) {
  const ne = k.il ? 'şehir' : 'ilçe',
    L = ilceListe().filter(x => x.il || !k.il),
    kendi = watchId != null || AR.w != null || YT.nav || !CS.izle,
    ll = kendi ? await asBenLL() : asKonvoyLL();
  if (!ll) return asKonumYok();
  const y = !k.yakin && yolum(),
    son = y ? y.C[y.C.length - 1] : 0,
    M = new Map();
  if (y && y.a < son)
    for (let m = y.a, adim = Math.max(1000, (son - y.a) / 400); m <= son; m += adim) {
      const p = syYer(y.G, y.C, m);
      for (const x of L) {
        if (Math.abs(x.la - p[0]) > 0.15 || Math.abs(x.lo - p[1]) > 0.2) continue;
        const d = hav(p, [x.la, x.lo]),
          e = M.get(x);
        if (!e || d < e.d) M.set(x, { d, m });
      }
    }
  const sirada = [...M].filter(([, e]) => e.d < (k.il ? 12000 : 6000) && e.m > y.a + 1500).sort((a, b) => a[1].m - b[1].m)[0],
    en = L.map(x => ({ x, d: hav(ll, [x.la, x.lo]) })).sort((a, b) => a.d - b.d)[0],
    ad_ = x => x.ad + (x.il ? '' : ', ' + ilAdi(x.pk));
  return asKonus(
    sirada
      ? 'Sıradaki ' + ne + ' ' + ad_(sirada[0]) + ', ' + asKm(sirada[1].m - y.a) + ' ileride.'
      : (y ? 'Kalan yolda ' + ne + ' merkezi yok. ' : '') + 'En yakın ' + ne + ' ' + ad_(en.x) + ', kuş uçuşu ' + asKm(en.d) + '.'
  );
}
async function asOnumde(k) {
  const y = yolum(),
    Y = isrYol(),
    kendi = watchId != null || AR.w != null || YT.nav || !CS.izle,
    ll = kendi ? await asBenLL() : asKonvoyLL();
  if (!ll) return asKonumYok();
  const L = [],
    ekle = (m, ad_, yer) => m > 30 && L.push({ m, ad: [ad_], yer }),
    kucuk = t => t.replace(/^\S+/, x => (/HGS/.test(x) ? x : x.toLocaleLowerCase('tr')));
  const isik = Y.on
    ? ISR.isik
        .map(x => x.d - Y.a)
        .filter(m => m > 30)
        .sort((a, b) => a - b)[0]
    : 0;
  if (k.isik)
    return asKonus(
      isik && isik < 50000
        ? asKm(isik) + ' ileride trafik ışığı var.'
        : y && Y.on
          ? 'Önünüzde bilinen trafik ışığı yok.'
          : 'Trafik ışıkları yol tarifi açıkken ve intikalde söylenebilir.'
    );
  if (isik && isik < 20000) ekle(isik, 'trafik ışığı');
  const T = new Set();
  for (const { tur, x, m } of isrOnde(ll, 25, 60000)) {
    const ne = tur === 'bild' ? 'b' + x.no : isrHizMi(x) ? 'hiz' : x.tur;
    if (T.has(ne) || (tur === 'kam' && x.tur === 2)) continue;
    T.add(ne);
    ekle(
      m,
      tur === 'bild'
        ? kucuk((ISR_BILD[x.no] || [])[3] || 'bildirim') + ' bildirimi'
        : (isrUcretMi(x) && x.ad ? yerAdKisa(x.ad) : kucuk(ISR_KAM[x.tur][1])) +
            (isrHizMi(x) && isrSinir(x) ? ', hız sınırı ' + isrSinir(x) : '')
    );
  }
  const mola = myYer();
  if (mola && mola.m > 0) ekle(mola.m, 'mola yeri ' + mola.ad.split(' · ')[0], 1);
  if (y) {
    const P = await yolYerleri(y, y.a, ['fuel', 'services', 'rest_area']).catch(() => []);
    for (const tesis of [0, 1]) {
      const p = P.find(q => (q.tur !== 'fuel') === !!tesis && q.d - y.a > 30),
        ham = p && poiAd(p).split(' · ')[0],
        ad_ = p && ham === (POI_TUR[p.tur] || [])[1] ? kucuk(ham) : ham;
      // konvoyun mola yeri iki kez okunmaz
      if (p && !(mola && hav(p.ll, mola.ll) < 150 && (tesis || auBenzer(ham, mola.ad)))) ekle(p.d - y.a, ad_, 1);
    }
  }
  L.sort((a, b) => a.m - b.m);
  // yan yana duran iki yer birlikte okunur: "22 kilometrede dinlenme tesisi ve Shell"
  const G = L.filter((x, i) => {
    const o = L[i - 1];
    return !(o && o.yer && x.yer && x.m - o.m < 500 && o.ad.push(x.ad[0]));
  });
  if (!L.length) return asKonus(y || Y.on ? 'Önünüzde bilinen ışık, kamera ya da tesis yok.' : 'Aktif bir intikal yok.');
  return asKonus(
    'Önünüzde ' +
      G.slice(0, 4)
        .map(x => asKm(x.m) + 'de ' + ykListe(x.ad))
        .join('; ') +
      ' var.'
  );
}
// "kaçta çıktık", "kaç saattir yoldayız"
function asCikisSoz() {
  if (YT.nav && YT.basT && watchId == null && !CS.izle)
    return 'Çıkış ' + saatSoz(YT.basT) + '. ' + ilkBuyuk(sureSoz(Date.now() - YT.basT)) + ' geçti.';
  const e = R.length > 1 && !gzGizli() && hareketK();
  if (!e) return PTS.length > 1 && R.length && !gzGizli() ? 'İntikal henüz başlamadı.' : 'Aktif bir intikal yok.';
  const z = intikalOzet(),
    bit = varisVar() || arsivMi();
  return (
    'Çıkış ' +
    saatSoz(e.ts) +
    (bit ? ', varış ' + saatSoz(z.bit) + '. Yolculuk ' + sureSoz(z.sure) + ' sürdü' : '. ' + ilkBuyuk(sureSoz(z.sure)) + ' geçti') +
    (z.mt > 60000 ? ', ' + sureSoz(z.mt) + ' mola' : '') +
    '.'
  );
}
const asTarihSoz = () =>
  'Bugün ' + new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }) + '.';
/* ---- İki adımlı mesaj ---- */
// Mesajın kendisi söylenmedi: sorulur, mikrofon yeniden açılır (780 asDevamPlanla)
function asMetinSor(tip, hedef, h) {
  AS.metin = { tip, hedef, t: Date.now() };
  AS.devTip = 'metin';
  return asKonus((h ? adDuzelt(h.ad) + ' kişisine ne' : 'Konvoya ne') + ' yazayım?', 0);
}
/* Bekleyen sorunun cevabı: mesaj komutu ({ tip, hedef, metin }), vazgeçildiyse { tip: 'vazgec' }; soru yoksa, geçtiyse (sesle yarım dakika,
   yazarak bir buçuk) ya da başka bir mesaj söylendiyse null */
function asMetinCevap(metin, sesli) {
  const m = AS.metin;
  AS.metin = null;
  if (!m || Date.now() - m.t > (sesli ? 30000 : 90000)) return null;
  const s = asSade(metin),
    k = asistanAnla(metin);
  if (
    /^(hayir|vazgec\w*|iptal( et\w*)?|bos ?ver\w*|gerek yok|istemiyorum|kapat|sus)( |$)/.test(s) ||
    (YR_CAY.test(s) && s.split(' ').every(w => YR_CAY_SOZU.test(w)))
  )
    return { tip: 'vazgec' };
  if (/^(mesaj|kisiMesaj)$/.test(k.tip) && (k.metin || k.durum)) return k;
  return { tip: m.tip, hedef: m.hedef, metin: ilkBuyuk(String(metin).trim()) };
}
/* Mesajın metni yalnız bir bilginin adıysa kendisi yazılır: "komutana mola yerini bildir", "hızımızı bildir", "sıradaki noktayı bildir". Bilgi yoksa '' */
function asMetinDoldur(metin) {
  const s = asSade(metin);
  if (/^mola yer(i|ini|imizi|imiz)$/.test(s)) return auMolaMetni(metin);
  if (/^(su anki )?hiz(i|imi|imizi|imiz)$/.test(s)) {
    const v = parseInt(($('nhV') || {}).textContent) || 0;
    return watchId != null || AR.w != null || YT.nav ? 'Hızımız saatte ' + v + ' km.' : '';
  }
  if (/^(siradaki|sonraki) nokta(yi|mizi)?$/.test(s)) {
    const n = asIntikalVar() && !asYolBitti() ? onNokta() : -1;
    return n < 0
      ? ''
      : 'Sıradaki nokta ' + kod(n) + ' ' + ad(n) + ', ' + kmYaz(asNoktayaKalan(n)) + ' kaldı, tahmini varış ' + saatSoz(eta(n)) + '.';
  }
  return metin;
}
