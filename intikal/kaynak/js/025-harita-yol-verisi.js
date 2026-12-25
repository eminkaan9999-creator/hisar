/* ===== Bulunulan yol, kendi haritamızın verisinden (v248) =====
   harita-tr'nin 13. kademe parçası (≈3,7 km'lik kare, çoğu birkaç KB) telefonda doğrudan okunur: yolun tipi (hız sınırı, 640) ve adı
   (280, 285). Haritanın o an ne gösterdiğine bağlı değildir: uyduda, şarj ekranında, pencere altında, uygulama arka plandayken de
   bulunur. Önceden normal modda konum bunun için dakikada bir adres servisine gidiyordu; güvenli modda yalnız ekranda çizili yollara
   bakılıyordu ve harita örtülünce son yolun sınırı geçerli kalıyordu. */
const YV_SINIF = { motorway: 3, trunk: 1, primary: 1, secondary: 1, tertiary: 1, minor: 0, service: 0 }; // 640 YOL_AD sırası
const YV = new Map(); // 'x/y' → { t: istek anı, K: çözülen parça | null, is: süren okuma | null }; son sekiz kare durur

/* Harita parçasındaki (MVT) istenen katmanları çözer: { katman: [{ e: özellikler, H: hatlar [[x, y, x, y…], …] }] }; x ve y karenin
   içindeki yerdir (0–1) */
function karoCoz(b, katmanlar) {
  const metin = new TextDecoder(),
    C = {};
  let i = 0;
  const sayi = () => {
      let r = 0,
        k = 1,
        c;
      do {
        c = b[i++];
        r += (c & 127) * k;
        k *= 128;
      } while (c > 127);
      return r;
    },
    fark = () => {
      const n = sayi();
      return n % 2 ? -(n + 1) / 2 : n / 2;
    },
    yazi = son => metin.decode(b.subarray(i, son)),
    // iletinin alanlarını gezer: al[no](son) o alanı okur (son: uzunluklu alanın bitişi), öbürleri atlanır
    gez = (son, al) => {
      while (i < son) {
        const t = sayi(),
          tur = t % 8,
          no = (t - tur) / 8,
          n = tur === 2 ? sayi() : 0,
          bit = i + n;
        if (al[no]) al[no](bit);
        else if (tur === 0) sayi();
        if (tur === 2) i = bit;
        else if (tur) i += tur === 1 ? 8 : 4;
      }
    };
  const oge = (bas, son, K, V, ol) => {
    const e = {},
      H = [];
    i = bas;
    gez(son, {
      2: q => {
        while (i < q) {
          const k = K[sayi()];
          e[k] = V[sayi()];
        }
      },
      4: q => {
        let x = 0,
          y = 0;
        while (i < q) {
          const c = sayi(),
            k = c % 8;
          for (let n = k === 7 ? 0 : (c - k) / 8; n > 0; n--) {
            x += fark();
            y += fark();
            if (k === 1) H.push([]);
            H[H.length - 1].push(x / ol, y / ol);
          }
        }
      }
    });
    return { e, H };
  };
  gez(b.length, {
    3: son => {
      const bas = i;
      let ad = '',
        ol = 4096;
      gez(son, { 1: s => (ad = yazi(s)) });
      if (!katmanlar.includes(ad)) return;
      const F = [],
        K = [],
        V = [];
      i = bas;
      gez(son, {
        2: s => F.push([i, s]),
        3: s => K.push(yazi(s)),
        4: s => {
          let v = null;
          const n = () => (v = sayi());
          gez(s, { 1: q => (v = yazi(q)), 4: n, 5: n, 6: () => (v = fark()), 7: n });
          V.push(v);
        },
        5: () => (ol = sayi())
      });
      C[ad] = F.map(f => oge(f[0], f[1], K, V, ol));
    }
  });
  return C;
}
// Parçadan gerekenler: araç yolları (tipiyle), yolların adları, yerleşim alanları
function yvAyikla(b) {
  const C = karoCoz(b, ['transportation', 'transportation_name', 'landuse']),
    // her hat ayrı: P noktaları, k çevreleyen kutu
    hat = (f, o) =>
      f.H.map(P => {
        const k = [Infinity, Infinity, -Infinity, -Infinity];
        P.forEach((v, n) => {
          k[n % 2] = Math.min(k[n % 2], v);
          k[2 + (n % 2)] = Math.max(k[2 + (n % 2)], v);
        });
        return { ...o, P, k };
      });
  return {
    yol: (C.transportation || []).flatMap(f => {
      const tip = String(f.e.class || '');
      if (!(tip in YV_SINIF)) return [];
      // tek yönlü ana yol: bölünmüş yolun bir yakası
      const bolunmus = +f.e.oneway && /^(trunk|primary)$/.test(tip);
      // ty: tek yönlü yolda çizimin yönü (1 aynı, -1 ters), iki yönlü yolda 0; kol: kavşak kolu (026)
      return hat(f, { tip, i: bolunmus ? 2 : YV_SINIF[tip], ty: Math.sign(+f.e.oneway || 0), kol: f.e.ramp ? 1 : 0 });
    }),
    ad: (C.transportation_name || []).flatMap(f => {
      const ad = f.e['name:tr'] || f.e.name || yolNo(f.e.ref);
      return ad ? hat(f, { ad: String(ad).slice(0, 60) }) : [];
    }),
    alan: (C.landuse || []).filter(f => /^(residential|suburb|quarter|neighbourhood)$/.test(f.e.class || '')).map(f => f.H)
  };
}
const yvKare = ll => {
  const s = Math.sin((ll[0] * Math.PI) / 180);
  return [((+ll[1] + 180) / 360) * 8192, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 8192];
};
// Konumun karesini belleğe alır (varsa bir şey yapmaz); okunamazsa 30 sn sonra yeniden denenir. Hata vermez
async function yolVerisiAl(ll) {
  const ad = yvKare(ll).map(Math.floor).join('/');
  let o = YV.get(ad);
  if (o && (o.K || o.is || Date.now() - o.t < 30000)) return o.is;
  o = { t: Date.now(), K: null, is: null };
  YV.delete(ad);
  YV.set(ad, o);
  while (YV.size > 8) YV.delete(YV.keys().next().value);
  o.is = (async () => {
    const ac = new AbortController(),
      z = setTimeout(() => ac.abort(), 10000);
    try {
      const u = TR_TABAN + '13/' + ad + '.pbf',
        r = await fetch(u, { signal: ac.signal });
      if (r.ok) o.K = yvAyikla(new Uint8Array(await r.arrayBuffer()));
      else if (await dosyaYok(u, r)) o.K = { yol: [], ad: [], alan: [] }; // deniz ya da ülke dışı
    } catch (_) {
    } finally {
      clearTimeout(z);
      o.is = null;
    }
  })();
  return o.is;
}
// Konumun karesi okunmuş mu
const yvHazir = ll => !!(YV.get(yvKare(ll).map(Math.floor).join('/')) || {}).K;
/* Konumun yolu (karesi bellekteyse; değilse null): { i: yol tipi (640 YOL_AD; 35 m içinde yol yoksa -1), tip, ad }. En yakın yolun en
   çok 15 m ötesinde daha üst bir yol varsa o alınır: anayolun yanındaki servis yolunun 50 sınırı anayoldaki araca yazılmasın. Cadde
   yerleşim alanının içindeyse "Yerleşim yeri içi"dir. */
