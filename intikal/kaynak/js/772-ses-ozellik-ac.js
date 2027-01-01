/* ===== Özellikler sesle açılır (v269) =====
   "planları aç", "harekât merkezini göster", "gece görüşünü kapat", "hız ihlalleri nerede": "Tümü"nde satırı olan her özellik, satırının adıyla
   (560 MENU_AD) ya da eş anlamlısıyla (MENU_ARA) söylenince açılır; yeni satır için burada yapılacak iş yoktur. Önceden hiçbiri anlaşılmıyordu,
   "mesajları aç" konvoya "aç" diye mesaj gönderiyordu. İşi satırın kendisi yapar (dokunulmuş gibi): yetki ve durum kuralları onundur.
   Söz yalnız özelliğin adından, bir fiilden ve dolgudan oluşuyorsa sayılır; tanınmayan tek kelime bile varsa başka bir şey söylenmiştir. */

/* Satır adından başka kesin adlar ("|" ile ayrılır; tam ad gibi sayılır). Küçük harfle başlayanlardan b ve an ile başlamayanlar satırı olmayan
   yerlerdir (OZS_YER) */
const OZS_AD = {
  tumu: 'tümü|menü|bütün özellikler|tüm özellikler|özellikler|uygulama menüsü',
  ayar: 'ayarlar|uygulama ayarları|bütün ayarlar',
  harita: 'harita|büyük harita|tam ekran harita',
  ev: 'ana ekran|ana sayfa|anasayfa|ana menü|başlangıç ekranı',
  nokta: 'noktalar|kontrol noktaları|güzergah noktaları|nokta listesi',
  aracim: 'araç değiştir|araç seç|araç seçimi|hangi araçtayım|aracımın tipi|araç tipi|araç tipi değiştir',
  konum: 'konum|konum izni|konum izni ver|konuma izin ver|konumum|yerim|bulunduğum yer|gps',
  pencere: 'pencere|bütün pencereler|geri|her şey|hepsi',
  bNot: 'bilgi notu|not',
  anMesaj: 'mesajlar|mesaj kutusu|gelen kutusu|konvoy mesajları|sohbet',
  bKonvoyIzle: 'uzaktan izle|konvoyu takip et|konvoy takibi',
  bGorev: 'görev izni|göreve çıkış|izin başvurusu|hareket izni|görev başvurusu',
  bHizli: 'yeni konvoy|yeni intikal|konvoy kur',
  bDuzenle: 'güzergah değiştir|rota düzenle|rota değiştir|durak ekle|nokta ekle|duraklar|güzergah düzenleyici|güzergah ayarları',
  bPlan: 'kayıtlı planlar|plan düzenle|kayıtlı güzergahlar|eski güzergahlar|dönüş planı|güzergah planları',
  bKonak: 'konaklama|konaklama planı',
  bRapor: 'rapor|rapor pdf|çizelge|intikal çizelgesi|yol kağıdı|pdf',
  bKart: 'intikal görseli|paylaşım görseli',
  bTk: 'intikali tekrar oynat|intikali tekrar izle|baştan izle',
  bSonInt: 'intikaller|intikal geçmişi|intikal arşivi|arşiv',
  bKural: 'hız kuralları|yol kuralları|trafik kuralları|emniyet ve hız kuralları',
  bKd: 'konvoy|araçlar|konvoydaki araçlar|araç listesi|konvoy listesi',
  bHm: 'komuta merkezi|komuta ekranı',
  bHz: 'hız aşımları|hız cezaları|hız ihlali kayıtları',
  bForm: 'form 110|kontrol listeleri|kontrol listesi|araç kontrol formu|emniyet formları',
  bAracDavet: 'davet linki|davet linki gönder|davet linki paylaş|araç davet et|sürücü davet et|davet gönder',
  bAracKatil: 'konvoya katıl|araç olarak katıl|araca gir',
  bYt: 'navigasyon|yol tarif',
  bFit: 'güzergah|tüm güzergah|bütün yol|rota|güzergahın tamamı',
  bFollow: 'aracı izle|arabayı takip et|otobüsü takip et|araç takibi|beni takip et',
  bPoi: 'yerler|yakındaki yerler|haritadaki yerler|yol üstündeki yerler|yer süzgeci',
  bOlc: 'cetvel|mesafe ölçer|uzaklık ölç|mesafe ölçümü',
  bIndir: 'harita indir|çevrimdışı harita indir|internetsiz harita|harita indirme',
  bGG: 'gece görüş modu|gece görüşü modu|gece kipi',
  bSes: 'sesli okuma|sesli uyarı|uyarı sesleri|uygulama sesi',
  bYonT: 'sesli yön|yön tarifi sesi|yol tarifi sesi',
  bSesSec: 'ses ayarları|ses seçimi|ses seçenekleri|ses değiştir|okuyan ses|asistan sesi|sesi değiştir',
  bProfil: 'profil|hesabım|profil bilgilerim|kişisel bilgiler',
  bIzl: 'hesaplar ve izleyenler|izleyenler|kim izliyor|beni kim izliyor|bizi kim izliyor|kaç kişi izliyor|kimler izliyor|kişiler|üyeler|kullanıcılar|hesap listesi',
  bCanli: 'konum paylaş|konumumu paylaş|canlı konum paylaş|konum paylaşımı|canlı konum paylaşımı',
  bKonumBildir: 'konum bildirimleri|konum haber',
  bBildM: 'telefon bildirimleri|bildirim izni|bildirim ayarları',
  bYon: 'yetkiler|yönetim paneli|yönetici paneli|yetki ayarları',
  bSarj:
    'şarj ekranı|şarj tasarruf ekranı|siyah ekran|ekranı karart|pil tasarrufu|batarya tasarrufu|' +
    'arka plan takibi|kilitliyken takip|arka planda konum|kilit ekranında konum',
  bGorunum: 'tema|renkler|uygulama teması',
  bOrnek: 'örnek intikal|örnek sürüşe geç|gösterim kipi|gösterim sürüşü|tanıtım sürüşü|deneme sürüşü|prova sürüşü|simülasyon',
  bKapali: 'kapalı mod|gizli intikal|yayınsız intikal|konum göndermeden intikal|kapalı intikale geç|kapalı intikali aç',
  bGuvenlik: 'güvenlik|güvenli mod|gizlilik|uygulama güvenliği|veri güvenliği|konumum nereye gidiyor|telefon nereye bağlanıyor',
  bAyar: 'not biçimi|bilgi notu şablonu|bilgi notu ayarları|not ayarları',
  bGuncel: 'güncelle|güncelleme|yeni sürüm|sürüm güncelle|güncelleme var mı|yeni sürüm var mı|güncellemeleri denetle',
  bYolBildir: 'bildirim gönder|olay bildir|yol durumu bildir',
  bYerAra: 'arama|yer arama|arama yap|adres ara|adres bul|yer bul',
  bKatman: 'harita katmanları|katmanlar|harita görünümü|harita türleri|harita türünü değiştir|harita değiştir'
};
// Tek başına söylenince bir özelliğin adı sayılmayan genel sözler ("hızı göster", "merkez nerede", "çıkışı göster" özelliğin adı değildir)
const OZS_GENEL =
  'hız hızlı yol yolda yer mola konum nokta mesafe araç uygulama takip intikal konvoy güzergah harita merkez durum bütün durak ekle bildir izle sesli gece canlı ara tekrar mod kontrol bilgi çıkış giriş kaza olay tehlike sürücü komutan kişi liste gece gündüz yaya telefon'
    .split(' ')
    .map(asSade);
