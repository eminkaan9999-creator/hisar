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
// Katlanmış ve tek boşluklu metin. Kesme işaretinden sonraki "ne" soru değil ektir: "Devlet Hastanesi'ne yol tarifi"
function asSade(s) {
  return asKatla(String(s || '').replace(/(['’])ne(?!\p{L})/giu, '$1na'))
    .replace(/\s+/g, ' ')
    .trim();
}
// "göster", "söyle", "oku": cevap asistandan istenir
const asGosterMi = s => /(^| )(soyle|goster|listele|oku)\w*( |$)/.test(s) && !/bildir|haber ver/.test(s);
/* Yolda bildirilenler: söz bir olayı anlatıyorsa { tip: 'bildir', etiket }, olmadığını ya da geçtiğini anlatıyorsa { tip: 'olmaz' }, hiçbiri
   değilse null. Konvoya mesaj (774 asHaberSozu) da buna sorar: "hasta var, komutana haber ver" düz mesaj değil sağlık bildirimidir */
function asOlaySozu(s) {
  const BT = [
      [AS_YOLDA[10], 'Kaza var'],
      [
        /(ariza|bozul|motor\w* stop|hararet (yap|bas)|lasti[kg]\w* patla|patlak|cekici\w* (lazim|gerek|cagir|gonder|iste)|(arac|araba|motor)\w* calism(adi|iyor)|yolda kald(i|ik)\b)/,
        'Araç arızası'
      ],
      [/(yol\w*( \w+){0,3} kapa(li|n(di|mis)|t(ti|mis|il))|kapali yol|kapanmis)/, 'Yol kapalı'],
      [/(saglik|ambulans|yarali|doktor|sihhiye|hasta(m|miz|yim|yiz|land\w*)?\b|tibbi)/, 'Sağlık desteği gerekli'],
      [
        /(polis|jandarma|trafik ekibi)\w*( \w+)? (kontrol|cevirme|uygulama)|cevirme var|(polis|jandarma)\w* (var|gordu|duruyor|bekliyor|cevir|durdur)/,
        'Jandarma/polis kontrolü'
      ],
      [/\b(radar|hiz kamera)\w*( \w+)? (var|gordu|bildir|haber)/, 'Radar var'],
      [AS_YOLDA[11], 'Yol çalışması'],
      [/(yogun|sikis\w*) trafik|trafik\w* (cok )?(yogun|sikis|var\b)/, 'Trafik yoğun']
    ],
    /* Olmayan ("yaralı yok", "yol kapalı değil", "ambulansa gerek yok") ve geçen ("arıza giderildi", "ambulans geldi") atılır, kalanında bir
       olay varsa o bildirilir: "kaza oldu, yaralı yok" kazadır. "kaza bildirme" hiçbirini bildirmez; "ambulans çağırır mısın" soru değil
       istektir */
    kalan = s
      .replace(
        /\w+( (lazim|gerek\w*|ihtiyac\w*|falan|filan|riski|ihtimali|durumu|haberi))? (yok|degil\w*|olmadi|olmamis|yapmadi\w*)(?= |$)|\w+ gerekm\w*|\w*(bozul|arizalan|kapan|patla|yasan)m(adi|amis|iyor)\w*/g,
        ' '
      )
      .replace(
        /(kaza|ariza|hasta|yarali|cevirme|kontrol|trafik|calisma|lasti[kg])\w* (\w+ )?(gideril|duzel|onar|temizlen|coz[iu]l|kaldiril|kalkt|kalkm[iu]s|acil[dm]|gect|gecm[iu]s|bitt|bitm[iu]s|iyiles|iyi( |$)|degist|tamir ed|yapild)\w*|(ambulans|cekici|doktor|sihhiye|saglik( \w+)?) (\w+ )?(geldi|geliyor|ulast|vard[iu]|yolda)\w*/g,
        ' '
      ),
    bildirme = /(^| )(bildir|haber ver|rapor et|ilet|gonder|cagir)(m[ae](y[iu]n\w*|y[ae][lcy]\w*|sin\w*|den)?|m[iu]yor\w*)( |$)/.test(s),
    istek = s.replace(/(\w+[aeiu]r) m[iu]s[iu]n\w*/g, '$1');
  if (
    (/\sm[iu](y[iu]\w*|s[iu]n\w*|d[iu]r)?(\s|$)/.test(istek) && !/(bildir|haber ver|rapor)/.test(s)) ||
    /(hastane|en yakin|nerede)/.test(s)
  )
    return null;
  if (
    !bildirme &&
    !asGosterMi(s) &&
    /(bildir|haber ver|rapor|ihbar|ilet|var(mis)?\b|ol(du|mus)|lazim|gerek|yasandi|acil|kapal|kapan|kapat|yogun|sikis|arizalan|arizali|bozul|patla|stop|calism[ai](di|yor)|kaldi|yap(ti|mis|il|iyor)|karis(ti|mis)|gecirdi|gordu|duruyor|bekliyor|cevir|durdur|cagir|gonder|iste|yaraliyi|hasta(yi|land)|komutan)/.test(
      kalan
    )
  ) {
    const b = BT.find(x => x[0].test(kalan));
    if (b) return { tip: 'bildir', etiket: b[1] };
  }
  return (bildirme || kalan !== s) && BT.some(x => x[0].test(s)) ? { tip: 'olmaz', ne: 'bildir' } : null;
}
function asistanAnla(ham) {
  const n = asKatla(ham),
    s = asSade(ham);
  if (!s) return { tip: 'bos' };
  if (
    /^(ne haber|naber|nbr|nasilsin|nasil gidiyor|merhaba|selam|selamun aleykum|gunaydin|iyi aksamlar|iyi geceler|tesekkur|sag ol|eyvallah|kimsin|sen kimsin|adin ne|saka yap|fikra|canim sikildi|sohbet edelim|konusalim)/.test(
      s
    )
  )
    return { tip: 'sohbet' };
  {
    // özelliğin adı ("planları aç", 772) önce: "gece görüşünü aç" havayı, "hız ihlallerini göster" hızı okuyordu
    // durak ve mola yeri (776) ondan da önce: "durağı çıkar" güzergah düzenleyicisini açıyordu
    const v2 = asUgraSozu(ham, s) || asOzellik(ham, s, 0) || asYolSozu(ham, s) || asCekirdek(ham, s) || asAnla2(ham, s);
    if (v2) return v2;
  }
  const metinAl = i =>
    String(ham)
      .slice(i)
      .replace(/^[\s:,.-]+/, '')
      .trim();
  let m =
    /(konvoya|gruba|ekibe|herkese|araclara|arkadaslara|suruculere|soforlere|personele)\s+(?:(?:sunu|bunu|bir|hemen|lutfen)\s+)*(mesaj\w*\s*(gonder\w*|at\w*|yaz\w*|ilet\w*)?|yaz\w*|ilet\w*|de\s+ki|soyle\w*|duyur\w*)\s*:?/.exec(
      n
    ) || /(^|\s)mesaj\w*\s*(gonder\w*|at\w*|yaz\w*|ilet\w*)?\s*:?/.exec(n);
  if (m) {
    if (/mesaj\w* (gonder|at|yaz|ilet|yolla)(m[ae]|m[iu]yor)\w*$/.test(s)) return { tip: 'olmaz', ne: 'mesaj' };
    // "mesaj gitti mi", "mesajım okundu mu": sorudur; v258'de "gitti mi" konvoya mesaj diye gidiyordu
    if (/(^| )mesaj\w* (gitti|ulasti|vardi|okundu|iletildi|geldi|gidiyor)\w* m[iu]/.test(s)) return { tip: 'bilinmiyor' };
    // "mesajlara bak", "mesajı sil", "mesajım var": yazılacak söz değildir, Mesajlar açılır (v269; "sil" konvoya mesaj diye gidiyordu)
    if (
      !m[2] &&
      !/(konvoya|gruba|ekibe|herkese|araclara|arkadaslara|suruculere|soforlere|personele) /.test(s) &&
      (/(^| )mesajlar|^mesaj (var|yok|gelmis)$/.test(s) ||
        (/(^| )mesaj(i|im\w*|a|da|dan)( |$)/.test(s) && metinAl(m.index + m[0].length).split(/\s+/).length < 3))
    )
      return { tip: 'ozellik', L: ['anMesaj'], ne: 'ac' };
    let x = metinAl(m.index + m[0].length);
    if (!x) {
      const on = String(ham).slice(0, m.index).trim(),
        o = asSade(on);
      if (o && asVakit(o) === o.length) return { tip: 'sonraya', haber: 1 }; // "varınca mesaj at"
      // "yola çıktık mesaj at": yazılacak sözdür; "komutana bir mesaj yaz", "Ahmet'e bir mesaj at"ta söz yoktur
      const L = on
        .split(/\s+/)
        .filter(
          w =>
            !/['’](y|n)?[ae]$/.test(w) &&
            !AS_DUR.test(asSade(w)) &&
            !/^(konvoy|gru[pb]|eki[pb]|herkes|araclar|arkadaslar|suruculer|soforler|personel|komutan)/.test(asSade(w))
        );
      if (L.length >= 2) x = on;
    }
    return { tip: 'mesaj', metin: x };
  }
  const goster = asGosterMi(s),
    olay = asOlaySozu(s);
  if (olay) return olay;
  // "ileride radar var mı", "kaza var mı", "yol kapalı mı": yolda bildirilenlerden söylenir (v259: havayı okuyordu)
  if (
    !/(bildir|haber ver|rapor|ilet)/.test(s) &&
    (asSoruMu(s) ||
      goster ||
      /^(ileride(ki)? |yakin(da)?(ki)? )?(radar|((hiz|kirmizi isik) )?kamera|hiz koridoru?|gise|hgs)(lar|ler)?i?$/.test(s))
  ) {
    const no = asYoldaNe(s);
    if (no) return { tip: 'yolSoru', no };
  }
  // konaklama (252): "burada konaklayacağız", "geceyi burada geçireceğiz, sabah altıda çıkacağız"; sürerken yalnız kalkış saati de söylenir
  const sorulan = asSoruMu(s),
    kalk = sorulan ? 0 : asKalkis(s, Date.now()),
    bitis = /(mola|konakla)\w*\s*(bitti|bitir|sona|tamam|bit\b|son\b)/.test(s),
    // "yola devam ediyoruz", "hareket ettik": iş şimdi yapılmıştır
    devam = /(yola|harekete|intikale)\s*devam|devam ediyoruz|hareket (ediyoruz|ettik)|yola (cikiyoruz|ciktik)|moladan cik/.test(s);
  const yatacak = AS_YATACAK.test(s),
    kalinan = !bitis && !sorulan && !yatacak && !AS_KONAK.test(s) ? asKalinan(ham, s) : ''; // "gece Ilıca'da kalacağız"
  if (!bitis && !sorulan && !yatacak && (kalinan || AS_KONAK.test(s))) {
    // "konaklayacağımız yeri söyle": planlanan gece sorulur
    if (goster && !kalk) return { tip: 'molaSoru', yer: true, kon: true };
    /* "burada konaklamıyoruz", "gece burada kalmayacağız", "konaklamayı kaldır": konaklama başlamaz, varsa planı kalkar. Başka işin olumsuzu
       ("acele etmeyin", "altıdan önce çıkmayacağız") sayılmaz; iptalin olumsuzu ("konaklamayı iptal etmeyin", "planı silme") hiçbir şeyi
       değiştirmez. "gece burada konakladık, yola devam ediyoruz" konaklamayı bitirir */
    const burada =
        /(^| )(burada(y[iu][zm])?|surada|sabaha kadar)(?! degil)( |$)|konaklama yer\w*(deyiz|dayiz| vardik| geldik| ulastik)( |$)/.test(s),
      yer = kalinan || asIsYeri(ham, s, AS_KONAK, 1),
      EK = '(m[ae](y[aei][cln]\\w*|yiz|d[iu]\\w*|d[ae]n(?! sonra)|z\\w*|sin\\w*)|m[iu]yor\\w*)( |$)',
      koru = new RegExp(
        'konaklama\\w* (\\w+ ){0,3}(iptal (et|ed[ie]l|ol)|sil(in)?|kaldir(il)?|cikar|unut|degistir|boz|planla|belirle|sec|ekle|yaz|ver|baslat)(m[ae]( |$)|' +
          EK +
          ')|vazgec' +
          EK
      ).test(s),
      olumsuz =
        new RegExp('(konakla|gecele)' + EK).test(s) ||
        /konaklama\w* ((plan|yer|mola)\w* )?(yok|istem|yapm)|konaklama\w* (\w+ ){0,3}(iptal|sil|kaldir|cikar)|vazgec/.test(s) ||
        (!/(konakla|gecele)(?!m)/.test(s) && new RegExp('(gecir|sabahla|yat|kal|dur|uyu)' + EK).test(s)),
      gece = asGeceSay(s) > 1 ? asGeceSay(s) : undefined;
    if (koru) return { tip: 'olmaz', ne: 'koru' };
    if (!olumsuz && (kalk || !devam || !/(konakladik|geceledik|gecirdik|konaklama\w* yaptik)/.test(s))) {
      // "yarın Ilgaz'da konaklayacağız", "Ilgaz'a varınca konaklayacağız", "konaklama planla": daha konaklanmıyor, gece planlanır (780
      // asKonakPlan)
      const planla =
          /(^| )(planla|belirle|sec|ayarla|isaretle|degistir)\w*( |$)|konaklama yer|(^| )(orada|sirada\w*|sonraki|varip|ulasip)( |$)/.test(
            s
          ),
        // "konaklıyoruz", "konaklamalı mola ver": konaklama şimdidir (gelecek zaman gibi beklenmez)
        simdi =
          /(konakl|gecel|kal|yat|uyu)[iu]yor|konaklama(ya|li|yi)? (mola\w* )?(ver|baslat|basla|gec|yaz)(in|iz|tik|dik|iyoruz)?( |$)/.test(
            s
          );
      if (!burada && (planla || asSonraMi(s, kalinan ? AS_KALIN : AS_KONAK))) return { tip: 'sonraya', kon: 1, kalk, yer, gece };
      return { tip: 'konakla', kalk, yer, burada, gece, simdi };
    }
    if (olumsuz && !devam) return { tip: 'olmaz', ne: 'konak', yer, burada };
  }
  // söylenen saat şimdiyse ("saat yedide yola çıkıyoruz") yola devam edilmiştir
  if (kalk && kalk - Date.now() < 22.5 * 3600e3 && /kalkis|cikis|cikaca|cikari|cikiyor|hareket ed|devam ed/.test(s))
    return { tip: 'kalkis', kalk };
  /* Mola ve kalkış: yalnız açık ve şimdiki söz iş yapar. "mola bitti mi" (soru, asCekirdek), "molayı bitirme" (olumsuz), "on dakika sonra
     hareket ediyoruz", "Ilgaz'ı geçtikten sonra mola verelim" (sonraya) saatleri yazmaz (v259) */
  const YOLA = /(yola|harekete|intikale)\s*devam|devam et|devam ed|hareket et|hareket ed|yola cik|moladan cik/,
    MOLA = /^mola$|mola\w*\s*(ver|basla|yap)\w*|molaya gec\w*/;
  if (!sorulan && (bitis || YOLA.test(s) || MOLA.test(s))) {
    const ver = !bitis && MOLA.test(s) && !(devam && /mola\w*\s*(ver|yap)[dt]i/.test(s));
    if (
      asOlumsuzMu(s, bitis ? /(mola|konakla)/ : ver ? /mola/ : YOLA) ||
      /mola\w* (\w+ )?(yok|iptal|istemi\w*|gerekm\w*|(gerek|luzum) (yok|kalmadi)|vazgec\w*)( |$)/.test(s)
    )
      return { tip: 'olmaz', ne: 'mola' };
    if (asSonraMi(s, bitis ? /bitti|bitir|sona|tamam|bit\b|son\b/ : ver ? /mola/ : YOLA))
      return { tip: 'sonraya', mola: ver, sonra: ver ? auSonra(ham, s) : null };
    const ileri = !bitis && !ver && asIleriMi(s, YOLA);
    if (ileri) return { tip: 'sonraya', mola: false, gecti: ileri > 1 || undefined };
    if (bitis || devam) return { tip: 'molaBit', yola: !bitis };
    // ug: molanın verileceği yer (776): araç daha orada değilse konvoya mola yeri olarak bildirilir; "ilk benzinlikte" yerin adı değildir
    if (ver) {
      const simdi = /mola\w*( \w+)? (ver|yap)(il)?(iyor|[dt][iu]|mis)\w*|mola\w* (bas|gec)la?(iyor|[dt][iu]|tt?i|tiyor|mis)\w*/.test(s),
        ug = simdi ? null : auMolaUg(ham, s);
      return {
        tip: 'molaVer',
        yer: ug ? ug.yer || '' : asIsYeri(ham, s, MOLA),
        ug,
        tur: !simdi && !/(^| )(bura|sura)/.test(s) ? auMolaTuru(s) : null,
        emir: /(^| )(ver|yap|baslat|basla)(in|iniz)?$/.test(s) ? 1 : undefined
      };
    }
  }
  if (/(hastane|acil servis|saglik ocagi|devlet hastanesi)/.test(s)) return { tip: 'yer', kat: 'Hastane' };
  if (/(benzin|akaryakit|yakit|mazot|motorin|dizel|petrol|istasyon|pompa)/.test(s)) return { tip: 'yer', kat: 'Benzinlik' };
  if (/eczane/.test(s)) return { tip: 'yer', kat: 'Eczane' };
  // aramadaki öbür türler de sorulur (v259): "en yakın karakol nerede", "yakında lokanta var mı"; güzergahtaki noktanın adı değilse
  if (
    /(^| )(en yakin\w*|yakin(da\w*|lar\w*)?|civar\w*|etraf\w*|nerede|nerde|var mi|bul|ara|lazim|ariyoru[zm])( |$)/.test(s) &&
    !/nokta|ykn|gec(ti|il)|mesaj|yol tarif/.test(s)
  ) {
    const y = [
      [/(^| )(karakol|jandarma|emniyet mudurlu|polis (merkez|karakol|nokta))\w*/, 'Polis'],
      [/(^| )(lokanta|restoran|restorant|yemek y(e|iy))\w*/, 'Restoran'],
      [/(^| )(otel|pansiyon)\w*|\b(konaklayacak|kalacak|yatacak)( bir| uygun)* yer/, 'Otel'],
      [/(^| )(dinlenme (tesis|yer)|mola yer|tesis|tuvalet|lavabo|wc)\w*/, 'Dinlenme'],
      [/(^| )(market|bakkal)\w*/, 'Market'],
      [/(^| )(cami|mescit)\w*/, 'Cami']
    ].find(x => x[0].test(s));
    if (y) return { tip: 'yer', kat: y[1] };
  }
  /* "hava durumu nasıl" / "yol durumu ne" konvoy sorusu değildir (aşağıda hava) */
  if (
    !/\bhava\b|yol durumu/.test(s) &&
    /(konvoy\w*|araclar\w*|araclarin)\s*(durum\w*|nerede|ne durumda|nasil)|durum\w* (ne|nasil)|kim nerede|konvoy durumu/.test(s)
  )
    return { tip: 'konvoy' };
  if (
    /(ne zaman|saat kac\w*|kacta|ne vakit)\s*.*(var\w*|ulas\w*|gel\w*)|(varis|ulasis)\w*\s*(saat\w*|ne zaman|kac(?! (km|kilometre)))|tahmini varis|ne zaman varir/.test(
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
    /(ne kadar|kac (km|kilometre)|kalan|mesafe)\s*.*(kal\w*|yol\w*|var\b|mesafe)|kalan yol|ne kadar yol|daha ne kadar|kac km kaldi|(varis|hedef)\w* (ne kadar|kac (km|kilometre))$/.test(
      s
    )
  )
    return { tip: 'kalan' };
  if (/(hiz\w*|kacla|kac ile|ne kadar hizli|sur\w* kac)/.test(s) && !/hizli konvoy/.test(s)) return { tip: 'hiz' };
  // "sis" ayrı sözcüktür: "asistan yardım et" havayı okuyordu (v259)
  if (/(\bhava|yagmur|yagis|kar\b|kar yag|\bsis(li|te|den|in|i|e)?\b|gorus|buzlan|yol durumu|sicaklik|derece|soguk)/.test(s))
    return { tip: 'hava' };
  if (/(yardim|ne yapabilir|neler (soy|yap)|nasil kullan|komut(lar\w*|u)?( |$))/.test(s)) return { tip: 'yardim' };
  return asOzellik(ham, s, 1) || asKisaSoru(ham, s) || { tip: 'bilinmiyor' };
}
/* Asistan penceresindeki örnek sözler: o an işe yarayanlar (yolda, yol tarifinde, izlerken, boşta). Dokununca çalışır; "…" ile bitenler yazma
   alanını doldurur */
const AS_IPUCU = {
  yolda: [
    'Nereden döneceğim',
    'Ne zaman varırız',
    'İleride radar var mı',
    'En yakın benzinlik',
    'Komutana durumu bildir',
    'Mola ver',
    'Kim geride kaldı',
    'Son mesajları oku',
    'Kaza bildir'
  ],
  tarif: [
    'Nereden döneceğim',
    'Ne zaman varırım',
    'İleride radar var mı',
    'En yakın benzinlik',
    'Komutana durumu bildir',
    'Konumumu gönder',
    'Son mesajları oku',
    'Yol tarifini bitir'
  ],
  izler: ['Konvoy nerede', 'Ne zaman varırlar', 'Kim geride kaldı', 'Özet ver', 'Son mesajları oku', 'Bilgi notunu oku', 'Raporu aç'],
  bosta: [
    'Özet ver',
    'Hava nasıl',
    'Son mesajları oku',
    'En yakın benzinlik',
    'Planları aç',
    'Bilgi notunu oku',
    'Raporu aç',
    '10 dakika sonra hatırlat …'
  ]
};
function asCipYaz() {
  const L = AS_IPUCU[watchId != null || AR.w != null ? 'yolda' : YT.nav ? 'tarif' : CS.izle ? 'izler' : 'bosta'];
  if (AS.ipucu === L) return;
  AS.ipucu = L;
  $('asCipler').innerHTML = L.map(
    (x, i) => '<button type="button" class="cip" data-is="ornek" data-no="' + i + '">' + esc(x) + '</button>'
  ).join('');
}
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
const AS_SIRA = ['birinci', 'ikinci', 'ucuncu', 'dorduncu', 'besinci', 'altinci', 'yedinci', 'sekizinci', 'dokuzuncu', 'onuncu'];
/* İşin yapılacağı zaman, sözün başındaki (asSade metni): başka bir işe bağlı ("Ilgaz'a varınca", "mola verdiğimizde", "yola çıkmadan önce",
   "gecikirsek"), süreyle ("on dakika sonra", "yarım saate"), günüyle ("yarın akşam", "gelecek hafta"), saatiyle ("sekiz buçukta", "18.30'da").
   "bir de", "onda" saat, "Tunca", "Bursa" zaman değildir */
const AS_RAKAM = '(?:' + Object.keys(AS_SAYI).join('|') + ')',
  AS_GUN_ADI = '(?:pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)',
  AS_SAAT_SOZU =
    '(?:saat )?(?:\\d{1,2}(?:[: ]\\d{2})?|(?:(?:on|yirmi) )?' +
    AS_RAKAM +
    '(?: (?:on|yirmi|otuz|kirk|elli)(?: ' +
    AS_RAKAM +
    ')?)?)(?: bucuk)?(?: ?(?:da|de|ta|te)| (?:gibi|civari\\w*|sulari\\w*))',
  // "varınca", "hava açılırsa"; "hazırsak", "izin verirseniz" zaman değildir
  AS_VAKIT_KOSUL =
    '(?:\\w+ ){0,3}?(?:(?!boyunca)\\w{2,}[iu]nc[ae]|\\w+[dt][iu]g[iu][mn]?(?:[iu]z)?n?d[ae]|(?!bekle|gecik|kaybet|durma|oyalan)\\w{2,}m[ae]d[ae]n(?: once)?|\\w{2,}r \\w{2,}m[ae]z|\\w{3,}[ry]ken|\\w+[dt][iu]g[iu][mn](?:[iu]z)? (?:zaman|an|anda|gun|saatte)|\\w{2,}[dt][ae]n sonra|(?!(?:hazir|musait|ister|uygun|mumkun)s|verirsen)(?:\\w{2,}[aeiou]r|\\w{2,}m[ae]z|var|yok|degil|\\w+[dt][iu]y|\\w+[ae]c[ae]k)s[ae](?:[kmn]|n[iu]z|l[ae]r)?)',
  AS_VAKIT_SURE =
    '(?:\\d+|yarim|ceyrek|birkac|bir ?kac|(?:(?:on|yirmi|otuz|kirk|elli) )?' +
    AS_RAKAM +
    ')(?: bucuk)? (?:dakika|dk|saniye|saat|gun|hafta|ay)(?:y?[ae]|(?:y?[ae])? (?:sonra|icinde|kadar))',
  AS_VAKIT_GELECEK = '(?:onumuzdeki|gelecek|obur|ertesi|diger) (?:gun|hafta|ay|sabah|aksam|gece|ogle|' + AS_GUN_ADI + ')\\w*',
  AS_VAKIT_SAAT = '(?!bir ?d[ae] |bir ?d[ae]$|on ?d[ae] |on ?d[ae]$)' + AS_SAAT_SOZU,
  AS_VAKIT =
    '(?:' +
    [
      AS_VAKIT_KOSUL,
      AS_VAKIT_SURE,
      '(?:her )?(?:\\w+ )?(?:dakika|saat|gun|kilometre|km)(?:d[ae]|t[ae]) bir|her (?:\\w+ ){1,2}(?:basi|basinda)',
      AS_VAKIT_GELECEK,
      '(?:bu |yarin )?(?:aksam\\w*|sabah(?:a|leyin)?|ogle\\w*(?: sonra)?|ikindi\\w*|gece(?:ye|leyin)?)(?: (?:dogru|ustu|vakti|erken(?:den)?))?|yarin|haftaya|hafta sonu\\w*|birazdan|(?:az|biraz|daha) sonra|sonra|ileride',
      // "Pazar'a", "Perşembe'ye" ilçedir
      AS_GUN_ADI + '(?:y[ae]|s?[iu])?(?! (?:y|n)?[ae](?: |$))(?: gunu?)?',
      AS_VAKIT_SAAT
    ].join('|') +
    ')',
  AS_VAKIT_BAS = new RegExp('^(?:' + AS_VAKIT + '(?: |$))+'),
  AS_VAKIT_ICI = new RegExp('(?:^| )' + AS_VAKIT + '(?= |$)');
// Sözün başındaki zamanın uzunluğu (harf); zamanla başlamıyorsa 0
const asVakit = s => (AS_VAKIT_BAS.exec(s) || [''])[0].length;
const AS_KONAK =
    /konakl(a|iyor)|gecele(y|m)|gece\w* burada|aksam\w* burada (kal(m|ac|iyor)|yat)|burada (bu )?(gece\w*|sabahla\w*|yatac\w*|yatiyor\w*|uyuyac\w*)|sabaha kadar bura/,
  // "Ilgaz'da kalacağız", "geceyi Ilgaz'da geçiriyoruz": konaklama yalnız konvoyun kendisi içindir ("bir araç Ilgaz'da kalacak" değildir)
  AS_KALIN =
    /\b((kal|gecir|yat|uyu|sabahla)(y|m[ae]y)?((aca|ece)[gk]i[mz]|[ae]l[iu]m)|(kal|gecir|yat|uyu|sabahl)m?[iu]yoru[mz]|(kal|yat)i?caz|(kal|yat|uyu|gecir)m[ae](k|m[iu]z) (ist|gerek|lazim|zorunda)\w*)\b/,
  // "kalacak yer yok", "konaklayacak yer bul": yer aranıyordur
  AS_YATACAK = /\b(konaklayacak|kalacak|yatacak|geceleyecek)( bir| uygun)* (yer|otel|tesis|misafirhane|pansiyon)/;
// "iki gece", "3 gece": kaç gece (2-7; söylenmediyse 1)
function asGeceSay(s) {
  const m = /(\S+ )?\b(\w+) gece(yi|lik|ligine)?( |$)/.exec(s),
    n = m && m[1] !== 'ykn ' ? +m[2] || AS_SAYI[m[2]] : 0;
  return n > 1 && n < 8 ? n : 1;
}
/* Sözdeki kalkış saati (ms; yoksa 0): "sabah altıda", "yarın sekiz buçukta", "kalkış 06:30", "akşam dokuzda". s: asSade metni. Süre ("iki
   saat sonra", "on dakika") ve olmuş işin saati ("saat 3'te mola verdik") kalkış saati değildir. Konaklama sözünde saat ancak kalkışın yanında
   ("yedide çıkacağız", "kalkış yedi") ya da "sabah" ile söylendiyse kalkıştır: "akşam sekizde Ilgaz'da konaklayacağız" kalkışı 20.00
   yazıyordu; "sabah altıda çıkıp akşam Ilgaz'da konaklayacağız" oradan kalkış değildir (v260). "Akşam", "gece" ve "öğleden sonra" yalnız
   önünde durduğu saati değiştirir ("bu akşam buradayız, sabah altıda çıkacağız"). "İki gece" günü ileri atar */
function asKalkis(s, an) {
  const kon = Math.min(...[AS_KONAK, AS_KALIN].map(r => s.search(r)).map(i => (i < 0 ? Infinity : i))),
    burada = /(^| )(burada|surada)/.test(s);
  if (
    (kon === Infinity && !/(^| )(sabah|sabahleyin|aksam|gece|ogle\w*|yarin|saat|kalkis\w*)( |$)/.test(s)) ||
    /(^| )(kala|ceyrek)( |$)/.test(s)
  )
    return 0;
  const K = s.split(' '),
    soy = w => w.replace(/(da|de|ta|te|ya|ye)$/, ''),
    // söz saatle biterse ("kalkış saat on") sonraki kelime yoktur: v259-v268'de burada hata veriyor, asistan hiç cevap vermiyordu
    sayi = w => (!w ? undefined : /^\d+$/.test(w) ? +w : AS_SAYI[w] != null ? AS_SAYI[w] : AS_SAYI[soy(w)]),
    A = []; // sözdeki saatler { sa, dk, gun, p: kalkışa yakınlığı }
  for (let i = 0; i < K.length; i++) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(K[i]);
    let x = m ? +m[1] : sayi(K[i]),
      n = i + 1,
      d = m ? +m[2] : 0;
    if (x == null || x > 23) continue;
    if (!m && x >= 10 && x % 10 === 0 && sayi(K[n]) < 10 && !/^\d/.test(K[n])) x += sayi(K[n++]); // "on bir", "yirmi iki"
    if (/^bucuk/.test(K[n] || '')) d = K[n++] ? 30 : 0;
    else if (!m && /^[0-5]\d$/.test(K[n] || '')) d = +K[n++];
    else if (!m && sayi(K[n] || '') >= 10 && sayi(K[n]) < 60 && !/^\d/.test(K[n])) {
      d = sayi(K[n++]);
      if (d % 10 === 0 && sayi(K[n] || '') < 10 && !/^\d/.test(K[n])) d += sayi(K[n++]);
    }
    const son = K[n] || '';
    if (
      /^gece/.test(son) ||
      /^(dakika|dk|kilometre|km|metre|arac\w*|kisi\w*|gun\w*)$/.test(son) ||
      (son === 'saat' && /^(sonra|icinde|var|mola|dinlen|durdu|bekle)/.test(K[n + 1] || '')) ||
      /^((de|da|te|ta) )?((burada|buraya|mola) )?(verdi|yapti|durdu|konakladi|geceledi|geldi|vardi|ulasti|girdi|yatti)/.test(
        K.slice(n).join(' ')
      )
    )
      continue;
    const on = K.slice(0, i).join(' '),
      kalan = K.slice(n).join(' '),
      yola =
        /^(?:(?!konak|gece|kal[aidm]|yat|uyu|sabah|var|ulas|gel|gir|mola|yemek|kahvalt)\S+ ){0,4}?(cik|hareket|devam|ayril|yola|kalk)/.exec(
          kalan
        ),
      once = on.length < kon && kon < Infinity && !burada && !/uzere|sekilde/.test(kalan);
    A.push({
      sa: x,
      dk: d,
      gun: (/(^| )(aksam\w*|gece|ogle|oglen|ogleyin|ogleden sonra|ikindi\w*)( ustu| dogru| vakti)?( saat)?$/.exec(on) || [])[2] || '',
      p: once
        ? 0
        : /(^| )(kalkis|cikis|hareket)\w*( saat\w*)?( yarin| sabah| aksam| saat| da| de)*$/.test(on)
          ? 4
          : yola
            ? yola[1] === 'kalk'
              ? 2 // "altıda kalkıp yedide çıkacağız"
              : 3
            : /(^| )(sabah|sabahleyin)( saat)?$/.test(on) || kon === Infinity
              ? 1
              : 0
    });
    i = n - 1;
  }
  const en = Math.max(0, ...A.map(x => Math.min(x.p, 3))),
    sec = en ? A.filter(x => Math.min(x.p, 3) === en).pop() : null;
  if (!sec || sec.dk > 59) return 0;
  const { dk, gun } = sec,
    gece = asGeceSay(s);
  let sa = sec.sa;
  if (sa < 12 && gun && (gun === 'gece' ? sa > 7 : !/^ogle(n|yin)?$/.test(gun) || sa < 7)) sa += 12;
  const d = new Date(an);
  d.setHours(sa, dk, 0, 0);
  if (/(^| )yarin( |$)/.test(s) && new Date(an).getHours() > 3) d.setDate(d.getDate() + 1);
  while (d.getTime() < an + (/kalkis|cikis|saat|sabah|aksam|ogle|yarin/.test(s) ? 60000 : 3 * 3600e3)) d.setDate(d.getDate() + 1);
  if (gece > 1) d.setDate(d.getDate() + gece - 1);
  return d.getTime();
}
/* Hatırlatma sözünü çözer: { tip, dk, abs, metin }. Süre: "1 saat 30 dakika sonra", "yarım saat", "iki buçuk saat"; saat: "saat 3'te",
   "15.30'da", "yarın sabah sekizde". Günün yarısı söylenmemişse en yakın gelecek saattir (öğle vakti "saat 3'te" = 15.00); gece yarısından
   06.00'ya yalnız gece sorulursa. Kalan sözler, söylendiği gibi, hatırlatmanın metnidir (v258'de "1 saat 30 dakika" 30 dakika oluyor,
   "yarın saat 9'da" on saat önceye kuruluyordu) */
function asHatirla(ham, an) {
  ham = String(ham);
  const T = [...ham.matchAll(/[\p{L}\p{N}:]+/gu)].map(x => ({ i: x.index, o: x[0], s: asSade(x[0]), k: 0 })),
    say = w => (/^\d+$/.test(w) ? +w : AS_SAYI[w] != null ? AS_SAYI[w] : null),
    yalin = w => w.replace(/(da|de|ta|te)$/, ''),
    al = (i, n) => {
      for (let j = i; j < i + n && T[j]; j++) T[j].k = 1;
    };
  let dk = null,
    aday = null,
    yarin = 0,
    gs = 0 /* kaç gün sonra */,
    haf = -1 /* haftanın günü */,
    gun = '';
  for (let i = 0; i < T.length; i++) {
    const w = T[i].s,
      n = (T[i + 1] || {}).s || '';
    if (T[i].k) continue;
    if (/^hatirlat/.test(w) || /^(bana|lutfen|m[iu]s[iu]n\w*|diye)$/.test(w)) al(i, 1);
    else if (w === 'yarin' || w === 'bugun') {
      yarin = w === 'yarin' ? 1 : 0;
      al(i, 1);
    } else if (
      /^(pazar|pazartesi|sali|carsamba|persembe|cuma|cumartesi)$/.test(w) &&
      (n === 'gunu' || /^(saat|sabah|aksam|ogle\w*|gece|\d+)$/.test(n))
    ) {
      haf = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi'].indexOf(w);
      al(i, n === 'gunu' ? 2 : 1);
    } else if (w === 'ogleden' && n === 'sonra') {
      gun = 'ogle';
      al(i, 2);
    } else if (/^(sabah|sabahleyin|aksam|aksamleyin|gece|oglen|ogle|ogleyin)$/.test(w) && !/^(yemeg|namaz|mola)/.test(n)) {
      gun = w.slice(0, 4);
      al(i, 1);
    } else if (/^(yarim|ceyrek)$/.test(w) && n === 'saat') {
      dk = (dk || 0) + (w === 'yarim' ? 30 : 15);
      al(i, (T[i + 2] || {}).s === 'sonra' ? 3 : 2);
    }
  }
  for (let i = 0; i < T.length; i++) {
    if (T[i].k) continue;
    const once = i && T[i - 1].s === 'saat' && !T[i - 1].k,
      m = /^(\d{1,2}):(\d{2})$/.exec(T[i].s);
    let j = i,
      x = m ? +m[1] : say(T[i].s),
      ek = false,
      bucuk = 0,
      d = m ? +m[2] : 0;
    if (x == null) {
      x = say(yalin(T[i].s));
      if (x == null) continue;
      ek = true;
    }
    j++;
    const son = () => (T[j] && !T[j].k ? T[j].s : '');
    if (!m && !ek && x >= 10 && x % 10 === 0 && !/^\d/.test(son())) {
      // "on beş", "yirmi iki"
      const y = say(son()) != null ? say(son()) : say(yalin(son()));
      if (y != null && y < 10) {
        ek = say(son()) == null;
        x += y;
        j++;
      }
    }
    if (!ek && /^bucuk/.test(son())) {
      bucuk = 1;
      ek = son() !== 'bucuk';
      j++;
    }
    const birim = son();
    if (!ek && !m && /^(dakika|dk|saat|gun)(ya|ye|a|e)?$/.test(birim) && !(once && /^saat/.test(birim))) {
      j++;
      if (/^(once|kala)/.test(son())) return { tip: 'hatirlat', dk: null, abs: null, metin: '' }; // "varışa 10 dakika kala": bilinmeyen an
      if (/^gun/.test(birim)) gs += x;
      else dk = (dk || 0) + (x + bucuk / 2) * (/^saat/.test(birim) ? 60 : 1);
      if (/^(sonra|icinde)$/.test(son())) j++;
      al(i, j - i);
      continue;
    }
    if (!m && !ek && !bucuk && /^[0-5]\d$/.test(birim)) {
      d = +birim; // "15.30'da", "saat 9 15"
      j++;
    }
    if (/^(da|de|ta|te)$/.test(son())) {
      ek = true;
      j++;
    }
    // "bir de ekmek al" saat değildir
    if (x > 23 || !(once || m || (ek && !/^bir/.test(T[i].s)) || (gun && (ek || /^\d/.test(T[i].s))))) continue;
    aday = { x, d: bucuk ? 30 : d, tam: x > 12 || /^0/.test(T[i].s) };
    al(once ? i - 1 : i, j - i + (once ? 1 : 0));
  }
  let abs = null;
  if (aday && !dk) {
    const B = new Date(an),
      h = B.getHours(),
      x = aday.x;
    let S = [x];
    if (/^(aksa|ogle)/.test(gun)) S = [x < 12 && !(gun === 'ogle' && x > 9) ? x + 12 : x];
    else if (gun === 'gece') S = [x === 12 ? 24 : x > 7 && x < 12 ? x + 12 : x];
    else if (!gun && !aday.tam && x < 12) S = yarin || gs || haf >= 0 ? [x < 5 ? x + 12 : x] : [x, x + 12];
    for (
      let g = gs || (haf >= 0 ? (haf - B.getDay() + 7) % 7 : yarin && h > 3 ? 1 : 0), son = g + 8;
      !abs && g < son;
      g += haf >= 0 ? 7 : 1
    ) {
      const G = S.map(sa => new Date(B.getFullYear(), B.getMonth(), B.getDate() + g, sa, aday.d).getTime()).filter(
        (t, i) => t > an && !(S.length > 1 && S[i] < 6 && h >= 6 && h < 20)
      );
      if (G.length) abs = Math.min(...G);
    }
  } else if (gs) dk = (dk || 0) + gs * 1440;
  let metin = '';
  T.forEach((t, i) => {
    if (!t.k) metin += ham.slice(t.i, T[i + 1] && !T[i + 1].k ? T[i + 1].i : t.i + t.o.length) + (T[i + 1] && T[i + 1].k ? ' ' : '');
  });
  metin = metin
    .toLocaleLowerCase('tr-TR')
    .replace(/(^|\s)(ve|de|da|sonra|icin|için)(?=\s*$)|^(ve|de|da|sonra)\s/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { tip: 'hatirlat', dk: dk && Math.round(dk), abs: dk ? null : abs, metin };
}
/* özgün metinden (Türkçe harfli) parça al: katlanmış metindeki konumlar özgünle aynı uzunlukta */
function asOzgun(ham, s, bas, son, oldugu) {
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
  if (wb < 0) return '';
  if (!oldugu) return ow.slice(wb, we).join(' ');
  const W = [...String(ham).matchAll(/[\p{L}\p{N}:]+/gu)];
  return ham.slice(W[wb].index, W[we - 1].index + W[we - 1][0].length);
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
/* Soru sözleri: "hangi noktaları geçtik", "mola yerine ne kadar kaldı", "yola devam ediyor muyuz" bir iş yaptırmaz. Kibar istek
   ("molayı bitirir misin") soru değildir */
const AS_SORU =
  /(^|\s)(m[iu](y[iu]z|y[iu]m|y[iu]d\w*|s[iu]n\w*|d[iu]r)?|ne|nerede|nerde|nereye|nereden|hangi\w*|kac\w*|nasil|kim\w*|niye|neden)(\s|$)/;
function asSoruMu(s) {
  return AS_SORU.test(s.replace(/(\w+[aeiu]r) m[iu]s[iu]n\w*/g, '$1'));
}
/* Yolda bildirilenlerin sözleri (ISR_BILD sırası, 110). "kaza" ayrı sözcüktür: "Kazan'a ne kadar yol var" kaza bildirimi oluyordu (v259).
   18 hız ölçen kameralar; 104 kırmızı ışık kamerası ve 107 HGS, gişe yalnız sorulur (v261) */
const AS_YOLDA = {
  104: /kirmizi isik/,
  107: /\bhgs|\bogs|\bgise|ucretli gecis/,
  18: /\bradar|\bkoridor|^(?!.*kirmizi isik).*\bkamera/,
  10: /\bkaza(yi|ya|da|dan|si|li|lar\w*)?\b/,
  12: /\byol\w*( \w+){0,3} kapa(li|n)|\bkapali yol/,
  13: /(polis|jandarma|trafik ekibi)\w*( \w+)? (kontrol|cevirme|uygulama)|\bcevirme/,
  11: /\byol\w* (yapim )?calisma/,
  9: /\btrafik\w* (var|yogun|sikis|nasil|nerede|ne durumda|acik)|(yogun|sikis\w*) trafik/
};
// Sözde geçen ilk türün numarası, yoksa 0
const asYoldaNe = s => +Object.keys(AS_YOLDA).find(x => AS_YOLDA[x].test(s)) || 0;
/* Yolda bildirilenler, kameralar ve gişeler için söylenecek cümle. Güzergahta giderken önümüzdekiler (ll verilmez), değilse ll'nin 50 km
   çevresi */
function asYolCevap(no, ll) {
  const radar = no === 18,
    kam = { 18: isrHizMi, 104: x => x.tur === 4, 107: isrUcretMi }[no],
    L_ = ISR.bild
      .filter(x => +x.no === no)
      .concat(kam ? (ll ? ISR.kamT : ISR.kam).filter(x => x.tur !== 2 && kam(x)) : [])
      .map(x => ({ x, m: ll ? hav(ll, x.ll) : x.d == null ? -1 : x.d - isrYol().a }))
      .filter(y => y.m > 0 && y.m < (ll ? 50000 : Infinity))
      .sort((a, b) => a.m - b.m),
    ad_ = { 9: 'yoğun trafik', 10: 'kaza', 11: 'yol çalışması', 12: 'kapalı yol', 13: 'polis kontrolü' }[no];
  if (!L_.length)
    return kam
      ? (ll ? 'Yakında' : 'Önünüzde') + ' bilinen ' + { 18: 'sabit radar', 104: 'kırmızı ışık kamerası', 107: 'gişe' }[no] + ' yok.'
      : (ll ? 'Yakında' : 'Önünüzde') + ' bildirilmiş ' + ad_ + ' yok.';
  const { x, m } = L_[0],
    uz = asKm(m) + (ll ? ' uzakta' : ' ileride');
  return x.t
    ? uz +
        ' ' +
        (radar ? 'radar' : ad_) +
        ' bildirildi, ' +
        isrYas(x.t)
          .replace(/\bsa\b/, 'saat')
          .replace(/\bdk\b/, 'dakika') +
        '.'
    : (L_.length > 1 && !ll
        ? 'Önünüzde ' + L_.length + ' ' + { 18: 'hız kamerası', 104: 'kırmızı ışık kamerası', 107: 'ücretli geçiş' }[no] + ' var, ilki '
        : 'En yakını ') +
        uz +
        ' ' +
        (isrUcretMi(x) && x.ad
          ? yerAdKisa(x.ad)
          : ISR_KAM[x.tur][1].replace(/^\S+/, s => (/HGS/.test(s) ? s : s.toLocaleLowerCase('tr')))) +
        (isrHizMi(x) && isrSinir(x) ? ', hız sınırı ' + isrSinir(x) : '') +
        '.';
}
/* Sözün rx'e uyan yerinden sonrası olumsuz mu: "molayı bitirme", "yola devam etmiyoruz". Önceki söz sayılmaz ("acele etme, mola ver"); adlar
   da ("konaklama bitti") */
const AS_OLUMSUZ =
  /\w{2}(m[ae](yin\w*|yiz|yalim|yelim|yaca\w*|yece\w*|d[iu]\w*|z|zsa|sin\w*|mis\w*)?|m[iu]yor\w*)(\s|$)|(^|\s)(degil|olmaz|istemi\w*)(\s|$)/;
function asOlumsuzMu(s, rx) {
  const i = s.search(rx);
  return (
    i >= 0 &&
    AS_OLUMSUZ.test(
      s
        .slice(i)
        .replace(/(konakla|dinlen|yurut|cevir|uygula)m[ae](yi|ya|ye|da|de|dan|den|nin|si\w*|miz\w*)?(?= |$)|(^| )aksama(?= |$)/g, '')
    )
  );
}
const AS_GELECEK = /\w(ece[gk]|aca[gk]|elim|alim)/;
// İşin hemen önünde söylenen saat ve süre: "sekizde", "18.30'da", "on dakikaya", "yarım saate"
const AS_SAATTE = new RegExp(
  '(?:^| )(?:' +
    AS_VAKIT_SAAT +
    '|(?:\\d+|yarim|ceyrek|bir ?kac|(?:(?:on|yirmi|otuz|kirk|elli) )?' +
    AS_RAKAM +
    ')(?: bucuk)? (?:dakika|dk|saat)y?[ae]) $'
);
// "on dakika sonra mola", "Ilgaz'ı geçince mola verelim", "yarın yola çıkıyoruz", "on dakikaya mola veriyoruz": iş şimdi yapılmaz
function asSonraMi(s, rx) {
  const i = s.search(rx),
    on = s.slice(0, i > 0 ? i : 0).replace(/ykn ?\d+/g, 'ykn');
  return (
    /(^| )(sonra|birazdan|yarin|icinde|ileride)( |$)|\w(ince|inca|unca|unce)( |$)/.test(on) ||
    /(dakika|dk|saat|km|kilometre|gun)\w* (sonra|icinde)$/.test(s) ||
    (!YOLA_.test(s.slice(i)) && AS_SAATTE.test(on) && !/[dt][iu](k|m|n[iu]z|l[ae]r)?( |$)/.test(s.slice(i)))
  );
}
/* Söz intikalin ne zaman başladığını, başlayacağını anlatıyorsa intikal şimdi başlamaz (v269). 1: ileride ("akşam yola çıkıyoruz", "8'de Ilgaz'a
   hareket ediyoruz", "hava açılırsa yola çıkarız", "yola çıkacağız", "çıkmak üzereyiz"); 2: geçmişte ("dün yola çıktık"; "sabah yola çıktık"
   sürmektedir). Günün adı işin hemen önündedir ("akşam yemeğini yedik, yola çıkıyoruz" şimdidir); saat, süre, koşul önünde herhangi bir yerdedir,
   aralarında bitmiş bir iş yoksa ("saat üçte mola verdik, yola devam ediyoruz"). Söylenen saat son bir buçuk saat içindeyse şimdidir */
const YOLA_ = /^(yola|harekete|intikale|devam|hareket|moladan)( |$)/,
  AS_GUN_SOZU = new RegExp(
    '(?:^| )(?:bugun|(?:bu )?(?:aksam\\w*|sabah(?:a|leyin)?|ogle\\w*|ikindi\\w*|gece(?:ye|leyin)?)(?: (?:ustu|vakti|erken(?:den)?))?|haftaya|hafta sonu\\w*|' +
      '(?:\\w+ )?gunu?|' +
      AS_GUN_ADI +
      '(?:y[ae]|s?[iu])?|\\w+[iu]nd[ae])(?: (?:\\w+ )?\\w*[ae])?(?: dogru)? $'
  ),
  AS_ILERI = new RegExp(
    '(?:^| )(?:' +
      [AS_VAKIT_KOSUL, AS_VAKIT_SURE, AS_VAKIT_GELECEK, AS_VAKIT_SAAT, 'onda|birde|on da'].join('|') +
      ')(?: (?!(?!yedi |kendi |simdi )\\w*[dt][iu][km]? )\\w+){0,4} $'
  ),
  AS_GECMIS = new RegExp(
    '(?:^| )(?:dun|gecenlerde|(?:evvelsi|evvelki|onceki|gecen) (?:gun|hafta|ay|yil|gece|aksam|sabah|ogle|' +
      AS_GUN_ADI +
      ')\\w*|(?:\\d+|bir ?kac|' +
      AS_RAKAM +
      ') (?:gun|hafta|ay) once) '
  );
function asIleriMi(s, rx) {
  const i = s.search(rx),
    is = s.slice(i),
    // "kahvaltı yapmadan", "yağmur yağarken" zaman değil, nasıl çıkıldığıdır
    on = s
      .slice(0, i > 0 ? i : 0)
      .replace(/ykn ?\d+/g, 'ykn')
      .replace(/(^| )\w+(m[ae]d[ae]n(?! once)|[ry]ken)(?= )/g, '');
  if (i < 0) return 0;
  if (/(cik|et)t[iu](k|m)?( |$)/.test(is)) return AS_GECMIS.test(on) && !/ devam /.test(is) ? 2 : 0;
  if (/[ae]c[ae][gk]\w*( |$)|m[ae]k uzere/.test(is) || (/[ae]bilir/.test(is) && !/ devam/.test(is))) return 1;
  const sonda = (/^(?:yola devam \S+|\S+ \S+) (.+)$/.exec(is) || [])[1]; // "yola çıkıyoruz sabah 8'de"
  if (!AS_GUN_SOZU.test(on) && !AS_ILERI.test(on) && !(sonda && asVakit(sonda) === sonda.length)) return 0;
  // "(sabah) yedide yola çıkıyoruz": saat yediyse şimdi
  const an = Date.now(),
    saat = /^(bu |bugun )?((sabah|aksam|gece|ogle\w*|ikindi) )?/.exec(on.trim())[0].length,
    k = AS_SAATTE.test(on) && new RegExp('^' + AS_VAKIT_SAAT + '$').test(on.trim().slice(saat)) ? asKalkis('saat ' + s, an) : 0;
  return k && k - an >= 22.5 * 3600e3 ? 0 : 1;
}
const AS_ZAMAN =
    /^(bu|o|ayni|ertesi|yarin|bugun|gece(yi|ye|si|leyin|lik|ligine)?|aksam(a|i|ki|leyin|ustu)?|sabah(a|i|leyin)?|ogle(n|yin|den)?|ikindi\w*|simdi|artik|hemen|saat\w*|sonra|once|dogru|gibi|civarinda|sularinda|bucuk\w*|mola\w*|olarak|biz|hep\w*|birlikte|beraber|konvoy\w*|komutanim|lutfen|insallah|yine|tekrar)$/,
  // yerin türü (ekleriyle), kendinden önceki kelimeyle ad olan yerler ("Ilgaz Dağı") ve "-da" alan ama yer olmayanlar ("trafikte kalacağız")
  AS_YER_TUR =
    /^((?:ilce|merkez|mevki|koy|kasaba|sehir|sehr|misafirhane|otel|hotel|pansiyon|garnizon|kisla|tesis|yurt|kamp|arazi|(?:ordu|ogretmen|polis|konuk|misafir)?ev)(?:ler)?(?:s?[iu])?)(?:n?d[ae]|t[ae]|n?[ae]|y[ae])?(?:ki)?$/,
  AS_YER_BURUN = /^(dag|gecid|gol|yayla|tepe|kavsag|kopru|baraj|bel|bogaz|vadi|orman|park)s?[iu]$/,
  AS_YER_DEGIL =
    /^(ora|bura|sura|yer(in?)?|yol|trafik|kuyruk|karanlik|acik|kar|camur|yagmur|soguk|gunes|geri|ileri|ara|yan|ust|alt|son|zor|dar|arac|araba|mahsur|hava|guzergah|rota|plan|not|liste|rapor|intikal|harita)$/;
let AS_ILCE = null;
// Sade kelime bir ilçenin adı mı
function asIlceMi(w) {
  if (!AS_ILCE) AS_ILCE = new Set(ilceListe().map(x => asSade(x.ad)));
  return AS_ILCE.has(w);
}
// Sözün sade kelimeleri (W) ve yazıldığı gibi hâlleri (O)
function asKelime(ham, s) {
  const W = s.split(' '),
    O = String(ham)
      .split(/[^\p{L}\p{N}:]+/u)
      .filter(Boolean);
  return { W, O: O.length === W.length ? O : W };
}
/* Kelimelerin a–b arasında, eki olan ("Ilgaz'a", "Ilgaz'da"), ilçe ya da güzergah noktası olan son yer: "Ilgaz'a gidip orada konaklayacağız".
   de: yalnız "Ilgaz'da" */
function asBilinenYer(ham, s, a, b, de) {
  const { W, O } = asKelime(ham, s),
    ek = de ? '(n?d[ae]|t[ae])$' : '(y?[ae]|n?d[ae]|t[ae])$';
  for (let i = Math.min(b, W.length) - 1; i >= a; i--) {
    const k = new RegExp('^' + ek).test(W[i + 1] || '') ? W[i] : (new RegExp('^(\\w{3,}?)' + ek).exec(W[i]) || [])[1],
      ad_ = k && O[i].slice(0, k.length);
    if (k && k.length > 2 && !AS_ZAMAN.test(k) && !AS_YER_DEGIL.test(k) && (asIlceMi(k) || asNoktaBul(ad_) > 0)) return ad_;
  }
  return '';
}
/* Kelimelerin a–b arasındaki bölümünün sonunda söylenen yer: "Ilgaz", "YKN-2", "sıradaki nokta"; yoksa ''. Zaman ("bu gece", "akşam yedide"), gece
   sayısı ("bir gece"), varış ("varıp") ve yerin türü ("Ilgaz'daki otelde", "Kastamonu Öğretmenevi'nde") ad değildir; yalnız türü söylendiyse o
   döner ("otel"). kip: 'e' "Ilgaz'a konaklama ekle", "Ilgaz'ı konaklama yeri yap"; 'k' "konaklamayı Ilgaz'a al"; 'y' "konaklama yeri Ilgaz olsun" (ek
   aranmaz) */
function asYerAyir(ham, s, a, b, kip) {
  const { W, O } = asKelime(ham, s),
    EK = /^(n?d[ae]|t[ae])(ki)?$/, // kesme işaretinden sonraki ek ayrı kelimedir: "ilgaz da"
    say = w => /^\d{1,2}(:\d\d)?$/.test(w) || AS_SAYI[w] != null || AS_SAYI[w.replace(/(da|de|ta|te|ya|ye)$/, '')] != null,
    ozgun = (i, uz) => O[i].slice(0, uz);
  let n = b,
    varis = false;
  const atla = () => {
    for (; n > a; n--) {
      const w = W[n - 1],
        o = n - 2 >= a ? W[n - 2] : '';
      if (/^(n?d[ae]|t[ae]|y?[ae])$/.test(w) && say(o) && W[n - 3] !== 'ykn')
        n--; // "8'de"
      else if (!AS_ZAMAN.test(w) && !(say(w) && o !== 'ykn')) break;
    }
  };
  atla();
  if (n > a && /^(var|ulas|gel|gir|git|gid)(ip|up|inca|ince|[dt][iu]\w*)$/.test(W[n - 1])) {
    n--;
    varis = true;
    atla();
  }
  const w1 = W[n - 1] || '';
  let ek = n - 1 > a && (EK.test(w1) || ((varis || kip) && /^y?[ae]$/.test(w1)) || (kip && /^[yn]?[iu]$/.test(w1)));
  if (ek) n--;
  if (n <= a) return '';
  let w = W[n - 1];
  if (/^ykn\d+$/.test(w) || (W[n - 2] === 'ykn' && /^\d+$/.test(w))) return 'YKN-' + /\d+/.exec(w)[0];
  if (/^(nokta|ykn)/.test(w)) {
    let j = n - 2;
    if (W[j] === 'kontrol') j--;
    const nolu = /^(numarali|nolu|no)$/.test(W[j] || '');
    if (nolu) j--;
    const x = j >= a ? W[j] : '',
      no = AS_SIRA.indexOf(x) + 1 || +x || (nolu && AS_SAYI[x]);
    return no ? 'YKN-' + no : /^(sirada\w*|sonraki|ilk)$/.test(x) ? 'sıradaki nokta' : '';
  }
  const t = AS_YER_TUR.exec(w);
  if (t) {
    const tur = ozgun(n - 1, t[1].length);
    n--;
    if (n > a && (/^ev/.test(w) ? /^(ordu|ogretmen|polis|konuk|misafir)$/ : /^tesis/.test(w) ? /^dinlenme$/ : /^$/).test(W[n - 1])) n--;
    atla();
    if (n - 1 > a && EK.test(W[n - 1])) n--;
    if (n <= a) return tur;
    w = W[n - 1];
    const k = !asIlceMi(w) && /^(\w{3,})(d[ae]|t[ae])(ki)?$/.exec(w); // "ilgazdaki otelde"
    if (k) w = k[1];
  } else if (!ek && kip !== 'y' && !(kip === 'k' && asIlceMi(w))) {
    // ek ada bitişik: "ilgazda", "ilgaza varınca", "ılgaz dağında"
    let k = (varis ? /^(\w{3,}?)(y?[ae])$/ : /^(\w{3,})(d[ae]|t[ae])$/).exec(w);
    if (!k && kip) {
      k = /^(\w{3,}?)(y?[aeiu])$/.exec(w); // "ilgaza konaklama ekle"
      if (k && !asIlceMi(k[1]) && !(asNoktaBul(ozgun(n - 1, k[1].length)) > 0)) k = null;
    }
    if (k && k[1] === 'ora') return asBilinenYer(ham, s, a, n - 1);
    if (k) w = k[1];
    else {
      // "Ilgaz'da yemek yiyip konaklayacağız", "Ilgaz'a geçip dinlenip konaklayacağız"
      let j = n - 1;
      while (j > a && !(EK.test(W[j]) && !say(W[j - 1]) && !AS_ZAMAN.test(W[j - 1]))) j--;
      return j > a ? asYerAyir(ham, s, a, j + 1) : /(ip|up)$/.test(w) ? asBilinenYer(ham, s, a, n - 1) : '';
    }
    if (/n$/.test(w) && (AS_YER_BURUN.test(w.slice(0, -1)) || (!asIlceMi(w) && asIlceMi(w.slice(0, -1))))) w = w.slice(0, -1);
    if (AS_YER_DEGIL.test(w)) return '';
  }
  if (say(w) || w.length < 2 || /^(ora|bura|sura|yer|yaki)$/.test(w)) return '';
  const on = AS_YER_BURUN.test(w) && n - 2 >= a && !AS_ZAMAN.test(W[n - 2]) && !say(W[n - 2]);
  return (on ? ozgun(n - 2) + ' ' : '') + ozgun(n - 1, w.length);
}
/* Molanın ya da konaklamanın yapılacağı, adı söylenen yer ("Ilgaz'da konaklayacağız" → "Ilgaz"); "burada" denmişse ya da yer söylenmemişse ''.
   Olmakta olan iş için ("Ilgaz'da mola veriyoruz") de '' döner; hep verilirse (konaklama: "bu gece Ilgaz'da konaklıyoruz") yer o zaman da
   alınır. Buradan uzaktaysa iş şimdi başlamaz (780) */
function asIsYeri(ham, s, rx, hep) {
  const i = s.search(rx),
    son = s.slice(Math.max(i, 0));
  if (i < 0 || /(^| )(burada|surada)(?! degil)( |$)/.test(s) || !(hep || AS_GELECEK.test(son) || AS_YAP.test(son))) return '';
  const W = s.split(' '),
    v = s.slice(0, i).split(' ').length - 1,
    y = asYerAyir(ham, s, 0, v, AS_YAP.test(son) ? 'e' : '');
  if (y || !hep) return y;
  // devrik söz: "konaklayacağız Ilgaz'da, sabah altıda çıkacağız", "kalacağız bu gece Ilgaz'da"
  if (!/^konaklama/.test(W[v])) {
    let n = v + 1;
    while (AS_ZAMAN.test(W[n] || '')) n++;
    return asBilinenYer(ham, s, n, n + 1, 1);
  }
  // "konaklamayı Ilgaz'da yapacağız", "konaklama yeri Ilgaz olsun"
  const yeri = /^yer/.test(W[v + 1] || ''),
    a = v + (yeri ? 2 : 1),
    j = W.findIndex(
      (w, n) =>
        n >= a &&
        /^(yap|ver|sec|yaz|ekle|planla|belirle|ayarla|isaretle|degistir|kaldir|sil|iptal|al|tasi|koy|olsun|olaca\w*|olmali\w*|olur|var|yok)(in|iniz|elim|alim|aca\w*|ece\w*|iyor\w*|il\w*|mak|mek)?$/.test(
          w
        )
    );
  return asYerAyir(ham, s, a, j < 0 ? W.length : j, yeri ? 'y' : 'k');
}
const AS_YAP = /(^| )(planla\w*|ekle\w*|ver|yap|koy|yaz|belirle|ayarla|sec|isaretle|olsun)( |$)/;
/* "gece Ilıca'da kalacağız", "geceyi Ilıca'da geçireceğiz", "Ilıca'da yatacağız": "konaklama" denmeden söylenen yer; yoksa ''. "Geceyi yolda
   geçireceğiz", "yarım saat Ilıca'da kalacağız" konaklama değildir. Geceden söz edilmediyse ("Ilıca'da kalmayacağız") yer güzergahın noktası
   olmalıdır */
function asKalinan(ham, s) {
  if (/\b(\d+|yarim|bucuk|bir|iki|uc|dort|bes|alti|yedi|sekiz|on|yirmi|otuz|kirk) (saat|dakika|dk)( |$)|\bbiraz\b/.test(s)) return '';
  const y = asIsYeri(ham, s, AS_KALIN, 1);
  return y &&
    (/(^| )(gece\w*|aksam\w*|yarin|sabah\w*|misafirhane\w*|\w*evi\w*|otel\w*|pansiyon\w*)( |$)|\b(yat|uyu|sabahl)/.test(s) ||
      asNoktaBul(y) > 0)
    ? y
    : '';
}
const AS_DUR = /^(hemen|simdi|lutfen|bir|acil|acilen|bana|sen|bu|su|o|bunu|sunu|onu)$/;
// Bilgi notunun sözü: "bilgi notunu gönder", kısaca "notu gönder" (v269); yol notu ve sesli not ayrıdır
const AS_NOT =
  /bilgi not|^(?!.*(yol|guzergah|sesli|ses|mesaj)\w* not)(.* )?not(u|unu|umu|umuzu) (\w+ ){0,2}(gonder|paylas|ilet|yolla|at|oku|dinle|hazirla|olustur|cikar|kopyala|yazdir)\w*( |$)/;
/* Kişiye gidecek söz: "Ahmet'e yaz …", "Murat'a söyle ne zaman varırız". "varış saatini söyler misin", "sıradaki noktayı söyle bana" asistana
   sorudur (v258'de rehberde "varış saatini" aranıyordu): "söyle"den önce yönelme eki, sonra gerçek bir söz olmalı */
function asKisiSozu(s) {
  const m = /^(.+?) (mesaj\w*(?: (?:gonder\w*|at\w*|yaz\w*|ilet\w*))?|yaz\w*|ilet\w*|de ki|soyle\w*) ?:? ?(.*)$/.exec(s);
  if (
    !m ||
    !m[3] ||
    /(konvoy|grup|gruba|ekibe|herkes|arac|arkadaslara|suruculere|soforlere|personele|komutan(a|im)? (bildir|haber))/.test(m[1])
  )
    return null;
  if (/^((bana|bize|lutfen|hemen|simdi|m[iu]s[iu]n\w*|bir|de|da|ya|abi|komutanim|hisar|asistan)( |$))+$/.test(m[3])) return null;
  return /^soyle/.test(m[2]) && !/[ae]$/.test(m[1]) ? null : m;
}
/* Sorunun önünde söylenen yer ("Ankara'ya kaç kilometre kaldı" → "Ankara"); yalnız dolgu söz varsa boş ("yaklaşık kaç kilometre kaldı") */
const AS_DOLGU =
  /^(peki|acaba|ya|ye|e|a|na|ne|yaklasik|tahmin\w*|daha|geriye|geri|kalan|bugun|simdi|su|an|anda|toplam|biz|bizim|bu|hala|en|son|varis\w*|hedef\w*|yer\w*|nokta\w*|yol\w*|konum\w*|buradan|bana|asistan|hisar|soyle\w*|lutfen|komutanim|tam|olarak|saat|sure\w*|oraya|orada|intikal\w*|guzergah\w*|mesafe\w*|eve|gidecegimiz|bit(is|im|me)\w*|sonu?(na|nu)?|kisla(ya|miza|si\w*)?|birli[gk]\w*|garnizon\w*|tabur\w*|yolculu[gk]\w*|sabaha|aksama|hareket\w*)$/;
function asYerSozu(ham, s, son) {
  let c = 0,
    b = -1,
    e = 0;
  for (const w of s.slice(0, son).split(' ')) {
    if (w && !AS_DOLGU.test(w)) {
      if (b < 0) b = c;
      e = c + w.length;
    }
    c += w.length + 1;
  }
  return b < 0 ? '' : asEkSil(asOzgun(ham, s, b, e));
}
/* Yolda en çok sorulanlar: kalan yol, varış, sıradaki nokta, mola, geçilen nokta (v259). Ek komutlardan önce bakılır: "yaklaşık kaçta
   varırız" haritayı yakınlaştırıyor, "geriye kalan yol ne kadar" geride kalan aracı arıyordu */
function asCekirdek(ham, s) {
  // "geçmiş intikaller", "önceki intikalin raporunu aç" (205): şimdiki intikalin sorusu ya da güzergahın silinmesi sanılmaz
  if (
    /(^| )(gecmis|onceki|biten) intikal|(^| )intikal\w* gecmis|(^| )(eski|son) intikal\w*( rapor\w*| not\w*)?( (ac|goster|getir|listele)\w*)?$/.test(
      s
    ) &&
    !/hatirlat|mesaj|guzergah|rota|(^| )(yaz|ilet|soyle|duyur)( |$)/.test(s) &&
    !asKisiSozu(s)
  )
    return { tip: 'gecmis' };
  if (
    /hatirlat|mesaj|bilgi not|brifing|ozet|yol tarif|navigasyon|hastane|eczane|benzin|akaryakit|yakit|mazot|istasyon|en yakin/.test(s) ||
    /(^| )(konvoya|gruba|herkese|araclara) (yaz|ilet|de ki|soyle|duyur)/.test(s) ||
    asKisiSozu(s)
  )
    return null;
  const soru = asSoruMu(s);
  let m;
  if (/^(su an |simdi )?saat kac( oldu)?$/.test(s)) return { tip: 'saat' };
  if (/hiz\w* (sinir|limit)\w*|azami hiz|(^| )kac(la)? (gidebil|gidilir|gitmeli|yapabil)/.test(s)) return { tip: 'hizSinir' };
  if (soru && /(^| )gun(es\w*)? (bat|dog)\w*|hava (ne zaman |kacta )?karar/.test(s))
    return Object.assign({ tip: 'gunes' }, /(^| )(var|yetis|ulas)\w*( |$)/.test(s) && { varis: 1 }); // "hava kararmadan varır mıyız"
  // geçilen nokta: "noktayı geçtik mi", "hangi noktayı geçtik", "noktayı geçmedik"
  if (
    /(^| )(nokta\w*|ykn\w*)/.test(s) &&
    (/gecilen/.test(s) || (/(^| )gec(tik|tim|ildi|mis)\w*/.test(s) && soru) || /(^| )gecmedi/.test(s))
  )
    return { tip: 'sonraki', gec: 1 };
  const kon = !AS_YATACAK.test(s) && /(^| )(konakla\w*|gece\w* (\w+ ){0,3}(kal|gecir|yat|uyu|sabahla)(y|m[ae]y)?[ae]c\w*)/.test(s), // "gece nerede kalacağız"
    mola = kon || /(^| )mola\w*/.test(s);
  if (soru && mola && /(kac (mola|kez|defa|kere)|toplam mola|mola\w* (toplam )?(ne kadar|kac \w+) (surdu|surmus|verdi|yapti))/.test(s))
    return { tip: 'brifing', alt: 'mola' };
  if (
    soru &&
    (mola ||
      /(yola|harekete|intikale) (cik|devam|gec|basla)\w*|(^| )(hareket|devam) (ed|et)\w*|(^| )(kalkis|cikis)\w*( saat\w*)?|(^| )kalkac/.test(
        s
      ))
  )
    return { tip: 'molaSoru', yer: mola && /(yer|nokta|nerede|nerde|sonraki|siradaki|ne zaman (mola|konakla))/.test(s), kon };
  if (!soru && /(^| )(gectik|gecildi)( |$)/.test(s)) return null;
  // sıradaki nokta ("sıradaki noktada mola vereceğiz" soru değildir)
  if (
    !mola &&
    /(sirada\w*|sonraki|gelecek|yaklasan|onumuzdeki)\s*(kontrol\w*|nokta\w*|ykn\w*|dura[kg]\w*|yer\w*)|(^| )(kontrol nokta\w*|noktaya|ykn\w*)\s.*(ne kadar|kac |kal|var( |$))|^nokta\w*( (ne|kac|hangi|nerede|nerde)\w*|$)/.test(
      s
    )
  )
    return { tip: 'sonraki' };
  if (
    /(^| )nereye (gid|git|var)\w*/.test(s) ||
    /^((daha|toplam|yol\w*|intikal) )*(ne kadar|kac (saat|dakika|dk)) (daha )?(sur(er|ecek|uyor)|ceker|tutar)$/.test(s)
  )
    return { tip: 'varis' };
  // varış saati
  m =
    /(ne zaman|saat kac\w*|kacta|ne vakit|kac gibi)\s.*(var(ir|ac|is|dik|abil|iyor|ma)|ulas|orada)/.exec(s) ||
    /(varis|ulasis)\w*\s*(saat\w*|vakt\w*|ne zaman|kac(?! (km|kilometre)))|tahmini varis|(yol|varis|intikal)\w* (ne kadar|kac saat|kac dakika) (sur|zaman)/.exec(
      s
    );
  if (m) {
    const h = asYerSozu(ham, s, m.index);
    return { tip: 'varis', hedef: /^(konvoy|arac|komutan)/.test(asSade(h)) ? '' : h };
  }
  // kalan yol; "güzergah kaç kilometre", "yolumuz ne kadar" da odur
  if (
    /(varis|hedef)\w*( nokta\w*| yer\w*)? (nerede|nerde|neresi)/.test(s) ||
    /^((peki|toplam|butun|bizim|bu) )*(yol|guzergah|intikal|mesafe)\w*( toplam| uzunlu\w*)? (kac( km| kilometre| saat)?|ne kadar)$|^toplam (kac|ne kadar)( km| kilometre| yol)?$/.test(
      s
    )
  )
    return { tip: 'kalan' };
  m =
    /(ne kadar|kac (km|kilometre|saat|dakika|dk))( daha)?( yol\w*| mesafe\w*| sure\w*| zaman\w*)?( daha)? (kal\w*|var)( |$)|(^| )kalan (yol|mesafe|sure|km|kilometre)\w*|daha (ne kadar|kac (km|kilometre))|yolun ne kadar/.exec(
      s
    );
  if (m) {
    // "gişeye ne kadar kaldı", "radara kaç km var"
    const no = asYoldaNe(s);
    if (no > 17) return { tip: 'yolSoru', no };
    const h = asYerSozu(ham, s, m.index),
      ilce = asIlceSorusu(asSade(h)); // "sıradaki ilçeye ne kadar var" (779)
    if (ilce) return ilce;
    if (/^konvo/.test(asSade(h))) return { tip: 'konvoyNerede' };
    // "kaç dakika kaldı": süre de söylensin
    return h && !/^var(ma|is)/.test(asSade(h)) // "varmamıza ne kadar var"
      ? { tip: 'uzaklik', hedef: h, kal: 1 }
      : { tip: /^(saat|dakika|dk)$/.test(m[2]) ? 'varis' : 'kalan' };
  }
  return null;
}
// Ek komutları tanır (öneri, hatırlatma, bilgi notu, özet, mesaj, geçiş, harita, yol tarifi…); tanımazsa null
function asAnla2(ham, s) {
  const soru = asSoruMu(s);
  /* öneri */
  if (/(ne oneri\w*|oneri\w* (var|ne)|ne yapmali\w*|tavsiye)/.test(s) && !AS_YOLDA[10].test(s) && !/yarali|ambulans/.test(s))
    return { tip: 'oneri' };
  /* hatırlatıcıyı iptal et ("… almayı unutma diye hatırlat" kurmaktır; v258'de eldeki hatırlatmayı siliyordu) */
  if (
    /hatirlat(ma|ici)/.test(s) &&
    /(iptal|sil\b|silin|kaldir|vazgec|unut(?!m|tur)|istemi)/.test(s) &&
    !/hatirlat\w* (kur|ekle|ayarla|olustur|yap)/.test(s)
  )
    return {
      tip: 'hatirlatIptal',
      hepsi: /(hepsi|hepsini|tum|butun)/.test(s),
      metin: s
        .replace(
          /\b(hatirlat\w*|iptal\w*|et\w*|sil\w*|kaldir\w*|vazgec\w*|unut\w*|istemi\w*|hepsi\w*|tum\w*|butun\w*|bana|lutfen|artik|bu|su|kurdugum|m[iu]s[iu]n\w*|ya|da|de)\b/g,
          ' '
        )
        .replace(/\s+/g, ' ')
        .trim()
    };
  /* hatırlatıcı */
  if (/hatirlat/.test(s)) return asHatirla(ham, Date.now());
  /* bilgi notu */
  if (AS_NOT.test(s)) {
    if (/ (gonder|paylas|ilet|yolla|at|hazirla|yaz|oku)(m[ae]|m[iu]yor)\w*$/.test(s)) return { tip: 'olmaz', ne: 'mesaj' };
    // "notu gönderdin mi" göndermez, notu açar
    if (/ (gonder|paylas|ilet|yolla|at)(il)?([dt][iu]|mis)\w*( m[iu]\w*)?$/.test(s)) return { tip: soru ? 'notHazirla' : 'bilinmiyor' };
    if (/(oku|dinle|soyle)/.test(s)) return { tip: 'notOku' };
    if (/(gonder|paylas|ilet|yolla|at\b)/.test(s)) return { tip: 'notGonder' };
    return { tip: 'notHazirla' };
  }
  /* özet / brifing */
  if (
    /(ozet|brifing|bugun ne kadar|(kac (km|kilometre)|ne kadar)( yol)? (yaptik|gittik|geldik|aldik)|mola\w* ne kadar sur|kac mola|toplam mola|ortalama (hiz|kac)|(isler|her sey|intikal) nasil gid)/.test(
      s
    )
  )
    return {
      tip: 'brifing',
      alt: /ortalama/.test(s)
        ? 'oh'
        : /mola/.test(s)
          ? 'mola'
          : /(km|kilometre|(^| )yol|ne kadar)/.test(s) && !/ozet|brifing/.test(s)
            ? 'km'
            : ''
    };
  /* sesli mesaj */
  if (/sesli (mesaj|not)|ses kaydi|ses kaydet|kayda basla/.test(s)) {
    const m = /^(.+?) (sesli|ses kaydi)/.exec(s);
    const h = m ? m[1].split(' ').filter(w => !AS_DUR.test(w) && !/^(konvoy|grup|herkes|arac)/.test(w)) : [];
    return { tip: 'sesliMesaj', hedef: h.length ? asEkSil(asOzgun(ham, s, 0, m[1].length)) : '' };
  }
  /* son mesajları oku */
  if (
    /(mesaj\w*\s*(oku|neler|ne var|var mi|geldi|goster|nerede)|yeni mesaj|son mesaj|okunmamis)/.test(s) &&
    !/(gonder|yaz|ilet|okundu)/.test(s)
  )
    return { tip: 'mesajOku' };
  /* kişiye mesaj: "Ahmet'e mesaj: ..." / "Ahmet Yılmaz'a yaz ..." */
  {
    const m = asKisiSozu(s);
    if (m) {
      const w = m[1].split(' ').filter(x => !AS_DUR.test(x));
      if (w.length && w.length <= 4) {
        const hedef = asEkSil(
          asOzgun(ham, s, 0, m[1].length)
            .split(/\s+/)
            .filter(x => !AS_DUR.test(asKatla(x).trim()))
            .join(' ')
        );
        const bas = s.length - m[3].length;
        const metin = asOzgun(ham, s, bas, s.length, 1).replace(/^[\s:]+/, '');
        return { tip: 'kisiMesaj', hedef, metin };
      }
    }
  }
  /* geçildi */
  if (!soru && /\b(gecildi|gectik|gecti olarak)\b|\bgecis\w* (yap|isaretle|kaydet|yaz)/.test(s) && !/(konaklama\w*|molaya) gec/.test(s))
    // söylenen ad ya da sıra ("üçüncü noktayı geçtik") sıradaki noktanınkiyle karşılaştırılır: "yakıtı geçtik" sıradaki YKN'yi geçildi
    // yazıyordu (v259)
    return {
      tip: asOlumsuzMu(s, /gec/) ? 'olmaz' : 'gecildi',
      no:
        +(/(?:^| )(?:ykn |nokta )?(\d+)(?: (?:numarali|nolu|no|inci|nci|uncu))?(?: (?:kontrol )?(?:nokta|ykn)|(?: [iu]| y[iu]| n[iu])? gec)/.exec(
          s
        ) || [])[1] || AS_SIRA.findIndex(x => (' ' + s).includes(' ' + x + ' ')) + 1,
      ad: s
        .replace(
          /(^| )(gecildi|gectik|gecis\w*|gecti|olarak|isaretle\w*|yap\w*|kaydet\w*|yaz\w*|nokta\w*|kontrol\w*|ykn\w*|sirada\w*|\d+|bu\w*|su\w*|biz|simdi|az|once|artik|tamam|evet|lutfen|komutanim|yeni|hemen|bir|sonraki\w*|birinci|ikinci|ucuncu|dorduncu|besinci|altinci|yedinci|sekizinci|dokuzuncu|onuncu|numarali|nolu|no|inci|nci|uncu|n?d[ae]n|t[ae]n|de|da|i|u|yi|yu|ni|nu)(?= |$)/g,
          ''
        )
        .trim()
    };
  /* harita */
  if (/yakinlas|zoom|buyut|\byaklas(tir\w*)?\b/.test(s) && !/uzaklas/.test(s)) return { tip: 'harita', is: 'yak' };
  if (/(uzaklas|kucult)/.test(s)) return { tip: 'harita', is: 'uzak' };
  if (/(ortala|konumuma git|beni goster|neredeyim (goster|haritada)|haritada beni)/.test(s)) return { tip: 'harita', is: 'orta' };
  // "gece haritasını kapat": gündüz seçilen haritaya dönülür (v269; gece haritası açılıyordu)
  if (/(gece mod|gece harita|karanlik (mod|harita))/.test(s))
    return { tip: 'katman', a: /(^| )(kapat|cik|iptal|kaldir)\w*( |$)/.test(s) ? 'gunduz' : 'gece' };
  if (/(uydu|gunduz harita|gunduz mod)/.test(s)) return { tip: 'katman', a: 'uydu' };
  if (/(sokak harita|normal harita|duz harita|yol haritasi)/.test(s)) return { tip: 'katman', a: 'harita' };
  /* geride kalan */
  if (/(kim geride|geride (kal|kim|arac|var)|(^| )geri kal(an|di)(?! (yol|km|kilometre|mesafe|sure))|kopan arac|en geride)/.test(s))
    return { tip: 'geride' };
  /* konvoy/biz neredeyiz */
  if (/(konvoy nerede|neredeyiz|neredeyim|biz nerede|hangi (il|ilce|sehir|koy|nokta|yol|mevki)\w*d[ae]y)/.test(s))
    return { tip: 'konvoyNerede' };
  /* "güzergahı sil", "eski rotayı kaldır" (155); "rota" yol tarifi açıkken onundur (780) */
  // "sil"in ardından fiil eki gelir: "Silifke'ye çevir", "silahlar emniyette" silme değildir
  const SIL =
    /(^| )(guzergah|rota|intikal)\w* (\w+ ){0,2}(sil(?=$| |e|s(?!il)|m(?!is)|i(n(?![dm])|p( |$)|ver|yor))|kaldir(?!im|di|in[dm])|temizle(?!di|n)|iptal)\w*( |$)/;
  if (!soru && SIL.test(s) && !/(plan|mesaj|kayit|ihlal|durak|nokta|tarif|konaklama|mola|rapor|gorev|arac|hatirlat| not| saat)/.test(s))
    return asOlumsuzMu(s, /(^| )(sil|kaldir|temizle|iptal)/) ? { tip: 'olmaz' } : { tip: 'guzSil', yt: /(^| )rota/.test(s) };
  /* yol tarifi / uzaklık */
  if (
    !soru &&
    /(navigasyon|yol tarif|yonlendirme|rota|tarif)\w* (kapat|iptal|bitir|durdur|sonlandir|sil(?!i))|(navigasyon|tarif|yonlendirme)\w*d[ae]n cik/.test(
      s
    )
  ) {
    const IS = /(^| )(kapat|iptal|bitir|durdur|sonlandir|sil|cik)/;
    if (asOlumsuzMu(s, IS)) return { tip: 'olmaz' };
    return { tip: 'ytBitir', yon: /yonlendirme/.test(s), sonra: asSonraMi(s, IS) || undefined }; // intikalde "yönlendirmeyi kapat" sesli tarifi susturur (780)
  }
  {
    let m =
      /^(.+?) (?:icin )?(yol tarif\w*|nasil gide\w*|nasil gid\w*|rota\w* (olustur|ciz|hesapla)\w*|git\b|gidelim|gotur\w*|gitmek isti\w*|yonlendir(?!m)\w*|navigasyon)/.exec(
        s
      ) ||
      /^(?:yol tarifi|navigasyon|rota) (?!(?:kaldir|sil(?:in|di|me)|temizle|iptal|ne |kac |nasil|degis))(.+?)(?: (?:icin|a|e))?$/.exec(s);
    if (
      m &&
      !/(hastane|benzin|akaryakit|eczane|en yakin)/.test(m[1]) &&
      // "hadi gidelim", "işler nasıl gidiyor", "ne zaman gidelim": yer adı değildir (rehberde "hadi" aranıyordu)
      !/(^| )(ne zaman|kacta|is\w*|intikal\w*|her sey|durum\w*)$/.test(m[1]) &&
      !/^((hadi|haydi|artik|simdi|biz|hep|hemen|beraber|birlikte|gel|tamam|peki|yola|o|zaman|ya)( |$))+$/.test(m[1])
    ) {
      const h = asEkSil(
        asOzgun(ham, s, s.indexOf(m[1]), s.indexOf(m[1]) + m[1].length)
          .replace(/(^| )(bana|beni|bizi|bize|buradan|lütfen|en kısa|hadi|haydi|şimdi|artık)(?= |$)/gi, '')
          .trim()
      );
      if (h.length >= 2) return { tip: 'yolTarifi', hedef: h };
    }
    m = /^(.+?) (ne kadar uzak\w*|kac (km|kilometre)( (uzak\w*|var|mesafe\w*|ceker|tutar)|$)|uzaklig\w*|mesafe\w*)/.exec(s);
    if (
      m &&
      !/(sirada|sonraki|kontrol|varis|hastane|benzin|eczane|en yakin)|(^| )(hiz(im|imiz|iniz)?|surat\w*|saatte|yol(umuz)?|guzergah\w*|intikal\w*|toplam)( |$)/.test(
        m[1]
      )
    ) {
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
    if (
      m &&
      !/(hastane|benzin|akaryakit|yakit|mazot|eczane|en yakin|konvoy|kim\b|araclar)/.test(m[1]) &&
      !/(^| )(karakol|jandarma|lokanta|restoran|otel|pansiyon|dinlenme|tesis|market|bakkal|cami|mescit|yemek|tuvalet|lavabo|wc)/.test(
        m[1]
      ) &&
      !Object.values(AS_YOLDA).some(r => r.test(s))
    )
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
/* Rehberde söylenen komutanlar: görevi "… Komutanı" olanlar (`gr`; "Tank Komutanı" ve komutan yardımcısı ancak öyle söylenince). Makamı,
   bölüğü ya da adı da söylendiyse uymalıdır: "1. bölük komutanı", "Murat komutan". Birden çoksa söyleyenin bölüğündeki; o da tek değilse hepsi */
function asKomutanlar(hedef) {
  const B = t =>
      asSade(t)
        .split(' ')
        .map(w =>
          AS_SIRA.includes(w)
            ? String(AS_SIRA.indexOf(w) + 1)
            : w.replace(/^(bolu|birli)[kg]\w*$/, '$1').replace(/^(tabur|takim|karargah|yardimci)\w+$/, '$1')
        ),
    H = B(hedef),
    makam = (/^(tabur|bolu|takim|tank)$/.exec(H[H.findIndex(w => /^komutan/.test(w)) - 1]) || [''])[0],
    Q = H.filter(
      w => w !== makam && w.length > (/^\d/.test(w) ? 0 : 2) && !/^(komutan\w*|inci|nci|uncu|ncu|sayin|bizim|benim|kendi|sevgili)$/.test(w)
    ),
    // "1. bölük", "2. takım": kaçıncı olduğu o birliğin adında aranır
    no = b => (new RegExp('(\\d+)( (inci|nci|uncu|ncu))? ' + b).exec(H.join(' ')) || [])[1],
    blNo = no('bolu'),
    tkNo = no('takim'),
    ben = kimBilgi().c,
    bl = asSade(rhbBenBl()),
    L = Object.values(MS.kisi || {}).filter(k => {
      const G = k && k.ad && k.c !== ben ? B(k.gr || '') : [];
      if (!G.some(w => /^komutan/.test(w)) || (makam && !G.includes(makam))) return false;
      if ((G.includes('tank') && makam !== 'tank') || (G.includes('yardimci') && !Q.includes('yardimci'))) return false;
      if ((blNo && !B(k.bl || '').includes(blNo)) || (tkNo && !B(k.tk || '').includes(tkNo))) return false;
      const T = G.concat(B(k.bl || ''), B(k.tk || ''), B(k.ad));
      return Q.every(q => T.some(w => w === q || (q.length > 4 && w.startsWith(q))));
    }),
    bizim = L.filter(k => bl && asSade(k.bl || '') === bl);
  return L.length > 1 && bizim.length === 1 ? bizim : L;
}
// Rehberde söylenen kişi: komutansa makamıyla (tek kişiyse), değilse adı en çok benzeyen
function asKisiBul(hedef) {
  const K = MS.kisi || {};
  let en = null,
    es = 0;
  if (/(^| )komutan/.test(asSade(hedef))) {
    const L = asKomutanlar(hedef);
    if (L.length) return L.length === 1 ? L[0] : null;
    // "Murat komutan": görevi komutanlık olmayan (yazılmamış) kişi adıyla bulunur
    hedef = asSade(hedef)
      .replace(/(^| )komutan\w*(?= |$)/, ' ')
      .trim();
    if (!hedef || /(^| )(tabur|bolu[kg]|takim|birli[kg]|karargah|konvoy|arac|tank)/.test(hedef)) return null;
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
// "arkadaki araç", "en öndeki": yoldaki sırasına göre
const AS_ARAC_SIRA = /^(en )?((arka|son)|on|bas)(daki|deki|taki|[iu]m[iu]zdaki|[iu]m[iu]zdeki)( arac)?$/;
function asAracBul(hedef) {
  // konvoya katılmış telefonda ana araç da aranır: AR.L onu taşımaz
  const L_ = (AR.L || []).concat((watchId == null && AR.w != null && kdAna()) || []),
    sira = AS_ARAC_SIRA.exec(asSade(hedef));
  if (sira) {
    const G = L_.map(o => ({ o, g: asGoreli(o, true) }))
      .filter(x => x.g != null && (sira[3] ? x.g <= 0 : x.g > 0))
      .sort((a, b) => Math.abs(a.g) - Math.abs(b.g));
    return (G[sira[1] || /^(son|bas)$/.test(sira[2]) ? G.length - 1 : 0] || {}).o || null;
  }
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
/* Aracın güzergahta ana araca, ben: yürüten ya da konvoya katılmış bu telefona göre yeri (metre; eksi = geride); güzergah dışıysa null */
function asGoreli(o, ben) {
  try {
    if (!R.length || !o.ll) return null;
    if (o.ana) return gkBenGeri();
    if (gkBilinmez(o)) return null; // giderken susmuş (632)
    const x = projeKonvoy(o.ll),
      b = ben ? benimYolum() : null;
    if (x.off > 5000) return null;
    const f = gkFark(x.d, o, ben); // aynı andaki yerleri (632)
    return f != null ? f : b != null && watchId == null ? gkBana(o, x.d, b) : gkYeri(o, x.d, gkAnaMetre());
  } catch (_) {
    return null;
  }
}
/* "Bora git", "Muşa ne kadar var": yön eki almış il ya da ilçe adı (eksiz hâli) ya da ''. Adı ekli yazılışa benzeyen köy ve mahalle (Bora, Musa)
   bundan sonra aranır: konuşurken gidilecek yer hep ekli söylenir (v259) */
function asEkliIlce(q) {
  const s = String(q || '')
      .trim()
      .toLocaleLowerCase('tr-TR'),
    L_ = ilceListe().map(x => x.ad),
    var_ = a => L_.find(x => x.toLocaleLowerCase('tr-TR') === a) || '';
  if (!s || var_(s)) return '';
  const m = ['ya', 'ye', 'na', 'ne', 'a', 'e'].filter(e => s.endsWith(e)).map(e => var_(s.slice(0, -e.length)));
  return m.find(Boolean) || '';
}
/* "Çorum'dan Yozgat'a yol tarifi", "Çorum Yozgat arası kaç kilometre": iki yer (ikisi de bulunduysa [{ad, ll}, {ad, ll}], değilse null). İlki il
   ya da ilçe adıdır: "Dereden köyü" tek yerdir (v259) */
async function asIkiYer(h) {
  const t = String(h || '')
      .replace(/['’]/g, ' ')
      .trim(),
    m = /^(.+?)\s?[dt][ae]n\s+(\S.*)$/i.exec(t) || /^(.+?)(?:\s+(?:ile|ve))?\s+(\S+)\s+aras\S*$/i.exec(t),
    ad_ = m && m[1].toLocaleLowerCase('tr-TR'),
    a = m && ilceListe().find(x => x.ad.toLocaleLowerCase('tr-TR') === ad_),
    A = a && (await asYerBul(a.ad)),
    B = A && (await asYerBul(m[2]));
  return B ? [A, B] : null;
}
/* Söylenen yer: güzergahın noktaları ve konvoy araçları, sonra telefondaki yer verisi (514 yaAra; v261'den beri iki modda da), normal modda
   bulunamazsa internet. Güvenli modda (001) ve bağlantı yokken aranan yer dışarıya gönderilmez. Dönüş: {ad, ll} ya da null */
async function asYerBul(q, ikinci) {
  const L_ = yerYerel(q);
  if (L_ && L_.length) return { ad: L_[0].ad, ll: L_[0].ll };
  const ilce = !ikinci && asEkliIlce(q);
  if (ilce) return asYerBul(ilce, true);
  let D = [];
  try {
    D = await yaAra(q, true);
  } catch (_) {}
  // bir sözü tutmayan benzerleri, internette de bulunamazsa kabul edilir
  if (D.length && !D.zayif) return { ad: D[0].ad, ll: D[0].ll };
  if (!GUV && navigator.onLine !== false)
    try {
      const r = await fetch(
        'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=tr&accept-language=tr&q=' + encodeURIComponent(q)
      );
      const j = await r.json();
      if (j && j[0]) return { ad: j[0].display_name.split(',')[0], ll: [+j[0].lat, +j[0].lon] };
    } catch (_) {}
  if (D.length) return { ad: D[0].ad, ll: D[0].ll };
  if (!ikinci) {
    const q2 = String(q).replace(/(ya|ye|na|ne|a|e)$/i, '');
    if (q2 !== q && q2.length >= 3) return asYerBul(q2, true);
  }
  return null;
}
/* Bu telefonun kendi yeri. İzleyen telefonda son konum (lastFix) konvoyundur: "en yakın hastane" komutana konvoyun yanındakini söylüyordu (v259) */
async function asBenLL() {
  if (AR.w != null && AR.ll && watchId == null) return AR.ll;
  return ((await ytBenKonum()) || {}).ll || null;
}
// Konum yokken verilen cevap: izin kapalıysa nasıl açılacağı da ekrana gelir (302)
function asKonumYok(on = '') {
  if (!konumKapaliMi()) return asKonus(on + 'Konumunuz henüz alınamadı.');
  konumIzinYok();
  return asKonus(on + 'Telefonun konumu kapalı. Nasıl açılacağı ekranda yazıyor.');
}
// Konvoyun yeri: yürüten telefonda kendisi, izleyende gelen son konum (yoksa güzergahtaki yeri)
function asKonvoyLL() {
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
  yaz($('asBosMetin'), sr ? 'Mikrofona dokunup konuşun ya da yazın.' : 'Yazarak sorun ya da aşağıdaki örneklerden birine dokunun.');
  gizle($('asMik'), !sr);
  asBasKonusBagla($('asMik'));
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-is]');
    if (!b || !ov.contains(b)) return;
    const is = b.dataset.is;
    if (is === 'ornek') asOrnek(+b.dataset.no);
    else if (is === 'bekleIptal') asBekleIptal();
    else if (is === 'onayEvet') asOnayCevap(true, 1);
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
    asDinleBirak();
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
    if ($('asAkis').firstChild) asAsagi(); // sohbet yokken içerik baştan görünür
  });
  ov.addEventListener('pencere:kapandi', asKapandi);
}
// Asistan penceresini açar (içerik ilk açılışta kurulur)
function asPanelAc() {
  asPanelKur();
  if (!pencereAcikMi('asPanel')) {
    AS.dokundu = false;
    asCipYaz();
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
// Süren dinlemeyi bırakır (yazı yazıldı, düğmeye basıldı, pencere kapandı): duyulan söz işlenmez
function asDinleBirak() {
  if (!AS.dinle || !AS.r) return;
  AS.r._iptal = true;
  AS.r._sonra = null;
  try {
    AS.r.abort();
  } catch (_) {}
}
// Pencere hangi yolla kapanırsa kapansın: dinleme, geri sayım ve onay sorusu durur; kullanıcı kapattıysa okuma da susar
function asKapandi() {
  const kullanici = !AS.oto;
  clearTimeout(AS.kapT);
  clearTimeout(AS.devT);
  asDinleBirak();
  if (AS.bekle) {
    asBekleBitir();
    toast('Gönderim iptal edildi');
  }
  if (AS.onay) asOnayKapat();
  AS.metin = null; // "Ne yazayım?" sorusu (779)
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
  if (!sec.sessiz && !sec.ara) {
    SES.dedi = sec.soz || t; // "tekrar söyle" (774)
    if (AS.onay && !AS.onay.soz) AS.onay.soz = SES.dedi; // kart açılınca ilk okunan, sorunun kendisidir
  }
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
    sesOku(sec.soz || t, () => {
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
  const x = AS.ipucu[i];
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
  asDinleBirak();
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
// Yan etkili işlemi kullanıcıya sorar (ekranda "Evet, yap" / "Vazgeç"; sesli turda evet/hayır da dinlenir). alt, evet: kullanıcının kendi
// isteğinin alt satırı ve düğmeleri (772 intikali durdur); verilmezse öneri yapay zekânındır
function asOnaySor(k, ham, aciklama, alt, evet, hayir) {
  AS.onay = { k, ham, dinlendi: false, tip: k.tip, soru: aciklama, sec: [evet || 'Evet, yap', hayir || 'Vazgeç'], soz: '' };
  const o = $('asOnay'),
    e = o.querySelector('[data-is="onayEvet"]');
  yaz($('asOnayMetin'), aciklama);
  yaz(o.querySelector('small'), alt || 'Yapay zekânın önerdiği işlem. Yapayım mı?');
  yaz(e, evet || 'Evet, yap');
  e.classList.toggle('tehlike', !!k.tehlike); // geri alınamayan iş kırmızıdır (000 onaySor)
  e.classList.toggle('ana', !k.tehlike);
  yaz(o.querySelector('[data-is="onayHayir"]'), hayir || 'Vazgeç');
  gizle(o.querySelector('.satir-ik'), !!alt);
  gizle($('asOnay'), false);
  clearTimeout(AS.onayT);
  AS.onayT = setTimeout(
    () => {
      if (!AS.onay) return;
      asOnayKapat();
      if (!hayir || hayir === 'Vazgeç') asKonus('Onay gelmediği için işlem yapılmadı.', 4);
    },
    30000 + String(alt || '').length * 70
  ); // uzun açıklama okunurken süre dolmaz
  asAsagi();
}
// Onay kartını kapatır. evet: kart uygulamanın sorusuysa (774 asSoruluIs) ona verilen cevap
function asOnayKapat(evet) {
  const o = AS.onay;
  clearTimeout(AS.onayT);
  AS.onay = null;
  gizle($('asOnay'), true);
  if (o && o.k.cevap) o.k.cevap(evet);
}
// Onay cevabı: evet → işlem yapılır (geri sayımsız, ekrandaki onay sorusu atlanır); hayır → yapılmaz. parmak: düğmeye dokunuldu
async function asOnayCevap(evet, parmak) {
  const o = AS.onay;
  if (!o) return;
  asOnayKapat(evet);
  asDinleBirak();
  asTurBaslat();
  const tur = AS.aktif;
  AS.devTip = '';
  if (o.k.cevap && (evet || o.k.sec[1] !== 'Vazgeç')) return; // iş sürüyor, sonucunu başlatan söyler (774)
  if (!evet) return asKonus('Tamam, yapmıyorum.', 3);
  o.k.onayli = true;
  o.k.parmak = !!parmak;
  AS.isBitti = false;
  try {
    await asistanYap(o.k, o.ham);
  } catch (_) {
    if (tur === AS.aktif) asKonus('Bu işlem şu an yapılamadı.', 4);
  }
  if (tur !== AS.aktif) return; // bu arada yeni söz başladı
  AS.isBitti = true;
  asSonra();
}
/* Soruya verilen kısa cevaplar. "Evet"in yanında söylenen her söz tanınmalıdır (AS_EVET_YANI ya da sorunun kendi sözleri): "tamam ama sonra",
   "evet, on dakika sonra" güzergahı bütün telefonlardan siliyor, intikali başlatıyordu */
const AS_EVET =
    /^((hadi|haydi|simdi|hemen|artik|lutfen|hisar|asistan|komutanim|ee?|ha|aa?|iyi|o zaman) )*(evet|tamam(dir)?|olur|olsun|onay\w*|yap\w*|gonder\w*|ilet\w*|basla\w*|tabii?|peki|elbette|aynen|kesinlikle|dogru\w*|uygun\w*)( |$)/,
  AS_EVET_YANI =
    /^(evet|hadi|haydi|tamam\w*|olur|olsun|tabii?|ki|peki|elbette|aynen|kesinlikle|dogru\w*|uygun\w*|simdi|hemen|artik|lutfen|hisar|asistan|komutanim|abim?|hocam|kardesim|ya|be|ee?|ha|aa?|iyi|guzel|o|zaman|onu|bunu|sunu|bu|hepsini|bence|zaten|biz|ben|sen|da|de|bir|gitsin|gidelim|gidiyoruz|bakalim|istiyor\w*|isterim|devam|hareket|yola|(cik|yap|ed|et|ver|gonder|ilet|onay|basla|kur|ac|sil|durdu|bitir|kaldir|degis|surdur|uygula|hazir)\w*)$/,
  // "yapma", "göndermiyorum", "bildirilmesin", "eklemeyelim"; "yapmak istiyorum" hayır değildir. Yeni düğmenin fiili buraya da yazılır
  AS_HAYIR =
    /(^| )(hayir|olmaz|yok|dur|durdur|sakin|bos ?ver\w*|vazgec\w*|iptal\w*|isteme\w*|istemi\w*|gerekm\w*|degil|kalsin|dursun)( |$)|(^| )(yap|gonder|onayla|ilet|yaz|basla|baslat|durdur|bitir|ver|et|sil|ayril|al|cik|cikar|kaldir|degistir|kur|ac|kapat|uygula|surdur|temizle|gizle|isaretle|bosalt|birak|git|gir|gec|bildir|duyur|ekle|sifirla|reddet|ugra|koy|sec|paylas|yukle)(m[ae](?!k)|m[iu]yo)\w*|\w{2}(m[iu]yor\w*|m[ae](s[iu]n(l[ae]r)?|y[ae]l[iu]m|y[iu]n([iu]z)?|y[ae]y[iu]m|y[ae]c[ae]\w*))( |$)|^((ya|aman|hadi) )*neyse$/,
  AS_KOSUL =
    /(^| )(ama|ancak|fakat|lakin|yalniz|yalnizca|sadece|once|sonra\w*|birazdan|biraz|az|daha|bekle\w*|dakika\w*|dk|saniye\w*|saat\w*|yarin|aksam\w*|henuz|belki|galiba|sanirim|herhalde|eger|\w+[iu]nc[ae]|\w+[aei]rs[ae]\w*)( |$)/,
  // "birazdan", "bir dakika bekle", "sonra çıkarız": şimdi değil
  AS_SIMDI_DEGIL = new RegExp(
    '^(?=.*(?:^| )(?:bekle|sonra|birazdan|dakika|saniye|henuz|simdilik|yarin|aksam))(?:(?:dur|biraz\\w*|az|daha|bir|hele|lutfen|\\d+|yarim|' +
      AS_RAKAM +
      '|bekle\\w*|sonra\\w*|dakika\\w*|dk|saniye\\w*|henuz|simdilik|yarin|aksam\\w*|(?:cik|yap|basla|sil|gonder|bak|ed|gid)\\w*)(?: |$))+$'
  );
/* Cevabı çözer: evet → true, hayır → false; ne dendiği belli değilse ("tamam ama sonra", iki işten hangisi olduğunu söylemeyen "evet") 0: soru
   yinelenir; cevap değilse null. k: sorulan iş { tip, soru, sec: düğmeleri }; durdurmak sorulduysa "durdur" evettir (772) */
function asEvetHayir(t, k) {
  let s = asSade(t).replace(/(^| )(sorun|problem|sikinti|sakinca\w*|mahsur\w*) (yok|degil|olmaz)(?= |$)/g, '$1olur');
  const sec = ((k && k.sec) || []).map(x => asSade(x).split(' ')),
    son = sec.length ? sec[0][sec[0].length - 1].slice(0, 5) : '', // düğmenin son sözü: "sil", "yeniden başlat"
    durdur = /(^| )(durdur|bitir)(?= |$)/g,
    var_ = w => new RegExp('(^| )' + (w.length < 5 ? w + '(y[iu]|s[iu]\\w*)?( |$)' : w.slice(0, 5))).test(s),
    say = (L, r) => L.filter(w => w !== 'intikal' && var_(w)).length + r.test(s);
  if (((k && k.tip === 'intikalDur') || /^(durdu|bitir)/.test(son)) && s.search(durdur) >= 0)
    s = ('evet ' + s.replace(durdur, '').trim()).trim();
  if (sec.length && !/^(vazgec|hayir)/.test(sec[1][0])) {
    // iki işten biri ("Yeni intikal" ya da "Öncekini sürdür"): hangisi olduğu açıkça söylenmelidir; "yeniden sor", "yeni değil" cevap değildir
    const e = say(sec[0], /(^| )(bastan|sifirdan)( |$)/),
      h = say(sec[1], /(^| )(devam|eski\w*|onceki\w*|yarim\w*|kaldig\w*)( |$)/),
      belirsiz =
        AS_KOSUL.test(s) ||
        /(^| )(degil|istem\w*|olmasin|hangi\w*|m[iu]|yeniden|tekrar)( |$)|\w{2}m[ae](y[ae]l[iu]m|y[iu]n|s[iu]n)?( |$)/.test(s);
    if (e !== h && !belirsiz) return e > h;
    return e ||
      h ||
      AS_SIMDI_DEGIL.test(s) ||
      /^(evet|hayir|tamam|olur|peki|yok|hangi\w*|hic\w*|ikisi\w*|bilmi\w*|fark\w*)( |$)|(^| )yeniden (basla|sor|soyle|oku)/.test(s)
      ? 0
      : null;
  }
  // önce "hayır": "yapma", "gönderme", "onaylamıyorum" evet sözüyle başlar; v258'de "gönderme" deyince mesaj gidiyordu
  if (AS_HAYIR.test(s)) return false;
  if (asSoruMu(s)) return null;
  const evet = AS_EVET.test(s),
    W = s.split(' '),
    icinde = (w, L) => L.includes(w) || (w.length > 2 && L.some(q => q.length > 2 && (w.startsWith(q.slice(0, 5)) || q.startsWith(w))));
  if (!evet) {
    // "birazdan"; "Hayır, molada" düğmesi olan soruda "molada"
    if (AS_SIMDI_DEGIL.test(s) || (sec.length && sec[1].length > 1 && W.every(w => icinde(w, sec[1]) || /^(hala|daha)$/.test(w))))
      return false;
    if (!son || !new RegExp('(^| )' + son + '\\w*( |$)').test(s)) return null;
  }
  if (AS_KOSUL.test(s)) return 0;
  const Q = asSade((k && k.soru) || '')
    .split(' ')
    .concat(...sec);
  return W.every(w => AS_EVET_YANI.test(w) || icinde(w, Q)) ? true : evet ? 0 : null;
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
  const L = (store.get('it_hatirlat') || []).filter(h => h && +h.t).sort((a, b) => a.t - b.t);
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
              ilkBuyuk(gunAdi(+h.t) || 'bugün') +
              ' ' +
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
  if (!(await onay('Hatırlatma silinsin mi?', (L[i].metin || 'Hatırlatma') + ' · ' + saatGun(t), { evet: 'Sil', tehlike: true }))) return;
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
/* Şu anki öneriler: geride kalan araç, uzun süre molasız, gün batımından sonra varış. Yaklaşan nokta öneri değildir: adı ve uzaklığı sürüş
   bandında yazar (100, 512); iki yerde birden yazıyor, konum kesilince eskisi kalıyordu */
function onerHesap() {
  const L_ = [];
  if (!asIntikalVar()) return L_;
  const now = Date.now();
  try {
    const geri = (c, ad_, m, duruyor, ll) =>
      L_.push({
        k: 'gr' + c + '_' + Math.floor(m / 5000),
        ik: 'kamyon',
        ton: 'uyari',
        ad: ad_,
        alt: kmYaz(m) + ' geride' + (duruyor ? ' · duruyor' : '') + ' · haritada göster',
        m: ad_ + ', ' + kmYaz(m) + ' geride',
        is: () => aracHaritadaGoster(ll)
      });
    if (watchId == null && gkAnaAra() && KD.uyA !== gkAnah(GK_ANA, 'g')) {
      const a = kdAna(); // yolda kalan ana araç
      geri('ana', a.plaka, gkAnaAra(), a.sp <= 1.5, a.ll);
    }
    gkTek(AR.L || []).forEach(o => {
      if (o.tur === 'bagimsiz' || o.tur === 'kisi' || !o.t || now - o.t > 10 * 60000) return;
      const g = asGoreli(o);
      // konvoydan kopan araç (632) yetişene dek; haberi şeritte dururken iki kez yazılmaz
      if (g != null && o._a > (gkGeride(o) ? GK_YAKIN : 5000) && ![gkAnah(o, 'g'), gkAnah(o, 'd')].includes(KD.uyA))
        geri(o.c, o.plaka || o.ad || 'Bir araç', -g, o.sp <= 1.5, o.ll);
    });
  } catch (_) {}
  /* hava riski zaten 'YOLDA' satırında gösteriliyor: öneri olarak tekrarlanmaz */
  try {
    // mola yeri bildirilmişse (455) önerilecek bir şey yoktur
    if (watchId != null && !yolMola() && !myYer()) {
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
        const sa = Math.floor(g / 3600e3),
          onde = myAdaylar()[0];
        L_.push({
          k: 'ml' + Math.floor(g / (2 * 3600e3)) + '_' + ref,
          ik: 'kahve',
          ton: 'uyari',
          ad: sa + ' saattir mola verilmedi',
          alt: onde ? 'Önünüzdeki tesislerden seçin' : 'Mola önerilir · başlatmak için dokunun',
          m: sa + ' saattir mola verilmedi · ' + (onde ? poiAd(onde) + ' ' + kmYaz(onde.d - guzYol().a) + ' ileride' : 'mola önerilir'),
          is: molaSor
        });
      }
    }
  } catch (_) {}
  try {
    // gün ışığı satırıyla (210 varisKaranlik) aynı koşul
    const o = varisKaranlik(asKonvoyLL(), now);
    if (o && o.bat)
      L_.push({
        k: 'kr' + new Date().toDateString(),
        ik: 'ay',
        ton: 'bilgi',
        // saat adın yanında yazınca varış saati sanılıyordu
        ad: 'Varış karanlıkta olacak',
        alt: 'Gün batımı ' + hm(o.bat) + ' · farları kontrol edin',
        m: 'Varış karanlıkta olacak · gün batımı ' + hm(o.bat),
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
