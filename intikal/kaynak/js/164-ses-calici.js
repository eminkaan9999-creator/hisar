// ===== Uygulamanın sesi · çalıcı: üretilen sesi akarken çalar =====
// Söz bitmeden ses başlar: motorun parçaları (24 kHz) hızlandırılır/yavaşlatılır, hoparlörün örnekleme hızına çevrilir ve ses
// bağlamının saatinde art arda dizilir. Yavaş telefonda okuma, söz sonuna dek takılmayacak kadar ses birikince başlar.
// Ses bağlamı yalnız çalarken çalışır (şarj; 060 sesCal'daki kural), 'uyku' süresi dolunca durdurulur.
const SCAL = { ac: null, acildi: false, bozuk: false, uyku: 0, rtf: +store.get('it_sesRtf') || 0, sinc: null };
const SES_HZ = 24000;

// iPhone'un sessiz tuşu: konuşurken "oynatma" oturumu (sessizdeyken de duyulur), bitince geri verilir. Asistan dinlerken
// değiştirilmez: oynatma oturumu mikrofonu kapatır. Ekranı açık tutan video oynarken "ortam" oturumu: çalan müziği kesmez (391)
function sesOturumu(acik) {
  try {
    if (navigator.audioSession)
      navigator.audioSession.type = AS.dinle ? 'auto' : acik ? 'playback' : EKA_KOR || EKA.red ? 'ambient' : 'auto';
  } catch (_) {}
}
function sesBaglami() {
  if (!SCAL.ac) SCAL.ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
  return SCAL.ac;
}
// ms sonra ses bağlamını durdurur; sıradaki söz yeniden çalıştırır
function sesBaglamUyut(ms) {
  clearTimeout(SCAL.uyku);
  const f = () => {
    sesOturumu(false);
    try {
      if (SCAL.ac && SCAL.ac.state === 'running') SCAL.ac.suspend().catch(() => {});
    } catch (_) {}
  };
  if (ms) SCAL.uyku = setTimeout(f, ms);
  else f();
}
// iPhone ses bağlamını yalnız dokunuş sırasında açar: ilk dokunuşta açılır, sonra dokunuş beklemeden çalışır. Görüşme ya da kilitten
// sonra toparlanamayan bağlam ilk dokunuşta yenilenir (o arada telefonun sesi okur).
function sesKilidiAc(zorla) {
  if (SCAL.acildi && !SCAL.bozuk) return;
  if (!zorla && (sesTuru() === 'telefon' || !sesOlur())) return;
  try {
    if (SCAL.bozuk && SCAL.ac) {
      SCAL.ac.close().catch(() => {});
      SCAL.ac = null;
    }
    SCAL.bozuk = false;
    const ac = sesBaglami(),
      k = ac.createBufferSource();
    k.buffer = ac.createBuffer(1, 32, SES_HZ);
    k.connect(ac.destination);
    k.start(0);
    ac.resume().then(
      () => {
        SCAL.acildi = true;
        if (!SES.suren) sesBaglamUyut(300);
      },
      () => {}
    );
  } catch (_) {}
}
['touchend', 'click', 'keydown'].forEach(o => document.addEventListener(o, () => sesKilidiAc(), { capture: true, passive: true }));
/* Açılan uygulamada kendiliğinden süren takibin ve yol tarifinin (730, 511) sözleri iPhone'da ekrana dokunulana dek hiç duyulmaz: ikisinin
   bildirimi bunu da söyler. İlk dokunuş telefonun kendi sesini de açar, sıradaki dönüş o zaman yeniden söylenir (v269) */