// Dokununca açılan bir ekran değil, bir hâl değişir: yalnız açıkça "aç" ya da "kapat" denirse yapılır
const OZS_DEGISEN = ['bGG', 'bSes', 'bYonT', 'bFollow', 'bKapali', 'bSarj', 'bCanli', 'bSurukle', 'bYonDegis', 'bGuncel', 'bOrnek'];
const OZS_DOLGU =
  /^(bana|bize|benim|bizim|lutfen|hemen|simdi|bir|bi|bu|su|o|bunu|sunu|onu|ya|de|da|ki|ve|ile|icin|abi|komutanim|hadi|haydi|artik|tamam|peki|yeniden|uygulamada|ekranda|cabuk|hizlica|olarak|m[iu]s[iu]n\w*|m[iu]y[iu][mz]|istiyorum|isterim|n?[iu]n?|y[iu]|n?[ae]|y[ae]|d[ae]n)$/;
// "… ekranını", "… sayfasına", "… listesini": adın parçası değilse atılır
const OZS_TUR = /^(ekran|sayfa|pencere|menu|liste|bolum|ozelli[kg]|kis(i)?m|sekme|dugme|buton|secene[kg])\w*$/;
const OZS_EK2 =
  '(?:ar|er|ir|ur|r|in|un|yin|yun|sana|sene|alim|elim|yalim|yelim|ayim|eyim|m[ae]k|iver\\w*|uver\\w*|[ae]bil\\w*|y[ae]bil\\w*)?';
const OZS_FIILLER = '(?:ac|goster|getir|gir|git|gid|gec|listele|bak|gor|cagir|calistir|baslat|kur|olustur|al|don|yap|cikar|etkinlestir)';
const OZS_AC = new RegExp('^' + OZS_FIILLER + OZS_EK2 + '$');
// "nerede", "nasıl açılır", "nereden açarım", "bulamıyorum"
const OZS_BUL = new RegExp(
  '^(?:nerede(?:n|ki)?|nerden?|nasil|hani|kayboldu|ac(?:iliyor|ilacak|acag\\w*)|bul(?:ur\\w*|unur|unuyor|am\\w*|abil\\w*)|gorem\\w*|gorunm[iue]\\w*|kullan(?:ilir|ir[iu][mz])|' +
    OZS_FIILLER +
    '(?:[iu]?[ln][iu]r|[aeiu]?r[iu][mz]))$'
);
const OZS_KAPAT = new RegExp('^(?:(?:kapat|kapa|sondur|sustur|durdur|bitir|birak|kes|gizle)' + OZS_EK2 + ')$');
const OZS_YOK = /^(ac|goster|getir|gir|git|gec|listele|baslat|kur|olustur|kapat|kapa|calistir|durdur|bitir|birak)m[ae](y[iu]n\w*|sin\w*)?$/;
// Adı bir iş olan özellik fiilsiz de yapılır: "uygulamayı güncelle", "aracı takip et", "konumumu paylaş"
const OZS_FIIL =
  /^(izle|duzenle|oynat|ekle|katil|et|olc|surukle|guncelle|paylas|indir|degistir|bildir|sec|ara|karart|gonder)(r|ir|er|ar|elim|alim|yelim|yalim|m[ae]k|yin|in)?$/;
// Özelliğin kendi penceresinde yapılan işler: "raporu yazdır", "çizelgeyi nasıl gönderirim", "hız ihlallerini sil" o pencereyi açar
const OZS_ICTE =
    /^(gonder|paylas|yazdir|kaydet|indir|hazirla|cikart|oku|sil|temizle|toplu)([iea]?r([iu][mz])?|[iu]?n|yin|[ae]lim|y[ae]lim)?$/,
  OZS_ICTELI = { bRapor: /^[^st]/, bKart: /^[^st]/, bHz: /^[st]/ };

/* ---- söz ile adın karşılaştırılması ---- */
// Yumuşayan ünsüz bir sayılır: "durağı" ~ "durak", "takibi" ~ "takip"; baş harf yumuşamaz ("gir" ile "kırmızı" bir değildir)
const ozsSert = w => w.slice(0, 1) + w.slice(1).replace(/[gbd]/g, c => ({ g: 'k', b: 'p', d: 't' })[c]);
const OZS_CEKIM =
  /^(l[ae]r)?([iu]m[iu]z|[iu]n[iu]z|m[iu]z|n[iu]z|[iu]m|[iu]n|s[iu]n?|[iu]|m|n)?(n?[iu]n|n?[iu]|y[iu]|n?[ae]|y[ae]|n?t[ae]n?|l[iu]|yl[ae]|l[ae])?(k[iu](l[ae]r[iu]?n?[iu]?)?)?$/;
// addaki fiilin türevi: "düzenle" → "düzenleyici", "düzenlemek"; "izle" → "izleyelim"
const OZS_TUREV =
  /^(y?[iu]c[iu](y[iu]|s[iu]n?[iu]?|n[iu])?|m[ae]k?(y[iu]|y[ae]|s[iu]n?[iu]?|n[iu]n)?|y?[ae]l[iu]m|y?[ae]y[iu]m|[aeiu]?r([iu]m|[iu]z)?|[iu]?[ln][iu]r|y?[ae]p[iu]l\w*|y?[iu]n(iz)?|t[iu]r\w*|s[ae]n[ae])$/;
// İki söz ekleri dışında aynıysa ortak başın boyu, değilse 0
function ozsAyni(w, v) {
  w = ozsSert(w);
  v = ozsSert(v);
  let n = 0;
  while (n < w.length && w[n] === v[n]) n++;
  if (n < 3 && v !== 'et') return w === v ? n : 0; // "ek" ile "ekmek" bir değildir; "takip et" ise "takip etme"dir de
  if (n < 2) return 0;
  const a = w.slice(n),
    b = v.slice(n);
  // adın kendi eki çoğul ya da iyeliktir: "arama" ile "arayı", "hızlı" ile "hızı" bir değildir
  return (OZS_CEKIM.test(a) && OZS_CEKIM.test(b) && !/^(m[ae]|l[iu])$/.test(b)) || (!b && OZS_TUREV.test(a)) ? n : 0;
}
const OZS = { L: null };
function ozsListe() {
  const soz = t =>
    asSade(t)
      .split(' ')
      .filter(w => w && w !== 've');
  return (OZS.L =
    OZS.L ||
    [...new Set(Object.keys(MENU_AD).concat(Object.keys(OZS_AD)))].map(id => ({
      id,
      ad: soz(MENU_AD[id] || ''),
      ek: (OZS_AD[id] || '').split('|').filter(Boolean).map(soz),
      ara: soz(MENU_ARA[id] || '')
    })));
}
/* W sözleri hangi özelliği anlatıyor: { p, L }. p: 3 tam adı ("harekât merkezi"), 2 adının bir parçası ("planlar", "raporu"), 1 eş anlamlısı.
   Eşitlikte sözle en çok örtüşen ad kazanır ("hesabım" profildir, "hesaplar" listedir) */
