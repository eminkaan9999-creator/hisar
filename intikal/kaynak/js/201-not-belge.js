// ===== Belge sayfası (v267) =====
/* İntikal çizelgesi (202) ile intikal raporunun (200) ortak kâğıdı: A4, 225 nokta/inç. Lacivert başlık, nereden nereye, dört kutu, bilgi satırları,
   tablolar, altta gerçek harita. Sığmayan bölüm kendiliğinden sonraki sayfaya geçer. Bütün ölçüler 1240×1754'lük sayfaya göredir, tuval K kat
   büyüktür (kâğıtta küçük yazı da keskin çıksın). Dönen: Y (sıradaki boş yer), S (sayfalar) ve çizen işlevler */
const BLG = {
  W: 1240,
  H: 1754,
  M: 60,
  K: 1.5,
  koyu: '#121c2e',
  soluk: '#566276',
  laci: '#1f3f6e',
  cizgi: '#cfd7e4',
  hat: '#9aa6b8',
  serit: '#f2f5fa'
};
// İşi biten tuvallerin belleği hemen bırakılır: A4 sayfası 20 MB'tır, iPhone bütün tuvallere sınırlı yer verir, dolunca sayfa boş çıkar
const tuvalBirak = L => L.forEach(c => c && (c.width = c.height = 0));
function belgeKur(baslik, alt, yol, ust = 170) {
  if (ORNEK) baslik = 'ÖRNEK ' + baslik; // 398
  const { W, H, M, K } = BLG,
    GEN = W - 2 * M,
    SON = H - 76,
    S = [];
  let g;
  const b = {
    S,
    GEN,
    SON,
    Y: 0,
    // t yazısı (x, y) tabanına; boy, kalınlık, renk; o: tvYaz ayarları (w: en çok genişlik, en: küçülebileceği boy, h: hiza)
    yazi: (t, x, y, boy, kal, renk, o) => tvYaz(g, t, x, y, Object.assign({ b: boy, k: kal, r: renk }, o)),
    cizgi(x0, y0, x1, y1, w = 1, r = BLG.cizgi) {
      g.strokeStyle = r;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    },
    sayfa() {
      const cv = document.createElement('canvas');
      cv.width = W * K;
      cv.height = H * K;
      g = cv.getContext('2d');
      g.scale(K, K);
      g.fillStyle = '#fff';
      g.fillRect(0, 0, W, H);
      raporBaslik(g, W, S.length ? 130 : ust, baslik, S.length ? yol : alt, TV.F);
      b.Y = S.length ? 175 : ust + 62;
      S.push(cv);
      if (S.length > 1) return;
      b.yazi(yol, M, b.Y + 14, 46, 800, BLG.koyu, { w: GEN, en: 28 });
      b.Y += 44;
    },
    // h kadar yer yoksa yeni sayfa
    yer: h => b.Y + h > SON && b.sayfa(),
    bolum(t) {
      b.yazi(t, M, b.Y + 26, 26, 800, BLG.laci);
      b.Y += 40;
    },
    // Yan yana kutular [[ad, değer]…]; değeri bilinmeyen kutu elle yazılsın diye çizgilidir
    kutular(L) {
      const w = (GEN - 16 * (L.length - 1)) / L.length;
      L.forEach(([a, d], i) => {
        const x = M + i * (w + 16);
        tvKutu(g, x, b.Y, w, 96, 10, BLG.serit, BLG.cizgi);
        b.yazi(a, x + 18, b.Y + 32, 20, 600, BLG.soluk, { w: w - 30 });
        if (d) b.yazi(d, x + 18, b.Y + 74, 34, 800, BLG.koyu, { w: w - 30, en: 22 });
        else b.cizgi(x + 18, b.Y + 78, x + w - 18, b.Y + 78, 1.5, BLG.hat);
      });
      b.Y += 126;
    },
    yolYok(t) {
      b.yazi(t, M, b.Y + 6, 22, 700, '#a3420f');
      b.Y += 38;
    },
    // Bilgi satırları [[ad, değer]…]; değeri boş olan yazılmaz
    bilgi(L) {
      L = L.filter(x => x && x[1]);
      L.forEach(([a, d]) => {
        b.yazi(a, M, b.Y + 6, 22, 600, BLG.soluk, { w: 200, en: 17 });
        b.yazi(d, M + 210, b.Y + 6, 23, 700, BLG.koyu, { w: GEN - 210, en: 18 });
        b.Y += 34;
      });
      b.Y += L.length ? 4 : -8;
    },
    /* Tablo. K_ = [[başlık, genişlik, sağa yaslı mı]…]; satır = {H: [[yazı, tvYaz ayarları]…], alt: ikinci sütunun altındaki küçük yazı (ya da [yazı, ayarları]), sag: son sütunun
       altındaki}; rh: satır boyu. Satırlar sayfaya sığmazsa başlık yeni sayfada yinelenir */
    tablo(K_, SAT, rh) {
      const bas = () => {
        g.fillStyle = BLG.laci;
        g.fillRect(M, b.Y, GEN, 38);
        let x = M;
        K_.forEach(([t, w, sag]) => {
          b.yazi(t, sag ? x + w - 14 : x + 14, b.Y + 26, 19, 700, '#fff', { h: sag && 'right', w: w - 16, en: 15 });
          x += w;
        });
        b.Y += 38;
      };
      b.yer(38 + 2 * rh);
      bas();
      SAT.forEach(({ H: C, alt: a, sag: z }, i) => {
        const h = rh + (a || z ? 24 : 0);
        if (b.Y + h > SON) {
          b.sayfa();
          bas();
        }
        if (i % 2) {
          g.fillStyle = BLG.serit;
          g.fillRect(M, b.Y, GEN, h);
        }
        let x = M;
        const y = b.Y + rh / 2 + 8;
        C.forEach(([t, o], j) => {
          const [, w, sag] = K_[j];
          b.yazi(t, sag ? x + w - 14 : x + 14, y, 22, 600, BLG.koyu, Object.assign({ h: sag && 'right', w: w - 24, en: 17 }, o));
          x += w;
        });
        if (a) {
          const [t, o] = [].concat(a);
          b.yazi(t, M + K_[0][1] + 14, y + 25, 18, 500, BLG.soluk, { w: GEN - K_[0][1] - 150, ...o });
        }
        if (z) b.yazi(z, M + GEN - 14, y + 25, 18, 600, BLG.soluk, { h: 'right' });
        b.Y += h;
        b.cizgi(M, b.Y, M + GEN, b.Y);
      });
      b.Y += 26;
    },
    /* Güzergahın gerçek haritası. alt: altlığı (belgeAltlik; yoksa düz zemin ve yer adları). plan: araçlar çizilmez, noktalar geçilmiş sayılmaz.
       bitti: öbür araçların bugünkü yeri biten intikalin haritasına girmez. Sayfaların F'si bu haritanın çerçevesidir: altlık onun için istenir,
       haritanın boyu değişmedikçe onun çerçevesiyle kullanılır (araç bu arada yürüdüyse yol altlığın üstünde kayıyordu). v: geçmiş intikalin
       haritası (205 gcHarita); yoksa ekrandaki intikal */
    harita(x, y, w, h, alt_, plan, bitti, v) {
      const yeni = belgeCerceve(w, h, plan, v),
        es = !!alt_ && alt_.F.mw === yeni.mw && alt_.F.mh === yeni.mh,
        F = es ? alt_.F : yeni,
        cv = document.createElement('canvas');
      F.bitti = bitti;
      cv.width = F.mw;
      cv.height = F.mh;
      gorselHaritaCiz(cv.getContext('2d'), F, 0, 0, es ? alt_ : null);
      g.drawImage(cv, x, y, w, h);
      tuvalBirak([cv]);
      g.strokeStyle = BLG.hat;
      g.lineWidth = 1.5;
      g.strokeRect(x, y, w, h);
      S.F = F;
    },
    // Sayfaların dibi; dönen: sayfalar
    bitir(dip) {
      S.forEach((cv, i) => {
        g = cv.getContext('2d');
        b.yazi('HİSAR – Yapay Zekâ Destekli İntikal Takip Sistemi · ' + dip, M, H - 36, 19, 500, '#7d8899', {
          w: GEN - (S.length > 1 ? 130 : 0),
          en: 15
        });
        if (S.length > 1) b.yazi('Sayfa ' + (i + 1) + '/' + S.length, W - M, H - 36, 19, 700, '#7d8899', { h: 'right' });
      });
      return S;
    }
  };
  b.sayfa();
  return b;
}
const belgeCerceve = (w, h, plan, v) => gorselCerceve(Math.round(w * BLG.K), Math.round(h * BLG.K), 2, plan, v);
// Belgedeki haritanın altlığı ({cv, F}): kâğıtta hep gündüz haritası. Aynı anda tek çizim harita açılır (070 GH); 7 saniyede gelmezse beklenmez
async function belgeAltlik(F) {
  const al = async () => {
    while (GH.is)
      try {
        await GH.is;
      } catch (_) {}
    const is = (GH.is = gorselVkAltlik(F, 'gunduz'));
    try {
      const a = await is;
      return a && { cv: a.cv, F };
    } finally {
      if (GH.is === is) GH.is = null;
    }
  };
  return F ? Promise.race([al().catch(() => null), new Promise(r => setTimeout(r, 7000))]) : null;
}