function surerYaz(ne, t) {
  if (!KUR_IOS || !SES.acik || SCAL.acildi) return t && toast(t);
  toast(ne + ' sürüyor · ses için ekrana dokunun', 7000);
  const ac = () => {
    sesAc();
    Object.assign(YG, ygSesBas());
    YT.ses = ygSesBas();
  };
  document.addEventListener('touchend', ac, { capture: true, passive: true, once: true });
}
// Ses bağlamını çalışır duruma getirir (kilit, telefon görüşmesi ve arka plandan sonra da); getiremezse null
async function sesBaglamCalistir() {
  clearTimeout(SCAL.uyku);
  sesOturumu(true);
  const calissin = async (ac, ms) => {
    if (ac.state !== 'running') await Promise.race([ac.resume(), new Promise(r => setTimeout(r, ms))]);
    return ac.state === 'running';
  };
  try {
    if (!SCAL.bozuk && (await calissin(sesBaglami(), 900))) return SCAL.ac;
  } catch (_) {}
  // yeni bağlam denenir (Android'de dokunuş beklemeden açılır). Açılmazsa eskisi durur: kilidi dokunuşla açılmıştı, görüşme bitince
  // yeniden çalışabilir
  let y = null;
  try {
    const eski = SCAL.ac;
    y = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    if (await calissin(y, 500)) {
      if (eski) eski.close().catch(() => {});
      SCAL.ac = y;
      SCAL.bozuk = false;
      return y;
    }
  } catch (_) {}
  if (y) y.close().catch(() => {});
  SCAL.bozuk = !!SCAL.ac && SCAL.ac.state === 'running'; /* çalışıyor görünen ama saati ilerlemeyen bağlam */
  SCAL.acildi = false; /* ilk dokunuşta yeniden açılır */
  sesOturumu(false);
  return null;
}

// ---- ses işleme (parça parça, durumunu taşır: parça sınırında sıçrama olmaz) ----
// Örnekleme hızını çevirir (pencerelenmiş sinc, 16 nokta). adim: çıkış örneği başına giriş örneği
function sesOrnekle(adim) {
  const T = 16,
    F = 128;
  if (!SCAL.sinc) {
    SCAL.sinc = new Float32Array((F + 1) * T);
    for (let p = 0; p <= F; p++) {
      let top = 0;
      for (let k = 0; k < T; k++) {
        const x = k - T / 2 + 1 - p / F,
          y = (x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1) * (0.5 + 0.5 * Math.cos((Math.PI * x) / (T / 2)));
        SCAL.sinc[p * T + k] = y;
        top += y;
      }
      for (let k = 0; k < T; k++) SCAL.sinc[p * T + k] /= top;
    }
  }
  let g = new Float32Array(T / 2),
    yer = T / 2;
  return (x, son) => {
    const y = new Float32Array(g.length + x.length + (son ? T / 2 : 0));
    y.set(g);
    y.set(x, g.length);
    const n = Math.max(0, Math.ceil((y.length - T / 2 - yer) / adim)),
      c = new Float32Array(n);
    for (let i = 0; i < n; i++, yer += adim) {
      const j = Math.floor(yer),
        p = Math.round((yer - j) * F) * T,
        b = j - T / 2 + 1;
      let s = 0;
      for (let k = 0; k < T; k++) s += y[b + k] * SCAL.sinc[p + k];
      c[i] = s;
    }
    const at = Math.max(0, Math.floor(yer) - T / 2);
    g = y.slice(at);
    yer -= at;
    return c;
  };
}
// Konuşmayı perdesini değiştirmeden hızlandırır ya da yavaşlatır (WSOLA: 32 ms'lik pencereler en benzer yerden örtüştürülür)
function sesEsnet(hiz) {
  if (Math.abs(hiz - 1) < 0.02) return x => x;
  const N = 768,
    H = N / 2,
    ARA = 192,
    P = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  let g = new Float32Array(0),
    bas = 0 /* g[0]'ın akıştaki yeri */,
    k = 0,
    onceki = -1,
    kuyruk = new Float32Array(H);
  return (x, son) => {
    const y = new Float32Array(g.length + x.length + (son ? N + ARA : 0));
    y.set(g);
    y.set(x, g.length);
    g = y;
    const bitis = bas + g.length - (son ? N + ARA : 0),
      C = [];
    for (;;) {
      const nom = Math.round(k * H * hiz);
      if (son ? nom >= bitis : nom + ARA + N > bitis) break;
      let sec = nom;
      if (onceki >= 0) {
        const s = onceki + H - bas;
        let en = -Infinity;
        for (let d = Math.max(bas, nom - ARA); d <= nom + ARA; d += 2) {
          let t = 0;
          for (let i = 0; i < H; i += 3) t += g[s + i] * g[d - bas + i];
          if (t > en) {
            en = t;
            sec = d;
          }
        }
      }
      const c = new Float32Array(H),
        o = sec - bas;
      for (let i = 0; i < H; i++) {
        c[i] = kuyruk[i] + (k ? P[i] : 1) * g[o + i];
        kuyruk[i] = P[H + i] * g[o + H + i];
      }
      C.push(c);
      onceki = sec;
      k++;
    }
    const at = Math.min(g.length, Math.max(0, Math.min(onceki, Math.round(k * H * hiz) - ARA) - bas - 2));
    g = g.slice(at);
    bas += at;
    return sesBirlestir(C);
  };
}
function sesBirlestir(L) {
  if (L.length === 1) return L[0];
  const y = new Float32Array(L.reduce((a, x) => a + x.length, 0));
  let n = 0;
  for (const x of L) {
    y.set(x, n);
    n += x.length;
  }
  return y;
}
// Sesin başladığı örnek: ilk belirgin sesten geriye, yumuşak başlangıç ("hızınız"ın h'si) bitene dek; ses yoksa -1
function sesBasi(x) {
  let i = 0;
  while (i < x.length && Math.abs(x[i]) < 0.012) i++;
  if (i === x.length) return -1;
  for (const en = Math.max(0, i - 2880); i - 240 >= en; i -= 240) {
    let t = 0;
    for (let k = i - 240; k < i; k++) t = Math.max(t, Math.abs(x[k]));
    if (t < 0.0025) break;
  }
  return Math.max(0, i - 480); /* önünde 20 ms sessizlik kalır */
}
/* Bir söz biriminin ses hattı: baştaki sessizlik kısaltılır, hız, yükseklik (yumuşak sınırla), hoparlör hızına çevirme. Sondaki
   sessizliğin 50 ms'si geçer, gerisi bekletilir: söz sürerse çalınır, birim biterse atılır (birimlerin arası hep aynı kalır). */