function ozsBul(W) {
  let en = 0,
    p = 0,
    L = [];
  if (!W.length) return { p, L };
  const uy = (w, N) => N.reduce((e, v) => Math.max(e, ozsAyni(w, v)), 0),
    puan = N => {
      const u = W.map(w => uy(w, N));
      return u.every(Boolean) ? u.reduce((a, b) => a + b, 0) : 0;
    },
    tam = N => N.length > 0 && N.every(v => W.some(w => ozsAyni(w, v))),
    ozgu = W.some(w => !OZS_GENEL.some(g => ozsAyni(w, g)));
  for (const o of ozsListe()) {
    let q = 0,
      s = 0;
    for (const N of [o.ad, ...o.ek]) if (tam(N)) s = Math.max(s, puan(N));
    if (s) q = 3;
    else if (ozgu && (s = puan(o.ad))) q = 2;
    else if (ozgu && (s = puan(o.ad.concat(o.ara)))) q = 1;
    const t = q * 1000 + s;
    if (!q || t < en) continue;
    if (t > en) {
      en = t;
      p = q;
      L = [];
    }
    L.push(o.id);
  }
  return { p, L };
}

/* ---- sözden işe ---- */
const OZS_ON =
    '^(?:(?:hadi|haydi|artik|simdi|hemen|tamam|peki|komutanim|lutfen|biz|bizde|hazirsa(?:k|n|n[iu]z)|musaitsen(?:iz)?|izin verirsen(?:iz)?|izninizle|musaadenizle) )*',
  OZS_SON = '(?: (?:lutfen|komutanim|artik|hemen|simdi|m[iu]s[iu]n\\w*|istiyorum))*$',
  OZS_SEFER =
    '(?:(?:bu|yeni|sesli|hazir|hazirlanan|bekleyen|planlanan|siradaki|ayni|bugunku) )?(?:intikal|taki[bp]|yayin|yolculu[kg]|sefer|konvoyu)\\w*';
// "yola çık", "intikali başlat"; "yola çıkıyoruz" da intikal yokken budur (780 molaBit)
const OZS_BASLA = new RegExp(
  OZS_ON +
    '(?:yola (?:cik|koyul)(?:alim|ar|abilir|mak|in)?|gidelim|basla(?:t|yalim)?|(?:' +
    OZS_SEFER +
    '|hareketi) basla(?:t(?:alim|ir|in|mak)?|sin|yalim)?|(?:harekete|intikale|yola) (?:basla|gec)(?:yalim|elim|r)?|hareket edelim)' +
    OZS_SON
);
// "yol tarifini başlat", "yönlendirmeyi aç": ekrandaki yol tarifi (774 asYtBasla)
const OZS_YT_BASLA = new RegExp(
  OZS_ON +
    '(?:(?:yol tarif|navigasyon|yonlendirme|tarif)\\w* basla(?:t(?:alim|ir|in|mak)?|sin|yalim)?|yonlendirme\\w* ac(?:alim|ar|in)?)' +
    OZS_SON
);
/* "Ilgaz'a konvoy kur", "Ilgaz'a yola çıkıyoruz", "Ilgaz için intikal başlat": varışı söylenen hızlı konvoy (780 yolTarifi `kon`). Yerin adı
   yönelme ekiyle ya da "için" ile söylenir; zaman ve kişi ("haftaya", "komutana") yer değildir, "göreve", "kışlaya" hazır güzergahtır */
const OZS_VARIS = new RegExp(
    '^((?:\\w+ ){0,5}?(?:\\w+ (?:y|n)?[ae]|\\w{2,}[ae]|\\w+ icin))(?: (?:dogru|kadar|bir|yeni|hizli|izinsiz))* ' +
      '(?:yola (?:cik(?:tik|tim)?|koyul(?:duk)?)|hareket (?:ed|ettik|ettim)|(?:(?:konvoy|intikal|sefer|yolculu[kg])\\w* (?:kur|olustur|hazirla|baslat?|yap)|intikal ed|(?:intikale|harekete) (?:cik|gec|basla)))' +
      '(?:[aeiu]?y?[ae]l[iu]m|[aeiu]?r|y?[iu]n|[iu]?yoru[mz]|y?[ae]ca[gk]\\w*|y?[ae]ce[gk]\\w*|m[ae]k)?' +
      OZS_SON
  ),
  OZS_VARIS_GENEL = /(^| )(gorev|mesai|birlig|kisla|garaj|devriye|egitim|tatbikat|operasyon|ev|is)([iu]?m[iu]z)?(y?[ae]|ine)$/,
  OZS_VARIS_DEGIL =
    /(^| )(ne|kac\w*|hangi|kim\w*|nasil|neden|yarin\w*|hafta\w*|bugun\w*|sabah\w*|aksam\w*|gece\w*|ogle\w*|saat\w*|dakika\w*|sonra\w*|once|onda|birde|gun|ay|donus\w*|gidis\w*|mola\w*|araca|araclar\w*|konvoya|gruba|herkes\w*|komutan\w*|soyle\w*|yaz\w*|bildir\w*|ilet\w*|haber\w*|bilgi\w*|mesaj\w*|telefon\w*|harita\w*|(bura|ora|sura|nere)ya|hareket\w*|intikal\w*|sefer\w*|yola|birlikte|beraber|topluca|sirayla|araclarla|\w*aracla|arabayla|otobusle|konvoyla|ekiple|personelle|yavasca|hizlica)( |$)|[iu]nd[ae]$|(^| )d[ae]$|(^| )(pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)(si)? (?!(y|n)?[ae]( |$))\w/;
