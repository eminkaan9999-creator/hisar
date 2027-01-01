#!/usr/bin/env node
// "Yol tarifi" yönlendirmesi sürerken (kaynak/js/510 ytNavGun, 512): uydurma bir ağda saniyede bir konumla gidilir, söylenenlere bakılır.
// İşlevler kaynaktaki gerçek işlevlerdir, ekran yerine kayıt tutulur. Tarayıcı açmaz, ≈2 sn.
//   node sinama/yol-tarifi.mjs [--dok]     --dok: her sürüşte söylenenleri basar
import { F, al, uydurma, yer } from './uydurma-ag.mjs';

let hata = 0,
  n = 0;
const dok = process.argv.includes('--dok');
const esit = (ad, olan, beklenen) => {
  n++;
  if (JSON.stringify(olan) === JSON.stringify(beklenen)) return true;
  hata++;
  console.error('✗ ' + ad + ':\n    olan:     ' + JSON.stringify(olan) + '\n    beklenen: ' + JSON.stringify(beklenen));
  return false;
};
const dogru = (ad, v, ek) => esit(ad + (v || ek == null ? '' : ' (' + ek + ')'), !!v, true);

const LISTE = [
  'cizgiCoz rotaAcisi sySira syYer syAciFark yolNo kmYaz sureY ondalik YG_TUR YG_YON ygYonu ygYerAdi YG_DON YG_OK ygKucuk ygYolu YG_PAY',
  'ygAci ygSap ygYolAdi ygOku ygCizgi ygTarif ygUyar ygYerlestir ygListe ygUcGeri ygSec ygMesafe ygMesafeSoz ygSoyle ygSesBas ygSes yaGerek yerAdKisa',
  'ytYolNesne ytAdimYerleri ytListe ytNavBasla ytNavGun ytGecilenAt ytYenidenHesapla ytYeniYol ytDurakta ytDurakEkle ytHesapla ytHesap ytBenKonum',
  'ytKalan ytKalanSn ytSurYaz cizgiYaz ytYolYaz ytYolOku ytSakla ytYerSakla ytUnut ytDurakSira syYakin syParca',
  'YTT ytDurakHesap ytTutHesap ytTutDene ytTutBoy ytTutYol ytTutSira ytTutKonum ytTutKoy ytTutDurak'
]
  .join(' ')
  .split(' ');
const kur = new Function(
  'S',
  'F',
  'A',
  `const { hav, yonDer } = F, Date = { now: () => S.t }, navigator = { onLine: true };
  let follow = false, watchId = null, lastFix = null, lastFixT = 0, speed = 0, wake = null;
  const NV = {}, SES = { acik: true }, CS = {}, GM = {}, RY = {}, HZ = {}, YG = { L: [], S: {}, g: null, sozT: 0 },
    YT = { n: [], R: [], sec: 0, acik: true, sira: 0, nav: false, w: 1, son: null, ses: null, sonHesap: 0, yazT: 0, ly: { clearLayers() {} } },
    store = { set: (k, v) => (S.depo[k] = JSON.stringify(v)), get: k => JSON.parse(S.depo[k] || null), del: k => delete S.depo[k] },
    oge = { classList: { add() {}, remove() {} } }, $ = () => oge, document = { body: oge },
    kay = (tur, m) => S.log.push({ t: S.t / 1000, tur, m }),
    soyle = m => kay('ses', m), toast = m => kay('yazi', m), sesHazirla = async () => {}, soyYolAdi = a => String(a || ''),
    bos = () => {}, yaz = bos, gizle = bos, takipYaz = bos, ytIzle = bos, ytYokla = bos, geriEkle = bos, navUyandir = bos, navOlc = bos, yolBilgiYaz = bos,
    ytBenCiz = bos, ytUstCiz = bos, ytCiz = bos, ytPinCiz = bos, ygOkCiz = bos, ygOkSil = bos, ytDurum = bos, hm = bos, hzBirak = bos, ekranAcikTut = bos,
    ygYaz = (kap, g, e) => (S.satir = e || g.m.e),
    ytKonum = () => YT.son,
    ytKapat = () => ((YT.nav = YT.acik = false), (S.bitti = S.t / 1000)),
    yolServisVar = async () => false, syAgVar = async () => true, yolAgiIndi = () => true,
    yaYol = async (P, sec) => {
      S.hesap.push(P.map(p => p.slice()));
      if (S.bekle) await new Promise(ok => S.bekle.push(ok));
      return S.agYok ? null : F.yaYolHesap(A, P, sec);
    };
  ${LISTE.map(al).join('\n')}
  return { YT, store, ytHesapla, ytNavBasla, ytNavGun, ytDurakEkle, ytYolOku, ytYerSakla };`
);
/* Bir telefon: basla([bulunulan yer, durak…, varış]) (metre; 'ben': "Konumunuz"), sur(yol, hız m/sn, { dur: sonunda beklenen sn }).
   Konumlar 3 m oynar. log: söylenen ve yazılanlar, hesap: istenen yolların noktaları. yenidenAc(sn): uygulama kapanır, sn sonra aynı kayıtlarla
   açılır (511) */
