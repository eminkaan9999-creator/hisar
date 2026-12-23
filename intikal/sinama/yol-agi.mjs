#!/usr/bin/env node
// Telefonda yol hesabı (kaynak/js/515) ve sürücüye söylenen dönüşler (512): uydurma kavşaklar, yol ağının dosyası, herkesin bildiği yolların
// dönüş listeleri, rastgele yollar. Tarayıcı açmaz, ≈5 sn.
//   node sinama/yol-agi.mjs
//   node sinama/yol-agi.mjs --liste [süzgeç]   bilinen yolların listelerini basar: ağ dosyası yenilenince ya da 515'in dönüş kuralı değişince
//                                              sürücü gözüyle okunur, doğruysa YOLLAR'a yazılır
//   node sinama/yol-agi.mjs --yol=300          rastgele yol sayısı (yoksa 200); --ayrinti: üst üste binen ve keskin dönüşlerin yerleri
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  JS = path.join(KOK, 'kaynak/js'),
  KAYNAK = fs
    .readdirSync(JS)
    .sort()
    .map(f => '\n' + fs.readFileSync(path.join(JS, f), 'utf8'))
    .join('\n');
let hata = 0,
  n = 0;
const esit = (ad, olan, beklenen) => {
  n++;
  if (JSON.stringify(olan) === JSON.stringify(beklenen)) return true;
  hata++;
  console.error('✗ ' + ad + ':\n    olan:     ' + JSON.stringify(olan) + '\n    beklenen: ' + JSON.stringify(beklenen));
  return false;
};
const dogru = (ad, v, ek) => esit(ad + (v || ek == null ? '' : ' (' + ek + ')'), !!v, true);

/* ---------- uygulamanın işlevleri ---------- */
// Kaynaktaki üst düzey işlev ya da sabit, adıyla
const al = ad => {
  const f = new RegExp('\\n((?:async )?function ' + ad + '\\([\\s\\S]*?\\n\\})\\n').exec(KAYNAK),
    c = f || new RegExp('\\n(const ' + ad + ' =\\s[\\s\\S]*?;)(?=(?: *//[^\\n]*)?\\n+[^\\s})\\]])').exec(KAYNAK);
  if (!c) throw new Error('kaynakta yok: ' + ad);
  return c[1];
};
// İşçiye giden işlevler (515 YA_ISCI): yalnız onlarla kurulur, listede unutulan işlev burada da bulunamaz
const ISCI = /\nconst YA_ISCI = \[([\s\S]*?)\]/.exec(KAYNAK)[1].match(/\w+/g),
  F = new Function(al('hav') + '\n' + ISCI.map(al).join('\n') + '\nreturn { hav, ' + ISCI.join(', ') + ' };')();
// Bütün betikler tek blokta birleşir: aynı adlı iki işlevden sonraki geçerli olur, öbürü bozulur (yaFark: arama ile yol)
esit(
  'yol hesabının işlev adları kaynakta tek',
  ISCI.filter(a => KAYNAK.split('\nfunction ' + a + '(').length > 2),
  []
);
// 512'nin dönüş listesi (sürücünün gördüğü ve duyduğu)
const LISTE = [
    'YG_TUR YG_YON ygYonu ygYerAdi YG_DON YG_OK ygKucuk ygYolu YG_PAY ygAci ygSap syAciFark ygYolAdi ygOku ygCizgi ygTarif ygUyar',
    'ygYerlestir ygListe ygUcGeri rotaAcisi sySira syYer yolNo cizgiCoz'
  ]
    .join(' ')
    .split(' '),
  G = new Function('hav', 'yonDer', LISTE.map(al).join('\n') + '\nreturn { ygOku, ygCizgi, ygListe, ygYolu, ygYerlestir, ygYolAdi };')(
    F.hav,
    F.yonDer
  );
// Güzergahın dönüşleri: [{ e: söz, yol, d: metre, … }]; sessiz ad değişimleri, yola çıkış ve varış dışında. dusen: çizgiye oturmayan sayısı
const donusler = r => {
  const P = G.ygCizgi(r),
    C = [0],
    H = G.ygOku(r);
  for (let i = 1; i < P.length; i++) C.push(C[i - 1] + F.hav(P[i - 1], P[i]));
  const L = G.ygListe(P, C, [{ H, a: 0, b: Infinity }]).filter(m => !m.sus && m.t !== 'b' && m.t !== 'e');
  return { L, dusen: H.length - G.ygYerlestir(P, C, H).length };
};
const yazi = m => m.e + (G.ygYolu(m) ? ' [' + G.ygYolu(m) + ']' : '');
// Açık verideki eksik yazılış tamamlanır, kendi adı öyle olan olduğu gibi kalır
esit(
  'yolun adı',
  ['Karataş Cadde', 'Dereköy Bulvar', 'Ilıca Caddesi', 'Orta Cadde', 'Mavi Bulvar', '12. Cadde', 'Cadde'].map(ad =>
    G.ygYolAdi({ name: ad, ref: '' })
  ),
  ['Karataş Caddesi', 'Dereköy Bulvarı', 'Ilıca Caddesi', 'Orta Cadde', 'Mavi Bulvar', '12. Cadde', 'Cadde']
);

/* ---------- uydurma ağ ----------
   Yol: { s: sınıf, ad, no, yer: tabela, bag: bağlantı, gob: göbek, tek: çizildiği yönde tek yön, cik: çıkış numarası, p: [[doğu m, kuzey m]…] }.
   Ortak noktası olan yollar orada kavşak yapar. Dosya, 515 yaAgKur'un okuduğu biçimde yazılır */
const E0 = 39,
  B0 = 35,
  KX = 1.11195 * Math.cos((E0 * Math.PI) / 180),
  // metre → 1e-5° (çift sayı: il yolu ve altının ara noktaları 2e-5°'nin katıdır)
  bir = ([x, y]) => [Math.round((E0 * 1e5 + y / 1.11195) / 2) * 2, Math.round((B0 * 1e5 + x / KX) / 2) * 2],
  yer = p => bir(p).map(v => v / 1e5);