const OZS_DUR = new RegExp(
  OZS_ON +
    OZS_SEFER +
    ' (?:bitir|durdur|sonlandir|kapat|tamamla|kes|birak)(?:elim|alim|yalim|ir|ar|r|in|yin|dik|tik|mek|mak)?' +
    OZS_SON +
    '|' +
    OZS_ON +
    '(?:(?:bu )?intikal(?:imiz)? (?:bitti|tamamlandi|sona erdi)|konvoydan (?:ayril|cik)(?:alim|ir|mak)?|aractan ayril(?:alim|ir|mak)?)' +
    OZS_SON
);
const OZS_IZLE = new RegExp(
  OZS_ON + '(?:(?:konvoyu?|araci|uzaktan) )?izleme(?:yi|m|mi|sini)? (?:birak|durdur|kapat|bitir|kes)(?:alim|elim|ir|in)?' + OZS_SON
);
/* "dönüşe geç", "gidiş güzergahını aç", "dönüşü başlat"; "yönü değiştir" */
const OZS_YON_SOZ = new RegExp(
  OZS_ON +
    '(donus|gidis)\\w*(?: (?:yol|guzergah|yon|intikal)\\w*)?(?: (ac|goster|gec|cevir|sec|getir|yukle|baslat|basla)(?:elim|alim|yalim|ir|er|ar|in|r)?)' +
    OZS_SON
);
const OZS_YON_DEGIS = new RegExp(
  OZS_ON +
    '(?:(?:guzergah\\w*|intikal\\w*|gidis donus\\w*) )?(?:yon\\w* (?:degistir|cevir)|(?:guzergah\\w*|rota\\w*) (?:ters(?:ine)? )?cevir)(?:elim|ir|in)?' +
    OZS_SON
);
// Profil penceresindeki işler: "çıkış yap", "hesaptan çık", "şifremi değiştir"
const OZS_HESAP = new RegExp(
  OZS_ON +
    '(?:(?:hesa(?:b|p)\\w* |oturumdan )?cikis yap|(?:hesaptan|hesabimdan|oturumdan) cik|oturum\\w* (?:ac|kapat)|(?:hesa(?:b|p)\\w* )?giris yap|' +
    '(?:sifre|parola|rutbe|birli[kg])\\w* degistir)(?:alim|elim|ir|ar|mak|mek)?' +
    OZS_SON
);
// "konvoy kur", "yeni intikal oluştur", "nasıl konvoy kurarım": nereye gidileceği sorulur
const OZS_KUR = new RegExp(
  OZS_ON +
    '(?:nasil )?(?:(?:yeni|hizli|izinli|izinsiz) )*(?:konvoy|intikal|guzergah|rota)(?:u|i|yi)? (?:nasil )?(?:kur|olustur|hazirla|yap)(?:alim|ar|r|ur|in|un|mak|ar[iu][mz]|r[iu][mz]|ur[iu][mz]|[iu]?l[iu]r)?' +
    OZS_SON
);
// "koyu temaya geç", "görünümü açık yap", "otomatik tema"
function ozsTema(s) {
  const W = s.split(' '),
    kalan = W.filter(
      w =>
        !OZS_DOLGU.test(w) &&
        !OZS_AC.test(w) &&
        !/^(tema|gorunum|ren[kg]|koyu|karanlik|siyah|acik|aydinlik|beyaz|otomatik|kendiliginden|yap|olsun|sec|cevir|degistir|kullan|mod)/.test(
          w
        )
    );
  if (kalan.length || !W.some(w => /^(tema|gorunum)/.test(w))) return '';
  return /(^| )(koyu|karanlik|siyah)/.test(s)
    ? 'koyu'
    : /(^| )(acik|aydinlik|beyaz)( |$)(?!m[iu])/.test(s)
      ? 'acik'
      : /otomatik|kendiliginden/.test(s)
        ? 'oto'
        : '';
}
/* Söz bir özelliği mi anlatıyor; değilse null. gevsek 0: öbür komutlardan önce bakılır, adı (ya da fiille bir parçası) söylenmişse; 1: hiçbir
   komut tanınmayınca, eş anlamlısı da sayılır. ne: 'ac' | 'kapat' | 'bul' ("nerede", "nasıl açılır") | 'soru' ("açık mı") | '' (yalnız adı) */