function telefon(A, depo = {}, t = 1.8e12) {
  const S = { t, log: [], hesap: [], bitti: 0, satir: '', bekle: null, depo },
    { YT, ...is } = kur(S, F, A),
    dinlen = () => new Promise(ok => setImmediate(ok));
  let i = 0;
  const T = {
    S,
    YT,
    sozler: rx => S.log.filter(x => rx.test(x.m)).map(x => x.m),
    async basla(N) {
      YT.son = { ll: yer(N[0]), sp: 0, acc: 8, t: S.t };
      YT.n = N.map((p, i) => (!i || p === 'ben' ? { ad: 'Konumunuz', ben: 1 } : { ad: 'Yer ' + i, ll: yer(p) }));
      if (await is.ytHesapla()) is.ytNavBasla();
      return T;
    },
    yenidenAc(sn = 0) {
      is.ytYerSakla(1); // uygulama arkaya gitti
      const Y = telefon(A, S.depo, S.t + sn * 1000),
        K = is.store.get('it_yt');
      Object.assign(Y.YT, { n: K.n, R: [is.ytYolOku(K.y)] });
      Y.surdur(is.store.get('it_ytSon'));
      return Y;
    },
    surdur(K) {
      is.ytNavBasla(1, K);
    },
    async konum(p, sp) {
      S.t += 1000;
      i++;
      const ll = yer([p[0] + 3 * Math.sin(i * 1.7), p[1] + 3 * Math.cos(i * 2.3)]);
      if (YT.nav) {
        YT.son = { ll, sp, acc: 8, t: S.t };
        is.ytNavGun(ll, sp, 8);
      }
      await dinlen();
    },
    async sur(yol, v, { dur = 0 } = {}) {
      let p = yol[0];
      for (const q of yol.slice(1))
        for (let d = Math.hypot(q[0] - p[0], q[1] - p[1]); d > 0.5; d = Math.hypot(q[0] - p[0], q[1] - p[1])) {
          const k = Math.min(1, v / d);
          p = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
          await T.konum(p, v);
        }
      while (dur-- > 0) await T.konum(p, 0);
      return T;
    },
    async durakEkle(p) {
      is.ytDurakEkle({ ad: 'Eklenen', ll: yer(p) });
      await dinlen();
    }
  };
  return T;
}
const CIKTI = /Rotadan|hesaplanamadı/,
  VARDI = /Varış noktasına ulaştınız/,
  DURAK = /durağa ulaştınız/;
const yaz = (ad, T) =>
  dok && console.log('— ' + ad + '\n' + T.S.log.map(x => '   ' + (x.t - 1.8e9) + ' sn  ' + x.tur + '  ' + x.m).join('\n'));

