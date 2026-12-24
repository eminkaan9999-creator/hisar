/*
 * Koşu tekniği çekirdeği (DENEME): yandan çekilen koşuda adım temposu, basış, gövde eğimi, dizin bükülmesi, dikey salınım ve kollar.
 *
 * Saf mantık: DOM yok, ağ yok, saat yok. Tarayıcıda window.SayimTeknik; Node'da module.exports.
 * Girdi: kareler [{ t: saniye, lm: MediaPipe'ın 33 noktası (0..1) ya da null }], en: görüntünün en/boy oranı. Ölçüler bacak boyuna (kalça–bilek) oranlıdır; kişinin uzaklığı değişse de bozulmaz.
 *
 * Nasıl ölçülür:
 *   Yön: dizler hep ileri bükülür, parmak ucu topuğun önündedir.
 *   Tempo: bileklerin ve dizlerin arası her adımda bir kez açılır, kalça her adımda bir kez inip kalkar. Üç işaretin tekrar süresi (özilinti) bir adımı verir; açılmalar tek tek sayılır.
 *   Bacakların karışması: yandan bakışta model sol ve sağ bacağı ara sıra değiştirir. Birbirini izleyen iki açılmada öndeki bacak değişir; ad buna göre düzeltilir (bkz. bacakEsle).
 *   Basış: ayak en önden geriye dönünce ve yer hizasına inince. Basan ayak kalçaya göre geriye koşunun hızıyla kayar; o hıza ulaştığı an yere değmiştir.
 * Ölçütler uygulamanın kendi eşikleridir; koşu tekniğinde herkes için geçerli kesin bir sınır yoktur. Teşhis değildir.
 *
 * Dayanak (Aralık 2026): herkese açık, temposu elle ölçülmüş beş koşu bandı kaydında tempo farkı en çok %0,7; aynı kayıtların üç ayrı poz modeliyle çıkarılmış izlerinde ve saniyede 20–60 karede açılar
 * birbirinden en çok birkaç derece ayrı. Hatası bilerek yapılmış altı üç boyutlu örnek çiftte doğru koşan tarafa hiç hata yazılmadı, altı hatanın altısı yakalandı. Videolar ve kişi ölçüleri bu klasörde DEĞİLDİR.
 */