function sesHatti(hz, hiz, kazanc) {
  const esnet = sesEsnet(hiz),
    ornekle = sesOrnekle(SES_HZ / hz);
  let basladi = false,
    tut = new Float32Array(0),
    sessiz = 0; /* geçen sesin sonundaki sessizlik (sn) */
  return {
    gec(x, son) {
      if (tut.length) x = sesBirlestir([tut, x]);
      if (!basladi) {
        const i = sesBasi(x);
        if (i < 0 && !son) {
          tut = x.slice(-2880); /* sözün başı bu parçanın sonunda olabilir */
          return new Float32Array(0);
        }
        basladi = true;
        x = x.slice(Math.max(0, i));
      }
      let n = x.length;
      while (n && Math.abs(x[n - 1]) < 0.006) n--;
      const u = n ? Math.min(x.length, n + 1200) : 0;
      if (n) sessiz = (u - n) / SES_HZ;
      tut = x.slice(u);
      const y = ornekle(esnet(x.slice(0, u), son), son);
      for (let i = 0; i < y.length; i++) {
        const v = y[i] * kazanc,
          m = Math.abs(v);
        y[i] = m > 0.7 ? Math.sign(v) * (0.7 + 0.28 * Math.tanh((m - 0.7) / 0.28)) : v;
      }
      return y;
    },
    sonSessiz: () => sessiz / hiz
  };
}

/* Bir sözü çalar. B: birimler [{ harf: harf sayısı, es: ardından bırakılacak boşluk (sn) }]. Birimler sırayla çalınır; parçalar
   hangi sırayla gelirse gelsin. Dönen: ekle(b, pcm) · bitti(b) · kapat(): eksik birim artık gelmeyecek · durdur(neden) · basladi() ·
   son: Promise<{ neden, b: çalınamayan ilk birim }>. neden: 'bitti' · 'kesildi' · 'gec' (motor yetişmedi) · 'eksik' (motor üretemedi) ·
   'baglam' (ses bağlamı çalışmıyor) */