const DEVLET = { s: 2, ad: 'Sahte Devlet Yolu', no: 'D999', p: [[-9000, 0], [-3000, 0], [0, 0], [2000, 0], [4000, 0], [9000, 0], [14000, 0]] }, // prettier-ignore
  ILCE = {
    s: 3,
    ad: 'İlçe Yolu',
    no: '66-01',
    p: [
      [0, 0],
      [0, 2500],
      [0, 5000]
    ]
  },
  PAZAR = {
    s: 4,
    ad: 'Pazar Caddesi',
    p: [
      [2000, 0],
      [2000, 700],
      [4000, 700],
      [4000, 0]
    ]
  },
  A = uydurma([DEVLET, ILCE, PAZAR]);

/* Yolun 90 m içindeki tesis: önceki kapıdan girilir, içeride durulur, sonraki kapıdan çıkılır. v263 her girişte "Rotadan çıktınız" diyor, yeniden
   hesaplayınca uğranan durağa geri götürüyordu */
{
  const T = await telefon(A).basla([[-6000, 0], [6000, 90], [12000, 0]]); // prettier-ignore
  await T.sur([[-6000, 0], [5880, 0]], 14); // prettier-ignore
  await T.sur([[5880, 0], [5900, 70], [6000, 90]], 6, { dur: 90 }); // prettier-ignore
  const n0 = T.S.log.length;
  esit('tesiste beklerken durak yazar', T.S.satir, '1. durağa ulaştınız');
  await T.sur([[6000, 90], [6080, 70], [6100, 0], [6900, 0]], 6); // prettier-ignore
  await T.sur([[6900, 0], [12000, 0]], 22); // prettier-ignore
  yaz('tesise uğrama', T);
  esit('tesise girip çıkmak yoldan çıkmak değildir', T.sozler(CIKTI), []);
  esit('durağa varış bir kez söylenir', T.sozler(DURAK), ['1. durağa ulaştınız']);
  esit('yol yeniden hesaplanmadı', T.S.hesap.length, 1);
  esit('tesiste beklerken susar', T.S.log.slice(T.S.log.findIndex(x => DURAK.test(x.m)) + 1, n0), []);
  esit('tesisten kalkarken ne yana dönüleceği söylenir', T.S.log[n0].m, 'Yola çıkınca sola dönün. D999, Sahte Devlet Yolu');
  esit('varış bir kez söylenir', T.sozler(VARDI).length, 2); // ses ve yazı
}
// İçerideki yerden yola çıkış ve içerideki yere varış
{
  const T = await telefon(A).basla([[-6000, -110], [4900, 100]]); // prettier-ignore
  await T.sur([[-6000, -110], [-5930, -100], [-5900, 0], [4800, 0], [4830, 80], [4900, 100]], 12, { dur: 20 }); // prettier-ignore
  yaz('içeriden içeriye', T);
  esit('otoparktan çıkarken, varışta içeri girerken yoldan çıkılmış sayılmaz', T.sozler(CIKTI), []);
  dogru('içerideki varışa ulaşıldı', T.S.bitti);
}
// Durağa uğradıktan sonra yanlış yola girilince: durak düşer, kalan yol hesaplanır
{
  const T = await telefon(A).basla([[-6000, 0], [1000, 80], [12000, 0]]); // prettier-ignore
  await T.sur([[-6000, 0], [950, 0], [1000, 80]], 7, { dur: 30 }); // prettier-ignore
  await T.sur([[1000, 80], [1060, 0], [2000, 0], [2000, 700], [2600, 700]], 14); // prettier-ignore
  yaz('duraktan sonra yanlış yol', T);
  esit('yanlış yola giren araca söylenir', T.sozler(CIKTI), ['Rotadan çıktınız, yeniden hesaplanıyor']);
  esit('yeni yola geçerken "başladı" yinelenmez', T.sozler(/başladı/).length, 1);
  esit('yeni yol uğranan durağa geri götürmez', T.S.hesap[T.S.hesap.length - 1].length, 2);
}
// Durağa uğramadan geçen araç: sonraki dönüşler söylenmeyi sürdürür
{
  const T = await telefon(A).basla([[-6000, 0], [-1500, 90], [0, 4000]]); // prettier-ignore
  await T.sur([[-6000, 0], [0, 0], [0, 4000]], 16, { dur: 5 }); // prettier-ignore
  yaz('durağa uğramadan', T);
  esit('uğranmadan geçilen durakta yol yeniden hesaplanmaz', T.S.hesap.length, 1);
  dogru('ardından gelen dönüş söylenir', T.sozler(/sola dönün/i).length > 1);
  dogru('varışa ulaşıldı', T.S.bitti);
}
// "Konumunuz → yer → Konumunuz": yolda yeniden hesaplanınca varış aracın yerine gelmez
{
  const T = await telefon(A).basla([[-6000, 0], [9000, 0], 'ben']); // prettier-ignore
  await T.sur([[-6000, 0], [2000, 0], [2000, 700], [3000, 700]], 14); // prettier-ignore
  yaz('gidiş dönüş', T);
  esit('yolun ortasında varılmış sayılmaz', T.sozler(VARDI), []);
  esit('varış yola çıkılan yerde kalır', T.S.hesap.map(P => P[P.length - 1]), T.S.hesap.map(() => T.S.hesap[0][0])); // prettier-ignore
  dogru('yol yeniden hesaplandı', T.S.hesap.length > 1);
}
// Çıkmaz yolun ucundaki durağa giderken kilitlenen telefon dönüşte açılır: yolun dönüş kolunda olduğu anlaşılır
for (const [once, sonra] of [
  [1500, 1500],
  [300, 900],
  [2500, 2400]
]) {
  const T = await telefon(A).basla([[-6000, 0], [0, 5000], [9000, 0]]); // prettier-ignore
  await T.sur([[-6000, 0], [0, 0], [0, 5000 - once]], 18); // prettier-ignore
  T.S.t += 15 * 60000;
  const n0 = T.S.log.length;
  await T.sur([[0, 5000 - sonra], [0, 0], [3000, 0]], 18); // prettier-ignore
  yaz('dönüşte açılan telefon ' + once + '/' + sonra, T);
  esit(
    'dönüşte açılan telefonda ana yola dönüş söylenir',
    T.S.log.slice(n0).some(x => /sola dönün/i.test(x.m)),
    true
  );
  esit('dönüşte açılan telefonda yol yeniden hesaplanmaz', T.S.hesap.length, 1);
}
// Durağa giden yol varışın yanından geçiyor: orada kırmızı ışık varış değildir; bir dakika duran varmıştır
{
  const T = await telefon(A).basla([[-6000, 0], [9000, 30], [4000, 20]]); // prettier-ignore
  await T.sur([[-6000, 0], [4000, 0]], 16, { dur: 35 }); // prettier-ignore
  esit('durak öndeyken varışın yanında ışık beklemek varış değildir', T.sozler(VARDI), []);
  await T.sur([[4000, 0], [9000, 0]], 16, { dur: 10 }); // prettier-ignore
  await T.sur([[9000, 0], [4000, 0]], 16, { dur: 5 }); // prettier-ignore
  yaz('varışın yanından geçen yol', T);
  esit('durak söylendi', T.sozler(DURAK), ['1. durağa ulaştınız']);
  dogru('dönüşte varışa ulaşıldı', T.S.bitti);
  const V = await telefon(A).basla([[-6000, 0], [9000, 30], [4000, 20]]); // prettier-ignore
  await V.sur([[-6000, 0], [4000, 0]], 16, { dur: 70 }); // prettier-ignore
  dogru('durağa uğramaktan vazgeçip varışta duran varmıştır', V.S.bitti);
}
// Aynı kavşağın iki yanındaki iki durak: aradaki yol sıfırdır, bütün yol "hesaplanamadı" olmaz
{
  const T = await telefon(A).basla([[-6000, 0], [4067, -128], [3913, 122], [9000, 0]]); // prettier-ignore
  dogru('aynı kavşaktaki iki durakla yol bulunur', T.YT.nav);
}
// Yeniden hesaplanırken durak eklendi: eski hesabın "bulunamadı"sı söylenmez, eklenen durağın yolu gelince ona geçilir
{
  const T = await telefon(A).basla([[-6000, 0], [12000, 0]]); // prettier-ignore
  await T.sur([[-6000, 0], [2000, 0]], 14); // prettier-ignore
  T.S.bekle = [];
  await T.sur([[2000, 0], [2000, 400]], 14); // prettier-ignore
  dogru('yeniden hesap sürüyor', T.YT.hesapta === 1 && T.S.bekle.length === 1);
  await T.durakEkle([9000, 30]);
  const [eski, yeni] = T.S.bekle;
  T.S.bekle = null;
  eski();
  await T.sur([[2000, 400], [2000, 450]], 14); // prettier-ignore
  yeni();
  await T.sur([[2000, 450], [2000, 700]], 14); // prettier-ignore
  yaz('hesap sürerken durak', T);
  esit('yanlış uyarı yok', T.sozler(/hesaplanamadı/), []);
  esit('eklenen durağın yolu izleniyor', [T.YT.hesapta, T.YT.R[0].st.filter(x => x._durak).length], [0, 1]);
}
// Yol bulunamazsa söylenir, eski yol sürer
{
  const T = await telefon(A).basla([[-6000, 0], [12000, 0]]); // prettier-ignore
  await T.sur([[-6000, 0], [2000, 0]], 14); // prettier-ignore
  T.S.agYok = true;
  await T.sur([[2000, 0], [2000, 400]], 14); // prettier-ignore
  esit('hesaplanamayınca yazılır, eski yol sürer', [T.sozler(/hesaplanamadı/).length > 0, T.YT.hesapta, T.YT.nav], [true, 0, true]);
}