function yolBak(ll) {
  const [X, Y] = yvKare(ll),
    o = YV.get(Math.floor(X) + '/' + Math.floor(Y)),
    K = o && o.K;
  if (!K) return null;
  const x = X % 1,
    y = Y % 1,
    M = 4891.97 * Math.cos((ll[0] * Math.PI) / 180); // karenin kenarı (m)
  const yakin = (L, m) => {
    const C = [],
      r = m / M;
    for (const h of L) {
      const { P, k } = h;
      if (x < k[0] - r || y < k[1] - r || x > k[2] + r || y > k[3] + r) continue;
      let d = Infinity;
      for (let n = 0; n + 3 < P.length; n += 2) {
        const dx = P[n + 2] - P[n],
          dy = P[n + 3] - P[n + 1],
          b = dx * dx + dy * dy,
          t = b ? Math.max(0, Math.min(1, ((x - P[n]) * dx + (y - P[n + 1]) * dy) / b)) : 0;
        d = Math.min(d, Math.hypot(x - P[n] - t * dx, y - P[n + 1] - t * dy));
      }
      if (d < r) C.push({ d: d * M, h });
    }
    return C.sort((a, b) => a.d - b.d);
  };
  const icinde = H => {
    let ic = false;
    for (const P of H)
      for (let n = 0, j = P.length - 2; n < P.length; j = n, n += 2)
        if (P[n + 1] > y !== P[j + 1] > y && x < ((P[j] - P[n]) * (y - P[n + 1])) / (P[j + 1] - P[n + 1]) + P[n]) ic = !ic;
    return ic;
  };
  const C = yakin(K.yol, 35),
    A = yakin(K.ad, 40)[0],
    en = C.filter(c => c.d < C[0].d + 15).sort((a, b) => b.h.i - a.h.i)[0];
  let i = en ? en.h.i : -1;
  if (i === 1 && /^(secondary|tertiary)$/.test(en.h.tip) && K.alan.some(icinde)) i = 0;
  return { i, tip: en ? en.h.tip : '', ad: A ? A.h.ad : '' };
}
