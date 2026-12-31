// Uygulamanın yol işlevleri tarayıcı açmadan: kaynaktaki işlev (al), işçiye giden yol hesabı (F: 515) ve uydurma yol ağı.
// yol-agi.mjs ve yol-tarifi.mjs kullanır
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  JS = process.env.KAYNAK || path.join(KOK, 'kaynak/js'), // KAYNAK: başka sürümün kaynak/js klasörü (deneme eski kodda kalıyor mu)
  KAYNAK = fs
    .readdirSync(JS)
    .sort()
    .map(f => '\n' + fs.readFileSync(path.join(JS, f), 'utf8'))
    .join('\n');
// Kaynaktaki üst düzey işlev ya da sabit, adıyla
export const al = ad => {
  const f = new RegExp('\\n((?:async )?function ' + ad + '\\([\\s\\S]*?\\n\\})\\n').exec(KAYNAK),
    c = f || new RegExp('\\n(const ' + ad + ' =\\s[\\s\\S]*?;)(?=(?: *//[^\\n]*)?\\n+[^\\s})\\]])').exec(KAYNAK);
  if (!c) throw new Error('kaynakta yok: ' + ad);
  return c[1];
};
// İşçiye giden işlevler (515 YA_ISCI): yalnız onlarla kurulur, listede unutulan işlev burada da bulunamaz
export const ISCI = /\nconst YA_ISCI = \[([\s\S]*?)\]/.exec(KAYNAK)[1].match(/\w+/g),
  F = new Function(al('hav') + '\n' + ISCI.map(al).join('\n') + '\nreturn { hav, ' + ISCI.join(', ') + ' };')();

/* ---------- uydurma ağ ----------
   Yol: { s: sınıf, ad, no, yer: tabela, bag: bağlantı, gob: göbek, tek: çizildiği yönde tek yön, cik: çıkış numarası, p: [[doğu m, kuzey m]…] }.
   Ortak noktası olan yollar orada kavşak yapar. Dosya, 515 yaAgKur'un okuduğu biçimde yazılır */
export const E0 = 39,
  B0 = 35,
  KX = 1.11195 * Math.cos((E0 * Math.PI) / 180),
  // metre → 1e-5° (çift sayı: il yolu ve altının ara noktaları 2e-5°'nin katıdır)
  bir = ([x, y]) => [Math.round((E0 * 1e5 + y / 1.11195) / 2) * 2, Math.round((B0 * 1e5 + x / KX) / 2) * 2],
  yer = p => bir(p).map(v => v / 1e5);
export function uydurma(Y, yasak = []) {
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