function sesCaliciAc(ac, B, hiz, kazanc) {
  const hz = ac.sampleRate,
    K = ac.createGain(),
    U = B.map(x => ({ ...x, hat: sesHatti(hz, hiz, kazanc), L: [], sure: 0, n: 0, bitti: false, basladi: false, t: 0 })),
    kaynak = new Set();
  let kare = 0,
    s = 0,
    ilk = 0,
    kapali = false,
    eksik = false,
    nobet = 0,
    coz;
  K.connect(ac.destination);
  const son = new Promise(r => (coz = r));
  const birak = neden => {
    if (kapali) return;
    kapali = true;
    clearTimeout(nobet);
    if (neden !== 'bitti') {
      try {
        K.gain.setTargetAtTime(0, ac.currentTime, 0.004); /* çıt sesi olmasın */
        kaynak.forEach(k => k.stop(ac.currentTime + 0.03));
      } catch (_) {}
    }
    setTimeout(() => K.disconnect(), 80);
    coz({ neden, b: s });
  };
  // Bu birime şimdi başlanırsa sonuna dek takılmadan çalınır mı (üretim hızı bu telefonda ölçülür)
  const yeter = u => {
    if (u.bitti) return true;
    if (!u.sure) return false;
    const r = (SCAL.rtf || 1.1) * hiz * 1.08,
      kalan = ilk ? Math.max(0, kare / hz - ac.currentTime) : 0,
      tum = Math.max(u.sure, (u.harf * 0.072 + 0.25) / hiz),
      parca = (Math.min(8, 3 + 2 * u.n) * 0.08) / hiz; /* motorun sıradaki parçası (parçalar 3, 5, 7, 8 karelik) */
    return kalan + u.sure >= Math.min(tum, parca * r + 0.06 + (r > 1 ? (tum - u.sure) * (1 - 1 / r) : 0));
  };
  const zamanla = x => {
    if (!x.length) return;
    const simdi = ac.currentTime * hz;
    if (!ilk || kare < simdi + 0.004 * hz) {
      if (ilk && U[s].basladi) SCAL.rtf = Math.min(4, (SCAL.rtf || 1) + 0.25); /* üretim yetişmedi: sonraki birimde daha çok beklenir */
      kare = Math.ceil(simdi + 0.03 * hz);
      for (let i = 0; i < 96 && i < x.length; i++) x[i] *= i / 96;
    }
    const b = ac.createBuffer(1, x.length, hz),
      k = ac.createBufferSource();
    b.copyToChannel(x, 0);
    k.buffer = b;
    k.connect(K);
    kaynak.add(k);
    k.onended = () => kaynak.delete(k);
    k.start((kare - 1e-3) / hz); /* tam örnek sınırı: yuvarlama başlangıcı bir örnek kaydırmasın */
    if (!ilk) {
      ilk = ac.currentTime || 1e-6;
      // saat ilerlemiyorsa (kilit ya da görüşme sonrası ölü bağlam) ses duyulmuyordur
      setTimeout(() => {
        if (!kapali && (ac.state !== 'running' || ac.currentTime < ilk + 0.15)) birak('baglam');
      }, 700);
    }
    kare += x.length;
  };
  const yurut = () => {
    while (!kapali && s < U.length) {
      const u = U[s];
      if (!u.basladi) {
        if (!yeter(u)) break;
      }
      u.L.splice(0).forEach(x => {
        zamanla(x);
        u.basladi = true;
      });
      if (!u.bitti) break;
      kare += Math.round(Math.max(0, u.es / hiz - u.hat.sonSessiz()) * hz);
      s++;
      clearTimeout(nobet);
      nobet = 0;
    }
    // ortadaki birim, öncekiler bittikten 5 sn sonra da başlayamıyorsa kalanını telefonun sesi okur
    if (!kapali && ilk && s < U.length && !U[s].basladi && !nobet)
      nobet = setTimeout(() => birak('gec'), Math.max(0, kare / hz - ac.currentTime) * 1000 + 5000);
    if (kapali || (s < U.length && !(eksik && !U[s].bitti && !U[s].L.length))) return;
    // hoparlöre varış gecikmesi (Bluetooth) kadar da beklenir: son hece kesilmesin
    const kalan = ilk ? Math.max(0, kare / hz - ac.currentTime) + Math.min(0.6, ac.outputLatency || 0.05) : 0;
    setTimeout(() => birak(s < U.length ? 'eksik' : 'bitti'), kalan * 1000 + 40);
  };
  return {
    son,
    basladi: () => !!ilk,
    durdur: birak,
    ekle(b, pcm, olc) {
      if (kapali) return;
      const u = U[b],
        an = performance.now(),
        sn = pcm.length / SES_HZ;
      // üretim hızı: aynı birimin ardışık parçaları arasındaki süre / yeni parçanın süresi
      if (olc && u.t && sn > 0.1) SCAL.rtf = SCAL.rtf ? SCAL.rtf * 0.75 + (an - u.t) / 4000 / sn : (an - u.t) / 1000 / sn;
      u.t = an;
      u.n++;
      const x = u.hat.gec(pcm, false);
      u.sure += x.length / hz;
      u.L.push(x);
      yurut();
    },
    bitti(b) {
      if (kapali) return;
      const u = U[b],
        x = u.hat.gec(new Float32Array(0), true);
      u.L.push(x);
      u.sure += x.length / hz;
      u.bitti = true;
      yurut();
    },
    kapat() {
      eksik = true;
      yurut();
    }
  };
}