function asOzellik(ham, s, gevsek) {
  s = s.replace(/^((hey|hisar|asistan) )+(?=\w)/, ''); // "hisar, planları aç"
  if (!gevsek) {
    if (OZS_YT_BASLA.test(s)) return { tip: 'yolaCik', yt: 1 };
    if (OZS_BASLA.test(s)) return /intikal|taki[bp]|yayin|yolculu|sefer|konvoy/.test(s) ? { tip: 'yolaCik', sefer: 1 } : { tip: 'yolaCik' };
    // "yarın intikali başlat", "8'de dönüşü başlat": şimdi başlamaz
    const on = new RegExp(OZS_ON).exec(s)[0].length, // "hadi", "izninizle"
      z = on + asVakit(s.slice(on));
    if (z > on && (OZS_BASLA.test(s.slice(z)) || OZS_YON_SOZ.test(s.slice(z)))) return { tip: 'sonraya', mola: false };
    const v = OZS_VARIS.exec(s);
    if (v) {
      /* "8'de Ilgaz'a konvoy kur": yerin adı zamansızdır. "8'de Ilgaz'a yola çıkıyoruz", "dün Ilgaz'a yola çıktık": konvoy da kurulmaz (770
         asIleriMi) */
      const cikis = /yola (cik|koyul)|hareket e/.test(s.slice(v[1].length)),
        bas = Math.min(z, v[1].length),
        ic = AS_VAKIT_ICI.exec(v[1].slice(bas)),
        son = ic ? bas + ic.index : v[1].length,
        yer = v[1].slice(bas, son),
        ileri = /[ae]c[ae][gk]\w*( |$)/.test(s.slice(v[1].length)) || z > on || !!ic || undefined;
      if (yer && !OZS_VARIS_DEGIL.test(yer) && !(cikis && (z > on || ic || AS_GECMIS.test(v[1] + ' ')))) {
        if (OZS_VARIS_GENEL.test(yer)) return ileri ? { tip: 'sonraya', mola: false } : { tip: 'yolaCik' };
        const hedef = asEkSil(
          asOzgun(ham, s, bas, son)
            .replace(
              /(^| )(bana|bize|biz|buradan|lütfen|hadi|haydi|şimdi|artık|hemen|tamam|peki|komutanım|için|hazırsak|hazırsanız|izin verirseniz)(?= |$)/gi,
              ''
            )
            .trim()
        );
        // yola: molada söylendiyse mola bitmiştir; ileri: "Ilgaz'a yola çıkacağız", "8'de Ilgaz'a konvoy kur" hazır intikali başlatmaz (780)
        if (hedef.length > 1) return { tip: 'yolTarifi', hedef, kon: 1, yola: cikis, ileri };
      }
    }
    // "Ilgaz intikalini başlat": eksiz söylenen ad, ancak bir ilçeninse varıştır
    const c = /^(\w+) (?:intikal|konvoy|sefer|yolculu[kg])\w* (?:kur|olustur|hazirla|basla)\w*$/.exec(s);
    if (c && asIlceMi(c[1])) return { tip: 'yolTarifi', hedef: asOzgun(ham, s, 0, c[1].length), kon: 1 };
    if (OZS_DUR.test(s) && !/konvoyu kapat/.test(s)) return { tip: 'intikalDur' }; // "konvoyu kapat" penceredir
    if (OZS_IZLE.test(s)) return { tip: 'izleBirak' };
    if (OZS_HESAP.test(s)) return { tip: 'ozellik', L: ['bProfil'], ne: 'ac' };
    if (OZS_KUR.test(z > on ? s.slice(z) : s))
      return { tip: 'ozellik', L: /izinli/.test(s) ? ['bGorev'] : ['bHizli', 'bGorev', 'bDuzenle'], ne: 'ac' };
    const y = OZS_YON_SOZ.exec(s),
      d = y && (y[1] === 'donus' ? 'D' : 'G');
    if (y) return y[2].startsWith('basla') ? { tip: 'yolaCik', yon: d } : { tip: 'ozellik', L: ['bYonDegis'], ne: d };
    if (OZS_YON_DEGIS.test(s)) return { tip: 'ozellik', L: ['bYonDegis'], ne: 'ac' };
    if (/(^| )paylas[i]?m\w* (geri )?(don|gec|ac)\w*$/.test(s) && KAPALI) return { tip: 'ozellik', L: ['bKapali'], ne: 'kapat' };
    const tema = ozsTema(s);
    if (tema) return { tip: 'ozellik', L: ['bGorunum'], ne: tema };
  }
  let ne = '',
    fiil = '';
  const soru = /(^| )(acik|kapali) m[iu]( |$)/.test(s),
    onem = { ac: 1, kapat: 2, bul: 3, olmaz: 4 },
    W = s
      .replace(/(^| )(acik|kapali) m[iu]( |$)/, ' ')
      .replace(/(^| )aktif (et|yap|hale getir)\w*/, ' ac')
      .replace(/(^| )(pasif (et|yap)|devre disi birak)\w*/, ' kapat')
      .trim()
      .split(' ')
      .filter(w => {
        if (!w || OZS_DOLGU.test(w)) return false;
        const f = OZS_YOK.test(w) ? 'olmaz' : OZS_BUL.test(w) ? 'bul' : OZS_KAPAT.test(w) ? 'kapat' : OZS_AC.test(w) ? 'ac' : '';
        if (f && !(onem[f] <= onem[ne])) {
          ne = f;
          fiil = w;
        }
        return !f;
      });
  const Y = W.filter(w => !OZS_TUR.test(w));
  // "kapat", "şu ekranı kapat": açık pencere; "durdur", "bırak" tek başına bir şey anlatmaz
  if (!Y.length && ne === 'kapat' && /^kapa/.test(fiil)) return { tip: 'ozellik', L: ['pencere'], ne };
  if (!W.length || W.length > 6) return null;
  // "aracı takip etme", "konumumu paylaşma": süreni durdurur
  if (!ne && /^(et|izle|paylas)m[ae](y[iu]n\w*)?$/.test(W[W.length - 1])) ne = 'kapat';
  let b = ozsBul(W);
  if (b.p < 2 && Y.length < W.length) {
    const c = ozsBul(Y);
    if (c.p > b.p) b = c;
  }
  if (b.p < 2) {
    const ic = Y.filter(w => OZS_ICTE.test(w)),
      c = ozsBul(Y.filter(w => !OZS_ICTE.test(w))),
      izin = OZS_ICTELI[c.L[0]];
    if (c.p > 1 && izin && ic.every(w => izin.test(w))) {
      b = c;
      ne = ne || 'ac';
    }
  }
  if (!b.p || (b.p === 1 && !gevsek)) return null;
  let L = b.L;
  if (soru) ne = 'soru';
  // "sesi aç", "sesi kapat" uyarıları açıp kapatır; "ses", "ses nerede" ayar penceresidir
  if (L[0] === 'bSesSec' && W.length === 1 && (['kapat', 'soru'].includes(ne) || /^ac/.test(fiil))) L = ['bSes'];
  const id = L[0],
    degisir = OZS_DEGISEN.includes(id);
  if (b.p === 2 && ((!gevsek && !ne) || id === 'bYonDegis')) return null; // "u dönüşü yap" yönü değiştirmez
  if (b.p === 1 && (!['ac', 'bul'].includes(ne) || degisir)) return null;
  if (soru && !degisir && !['konum', 'bBildM'].includes(id)) return null;
  // durdurmak, bitirmek, bırakmak yalnız süren bir hâl içindir; "konaklamayı bitir" pencere kapatmak değildir
  if (ne === 'kapat' && fiil && !/^(kapa|sondur|sustur|gizle)/.test(fiil) && !degisir && id !== 'bYt') return null;
  // konaklamayı başlatmak, bitirmek, kaldırmak konaklama komutudur (770)
  if (id === 'bKonak' && /^(basla|bitir|birak|durdur|kur|olustur|yap|al)/.test(fiil)) return null;
  if (ne === 'olmaz') return { tip: 'olmaz' };
  if (id === 'pencere' && ne !== 'kapat' && W[0] !== 'geri') return null; // "geri dön" kapatır, "her şeyi göster" kapatmaz
  if (degisir && !ne) ne = id === 'bGuncel' || W.some(w => OZS_FIIL.test(w)) ? 'ac' : 'bul';
  if (ne !== 'kapat') {
    if (id === 'bSonInt') return { tip: 'gecmis' };
    // "konvoy nerede" yerini sorar; "araca dön" liste açmaz
    if (id === 'bKd') return (ne === 'bul' && W.length === 1) || !/konvoy|araclar/.test(s) ? null : { tip: 'konvoy' };
    if (id === 'bNot') return /^al/.test(fiil) ? null : { tip: 'notHazirla' }; // "not al" bilgi notu değildir
    if (id === 'bAsistan') return { tip: 'yardim' };
    if (id === 'bKonak' && !ne) return null; // "konaklamalı mola": konaklama komutudur
    if (id === 'anMesaj' && !ne && !/mesajlar|kutu|sohbet/.test(s)) return null; // "konvoya mesaj": yazılacak mesaj sorulur
    if (id === 'anMesaj' && (ne === 'bul' || /^(goster|bak|listele)/.test(fiil))) return { tip: 'mesajOku' };
    if (id === 'konum' && (ne === 'bul' || !ne || /^goster/.test(fiil))) return { tip: 'harita', is: 'orta' };
  } else if (id === 'bYt') return { tip: 'ytBitir' };
  return { tip: 'ozellik', L, ne };
}

/* ---- iş ---- */
// Satırı olmayan yerler: [söylenen adı, iş]
const OZS_YER = {
  tumu: ['Tümü', () => cekmeceAc()],
  ayar: ['Ayarlar', () => ozsGrup('ayar')],
  harita: ['Harita', () => ozsHaritaya()],
  ev: [
    'Ana ekran',
    () => {
      ozsPencereler();
      evHarita(0);
    }
  ],
  nokta: [
    'Kontrol noktaları',
    () => {
      ozsHaritaya();
      if (arsivMi() || document.body.classList.contains('panel-kucuk')) $('anaGuz').click(); // yapraktaki noktalar (560 anaGuzTikla)
    }
  ],
  aracim: ['Araç seçimi', () => aracimAc()],
  anMesaj: ['Mesajlar', () => $('anMesaj').click()]
};
/* Açık ya da kapalı olan özellikler: açık mı, söylenen hâle getiren iş, açılınca ve kapanınca söylenen. İşin kendi sözü varsa (sesli uyarılar)
   ikinci kez okunmaz */