(function (kok, fabrika) {
  const api = fabrika(); if (typeof module === 'object' && module.exports) module.exports = api; else kok.SayimTeknik = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ESIK = Object.freeze({
    enAzKare: 16, enAzHiz: 17.5, // en az kare; saniyede bundan az karede tempo ve gövde doğru, basış ve zıplama küçük ölçülür (figürle sınandı): yazılmaz
    adim: Object.freeze([0.25, 0.75]), // bir adımın süresi (sn): dakikada 80–240 adım
    enAzAdim: 5, enAzBasis: 2, // bu kadar adım ve basış görülmeden değer yazılmaz
    genis: 0.26, // iki omuzun görünen arası / bacak boyu: yandan bakışta 0,03–0,16; bundan büyükse kamera koşuya yandan bakmıyordur
    // Sınırlar. Havadaki diz yürürken bile 120° kadar bükülür: 138°'den düz kalan bacak ayağını sürüyordur. Gerçek kişilerin yandan çekilmiş kayıtlarında: baldır −9…+9°, basarken diz 144–169°, gövde −4…+9°, kalçanın inip kalkması 8–12 cm (zıplayarak koşuda 16–18 cm).
    tempo: 155, baldir: 16, basisDiz: 172, govde: Object.freeze([-2.5, 13]), salinimCm: 12, diz: 138, kol: 135,
    yuruyus: Object.freeze({ tempo: 142, salinim: 0.075, diz: 105 }),
    // Zıplama sınırı: Garmin'in yayımladığı koşucu dağılımında bel hizasındaki salınım ortadaki %40'ta 9–10,9 cm, en çok zıplayan %29'da 11 cm'den, %5'te 13 cm'den fazladır; 12 cm bu ikisinin ortasıdır.
    bacakCm: 86, // salınım santimetreye bu bacak boyuyla çevrilir (1,75 m boyunda bir yetişkin); "yaklaşık" diye, yarım santimetreye yuvarlanıp yazılır
  });
  /** Dikey salınım, yazılacak ve sınırla karşılaştırılacak hâliyle (cm, yarıma yuvarlanır). */
  const santim = (x) => Math.round(x * ESIK.bacakCm * 2) / 2;
  /** Hatalar: ad, neden önemli, nasıl düzelir. Sıra: önce düzeltilecek olan önde. */
  const HATA = Object.freeze({
    'basis-onde': Object.freeze({ ad: 'Ayak çok önde basıyor', neden: 'Kalçanın önüne düşen ayak her adımda fren yapar, dizi zorlar.', duzelt: 'Adımı kısaltıp sıklaştırın; ayak kalçaya yakın bassın.' }),
    'diz-kilitli': Object.freeze({ ad: 'Diz düz basıyor', neden: 'Kilitli diz yere çarpmanın yükünü yumuşatamaz.', duzelt: 'Ayak yere değerken dizi hafif bükülü tutun.' }),
    'govde-onde': Object.freeze({ ad: 'Belden öne bükülüyor', neden: 'Bükük gövde nefesi daraltır, beli yorar.', duzelt: 'Göğsü kaldırın; belden değil, ayak bileğinden eğilin.' }),
    'govde-geride': Object.freeze({ ad: 'Gövde geride kalıyor', neden: 'Geride kalan gövde hızı keser.', duzelt: 'Ayak bileğinden hafifçe öne eğilin, karşıya bakın.' }),
    ziplama: Object.freeze({ ad: 'Fazla zıplıyor', neden: 'Yukarı harcanan güç ileri götürmez.', duzelt: 'İleri itin; koşarken baş aynı yükseklikte kalsın.' }),
    'ayak-surume': Object.freeze({ ad: 'Ayaklar az kalkıyor', neden: 'Düz sallanan bacak ağırdır, adımı geciktirir.', duzelt: 'Topuğu kalçaya doğru daha çok çekin.' }),
    'kol-duz': Object.freeze({ ad: 'Kollar düz sallanıyor', neden: 'Düz kol ağır sallanır, gövdeyi döndürür.', duzelt: 'Dirsekleri 90° kadar bükün, elleri göğüs hizasında sallayın.' }),
    'tempo-dusuk': Object.freeze({ ad: 'Adım temposu düşük', neden: 'Uzun ve seyrek adımda ayak kalçanın önüne düşer.', duzelt: 'Hızı artırmadan dakikada 5–\u206010 adım ekleyin.' }),
  });
  const SOL = [23, 25, 27, 29, 31], SAG = [24, 26, 28, 30, 32]; // kalça, diz, bilek, topuk, parmak ucu
  const gz = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p.visibility ?? 1 : 0);
  const sirali = (l) => l.filter(Number.isFinite).sort((a, b) => a - b), orta = (l) => { const s = sirali(l); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN; }, dilim = (l, k) => { const s = sirali(l); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round(k * (s.length - 1))))] : NaN; };
  const uz = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), der = (r) => r * 180 / Math.PI;
  /** b köşesindeki açı (derece). */
  const aci = (a, b, c) => { const x = [a[0] - b[0], a[1] - b[1]], y = [c[0] - b[0], c[1] - b[1]], u = Math.hypot(...x) * Math.hypot(...y); return u ? der(Math.acos(Math.max(-1, Math.min(1, (x[0] * y[0] + x[1] * y[1]) / u)))) : NaN; };

  /** Kareleri eşit aralığa getirir; kısa boşlukları (en çok 0,12 sn) doğrusal doldurur. Döner: kesintisiz parçalar [{ t0, h, P: [33×[x,y]] , V }]. */
  function parcala(kareler, en) {
    const D = kareler.filter((k) => k.lm && gz(k.lm[23]) >= 0.3 && gz(k.lm[24]) >= 0.3 && Math.max(gz(k.lm[27]), gz(k.lm[28])) >= 0.3), l = []; let s = [];
    const ara = orta(kareler.slice(1).map((k, i) => k.t - kareler[i].t)) || 1 / 30;
    for (const k of D) { if (s.length && k.t - s[s.length - 1].t > Math.max(0.12, 2.5 * ara)) { l.push(s); s = []; } if (!s.length || k.t > s[s.length - 1].t) s.push(k); } if (s.length) l.push(s);
    return l.filter((p) => p.length >= ESIK.enAzKare).map((p) => {
      const h = Math.max(1 / 60, Math.min(1 / 15, orta(p.slice(1).map((k, i) => k.t - p[i].t)))), n = Math.floor((p[p.length - 1].t - p[0].t) / h) + 1, P = [], V = []; let j = 0;
      for (let i = 0; i < n; i++) {
        const t = p[0].t + i * h; while (j < p.length - 2 && p[j + 1].t <= t) j++; const a = p[j], b = p[j + 1], u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
        P.push(a.lm.map((q, m) => [(q.x + (b.lm[m].x - q.x) * u) * en, q.y + (b.lm[m].y - q.y) * u])); V.push(a.lm.map((q, m) => (gz(q) + gz(b.lm[m])) / 2));
      }
      return { t0: p[0].t, h, P, V };
    });
  }

  /** Beş noktalı ikinci dereceden düzleştirme (tepe değerini korur). */
  function duzle(l) { const n = l.length; return l.map((v, i) => (i < 2 || i > n - 3 ? v : (-3 * l[i - 2] + 12 * l[i - 1] + 17 * v + 12 * l[i + 1] - 3 * l[i + 2]) / 35)); }
  /** Kayan ortalamadan sapma: yavaş kayma (kişinin yaklaşması, kameranın eğikliği) atılır. */
  function egilimsiz(l, k) { const n = l.length; return l.map((v, i) => { const a = Math.max(0, i - k), b = Math.min(n - 1, i + k); let t = 0; for (let j = a; j <= b; j++) t += l[j]; return v - t / (b - a + 1); }); }
  /** i. karedeki tepenin (ya da çukurun) kareler arasındaki gerçek değeri. */
  function uc(l, i) { const a = l[i - 1] ?? l[i], b = l[i], c = l[i + 1] ?? l[i], d = a - 2 * b + c, e = d ? (a - c) / (2 * d) : 0; return Math.abs(e) <= 1 ? b - (a - c) * e / 4 : b; }
  /** İşaretin kendini tekrar ettiği süre (kare, kesirli). a…b: aranan aralık (kare). Katları da tepe verir: en küçük belirgin tepe alınır. Döner: { g, guven, yari: g'nin tam yarısında da tepe varsa onun yeri } ya da null. */
  function tekrarSuresi(l, a, b) {
    const n = l.length, R = (g) => { let t = 0, x = 0, y = 0; for (let i = 0; i + g < n; i++) { t += l[i] * l[i + g]; x += l[i] * l[i]; y += l[i + g] * l[i + g]; } return x && y ? t / Math.sqrt(x * y) : 0; };
    a = Math.max(2, Math.floor(a)); b = Math.min(n - 8, Math.ceil(b)); if (b < a + 1) return null; const r = []; for (let g = a - 1; g <= b + 1; g++) r.push(R(g));
    const T = []; for (let i = 1; i < r.length - 1; i++) if (r[i] >= r[i - 1] && r[i] >= r[i + 1]) T.push(i); if (!T.length) return null;
    const en = Math.max(...T.map((i) => r[i])), i = T.find((x) => r[x] >= 0.6 * en), ince = (x) => { const d = r[x - 1] - 2 * r[x] + r[x + 1]; return x + a - 1 + (d ? Math.max(-0.5, Math.min(0.5, (r[x - 1] - r[x + 1]) / (2 * d))) : 0); }, g = i + a - 1;
    const y = T.find((x) => Math.abs((x + a - 1) / g - 0.5) < 0.08 && r[x] > 0.05 && r[x] > R(Math.round(g / 4)) + 0.1 && r[x] > R(Math.round(0.75 * g)) + 0.1); return { g: ince(i), guven: r[i], yari: y ? ince(y) : null };
  }
  /** Kayan pencerede ortanca (yavaş değişen ölçek). */
  function kayanOrta(l, k) { const n = l.length, a = Math.max(1, Math.round(k / 3)), d = []; for (let i = 0; i < n; i += a) d.push([i, orta(l.slice(Math.max(0, i - k), i + k + 1))]); return l.map((_, i) => { const j = Math.min(d.length - 1, Math.floor(i / a)), q = d[Math.min(d.length - 1, j + 1)], u = q[0] > d[j][0] ? (i - d[j][0]) / (q[0] - d[j][0]) : 0; return d[j][1] + (q[1] - d[j][1]) * Math.min(1, u); }); }

  /** l'nin tepeleri: iki yanında "ara" kare boyunca daha büyüğü olmayan, enAz'dan büyük yerler. */
  function tepeler(l, ara, enAz) { const o = []; for (let i = 0; i < l.length; i++) { if (!(l[i] >= enAz)) continue; const w = Math.max(1, Math.round(ara(i))); let t = true; for (let j = Math.max(0, i - w); j <= Math.min(l.length - 1, i + w); j++) if (l[j] > l[i] || (l[j] === l[i] && j < i)) { t = false; break; } if (t) o.push(i); } return o; }

  /**
   * Yandan bakışta model iki bacağı ara sıra karıştırır, kesiştikleri anda üst üste koyar. Koşuda bacaklar sırayla öne geçer: bileklerin arası her adımda bir kez açılır, birbirini izleyen iki
   * açılmada öndeki bacak değişir. Aradaki karelerde yere basan bacak alttadır ve geriye kayar, salınan bacak yüksektedir ve öne geçer. Ad (sol, sağ) çoğunluktan gelir.
   * Döner: { es: her kare için 0 (modelin verdiği gibi) ya da 1 (değişmiş), T: kare → bir adımın süresi (sn), adim: [{ i: bacakların en açık olduğu an (kesirli kare), k: kaçıncı adım }] } ya da null.
   */
  function bacakEsle(P, L, yon, h) {
    const n = P.length, acik = duzle(P.map((p, i) => Math.abs(p[27][0] - p[28][0]) / L[i])), dizA = P.map((p, i) => Math.abs(p[25][0] - p[26][0]) / L[i]), ky = egilimsiz(duzle(P.map((p, i) => (p[23][1] + p[24][1]) / 2 / L[i])), Math.round(0.4 / h));
    const T = yerelAdim([acik, dizA].map((l) => egilimsiz(l, Math.round(0.4 / h))), ky, h); if (!T) return null;
    const boy = dilim(acik, 0.85), t = tepeler(acik, (i) => 0.55 * T(i) / h, 0.45 * boy); if (t.length < 3) return null;
    // Sıra: tepe numarası (arada tepe kaçtıysa sayılır); çift ve tek numaralı tepede öndeki bacak ayrıdır.
    const k = [0]; for (let j = 1; j < t.length; j++) k.push(k[j - 1] + Math.max(1, Math.round((t[j] - t[j - 1]) * h / T((t[j] + t[j - 1]) / 2))));
    let oy = 0; const once = (p) => (yon * (p[27][0] - p[28][0]) >= 0 ? 0 : 1); // modele göre öndeki bacak
    t.forEach((i, j) => { for (let q = Math.max(0, i - 1); q <= Math.min(n - 1, i + 1); q++) oy += once(P[q]) === k[j] % 2 ? 1 : -1; });
    const on = (j) => (oy >= 0 ? k[j] % 2 : 1 - k[j] % 2), es = new Array(n).fill(0); // on: j. tepede öndeki bacağın adı
    for (let i = 0; i < n; i++) {
      let j = 0; while (j < t.length - 1 && t[j + 1] <= i) j++; const ilk = i < t[0], son = i >= t[t.length - 1], a = ilk ? t[0] - T(0) / h : t[j], b = ilk ? t[0] : son ? t[j] + T(n - 1) / h : t[j + 1], u = Math.max(0, Math.min(1, (i - a) / (b - a)));
      const basan = ilk ? 1 - on(0) : on(j), x = yon * (P[i][27][0] - P[i][28][0]) / L[i], y = (P[i][27][1] - P[i][28][1]) / L[i]; // basan: tepede önde olan bacak, bir sonraki tepeye kadar yerde geriye kayar
      es[i] = ((1 - 2 * u) * x + 1.5 * (1 - Math.abs(2 * u - 1)) * y >= 0 ? 0 : 1) === basan ? 0 : 1;
    }
    const ince = (i) => { const [a, b, c] = [acik[i - 1] ?? acik[i], acik[i], acik[i + 1] ?? acik[i]], d = a - 2 * b + c; return i + (d ? Math.max(-0.5, Math.min(0.5, (a - c) / (2 * d))) : 0); }; return { es, T, adim: t.map((i, j) => ({ i: ince(i), k: k[j] })) };
  }

  /** Koşunun yönü: +1 görüntüde sağa, −1 sola, 0 belli değil. */
  function yonBul(P) { let t = 0; for (const p of P) t += Math.sign(p[25][0] - (p[23][0] + p[27][0]) / 2 + p[26][0] - (p[24][0] + p[28][0]) / 2) + Math.sign(p[31][0] - p[29][0] + p[32][0] - p[30][0]) + Math.sign(2 * p[0][0] - p[11][0] - p[12][0]); return Math.abs(t) >= 1.5 * P.length ? Math.sign(t) : 0; }

  /** Bir parçanın işaretleri: her kare için iki bacağın kalçaya göre yeri (bacak boyuna oranla), en alçak noktası, baldırın ve dizin açısı; kalçanın yüksekliği, gövdenin eğimi. */
  function isaretle(p) {
    const { P, V, h } = p, yon = yonBul(P), n = P.length, boy = (q) => orta([SOL, SAG].map(([a, b, c]) => uz(q[a], q[b]) + uz(q[b], q[c]))), L = kayanOrta(P.map(boy), Math.round(0.7 / h)), E = yon ? bacakEsle(P, L, yon, h) : null, es = E ? E.es : P.map(() => 0);
    const bacak = [0, 1].map((s) => {
      const I = P.map((_, i) => ((es[i] ^ s) ? SAG : SOL)), al = (f) => duzle(P.map((q, i) => f(q, I[i], L[i], (q[23][0] + q[24][0]) / 2, i)));
      return { one: al((q, [, , b], l, x) => yon * (q[b][0] - x) / l), alt: al((q, [, , b, t, u], l) => Math.max(q[b][1], q[t][1], q[u][1]) / l), baldir: al((q, [, d, b]) => der(Math.atan2(yon * (q[b][0] - q[d][0]), q[b][1] - q[d][1]))), diz: al((q, [k, d, b]) => aci(q[k], q[d], q[b])), gor: P.map((_, i) => Math.min(V[i][I[i][1]], V[i][I[i][2]])) };
    });
    const kalca = duzle(P.map((q, i) => (q[23][1] + q[24][1]) / 2 / L[i])), govde = P.map((q) => der(Math.atan2(yon * (q[11][0] + q[12][0] - q[23][0] - q[24][0]) / 2, (q[23][1] + q[24][1] - q[11][1] - q[12][1]) / 2)));
    return { yon, L, bacak, kalca, govde, n, h, es, T: E && E.T, adim: E ? E.adim : [] };
  }

  /**
   * Yerel adım süresi (tempo koşu içinde değişebilir): 3 saniyelik pencerelerde. Bilekler ve dizler her adımda bir kez açılır, kalça her adımda bir kez inip kalkar; üçü aynı süreyi gösterir.
   * Kamera oynuyorsa kalça okunamaz, bacaklar yeter. Döner: kare → sn; bulunamadıysa null.
   */
  function yerelAdim(bacak, ky, h) {
    const n = ky.length, w = Math.min(n, Math.round(3 / h)), a = Math.max(1, Math.round(0.5 / h)), [k0, k1] = ESIK.adim.map((x) => x / h), l = [];
    for (let i = 0; i + w <= n; i += a) {
      const x = bacak.map((q) => tekrarSuresi(q.slice(i, i + w), k0, k1)).filter((q) => q && q.guven >= 0.4), y = tekrarSuresi(ky.slice(i, i + w), k0, k1), aday = [...x, ...(y && y.guven >= 0.4 ? [y] : [])]; if (!aday.length) continue;
      // En çok desteklenen süre; bir işaret iki adımı bir sanabilir (yarısı da destek sayılır), adımı ikiye bölen olmaz.
      const oy = (g) => aday.reduce((t, q) => t + (Math.abs(q.g / g - 1) < 0.12 ? q.guven : Math.abs(q.g / 2 / g - 1) < 0.12 ? q.guven * 0.7 : 0), 0), g = aday.map((q) => q.g).sort((p, q) => oy(q) - oy(p))[0], yakin = aday.filter((q) => Math.abs(q.g / g - 1) < 0.12), ort = (f, L) => L.reduce((t, q) => t + f(q) * q.guven, 0) / L.reduce((t, q) => t + q.guven, 0);
      // Uzaktaki bacak kötü seçilirse sol ve sağ adım farklı görünür, en belirgin tekrar iki adım olur; o zaman işaretlerin çoğunda yarısında da tepe vardır. (Yürüyüşte yalnız dizler böyledir.)
      const Y = yakin.filter((q) => q.yari); l.push([i + w / 2, (Y.length >= 2 || Y.length === yakin.length ? ort((q) => q.yari, Y) : ort((q) => q.g, yakin)) * h]);
    }
    return l.length ? (i) => l.reduce((e, x) => (Math.abs(x[0] - i) < Math.abs(e[0] - i) ? x : e))[1] : null;
  }

  /** Ayağın yere bastığı anlar: [{ i (kesirli kare), s (0/1 bacak), baldir, one, diz }]. */
  function basislar(S) {
    const { h, n, bacak } = S, T = S.T, l = []; if (!T) return { T: null, l };
    const oku = (a, x) => { const j = Math.max(0, Math.min(n - 2, Math.floor(x))), u = Math.max(0, Math.min(1, x - j)); return a[j] + (a[j + 1] - a[j]) * u; };
    // Kamera koşanla birlikte oynuyorsa yerin görüntüdeki yüksekliği değişir: ayağın kalçadan uzaklığına bakılır.
    const duzgun = tekrarSuresi(egilimsiz(S.kalca, Math.round(0.4 / h)), 0.8 * T(n / 2) / h, 1.25 * T(n / 2) / h)?.guven >= 0.35;
    bacak.forEach((b, s) => {
      const asagi = duzgun ? b.alt : b.alt.map((x, i) => x - S.kalca[i]);
      const hiz = b.one.map((_, i) => (b.one[Math.max(0, i - 1)] - b.one[Math.min(n - 1, i + 1)]) / ((Math.min(n - 1, i + 1) - Math.max(0, i - 1)) * h)); // + : ayak kalçaya göre geriye gidiyor
      const altta = (i) => { const k = Math.round(2.4 * T(i) / h); return dilim(asagi.slice(Math.max(0, i - k), i + k + 1), 0.9); };
      // Bastığı sıradaki geriye kayma hızı: ayak kalçanın altından geçerken.
      const v = orta(b.one.map((x, i) => (i && x <= 0.05 && b.one[i - 1] > 0.05 ? hiz[i] : NaN))); if (!(v > 0)) return;
      for (let i = 1; i < n - 2; i++) {
        const w = Math.round(0.8 * T(i) / h); if (b.one[i] < 0.02) continue; let tepe = true; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) if (b.one[j] > b.one[i] || (b.one[j] === b.one[i] && j < i)) { tepe = false; break; } if (!tepe) continue;
        const yer = altta(i) - 0.1, son = Math.min(n - 2, i + w); let t = null;
        for (let j = i; j < son; j++) if (hiz[j + 1] >= 0.6 * v && asagi[j + 1] >= yer) { const f = (x, y, e) => (y > x && e > x ? Math.min(1, (e - x) / (y - x)) : 0); t = j + Math.max(f(hiz[j], hiz[j + 1], 0.6 * v), f(asagi[j], asagi[j + 1], yer)); break; }
        if (t != null) t = Math.max(i, t - 0.5); // hız iki komşu kareden ölçüldüğü için yarım kare geç görünür
        if (t != null) l.push({ i: t, s, baldir: oku(b.baldir, t), one: oku(b.one, t), diz: oku(b.diz, t), gor: oku(b.gor, t) });
      }
    });
    l.sort((a, b) => a.i - b.i);
    // İki basış bir adımın yarısından yakın olamaz: ayağın daha önde olduğu kalır.
    for (let i = 1; i < l.length;) if ((l[i].i - l[i - 1].i) * h < 0.6 * T(l[i].i)) { l.splice(l[i].one < l[i - 1].one ? i : i - 1, 1); i = Math.max(1, i - 1); } else i++;
    return { T, l };
  }
  /** Tempo: bacakların açıldığı anların arası (basıştan daha şaşmaz; ayak kötü görülse de sayılır). Arada kaçan adım sıradan bellidir. Döner: { tempo (adım/dakika), adim (sayılan adım) } ya da null. */
  function tempoOl(l, h) { let k = 0, sn = 0; for (let i = 1; i < l.length; i++) { const m = l[i].k - l[i - 1].k; if (m > 4) continue; k += m; sn += (l[i].i - l[i - 1].i) * h; } return k >= 3 ? { tempo: 60 * k / sn, adim: k } : null; }

  /** Bir parçanın ölçüleri. Uzaktaki bacak yakındakinin arkasında kaldığı için basış ve diz, kameraya yakın bacaktan okunur. */
  function olc(p) {
    const S = isaretle(p), { h, n } = S, bos = { sure: n * h, yon: S.yon }; if (!S.yon || !S.T) return bos; const { T, l } = basislar(S), t = tempoOl(S.adim, h); if (!t) return bos;
    // Koşanın bacağı yere uzanmış basar. Baldırı çok geride ya da dizi çok bükük görünen basışta model bacağı yanlış yerde bulmuştur: adım sayılır, açısı alınmaz.
    for (const x of l) x.iyi = x.baldir > -16 && x.diz > 130;
    const gor = S.bacak.map((b) => orta(b.gor)), yakin = gor[0] >= gor[1] ? 0 : 1, b = S.bacak[yakin], B = l.filter((x) => x.s === yakin && x.iyi), adim = (i) => T(i) / h, ky = egilimsiz(S.kalca, Math.round(0.4 / h));
    // Kalça her adımda bir kez en alçağa iner; iki alçak arasındaki en yüksek yere çıkışı dikey salınımdır. Oynayan kamerada kalça düzenli inip çıkmaz: ölçülmez.
    // Alçaklar kayması atılmış işarette bulunur, yükseklik asıl işaretten okunur (kayan ortalama salınımı %10 kadar küçültür); uç, komşu iki kareden geçen parabolün tepesidir.
    const dip = tepeler(ky, (i) => 0.6 * adim(i), -Infinity).filter((i) => i > 1 && i < n - 2), boy = [], duzenli = []; for (let i = 1; i < dip.length; i++) { const u = (dip[i] - dip[i - 1]) / adim(dip[i]); duzenli.push(Math.abs(u - 1) < 0.3); if (u > 0.6 && u < 1.5) boy.push((uc(S.kalca, dip[i - 1]) + uc(S.kalca, dip[i])) / 2 - uc(S.kalca, S.kalca.slice(dip[i - 1], dip[i] + 1).reduce((e, v, j) => (v < S.kalca[e] ? dip[i - 1] + j : e), dip[i - 1]))); }
    const sabit = duzenli.length > 1 && duzenli.filter(Boolean).length >= 0.65 * duzenli.length, sik = 1 / h >= ESIK.enAzHiz, diz = []; for (let i = 1; i < B.length; i++) { const a = Math.ceil(B[i - 1].i), c = Math.floor(B[i].i); if (c - a < 2.6 * adim(a)) diz.push(Math.min(...b.diz.slice(Math.round(a + 0.45 * (c - a)), c + 1))); } // yalnız havadayken: basarken diz zaten 130–145°'ye iner
    const K = yakin ? [12, 14, 16] : [11, 13, 15], kol = p.P.map((q, i) => (p.V[i][K[1]] >= 0.5 && p.V[i][K[2]] >= 0.5 ? aci(q[K[0]], q[K[1]], q[K[2]]) : NaN));
    return { ...bos, tempo: t.tempo, adim: t.adim, basis: B.length, sik, baldir: sik ? orta(B.map((q) => q.baldir)) : NaN, onde: orta(B.map((q) => q.one)), basisDiz: sik ? orta(B.map((q) => q.diz)) : NaN, govde: orta(S.govde), salinim: sabit && sik ? orta(boy) : NaN, diz: orta(diz), kol: orta(kol), sabit, genis: orta(p.P.map((q, i) => Math.abs(q[11][0] - q[12][0]) / S.L[i])), yakin, l: l.map((x) => ({ ...x, t: p.t0 + x.i * h, nokta: S.es[Math.min(n - 1, Math.round(x.i))] ^ x.s })) }; // nokta: o karede bacağın modeldeki yeri (0: 23, 25, 27…; 1: 24, 26, 28…)
  }

  /**
   * Bütün kayıt. Kişi kameranın önünden birkaç kez geçtiyse geçişler birleştirilir; dönüşte öbür bacağı yakın olur, sol ve sağ ayrı ölçülür.
   * Döner: { durum: 'tamam' | 'yok' (koşan görülmedi) | 'capraz' (yandan bakmıyor) | 'yuruyus' | 'az' (yeterli adım yok), tempo, adim, sure, gecis, baldir, basisDiz, govde, salinim, diz, kol, sabit,
   *          bacak: [sol, sağ] ({ baldir, basisDiz, diz, basis } ya da null), basislar: [{ t, s, baldir, … }] (yakın bacak), hatalar: ['basis-onde', …] }.
   */
  function degerlendir(kareler, en = 1) {
    const P = parcala(kareler, en); if (!P.length) return { durum: 'yok', hatalar: [] };
    const O = P.map(olc), sure = P.reduce((t, p) => t + p.P.length * p.h, 0), yandan = P.map((p) => orta(p.P.map((q) => Math.abs(q[11][0] - q[12][0]) / (orta([SOL, SAG].map(([a, b, c]) => uz(q[a], q[b]) + uz(q[b], q[c]))) || 1)))), genis = orta(yandan);
    const l = O.filter((o, i) => o.tempo && yandan[i] <= ESIK.genis), adim = l.reduce((t, o) => t + o.adim, 0); if (!l.length) return { durum: genis > ESIK.genis ? 'capraz' : 'az', sure, hatalar: [] };
    const ort = (f, L = l, w = (o) => o.adim) => { let t = 0, a = 0; for (const o of L) if (Number.isFinite(f(o))) { t += f(o) * w(o); a += w(o); } return a ? t / a : NaN; }, B = (o) => o.basis;
    const bacak = [0, 1].map((s) => { const L = l.filter((o) => o.yakin === s), basis = L.reduce((t, o) => t + o.basis, 0); return basis >= ESIK.enAzBasis ? { basis, baldir: ort((o) => o.baldir, L, B), basisDiz: ort((o) => o.basisDiz, L, B), diz: ort((o) => o.diz, L, B) } : null; });
    const s = { durum: 'tamam', sure, adim, gecis: l.length, tempo: ort((o) => o.tempo), govde: ort((o) => o.govde), salinim: ort((o) => o.salinim), kol: ort((o) => o.kol), sabit: l.some((o) => o.sabit), sik: l.every((o) => o.sik), baldir: ort((o) => o.baldir, l, B), basisDiz: ort((o) => o.basisDiz, l, B), diz: ort((o) => o.diz, l, B), bacak, basislar: l.flatMap((o) => o.l.filter((x) => x.s === o.yakin && x.iyi && bacak[x.s]).map(({ i, iyi, ...x }) => x)), hatalar: [] };
    if (adim < ESIK.enAzAdim || !bacak.some(Boolean)) return { ...s, durum: 'az' }; const Y = ESIK.yuruyus; if (s.tempo < Y.tempo && s.salinim < Y.salinim && s.diz > Y.diz) return { ...s, durum: 'yuruyus' };
    const v = { 'basis-onde': Math.max(...bacak.map((b) => b?.baldir ?? -Infinity)) > ESIK.baldir, 'diz-kilitli': bacak.some((b) => b && b.basisDiz >= ESIK.basisDiz && b.baldir > 8), 'govde-onde': s.govde > ESIK.govde[1], 'govde-geride': s.govde < ESIK.govde[0], ziplama: santim(s.salinim) > ESIK.salinimCm, 'ayak-surume': s.diz > ESIK.diz, 'kol-duz': s.kol > ESIK.kol, 'tempo-dusuk': s.tempo < ESIK.tempo };
    s.hatalar = Object.keys(HATA).filter((k) => v[k]); return s;
  }

  /** "Kamera neye bakar": ekranda yazılan ölçütler eşiklerin kendisinden yazılır. say: ölçülenler, uyar: hata sayılanlar. */
  function kurallar() {
    const E = ESIK; return {
      say: [['Tempo', 'Bir dakikadaki adım sayısı.'], ['Basış', 'Ayağın yere değdiği an kareden kareye bulunur; baldırın ve dizin açısı o anda ölçülür.'], ['Gövde', 'Kalçadan omza çizginin dikeyden sapması.'], ['Zıplama', 'Kalçanın her adımda inip kalkması.'], ['Diz ve kol', 'Bacak havadayken dizin, koşu boyunca dirseğin açısı.']],
      uyar: [['Basış', `Baldır ${E.baldir}°’den çok öne uzanırsa ya da diz ${E.basisDiz}°’den düz basarsa.`], ['Gövde', `${E.govde[1]}°’den çok öne bükülürse ya da ${tr(-E.govde[0], 1)}°’den çok geride kalırsa.`], ['Zıplama', `Kalça yaklaşık ${E.salinimCm} santimetreden çok inip kalkarsa.`], ['Diz', `Havadaki dizin açısı ${E.diz}°’den küçülmezse (ayak sürürse).`], ['Kol', `Dirsek ${E.kol}°’den açık sallanırsa.`], ['Tempo', `Dakikada ${E.tempo} adımın altındaysa.`]] };
  }

  const tr = (x, n = 0) => x.toFixed(n).replace('.', ',').replace(/^-/, '−');
  /** Ölçü satırları (ekran, çıktı, kopya): [{ ad, deger, sinir, hata: HATA adı ya da '' }]. Ölçülemeyen satır "ölçülemedi" yazar. */
  function satirlar(s) {
    const h = (...k) => k.find((x) => s.hatalar.includes(x)) || '', var_ = (x, f) => (Number.isFinite(x) ? f(x) : 'ölçülemedi'), g = Math.round(s.govde), E = ESIK;
    return [
      { ad: 'Adım temposu', deger: var_(s.tempo, (x) => `${tr(x)} adım/dk`), sinir: `en az ${E.tempo}`, hata: h('tempo-dusuk') },
      { ad: 'Basarken baldır', deger: var_(s.baldir, (x) => (Math.round(x) > 0 ? `${tr(x)}° önde` : Math.round(x) < 0 ? `${tr(-x)}° geride` : 'dik')), sinir: `en çok ${E.baldir}° önde`, hata: h('basis-onde') },
      { ad: 'Basarken diz', deger: var_(s.basisDiz, (x) => `${tr(x)}°`), sinir: `en çok ${E.basisDiz}° (180° düz)`, hata: h('diz-kilitli') },
      { ad: 'Gövdenin eğimi', deger: var_(s.govde, () => (g > 0 ? `${g}° öne` : g < 0 ? `${-g}° geriye` : 'dik')), sinir: `${tr(-E.govde[0], 1)}° geriye ile ${E.govde[1]}° öne arası`, hata: h('govde-onde', 'govde-geride') },
      { ad: 'Dikey salınım', deger: var_(s.salinim, (x) => `yaklaşık ${String(santim(x)).replace('.', ',')} cm`), sinir: `en çok ${E.salinimCm} cm`, hata: h('ziplama') },
      { ad: 'Havadaki dizin açısı', deger: var_(s.diz, (x) => `${tr(x)}°`), sinir: `en çok ${E.diz}°`, hata: h('ayak-surume') },
      { ad: 'Dirseğin açısı', deger: var_(s.kol, (x) => `${tr(x)}°`), sinir: `en çok ${E.kol}°`, hata: h('kol-duz') },
    ];
  }

  return { HATA, kurallar, degerlendir, satirlar, olc, tempoOl, ESIK, kayanOrta, yonBul, isaretle, basislar, yerelAdim, tepeler, parcala, bacakEsle, duzle, egilimsiz, tekrarSuresi, orta, dilim, aci, uz, SOL, SAG };
});