/* Eklenen durak yol üstündeki sırasına girer (v270): önünden önce geçilen önce gelir. v269'a dek hep varıştan hemen önceye konuyor, yol ilerideki
   duraktan geri dönüyordu */
{
  const sira = (T, N, ad) => esit(ad, T.S.hesap[T.S.hesap.length - 1].slice(1), N.map(yer)),
    B = [1000, 80],
    O = [6000, 90],
    I = [9000, 60],
    V = [12000, 0];
  // yola çıkmadan
  let T = await telefon(A).basla([[-6000, 0], O, V]);
  T.YT.nav = false;
  await T.durakEkle(B);
  sira(T, [B, O, V], 'önce geçilecek durak öne girer');
  await T.durakEkle(I);
  sira(T, [B, O, I, V], 'sonra geçilecek durak arkaya girer');
  // yol hesaplanamadıysa yolu en az uzatan yere
  T.S.agYok = true;
  await T.durakEkle([3000, 50]);
  T.S.agYok = false;
  await T.durakEkle([8000, 50]);
  sira(T, [B, [3000, 50], O, [8000, 50], I, V], 'yol bilinmezken en az dolaştıran sıraya girer');
  // giderken: uğranan durak düşer, kalanların arasına girer
  T = await telefon(A).basla([[-6000, 0], [-1500, 90], V]);
  await T.sur([[-6000, 0], [2000, 0]], 16); // prettier-ignore
  await T.durakEkle(I);
  await T.durakEkle([4900, 40]);
  sira(T, [[4900, 40], I, V], 'giderken eklenen durak öne girer, geçilen durak geri gelmez');
  // gidip dönülen yol: durak gidişte geçilen yere, uzak durak geride kaldıysa dönüşe girer
  T = await telefon(A).basla([[-6000, 0], [9000, 0], 'ben']); // prettier-ignore
  await T.durakEkle([4900, 40]);
  sira(
    T,
    [
      [4900, 40],
      [9000, 0],
      [-6000, 0]
    ],
    'aynı yerden iki kez geçen yolda ilk geçiş'
  );
  T = await telefon(A).basla([[-6000, 0], [9000, 0], 'ben']); // prettier-ignore
  await T.sur([[-6000, 0], [9000, 0]], 18, { dur: 5 }); // prettier-ignore
  await T.sur([[9000, 0], [7000, 0]], 18); // prettier-ignore
  await T.durakEkle([4900, 40]);
  sira(
    T,
    [
      [4900, 40],
      [-6000, 0]
    ],
    'dönüşte eklenen durak dönüş yoluna girer'
  );
}