function uydurma(Y, yasak = []) {
  const say = new Map(),
    an = p => bir(p).join(),
    kenar = [];
  Y.forEach(y => y.p.forEach((p, i) => say.set(an(p), (say.get(an(p)) || 0) + (i && i < y.p.length - 1 ? 1 : 2))));
  Y.forEach((y, yi) => {
    let q = [y.p[0]];
    y.p.slice(1).forEach(p => {
      q.push(p);
      if (say.get(an(p)) > 1) {
        kenar.push({ y, yi, q: q.map(bir), a: an(q[0]), b: an(p) });
        q = [p];
      }
    });
  });
  const S = {},
    v = (ad, x) => {
      const L = (S[ad] = S[ad] || []);
      for (; x > 127; x >>>= 7) L.push((x & 127) | 128);
      L.push(x);
    },
    z = (ad, x) => v(ad, x < 0 ? -2 * x - 1 : 2 * x),
    metin = { yad: [], yref: [], yyer: [] },
    tur = [],
    cikis = [],
    no = new Map(),
    yig = [],
    gez = new Set(),
    sira = [];
  let cek = 0,
    geo = 0;
  'bas cikis duz geri gizli myad myref myyer onem son tur u v viraj yad yasak yol yolg yref yyer zincir'
    .split(' ')
    .forEach(a => (S[a] = []));
  kenar.forEach(k0 => {
    if (gez.has(k0)) return;
    k0.q[0].forEach(x => z('bas', x));
    no.set(k0.a, no.size);
    yig.push(k0.a);
    while (yig.length) {
      const d = yig[yig.length - 1],
        k = kenar.find(k => !gez.has(k) && (k.a === d || k.b === d));
      if (!k) {
        yig.pop();
        cek++;
        continue;
      }
      gez.add(k);
      v('zincir', cek);
      cek = 0;
      const { y } = k,
        ters = k.a !== d,
        q = ters ? [...k.q].reverse() : k.q,
        m = ters ? k.a : k.b,
        t = [y.s, y.bag ? 1 : 0, y.gob ? 1 : 0, 0, y.tek ? (ters ? -1 : 1) : 0],
        ti = tur.findIndex(x => x.join() === t.join()),
        yeni = !no.has(m);
      S.tur.push(ti < 0 ? tur.push(t) - 1 : ti);
      v('yol', 1);
      Object.entries({ yad: y.ad, yref: y.no, yyer: y.yer }).forEach(([ad, s]) => {
        const L = metin[ad],
          i = L.indexOf(s);
        if (!s) v(ad, 0);
        else if (i >= 0) v(ad, L.length - i + 1);
        else {
          v(ad, 1);
          L.push(s);
          S['m' + ad].push(...new TextEncoder().encode(s + '\n'));
        }
      });
      let [pa, po] = q[0],
        sa = 1,
        so = 0;
      const kaba = y.s > 2 && !y.bag && !y.gob;
      q.slice(1, yeni ? undefined : -1).forEach((r, i) => {
        const ara = i < q.length - 2,
          [f, g] = [r[0] - pa, r[1] - po].map(x => (ara && kaba ? x / 2 : x)),
          // önceki farkın yönüne göre
          [e, h] = Math.abs(so) > Math.abs(sa) ? [so < 0 ? -g : g, sa < 0 ? -f : f] : [sa < 0 ? -f : f, so < 0 ? -g : g];
        z('u', e);
        z('v', h);
        [sa, so] = [r[0] - pa, r[1] - po];
        [pa, po] = r;
        if (ara) geo += 10;
      });
      v('son', (q.length - 2) * 3 + (yeni ? 1 : 2));
      if (yeni) {
        no.set(m, no.size);
        yig.push(m);
      } else v('geri', no.size - 1 - no.get(m));
      if (y.cik) {
        v('cikis', sira.length - (S.cikisSon || 0));
        S.cikisSon = sira.length;
        v('cikis', cikis.push(y.cik) - 1);
      }
      sira.push({ k, ters });
    }
  });
  delete S.cikisSon;
  for (let i = 0; i < sira.length; i += 4) S.onem.push(255);
  /* yasak: [geldiği yol, gireceği yol, kavşak]: kavşakta biten ve oradan başlayan yönlü kenarlar */
  const yon = (yi, p, bas) => {
    for (let e = 0; e < sira.length; e++)
      for (const uc of [0, 1]) {
        const { k, ters } = sira[e];
        if (k.yi === yi && (uc ? k.b : k.a) === an(p) && !(k.y.tek && bas === !!uc))
          return e * 2 + ((uc === 1) !== ters ? 1 : 0) + (bas ? 0 : 0);
      }
  };
  yasak
    .map(([a, b, p]) => [yon(a, p, false) ^ 1, yon(b, p, true)])
    .sort((p, q) => p[0] - q[0])
    .forEach(([x, y], i, L) => {
      v('yasak', x - (i ? L[i - 1][0] : 0));
      v('yasak', 0);
      z('yasak', y - x);
    });
  const sut = Object.keys(S).sort(),
    bas = Buffer.from(
      JSON.stringify({
        v: 2,
        dugum: no.size,
        kenar: sira.length,
        tur,
        geo,
        kimlik: sira.length,
        cikis,
        sut: sut.map(a => [a, S[a].length])
      })
    ),
    boy = Buffer.alloc(4);
  boy.writeUInt32LE(bas.length);
  const b = Buffer.concat([boy, bas, ...sut.map(a => Buffer.from(S[a]))]);
  return F.yaAgKur(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
// İki yer (metre) arasındaki yolun dönüşleri, sürücüye söylendiği gibi
const git = (A, a, b, sec) => {
  const r = F.yaYolHesap(A, [yer(a), yer(b)], { ham: 1, ...sec }).routes[0];
  return r ? { r, ...donusler(r), S: donusler(r).L.map(yazi) } : { S: null };
};

const DEVLET = { s: 2, ad: 'Sahte Devlet Yolu', no: 'D999' },
  okul = { s: 5, ad: 'Okul Caddesi' };
{
  const A = uydurma([
    { ...DEVLET, p: [[-1000, 0], [0, 0], [500, 0], [1000, 0]] }, // prettier-ignore
    { s: 6, p: [[0, -800], [30, -400], [0, 0]] }, // prettier-ignore
    { s: 6, p: [[500, 0], [520, 300], [480, 600]] } // prettier-ignore
  ]);
  esit('köy yolu devlet yolunda bitiyor: sola', git(A, [20, -700], [-800, 0]).S, ['Yolun sonunda sola dönün [D999 · Sahte Devlet Yolu]']);
  esit('köy yolu devlet yolunda bitiyor: sağa', git(A, [20, -700], [400, 0]).S, ['Yolun sonunda sağa dönün [D999 · Sahte Devlet Yolu]']);
  esit('devlet yolunda düz giderken köy yolu ağızları söylenmez', git(A, [-800, 0], [900, 0]).S, []);
  esit('devlet yolundan köy yoluna', git(A, [-800, 0], [490, 550]).S, ['Sola dönün']);
}
{
  const A = uydurma([
    { s: 4, ad: 'Birinci Cadde', p: [[0, 0], [0, 500], [150, 650], [400, 700]] }, // prettier-ignore
    { s: 4, ad: 'İkinci Cadde', p: [[400, 700], [700, 700], [800, 500], [800, 0]] } // prettier-ignore
  ]);
  esit('viraj ve kavşaksız ad değişimi söylenmez', git(A, [0, 50], [800, 50]).S, []);
}
{
  // bölünmüş yol: iki yakası 14 m aralı, aradaki geçitten okul caddesi geçer; 600 m doğuda yalnız dönüş geçidi
  const A = uydurma([
    { ...DEVLET, tek: 1, p: [[1500, 14], [600, 14], [0, 14], [-1000, 14]] }, // prettier-ignore
    { ...DEVLET, tek: 1, p: [[-1000, 0], [0, 0], [600, 0], [1500, 0]] }, // prettier-ignore
    { ...okul, p: [[0, -700], [0, 0], [0, 14], [0, 700]] }, // prettier-ignore
    { ...DEVLET, bag: 1, p: [[600, 0], [600, 14]] } // prettier-ignore
  ]);
  esit('bölünmüş yola karşı yakadan sola giriş tek dönüştür', git(A, [0, -600], [-900, 14]).S, ['Sola dönün [D999 · Sahte Devlet Yolu]']);
  esit('bölünmüş yola sağa giriş', git(A, [0, -600], [400, 0], { yon: [null, 90] }).S, ['Sağa dönün [D999 · Sahte Devlet Yolu]']);
  esit('bölünmüş yoldan sola, karşı yakayı geçerek', git(A, [-900, 0], [0, 600], { yon: [90, null] }).S, ['Sola dönün [Okul Caddesi]']);
  esit('bölünmüş yolu düz geçerken bir şey söylenmez', git(A, [0, -600], [0, 600]).S, []);
  const u = git(A, [100, 0], [100, 14], { yon: [90, 270] });
  esit('refüjdeki geçitten geri dönüş tek dönüştür', u.S, ['U dönüşü yapın [D999 · Sahte Devlet Yolu]']);
  dogru('geri dönüşün yeri geçidin ağzıdır', Math.abs(u.L[0].d - 500) < 15, u.L[0].d);
}
{
  const kollar = R => [
    { ...okul, p: [[0, -500], [0, -R]] }, // prettier-ignore
    { s: 4, ad: 'Doğu Caddesi', p: [[500, 0], [R, 0]] }, // prettier-ignore
    { ...okul, p: [[0, 500], [0, R]] }, // prettier-ignore
    { s: 4, ad: 'Batı Caddesi', p: [[-500, 0], [-R, 0]] } // prettier-ignore
  ];
  // sağdan akan trafikte göbek saatin tersine döner; parca: kaç kısa yol olarak çizilmiş
  for (const [R, nokta, parca] of [
    [20, 16, 8],
    [20, 16, 1],
    [6, 8, 2]
  ]) {
    // prettier-ignore
    const C = Array.from({ length: nokta + 1 }, (_, i) => [(i * 2 * Math.PI) / nokta].map(a => [R * Math.cos(a), R * Math.sin(a)])[0]),
      A = uydurma([
        ...Array.from({ length: parca }, (_, i) => ({ s: 4, gob: 1, tek: 1, p: C.slice((i * nokta) / parca, ((i + 1) * nokta) / parca + 1) })),
        ...kollar(R)
      ]),
      ad = 'göbek (yarıçap ' + R + ' m, ' + parca + ' parça): ';
    esit(ad + 'sağa', git(A, [0, -400], [400, 0]).S, ['Göbekte 1. çıkıştan çıkın [Doğu Caddesi]']);
    esit(ad + 'düz', git(A, [0, -400], [0, 400]).S, ['Göbekte 2. çıkıştan çıkın [Okul Caddesi]']);
    esit(ad + 'sola', git(A, [0, -400], [-400, 0]).S, ['Göbekte 3. çıkıştan çıkın [Batı Caddesi]']);
  }
}
{
  // otoyol çıkışı: bağlantı ikiye ayrılır, sağdaki bölünmüş yola yandan katılır
  const A = uydurma([
    { s: 1, ad: 'Sahte Otoyol', no: 'O-99', tek: 1, p: [[-3000, 0], [0, 0], [3000, 0]] }, // prettier-ignore
    { s: 1, bag: 1, tek: 1, yer: 'Dereköy, Ilıca', cik: 'K7', p: [[0, 0], [200, -30], [400, -90]] }, // prettier-ignore
    { s: 2, bag: 1, tek: 1, yer: 'Dereköy', p: [[400, -90], [600, -100], [900, 0], [900, 300], [985, 700]] }, // prettier-ignore
    { s: 2, bag: 1, tek: 1, yer: 'Ilıca', p: [[400, -90], [700, -250], [950, -550], [1000, -900]] }, // prettier-ignore
    { ...DEVLET, tek: 1, p: [[1000, 1500], [1000, -900], [1000, -3000]] } // prettier-ignore
  ]);
  esit('otoyol çıkışı, bağlantıda ayrım, ana yola katılma', git(A, [-2500, 0], [1000, -2500]).S, [
    'K7 numaralı çıkıştan çıkın [Dereköy, Ilıca yönü]',
    'Yol ayrımında sağda kalın [Ilıca yönü]',
    'Ana yola katılın [D999 · Sahte Devlet Yolu]'
  ]);
  esit('otoyolda düz giderken çıkış söylenmez', git(A, [-2500, 0], [2500, 0]).S, []);
}
{
  // ayrımda yanlış kola giren araç: 15 m yanındaki, az önce ayrıldığı yolda sayılmaz; girdiği kolun yolu verilir (v262)
  const A = uydurma([
      { ...DEVLET, tek: 1, p: [[-2000, 0], [0, 0], [2500, 0], [4000, 0]] }, // prettier-ignore
      { s: 4, bag: 1, tek: 1, p: [[0, 0], [100, -15], [800, -15], [1000, -200]] }, // prettier-ignore
      { s: 4, ad: 'Pazar Caddesi', p: [[1000, -200], [1500, -200], [2500, -200], [2500, 0]] } // prettier-ignore
    ]),
    kol = git(A, [400, -13], [3500, 0], { yon: [90, null] });
  esit('yanlış kola giren aracın yolu o koldan başlar', kol.S, ['Yolun sonunda sağa dönün [D999 · Sahte Devlet Yolu]']);
  dogru('yol girilen kolun uzunluğundadır', kol.r.distance > 3300 && kol.r.distance < 3700, kol.r.distance);
  esit('yolunda giden araç, yandaki kolda sayılmaz', git(A, [400, -3], [3500, 0], { yon: [90, null] }).S, []);
  esit('iki yolun arasında kalan konum hızlı yoldadır', git(A, [400, -9], [3500, 0], { yon: [90, null] }).S, []);
}
{
  const kay = ad =>
    uydurma([
      { ...okul, p: [[0, -600], [0, 0]] }, // prettier-ignore
      { s: 5, ad, p: [[12, 0], [12, 600]] }, // prettier-ignore
      { s: 4, ad: 'Pazar Caddesi', p: [[-600, 0], [0, 0], [12, 0], [600, 0]] } // prettier-ignore
    ]);
  esit('12 m kaymış kavşak: aynı yol düz sürüyor', git(kay('Okul Caddesi'), [0, -500], [12, 500]).S, []);
  esit('12 m kaymış kavşak: karşıdaki başka yol', git(kay('Çeşme Caddesi'), [0, -500], [12, 500]).S, ['Düz devam edin [Çeşme Caddesi]']);
}
{
  const A = uydurma([
    { ...DEVLET, p: [[-900, 0], [-40, 0], [0, 0], [900, 0]] }, // prettier-ignore
    { s: 4, ad: 'Pazar Caddesi', p: [[0, 700], [0, 0], [0, -40], [0, -700]] }, // prettier-ignore
    { s: 2, bag: 1, tek: 1, p: [[-40, 0], [-12, -12], [0, -40]] } // prettier-ignore
  ]);
  esit('köşeyi kesen kısa bağlantı tek dönüştür', git(A, [-800, 0], [0, -600]).S, ['Sağa dönün [Pazar Caddesi]']);
}
{
  // devlet yolundan çıkış; 50 m sonra, seçeneksiz bir kavşakta aynı yana kıvrılıyor: söz çıkışın ağzındadır, kıvrımda değil
  const A = uydurma([
      { ...DEVLET, tek: 1, p: [[-900, 0], [0, 0], [900, 0]] }, // prettier-ignore
      { s: 4, bag: 1, tek: 1, p: [[0, 0], [45, -23]] }, // prettier-ignore
      { s: 4, bag: 1, tek: 1, p: [[300, 60], [45, -23]] }, // prettier-ignore
      { s: 4, bag: 1, tek: 1, p: [[45, -23], [75, -80], [80, -500]] } // prettier-ignore
    ]),
    c = git(A, [-800, 0], [80, -450]);
  esit('çıkıştan sonra kıvrılan bağlantı tek sözdür', c.S, ['Sağdaki çıkıştan çıkın']);
  dogru('sözü çıkışın ağzındadır', Math.abs(c.L[0].d - 800) < 15, c.L[0].d);
}
{
  // devlet yolundan çıkan 200 m'lik bağlantı geri dönüp adsız köy yolunda bitiyor: karşı yakaya geçiş değildir, sonundaki dönüş ayrıca söylenir
  const A = uydurma([
    { ...DEVLET, p: [[-900, 0], [0, 0], [900, 0]] }, // prettier-ignore
    { s: 2, bag: 1, tek: 1, p: [[0, 0], [100, -12], [200, -30]] }, // prettier-ignore
    { s: 2, bag: 1, p: [[200, -30], [300, -48], [700, -120]] }, // prettier-ignore
    { s: 2, bag: 1, tek: 1, p: [[200, -30], [196, -50]] }, // prettier-ignore
    { s: 4, p: [[600, -400], [300, -70], [196, -50], [100, -62], [-500, -300]] } // prettier-ignore
  ]);
  esit('uzun bağlantının sonundaki dönüş kendi yerinde söylenir', git(A, [-800, 0], [-400, -260]).S, [
    'Sağdaki çıkıştan çıkın',
    'Keskin sağa dönün'
  ]);
}
{
  const A = uydurma([
    { s: 5, p: [[0, -700], [0, 0]] }, // prettier-ignore
    { s: 5, p: [[0, 0], [-150, 200], [-500, 700]] }, // prettier-ignore
    { s: 5, p: [[0, 0], [150, 200], [500, 700]] } // prettier-ignore
  ]);
  esit('çatal yol: sola', git(A, [0, -600], [-450, 630]).S, ['Yol ayrımında solda kalın']);
  esit('çatal yol: sağa', git(A, [0, -600], [450, 630]).S, ['Yol ayrımında sağda kalın']);
}
{
  const A = uydurma([
    { ...DEVLET, tek: 1, p: [[-900, 0], [0, 0], [900, 0]] }, // prettier-ignore
    { s: 2, tek: 1, p: [[0, 0], [60, -9], [150, -40], [200, -150], [200, -600]] } // prettier-ignore
  ]);
  esit('devlet yolundan ayrılan adsız dönüş şeridi ayrım sayılmaz', git(A, [-800, 0], [800, 0]).S, []);
}
{
  // devlet yolu kavşağın içinde sola dönüyor; sağa giden yol 27 m önce ayrıldı, karşıya süren yol yok
  const A = uydurma([
    { ...DEVLET, p: [[-900, 0], [0, 0], [27, 0], [35, 30], [60, 400]] }, // prettier-ignore
    { s: 4, ad: 'Pazar Caddesi', p: [[0, 0], [0, -600]] }, // prettier-ignore
    { s: 4, ad: 'Pazar Caddesi', tek: 1, p: [[500, -20], [27, 0]] } // prettier-ignore
  ]);
  esit('yol kavşağın içinde sola dönüyor', git(A, [-800, 0], [58, 380]).S, ['Yolun sonunda sola dönün [D999 · Sahte Devlet Yolu]']);
}
{
  // yol sola dönüyor, ağda olmayan adsız bir sokak düz sürüyor
  const A = uydurma([{ s: 5, p: [[0, -600], [0, 0], [-400, 50]] }]); // prettier-ignore
  A.viraj.set(0, [3]);
  esit('düz süren adsız sokağın ağzında yol sola dönüyor', git(A, [0, -500], [-300, 38]).S, ['Sola dönün']);
  esit('dönüşün dibinde, yolun dışında başlayana dönüş söylenmez', git(A, [60, -2], [-300, 38]).S, []);
}
{
  const Y = [
      { ...okul, p: [[0, -600], [0, 0], [0, 300], [0, 600]] }, // prettier-ignore
      { s: 4, ad: 'Pazar Caddesi', p: [[-600, 0], [-300, 0], [0, 0], [600, 0]] }, // prettier-ignore
      { s: 7, ad: 'Çınar Sokak', p: [[0, 300], [-300, 300], [-300, 0]] } // prettier-ignore
    ],
    serbest = git(uydurma(Y), [0, -500], [-550, 0]),
    A = uydurma(Y, [[0, 1, [0, 0]], [1, 0, [0, 0]]]), // prettier-ignore
    yasakli = git(A, [0, -500], [-550, 0]);
  esit('sola dönüş serbest', serbest.S, ['Sola dönün [Pazar Caddesi]']);
  dogru('dönüş yasağı olan kavşaktan dönülmez', yasakli.r.distance > serbest.r.distance + 500, yasakli.r.distance);
  // varış yanı ve yola uzaklığı
  const v = F.yaYolHesap(A, [yer([0, -500]), yer([400, -30])], {}).routes[0].legs[0].steps.pop();
  esit(
    'varış noktası yolun sağında, 30 m içeride',
    [v.maneuver.type, v.maneuver.modifier, Math.round(v.bag / 5) * 5],
    ['arrive', 'right', 30]
  );
}

/* ---------- ağ dosyası ---------- */
const DOSYA = path.join(KOK, 'harita-tr', new Function(al('YA_DOSYA') + '\nreturn YA_DOSYA;')()),
  gz = fs.readFileSync(DOSYA),
  ham = gunzipSync(gz),
  t0 = performance.now(),
  A = F.yaAgKur(ham.buffer.slice(ham.byteOffset, ham.byteOffset + ham.length)),
  sure = performance.now() - t0;
{
  const baytlar = [...Object.values(A), ...A.ad.flatMap(m => [m.d, m.k])].reduce((t, v) => t + ((v && v.byteLength) || 0), 0);
  dogru('ağ dosyası 14,5 MB içinde', gz.length < 14.5e6, gz.length);
  dogru('ağ bellekte ≈60 MB', baytlar < 63e6, baytlar);
  dogru('ağ 6 sn içinde açılır', sure < 6000, Math.round(sure));
  const km = Array(10).fill(0);
  for (let e = 0; e < A.E; e++) km[A.tur[A.kb[e] & 127].s] += F.yaBoy(A, e) / 1000;
  dogru('otoyol 7.000–10.000 km', km[1] > 7000 && km[1] < 10000, km[1]);
  dogru('devlet ve il yolları 65.000–90.000 km', km[2] + km[3] > 65000 && km[2] + km[3] < 90000, km[2] + km[3]);
}

/* ---------- herkesin bildiği yollar ----------
   [ad, çıkış, varış, gidiş yönleri, dönüşlerin tamamı sırasıyla]. Eksik dönüş de fazla dönüş de hatadır */
const YOLLAR = [
  [
    'Salihli → Turgutlu: şehir içinden devlet yoluna',
    [38.4828, 28.1478],
    [38.4957, 27.6997],
    null,
    [
      'Sağa dönün [Kurudere Caddesi]',
      'Yol ayrımında solda kalın',
      'Göbekte 3. çıkıştan çıkın',
      'Göbekte 3. çıkıştan çıkın',
      'Ana yola katılın [D300 · Uşak - İzmir Yolu]',
      'Yol ayrımında sağda kalın',
      'Göbekte 2. çıkıştan çıkın',
      'Göbekte 1. çıkıştan çıkın [Atatürk Bulvarı]',
      'Sola dönün [Çamlıca Sokak]',
      'Sağa dönün',
      'Düz devam edin'
    ]
  ],
  [
    'Kemalpaşa → Susurluk: otoyola giriş ve çıkış',
    [38.4265, 27.418],
    [39.9147, 28.156],
    null,
    [
      'Göbekte 1. çıkıştan çıkın [35-25 · İnönü Caddesi]',
      'Sola devam edin [35-25 · Kemalpaşa Caddesi]',
      'Soldan bağlantı yoluna girin [Turgutlu, İzmir yönü]',
      'Ana yola katılın [35-26]',
      'Soldan bağlantı yoluna girin [Manisa, İstanbul yönü]',
      'Ana yola katılın [O-5 · Bursa-İzmir Otoyolu]',
      'K13 numaralı çıkıştan çıkın [Balıkesir Kuzey Kavşağı]', // tabelada aynı ad: yinelenmez
      'Yol ayrımında solda kalın [Balıkesir Kuzey Kavşağı · D565 yönü]',
      'Ana yola katılın [D565 · Susurluk-Balıkesir Yolu]',
      'Sola dönün [Milli Kuvvetler Caddesi]',
      'Sola devam edin [Milli Kuvvetler Caddesi]'
    ]
  ],
  [
    'Karşıyaka → Torbalı: iki otoyolun kavşağında ayrım',
    [38.456, 27.11],
    [38.152, 27.362],
    null,
    [
      'Sağa dönün [Girne Bulvarı]',
      'Sağdan bağlantı yoluna girin [K30 · Çeşme, Istanbul yönü]',
      'Ana yola katılın [O-30 · İzmir Çevre Yolu]',
      'Yol ayrımında solda kalın [O-31 · İzmir-Denizli Otoyolu · Torbalı, Aydın yönü]',
      'K1 numaralı çıkıştan çıkın [Adnan Menderes Havaalanı, Gaziemir yönü]',
      'Yol ayrımında sağda kalın [D550 yönü]',
      'Ana yola katılın [D550 · İzmir-Aydın yolu]',
      'Göbekte 2. çıkıştan çıkın [D550 · İzmir-Aydın yolu]',
      'Göbekte 2. çıkıştan çıkın [D550 · İzmir-Aydın yolu]',
      'Göbekte 2. çıkıştan çıkın [D550 · İzmir-Aydın yolu]',
      'Sağa dönün [Mithatpaşa Caddesi]',
      'Sola dönün [Kazım Dirik Cd.]'
    ]
  ],
  [
    'Karacabey → Gürsu: devlet yolundan otoyola, otoyoldan şehre',
    [40.2137, 28.359],
    [40.2175, 29.193],
    null,
    [
      'Yolun sonunda sola dönün [D200-04 · Karacabey - Çanakkale Yolu · Bursa, İstanbul yönü]',
      'K11 numaralı çıkıştan çıkın [Karacabey Köprülü Kavşağı · Bursa, İstanbul yönü]',
      'Yol ayrımında solda kalın [Karacabey Köprülü Kavşağı · Bursa, İstanbul yönü]',
      'Ana yola katılın [O-5 · Bursa-İzmir Otoyolu]',
      'K8 numaralı çıkıştan çıkın [Hızlı Feribot, Mudanya yönü]',
      'Yol ayrımında sağda kalın [Mudanya Kavşağı · Şehir Merkezi yönü]',
      'Ana yola katılın [D575 · Sanayi Caddesi]',
      'Yol ayrımında solda kalın [D575 · D200 yönü]',
      'Ana yola katılın [D200 · Mudanya Caddesi]',
      'Yol ayrımında sağda kalın [Ankara Yolu Caddesi · Şehit Cüneyt Yıldız Caddesi yönü]',
      'Göbekte 2. çıkıştan çıkın [Şehit Cüneyt Yıldız Caddesi]',
      'Sağa dönün [Sadık Ahmet Caddesi]',
      'Yolun sonunda sola dönün [Atatürk Caddesi]'
    ]
  ],
  [
    'Manavgat → Side: şehir içi göbekler',
    [36.7867, 31.4431],
    [36.767, 31.39],
    null,
    [
      'Yolun sonunda sola dönün [Antalya Caddesi]',
      'Sola dönün',
      'Yol ayrımında sağda kalın [Kemer Bulvarı]',
      'Göbekte 2. çıkıştan çıkın [Yavuz Sultan Selim Bulvarı]',
      'Göbekte 1. çıkıştan çıkın [Kazım Karabekir Caddesi]',
      'Göbekte 3. çıkıştan çıkın [Kazım Karabekir Caddesi]',
      'Göbekte 2. çıkıştan çıkın [Side Caddesi]',
      'Hafif sağa dönün [Side Caddesi]',
      'Yolun sonunda sola dönün [Side Caddesi]',
      'Yol ayrımında sağda kalın [Side Caddesi]'
    ]
  ],
  [
    'Fatsa → Gülyalı: Ordu Çevre Yolu',
    [41.027, 37.501],
    [40.968, 38.057],
    null,
    [
      'Sağa dönün [Ahmet Cevat Guvenkaya Cd.]',
      'Sola dönün [Gürsel Sok.]',
      'Yolun sonunda sağa dönün [D010 · Samsun-Ordu yolu]',
      'Yol ayrımında solda kalın [D010 · Samsun-Ordu yolu]',
      'Göbekte 2. çıkıştan çıkın [Şehit Yalçın Yamaner Bulvarı]',
      'Göbekte 2. çıkıştan çıkın [Şehit Yalçın Yamaner Bulvarı]',
      'Göbekte 2. çıkıştan çıkın [Şehit Yalçın Yamaner Bulvarı]',
      'Yol ayrımında sağda kalın [D010 · Atatürk Bulvarı]'
    ]
  ],
  [
    'Maçka → Akçaabat: sahil yolunda geri dönüş',
    [40.813, 39.612],
    [41.02, 39.57],
    null,
    [
      'Yolun sonunda sağa dönün',
      'Yol ayrımında solda kalın [D885 · Trabzon - Gümüşhane Yolu]',
      'Göbekte 2. çıkıştan çıkın [D885 · Anadolu Bulvarı]',
      'Sola dönün [61-01 · Devlet Karayolu Caddesi · Akçaabat, Giresun yönü]',
      'Göbekte 2. çıkıştan çıkın [61-01 · Devlet Karayolu Caddesi]',
      'Yol ayrımında solda kalın [Atatürk Bulvarı]',
      'Ana yola katılın [D010 · Atatürk Bulvarı]',
      'U dönüşü yapın [D010 · Adnan Menderes Bulvarı]',
      'Yol ayrımında sağda kalın [Atatürk Bulvarı]',
      'Sağa dönün [Eğitim Sokak]',
      'Yolun sonunda sola dönün [İnönü Caddesi]',
      'Yol ayrımında sağda kalın [Turan Sokak]',
      'Yolun sonunda sola dönün [İstiklal Caddesi]',
      'Yolun sonunda sağa dönün [Milli Egemenlik Caddesi]'
    ]
  ],
  [
    'Korkuteli → Burdur',
    [37.065, 30.195],
    [37.7203, 30.2908],
    null,
    [
      'Göbekte 4. çıkıştan çıkın [Antalya Caddesi]',
      'Sola dönün [Şehit Binbaşı Cengiz Toygunç Caddesi]',
      'Sola dönün',
      'Sağa dönün [D635 · Mehmet Akif Ersoy Bulvarı]',
      'Sola dönün [D650 · Antalya - Burdur Yolu · Bucak, Burdur yönü]',
      'Göbekte 2. çıkıştan çıkın [D330 · Burdur - Karamanlı Yolu · Yeşilova, Fethiye yönü]',
      'Sağa dönün',
      'Sağa dönün [Gazi Caddesi]'
    ]
  ],
  [
    'Bafra → Kavak: Samsun Çevre Yolu’nun göbekleri',
    [41.5678, 35.9069],
    [41.074, 36.044],
    null,
    [
      'Yolun sonunda sola dönün [Duha Sertkaya Bulvarı]',
      'Göbekte 2. çıkıştan çıkın',
      'Ana yola katılın [D010]',
      'Sağa dönün [Samsun Sinop Çevre Yolu · Recep Tayyip Erdoğan Bulvarı]',
      'Göbekte 2. çıkıştan çıkın [Samsun Sinop Çevre Yolu · Recep Tayyip Erdoğan Bulvarı]',
      'Göbekte 2. çıkıştan çıkın [Samsun Sinop Çevre Yolu · Recep Tayyip Erdoğan Bulvarı]',
      'Göbekte 1. çıkıştan çıkın [Samsun Sinop Çevre Yolu · Çevre Yolu Bulvarı]',
      'Göbekte 2. çıkıştan çıkın [Samsun Sinop Çevre Yolu · Çevre Yolu Bulvarı]',
      'Göbekte 2. çıkıştan çıkın [Çevre Yolu Bulvarı]',
      'Sağdan bağlantı yoluna girin [Kavak, Ankara yönü]',
      'Ana yola katılın [D010 · Anadolu Bulvarı]',
      'Sağdaki çıkıştan çıkın [Kavak Yanyol · 55-51 yönü]',
      'Yolun sonunda sağa dönün [55-51 · Bafra-Kavak yolu]'
    ]
  ],
  [
    'Edremit → Ayvalık',
    [39.596, 27.024],
    [39.319, 26.695],
    null,
    [
      'Sağa dönün [Yılmaz Akpınar Bulvarı]',
      'Göbekte 3. çıkıştan çıkın [Azerbaycan Bulvarı]',
      'Göbekte 2. çıkıştan çıkın [D550 · İzmir - Çanakkale Yolu]',
      'Yol ayrımında sağda kalın [D550-07 · İzmir - Çanakkale Yolu · Burhaniye, Gömeç yönü]',
      'Göbekte 1. çıkıştan çıkın [D550-07 · İzmir - Çanakkale Yolu]',
      'Göbekte 2. çıkıştan çıkın [D550-07 · İzmir - Çanakkale Yolu]',
      'Sağa dönün [29 Mayıs Caddesi]',
      'Yol ayrımında solda kalın [29 Mayıs Caddesi]',
      'Düz devam edin [Mühip Özyiğit Cd.]',
      'Hafif sola dönün [Dalkıran Mehmet Ağa Cd.]',
      'Hafif sağa dönün [Dalkıran Mehmet Ağa Cd.]'
    ]
  ],
  [
    'İznik → İnegöl',
    [40.429, 29.721],
    [40.078, 29.513],
    null,
    [
      'Sola dönün [Atatürk Caddesi]',
      'Göbekte 1. çıkıştan çıkın',
      'Ana yola katılın [D595 · İznik Çevre Yolu]',
      'Hafif sola dönün [D595 · İnegöl Caddesi]',
      'Yol ayrımında solda kalın [Ahmet Akyollu Caddesi]',
      'Sola dönün [Hal Yanı Sokak]',
      'Yolun sonunda sola dönün [Kasım Efendi Caddesi]'
    ]
  ],
  [
    'Rize → Çayeli’nin köyü',
    [41.0201, 40.5234],
    [41.035, 40.77],
    null,
    [
      'Göbekte 3. çıkıştan çıkın [Yenişehir Caddesi]',
      'Göbekte 2. çıkıştan çıkın',
      'Sağa dönün [Menderes Bulvarı]',
      'Soldan bağlantı yoluna girin [Menderes Bulvarı · E70 yönü]',
      'Ana yola katılın [E70 · Karadeniz Sahil Yolu]',
      'Sağa dönün [53-03]',
      'Yol ayrımında sağda kalın'
    ]
  ],
  [
    'Selçuk: bölünmüş yolun karşı yakasına sola dönüş',
    [37.95105, 27.3685],
    [37.956, 27.372],
    null,
    ['Sola dönün [D550 · Atatürk Caddesi]']
  ],
  ['Manisa: bölünmüş caddeden sola', [38.6122, 27.4349], [38.6142, 27.432], null, ['Sola dönün [Mustafa Kemal Paşa Caddesi]']],
  ['Ulubey: köy yolu devlet yolunda bitiyor', [40.87454, 37.78868], [40.88576, 37.77166], null, ['Yolun sonunda sola dönün [D855]']],
  [
    'Ağlasun: köy yolu il yoluna eğik çıkıyor',
    [37.59804, 30.53238],
    [37.60664, 30.51476],
    null,
    ['Hafif sağa dönün [D685 · Burdur - Ağlasun Yolu]']
  ],
  ['Fatsa: refüjdeki geçitten geri dönüş', [41.0275, 37.51], [41.028, 37.52], [270, null], ['U dönüşü yapın [D010 · Samsun-Ordu yolu]']]
];
const yolla = ([, a, b, yon]) => F.yaYolHesap(A, [a, b], { ham: 1, yon }).routes[0],
  LISTELE = process.argv.indexOf('--liste');
if (LISTELE > 0) {
  const suz = new RegExp(process.argv[LISTELE + 1] || '', 'i');
  YOLLAR.filter(y => suz.test(y[0])).forEach(y => {
    const r = yolla(y);
    console.log('\n■ ' + y[0] + ' · ' + (r.distance / 1000).toFixed(1) + ' km, ' + Math.round(r.duration / 60) + ' dk');
    donusler(r).L.forEach(m =>
      console.log(((m.d / 1000).toFixed(2) + ' km').padStart(11) + '  ' + yazi(m) + '   ' + m.no.replace(/[a-z]+$/, ''))
    );
  });
  process.exit(0);
}
YOLLAR.forEach(y => {
  const r = yolla(y);
  if (!dogru(y[0] + ': yol var', r)) return;
  const { L, dusen } = donusler(r);
  esit(y[0], L.map(yazi), y[4]);
  esit(y[0] + ': bütün dönüşler çizginin üstünde', dusen, 0);
});

/* ---------- rastgele yollar ----------
   İzinli bölgelerdeki ilçe merkezleri arasında: dönüş sıklığı, üst üste binen dönüşler, göbek çıkışları ve süre */
{
  const BOLGE = [[35, 45], [16, 10], [7, 15], [55, 52], [61, 53]], // prettier-ignore
    ILCELER = new Function(al('ILCE_HAM') + '\nreturn ILCE_HAM;')()
      .split(';')
      .map(k => k.split(','))
      .filter(k => k[0] !== 'Marmara'), // köprüsüz ada
    kac = +(process.argv.find(a => a.startsWith('--yol=')) || '=200').split('=')[1];
  let t = 7,
    km = 0,
    donus = 0,
    yakin = 0,
    dusen = 0,
    keskin = 0,
    uzun = 0;
  const rs = () => (t = (t * 48271) % 2147483647) / 2147483647,
    yok = [],
    cok = [];
  for (let i = 0; i < kac; i++) {
    const B = ILCELER.filter(k => BOLGE[i % BOLGE.length].includes(+k[3])),
      [a, b] = [0, 1].map(() => B[Math.floor(rs() * B.length)]),
      // merkezin çevresinde bir yer
      [p, q] = [a, b].map(k => [k[1] / 1000 + (rs() - 0.5) * 0.016, k[2] / 1000 + (rs() - 0.5) * 0.02]);
    if (F.hav(p, q) < 8000) {
      i--;
      continue;
    }
    const t1 = performance.now(),
      r = F.yaYolHesap(A, [p, q], { ham: 1 }).routes[0];
    uzun = Math.max(uzun, performance.now() - t1);
    if (!r) {
      yok.push(a[0] + ' → ' + b[0]);
      continue;
    }
    const D = donusler(r);
    km += r.distance / 1000;
    donus += D.L.length;
    dusen += D.dusen;
    const Y = D.L.filter((m, k) => k && m.d - D.L[k - 1].d < 25),
      K = D.L.filter(m => /^k|^u$/.test(m.y));
    if (Y.length) yakin++;
    if (K.length) keskin++;
    if (process.argv.includes('--ayrinti')) {
      const ad = '   (' + a[0] + ' → ' + b[0] + ' ' + [p, q].map(v => v.map(x => x.toFixed(5))).join(';') + ')';
      Y.forEach(m => console.log('yakın  ' + yazi(D.L[D.L.indexOf(m) - 1]) + ' + ' + yazi(m) + '   ' + m.no + ad));
      K.forEach(m => console.log('keskin ' + yazi(m) + '   ' + m.no + ad));
    }
    D.L.forEach(m => /(\d+)\. çıkıştan/.test(m.e) && +RegExp.$1 > 7 && cok.push(m.no + ' ' + m.e));
  }
  const siklik = (donus / km) * 100;
  console.log(
    kac + ' rastgele yol: ' + Math.round(km) + ' km, 100 km’de ' + siklik.toFixed(1) + ' dönüş; 25 m’den yakın iki dönüş ' + yakin +
      ' yolda, keskin dönüş ya da geri dönüş ' + keskin + ' yolda, en uzun hesap ' + Math.round(uzun) + ' ms' // prettier-ignore
  );
  esit('bütün ilçeler arasında yol var', yok, []);
  esit('bütün dönüşler çizginin üstünde', dusen, 0);
  dogru('100 km’de 5–12 dönüş', siklik > 5 && siklik < 12, siklik);
  // birbirine bitişik gerçek kavşaklar vardır (kaydırılmış dörtyol, göbekten çıkar çıkmaz ayrım): az olmalı
  dogru('üst üste binen dönüş az', yakin <= kac * 0.12, yakin);
  esit('göbekte sekizinci çıkış olmaz', cok, []);
  dogru('yol en çok 2 sn’de bulunur', uzun < 2000, uzun);
}

if (hata) process.exit(1);
console.log('yol ağı tamam · ' + n + ' denetim');