const OZS_ANAHTAR = {
  bGG: [
    () => document.body.classList.contains('gg'),
    v => {
      store.set('it_gg', v ? 'acik' : 'kapali');
      ggUygula(true);
    }
  ],
  bSes: [() => SES.acik, v => sesAcKapat(v)],
  bFollow: [
    () => follow,
    v => {
      if (v) ozsHaritaya();
      follow = v;
      takipYaz();
      render(false);
    }
  ],
  bCanli: [() => CK.w != null, v => (v ? canliBasla() : canliDurdur())],
  bSurukle: [
    () => DZ.surukle,
    v => {
      if (v) ozsHaritaya();
      dzSurukleDegis(v);
    }
  ]
};
// Satırı gizli duran özelliğin yetkisi başka satırdadır (planlar düzenleyiciden açılır)
const OZS_KAPI = { bPlan: 'bDuzenle', bSurukle: 'bDuzenle' };
// Adı bir iş olan satırların söylenişi: "Güzergahı düzenle açıldı" denmez
const OZS_SOZ = {
  bDuzenle: 'Güzergah düzenleme ekranı',
  bOlc: 'Mesafe ölçümü',
  bFollow: 'Araç takibi',
  bSurukle: 'Durak sürükleme',
  bKonvoyIzle: 'Konvoy durumu',
  bYerAra: 'Arama ekranı',
  bAracKatil: 'Araca katılma ekranı',
  bAracDavet: 'Araç daveti',
  bYolBildir: 'Yolda bildirim ekranı',
  bTk: 'Tekrar oynatma',
  bSesSec: 'Ses ayarları',
  bSes: 'Sesli uyarılar'
};
// Satırdaki ad: duruma göre değişen "İntikal çizelgesi" / "İntikal raporu" da doğru söylenir
function ozsAd(id) {
  const a = $(id) && $(id).querySelector('.satir-ad');
  return OZS_YER[id] ? OZS_YER[id][0] : OZS_SOZ[id] || (a && a.textContent) || MENU_AD[id] || 'Pencere';
}
/* Telefonun paylaşma ekranı ve bildirim izni sorusu yalnız ekrana dokunulunca açılır (iPhone, tarayıcı kuralı). Sesle istenince dokunulacak
   düğme gösterilir: kartın başlığı, altındaki satır, düğme, okunan söz */
const OZS_DOKUNUS = {
  bAracDavet: () =>
    davetOlur() && [
      'Araç davet linki',
      'Kime gönderileceğini siz seçersiniz.',
      'Paylaş',
      'Davet linki hazır. Göndermek için Paylaş düğmesine dokunun.'
    ],
  bBildM: () =>
    bildirimDurum() === 'sorulmadi' && [
      'Bildirimleri aç',
      'Telefon izin soracak; izin verin.',
      'Aç',
      'Bildirimleri açmak için ekrandaki Aç düğmesine dokunun.'
    ]
};
// Dokunuş taze mi: düğmeye basıldı ya da komut yazıldı
const ozsDokunuldu = k => !!k.parmak || (navigator.userActivation ? navigator.userActivation.isActive : !AS.sesli);
// Pencere değil, haritada bir kip açan işler
const OZS_KIP = { bYt: () => YT.acik, bTk: () => TK.on, bOlc: () => OLC.on, bSarj: () => SRJ.acik };
// En üstteki pencere (asistanın kendisi sayılmaz)
const ozsAcilan = () => {
  const ov = pencereUst();
  return !!ov && ov.id !== 'asPanel';
};
/* İş yapılır, sonucu ekrandan okunur: pencere ya da harita kipi açıldıysa "… açıldı", açılmadıysa işin gösterdiği uyarı söylenir ("Oynatılacak
   kayıt yok"); ikisi de yoksa (paylaşma penceresi) söz söylenmez */