/* Uygulama yolda kapanıp açıldı (511): sıradaki iş bir kez söylenir, gerisi hiç kapanmamış gibidir; yol yeniden hesaplanmaz.
   [noktalar, [gidilen yol, hız, sonunda beklenen sn]…, [kaçıncı saniyede kapandığı…]] */
for (const [ad, N, B, KES] of [
  [
    'tesiste durak',
    [
      [-6000, 0],
      [6000, 90],
      [12000, 0]
    ],
    [
      [
        [
          [-6000, 0],
          [5880, 0]
        ],
        14
      ],
      [
        [
          [5880, 0],
          [5900, 70],
          [6000, 90]
        ],
        6,
        90
      ],
      [
        [
          [6000, 90],
          [6080, 70],
          [6100, 0],
          [6900, 0]
        ],
        6
      ],
      [
        [
          [6900, 0],
          [12000, 0]
        ],
        22,
        5
      ]
    ],
    [30, 520, 900, 1100]
  ],
  [
    'çıkmaz yolun ucunda durak',
    [
      [-6000, 0],
      [0, 5000],
      [9000, 0]
    ],
    [
      [
        [
          [-6000, 0],
          [0, 0],
          [0, 5000]
        ],
        18,
        20
      ],
      [
        [
          [0, 5000],
          [0, 0],
          [9000, 0]
        ],
        18,
        5
      ]
    ],
    [200, 520, 700, 1000]
  ],
  [
    'çarşı',
    [
      [-6000, 0],
      [3000, 700]
    ],
    [
      [
        [
          [-6000, 0],
          [2000, 0],
          [2000, 700],
          [3000, 700]
        ],
        14,
        5
      ]
    ],
    [300, 640]
  ]
]) {
  const gez = async kes => {
    let T = await telefon(A).basla(N),
      i = 0,
      once = null;
    for (const [yol, v, dur = 0] of B) {
      const D = telefon(A);
      D.konum = async (p, sp) => {
        if (i++ === kes) {
          once = T.S.log.length;
          T = T.yenidenAc(40);
        }
        await T.konum(p, sp);
      };
      await D.sur(yol, v, { dur });
    }
    return { once, S: T.S, L: T.S.log.map(x => x.m) };
  };
  const D = await gez(-1);
  dogru(ad + ': varışa ulaşılır', D.S.bitti);
  for (const kes of KES) {
    const K = await gez(kes),
      gerisi = D.L.slice(K.once),
      ayni = L => JSON.stringify(K.L.slice(1)) === JSON.stringify(L); // K.L[0]: açılınca söylenen
    dogru(ad + ', ' + kes + '. saniyede kapandı: gerisi aynı', ayni(gerisi) || ayni(gerisi.slice(1)), K.L.join(' | '));
    esit(ad + ', ' + kes + '. saniyede kapandı: varışa ulaşılır, yol yeniden hesaplanmaz', [!!K.S.bitti, K.S.hesap.length], [true, 0]);
  }
}

if (hata) process.exit(1);
console.log('yol tarifi tamam · ' + n + ' denetim');