async function ozsDokun(is, id, ekranda) {
  const t0 = Date.now();
  // bu arada yeni söz başladıysa sonucu söylemek onu dinlemeyi keserdi; soru sorulduysa asistan zaten konuşuyor
  if (!(await asSoruluIs(() => (is(), new Promise(r => setTimeout(r, 350))))) || AS.onay) return;
  if (OZS_KIP[id] ? OZS_KIP[id]() : ozsAcilan()) return asKonus(ozsAd(id) + ' açıldı.', 3, ekranda);
  const t = $('toast');
  return t.classList.contains('acik') && t._b >= t0 ? asKonus(t.textContent, 4, ekranda) : undefined;
}
function ozsPencereler() {
  let n = 0;
  document.querySelectorAll('.ov.open').forEach(ov => {
    if (ov.id === 'asPanel' || ov.hasAttribute('data-kalici')) return;
    pencereKapat(ov);
    n++;
  });
  if ($('cekmece').classList.contains('acik')) {
    cekmeceKapat();
    n++;
  }
  return n;
}
// Açık pencereler kapanır, ana ekrandaysa harita bütün ekranı alır
function ozsHaritaya() {
  ozsPencereler();
  if (document.body.classList.contains('ev')) evHarita(1);
}
// "Tümü"nün bir bölümü başa kaydırılır
function ozsGrup(ad) {
  cekmeceAc();
  const g = $('ovMenu').querySelector('.menu-grup[data-grup="' + ad + '"]');
  if (g) $('ovMenu').scrollTop = g.offsetTop;
}
// Özellik bu telefonda neden açılmıyor
function ozsYok(id) {
  const rota = PTS.length > 1;
  if (PAYSIZ && KAPALI_YOK.includes(id)) return ORNEK ? ORNEK_SOZ : KAPALI_SOZ;
  if (id === 'bBildM' && bildirimDurum() === 'acik') return 'Bildirimler zaten açık.';
  if (id === 'bHz') return 'Hız ihlallerini yalnız komutanlar görebilir.';
  if (id === 'bYon') return 'Yönetim ekranı yalnız kurucuya açıktır.';
  if (id === 'bAracKatil' && watchId != null) return 'İntikali bu telefon yürütüyor; araca katılmak için önce intikali durdurun.';
  if (id === 'bKonak' && !rota) return 'Konaklama için önce güzergah seçin.';
  if (['bFit', 'bYonDegis'].includes(id) && !rota) return 'Güzergah yok. Yeni güzergah için “hızlı konvoyu aç” deyin.';
  return ozsAd(id) + ' bu hesaba kapalı.';
}
async function asOzellikYap(k, ham) {
  try {
    menuKurallar(); // satırların o anki yetki ve durumu
  } catch (_) {}
  const varMi = id => !!OZS_YER[id] || ['pencere', 'konum', 'bProfil'].includes(id) || menuSatirAcik(OZS_KAPI[id] || id),
    id = k.L.find(varMi),
    ne = k.ne || 'ac',
    ekranda = { penceresiz: true };
  if (!id) return asKonus(ozsYok(k.L[0]), 4);
  const adi = ozsAd(id);
  if (id === 'pencere' || (ne === 'kapat' && !OZS_DEGISEN.includes(id) && !['konum', 'bBildM', 'bKonumBildir'].includes(id))) {
    const n = ozsPencereler();
    if (id === 'harita') evHarita(0);
    asKapat();
    return n ? asKonus('Kapattım.', 3, ekranda) : undefined;
  }
  if (id === 'konum') {
    if (ne === 'kapat') return asKonus('Konum göndermeyi durdurmak için “intikali durdur” ya da “canlı konumu kapat” deyin.');
    if (!konumKapaliMi()) return ne === 'soru' ? asKonus('Konumunuz açık.', 3) : asistanYap({ tip: 'harita', is: 'orta' }, '');
    asKapat();
    konumIzinYardim();
    return asKonus('Telefon konum vermiyor. Açmak için ekrandaki adımları izleyin.', null, ekranda);
  }
  if (id === 'bBildM' && ne !== 'ac') {
    if (ne === 'soru') return asKonus(bildirimDurum() === 'acik' ? 'Bildirimler açık.' : 'Bildirimler kapalı.', 3);
    if (ne === 'kapat') return asKonus('Bildirimler telefonun ayarlarından kapatılır.', 4);
  }
  if (id === 'bGorunum' && ['koyu', 'acik', 'oto'].includes(ne)) {
    if (ne === 'oto') store.del('it_tema');
    else store.set('it_tema', ne);
    temaUygula();
    return asKonus(
      ne === 'oto' ? 'Görünüm gün ışığına göre kendiliğinden değişecek.' : ne === 'koyu' ? 'Koyu görünüm açıldı.' : 'Açık görünüm açıldı.',
      3
    );
  }
  if (id === 'bYonDegis' && ne !== 'bul') {
    const y = ne === 'D' || ne === 'G' ? ne : yon === 'G' ? 'D' : 'G',
      soz = y === 'D' ? 'Dönüş güzergahı' : 'Gidiş güzergahı';
    if (y !== yon && watchId != null) return asKonus('İntikal sürerken yön değişmez; önce intikali durdurun.', 4);
    if (y === yon) return asKonus(soz + ' zaten açık.', 3);
    yonSec(y);
    return asKonus(soz + ' açıldı.', 3);
  }
  const A = OZS_ANAHTAR[id];
  if (A && ne !== 'bul') {
    const acik = !!A[0](),
      v = ne !== 'kapat';
    if (ne === 'soru') return asKonus(adi + (acik ? ' açık.' : ' kapalı.'), 3);
    if (acik === v && !(id === 'bGG' && store.get('it_gg') !== (v ? 'acik' : 'kapali')))
      return asKonus(adi + ' zaten ' + (v ? 'açık.' : 'kapalı.'), 3);
    if (id === 'bCanli' && v && (watchId != null || AR.w != null)) return asKonus('Konumunuz zaten konvoya gidiyor.', 3);
    const tur = AS.aktif,
      bas = Date.now();
    await A[1](v);
    if (id === 'bCanli' && v)
      await asIlkKonum(
        () => CK.w != null,
        () => CK.t >= bas
      );
    if (tur !== AS.aktif) return;
    if (id === 'bCanli' && v && konumKapaliMi())
      return asKonus(adi + ' açılmadı: telefonun konumu kapalı. Nasıl açılacağı ekranda yazıyor.', 6, ekranda);
    if (!!A[0]() !== v) return; // açılamadı (hesap): nedenini işin kendisi ekranda söyledi
    return asKonus(adi + (v ? ' açıldı.' : ' kapatıldı.'), 3, { sessiz: id === 'bSes' && v });
  }
  if (id === 'bKapali' && ne !== 'bul') {
    if (ORNEK) return asKonus(ORNEK_SOZ, 4);
    if (ne === 'soru' || KAPALI === (ne === 'ac'))
      return asKonus(KAPALI ? 'Kapalı intikal açık. Uygulama hiçbir yere bağlanmıyor.' : 'Kapalı intikal açık değil.', 3);
    asKapat();
    $(id).click();
    return asKonus('Geçmek için ekrandaki soruyu onaylayın.', 4, ekranda);
  }
  if (id === 'bOrnek' && ne !== 'bul') {
    if (ne === 'soru' || !!ORNEK === (ne === 'ac')) return asKonus(ORNEK ? 'Örnek sürüş açık.' : 'Örnek sürüş açık değil.', 3);
    asKapat();
    if (ORNEK) return ornekBit();
    $(id).click();
    return asKonus('Başlatmak için ekrandaki soruyu onaylayın.', 4, ekranda);
  }
  if (id === 'bSarj' && ne !== 'bul' && !sarjUygun())
    return asKonus('Şarj tasarruf ekranı, intikal ya da konum paylaşımı sürerken açılır.', 4);
  if (id === 'bYonT' && ne !== 'bul') {
    // dönüşler yolda ve yol tarifinde kendiliğinden okunur: söylenen, sesin açılması ya da kapanmasıdır
    if (ne === 'soru') return asKonus(SES.acik ? 'Sesli yön tarifi açık.' : 'Sesli yön tarifi kapalı.', 3);
    if (ne === 'kapat' || watchId != null || YT.acik) {
      if (SES.acik !== (ne === 'ac')) sesAcKapat(ne === 'ac');
      return asKonus(ne === 'ac' ? 'Dönüşler sesli okunuyor.' : 'Sesli uyarılar ve yön tarifi kapatıldı.', 3);
    }
    if (!PTS.length) return asKonus('Güzergah yok. Bir yere gitmek için “yol tarifi aç” deyin.');
  }
  const D = ne !== 'bul' && OZS_DOKUNUS[id] && !ozsDokunuldu(k) && OZS_DOKUNUS[id]();
  if (D) {
    asOnaySor({ tip: 'ozellik', L: [id], ne }, ham, D[0], D[1], D[2]);
    return asKonus(D[3], 0);
  }
  asKapat(); // açılan pencere görünsün
  if (OZS_DEGISEN.includes(id) && ne === 'bul') {
    // "gece görüşü nerede": yapılmaz, "Tümü"nde yeri gösterilir
    cekmeceAc();
    $('ckAra').value = MENU_AD[id];
    menuDuzen();
    return asKonus(adi + ' burada. Dokunarak ya da adını söyleyip “aç” diyerek kullanabilirsiniz.', null, ekranda);
  }
  if (id === 'bFit') {
    ozsHaritaya();
    $(id).click();
    return asKonus(adi + ' haritada.', 3, ekranda);
  }
  if (OZS_YER[id] && id !== 'aracim') {
    OZS_YER[id][1]();
    return asKonus(adi + ' açıldı.', 3, ekranda);
  }
  const is = OZS_YER[id] ? OZS_YER[id][1] : id === 'bProfil' ? menuHesapAc : id === 'bPlan' ? plAc : () => $(id).click();
  return ozsDokun(is, id, ekranda);
}
/* "yola çık", "intikali başlat", "dönüşü başlat": ana ekrandaki düğmenin işi (560 yolaCik, 390 startStop), geri sayımla. Güzergah hazır değilse
   seçenekler ekrana gelir. İzlenen konvoy ve canlı konum, yola çıkılırken kendiliğinden kapanır */
async function asYolaCik(k, ham) {
  const d = anaYolDurum(),
    ters = !!k.yon && k.yon !== yon, // "dönüşü başlat"
    L = PTS.length > 1 ? ORD.map(i => PTS[i]) : [],
    rota = intikalUclar(ters ? L.reverse() : L).join(' – ');
  const ekrandaki = !k.yon && !k.sefer; // "yola çık", "başla": ekranda hazır bir yol tarifi ya da hızlı konvoy varsa odur (774)
  if (k.yt && !YT.acik) return asOzellikYap({ L: [watchId != null || AR.w != null ? 'bYonT' : 'bYt'], ne: 'ac' }, ham);
  if (YT.acik && !YT.nav && !k.hazir && (YT.kon || ekrandaki)) return asYtBasla(); // hazir: varışı söylenen, yüklü güzergahtır (780)
  if (k.yt && YT.nav) return asKonus('Yol tarifi zaten sürüyor.', 3);
  if (watchId != null && yolMola()) return asistanYap({ tip: 'molaBit', yola: true }, ham);
  if (watchId != null && !(varisVar() && ters))
    return varisVar() ? asKonus('Varış noktasına ulaşıldı. Dönüş için “dönüşü başlat” deyin.') : asKonus('İntikal zaten sürüyor.', 3);
  if (YT.nav && ekrandaki) return asKonus('Yol tarifi zaten sürüyor.' + (PTS.length > 1 ? ' İntikal için “intikali başlat” deyin.' : ''));
  if (AR.w != null) return asKonus('Bu telefon konvoyda bir araç; intikali yürüten telefon başlatır.');
  if (!k.onayli) {
    const once = d === 'birak' ? 'Konvoy izlemesi kapanacak, ' : d === 'canli' ? 'Canlı konum kapanacak, ' : '';
    // önceki intikalin üstüne başlarken uygulama zaten sorar (390 startStop): ayrıca geri sayılmaz
    const soracak = !ters && !GZ.bekleyen && (varisVar() || arsivMi() || yarimEski());
    if (once || (ters && rota) || (d === 'basla' && !soracak))
      return asOnceSay(once + (rota ? rota + ' intikali başlatılacak' : 'yola çıkılacak'), k, ham);
  }
  // bundan önce hiçbir şey değişmez: "İptal" deyince güzergah ters dönmüş, izlenen konvoy kapanmış kalıyordu
  if (watchId != null) await startStop(); // varılmış, takibi daha açık intikal
  const kayit = L => L.map(x => [x, store.get(x)]),
    geriYaz = L => L.forEach(([x, v]) => (v == null ? store.del(x) : store.set(x, v))),
    izle = d === 'birak' && kayit(['it_izleBirak', 'it_izleHep', 'it_izleOto', 'it_izleAc']), // 402 bIzle, 560
    eskiYon = yon,
    yonK = kayit(['it_arsiv', 'it_yonT']),
    ham0 = CS.sonHam;
  if (izle) $('bIzle').click();
  if (ters) yonSec(k.yon);
  asKapat();
  if (YT.acik && !YT.nav) ytKapat();
  const basla = anaYolDurum(1) === 'basla';
  if (d === 'canli' && !basla) canliDurdur();
  const ilkOlay = () => (EV[0] || {}).ts,
    ilk = ilkOlay();
  const suruyor = await asSoruluIs(() => (basla ? startStop({ elle: 1, bu: k.yon ? 1 : 0 }) : yolaCik()));
  if (watchId != null) {
    if (CK.w != null) canliDurdur();
    await asIlkKonum(
      () => watchId != null,
      () => CS.sonHam !== ham0
    );
  }
  if (watchId == null) {
    // "hayır" dendi ya da konum izni yok: izlenen konvoy geri gelir
    if (ters && !suruyor && yon !== eskiYon) {
      yonSec(eskiYon);
      geriYaz(yonK);
      arsivUygula();
    }
    if (izle && !CS.izle && !CS.es && (basla || !suruyor)) {
      izlemeBaslat(true);
      geriYaz(izle);
    }
  }
  if (!suruyor || !asTurGecerli()) return;
  const ekranda = { penceresiz: true };
  if (watchId != null) {
    const ne = ilk && ilkOlay() === ilk ? 'İntikal kaldığı yerden sürüyor' : 'İntikal başladı'; // "öncekini sürdür" (390)
    return asKonus(ne + (CS.sonHam !== ham0 ? '. İyi yolculuklar.' : ', konumunuz bekleniyor.'), 3, ekranda);
  }
  if (konumKapaliMi()) return asKonus('İntikal başlamadı: telefonun konumu kapalı. Nasıl açılacağı ekranda yazıyor.', 6, ekranda);
  return basla
    ? asKonus('İntikal başlamadı.', 3, ekranda)
    : ozsAcilan()
      ? asKonus('Nereye gidileceğini ekrandan seçin.', 4, ekranda)
      : undefined;
}
/* Başlayan işin ilk konumu: konum izni yoksa telefon bunu bir an sonra bildirir ve iş kapanır (390 onErr); "başladı" ondan önce söyleniyordu.
   Telefon izin soruyorsa ya da konum geç geliyorsa üç saniyeden çok beklenmez */
async function asIlkKonum(surer, geldi) {
  for (let i = 0; i < 15 && surer() && !geldi(); i++) await new Promise(r => setTimeout(r, 200));
}
// "intikali bitir", "takibi durdur": sorulur (sesli turda evet ya da hayır denir)
async function asIntikalDur(k, ham) {
  // ikisi birden sürerken "yolculuğu bitir": yol tarifi biter, intikal kalır
  if (YT.nav && /(^| )yolcul/.test(asSade(ham))) return asistanYap({ tip: 'ytBitir' }, ham);
  const d = anaYolDurum();
  if (d === 'birak')
    return /(^| )(taki[bp]|izle|yayin|konvoydan)/.test(asSade(ham))
      ? asIzleBirak()
      : asKonus('İntikali, yürüten telefon durdurur. İzlemeyi kapatmak için “izlemeyi bırak” deyin.');
  if (d === 'arac')
    return (await asSoruluIs(aracBirak)) && AR.w == null ? asKonus('Konvoydan ayrıldınız.', 3, { penceresiz: true }) : undefined;
  if (d === 'canli') return asOzellikYap({ L: ['bCanli'], ne: 'kapat' });
  if (d !== 'durdur') return YT.nav ? asistanYap({ tip: 'ytBitir' }, ham) : asKonus('Süren bir intikal yok.', 3);
  if (!k.onayli) {
    asOnaySor(k, ham, 'İntikali durdur', durdurSozu(), 'Durdur');
    return asKonus('İntikal durdurulsun mu?', 0);
  }
  startStop();
  return asKonus(watchId == null ? 'İntikal durduruldu.' : 'İntikal durdurulamadı.', 3);
}
function asIzleBirak() {
  if (!CS.izle && !CS.es) return asKonus('İzlenen bir konvoy yok.', 3);
  $('bIzle').click();
  return asKonus('Konvoy izlemesi kapatıldı.', 3);
}
