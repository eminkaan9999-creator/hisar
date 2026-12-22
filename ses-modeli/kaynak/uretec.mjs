// Pocket TTS Türkçe üreteci: metin → 24 kHz ses. Tarayıcı işçisinde (motor.mjs) ve Node'da (hazir-uret.mjs) aynı kod çalışır.
// Metin düzeltmesi yapmaz: verilen metin olduğu gibi parçalanır (sayı, kısaltma, noktalama uygulamada hazırlanır: js/158, js/160).
// ort: ONNX Runtime · oku(ad): paketin içindeki dosya (Uint8Array) · sakla: { al(k), koy(k, v) } ses durumu için isteğe bağlı depo ·
// nefes(): uzun üretimde araya iş girebilsin diye beklenen kısa geçiş
const TIP = {
  float32: Float32Array,
  float16: Uint16Array,
  int64: BigInt64Array,
  bool: Uint8Array
};
const carp = b => b.reduce((a, x) => a * x, 1);
const yarim = v => {
  const s = v & 0x8000 ? -1 : 1,
    e = (v >>> 10) & 31,
    f = v & 1023;
  return s * (e === 0 ? f * 2 ** -24 : e === 31 ? (f ? NaN : Infinity) : (1 + f / 1024) * 2 ** (e - 15));
};
// Tohumlu rastgele sayı: aynı söz her telefonda aynı okunur
const rastgele = tohum => {
  let n = tohum >>> 0;
  return () => {
    n += 0x6d2b79f5;
    let x = n;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};

export async function uretecKur({ ort, oku, sakla, nefes = async () => {} }) {
  const t = (tip, veri, boy) => new ort.Tensor(tip, veri, boy);
  const oturum = async ad =>
    ort.InferenceSession.create(await oku(ad + '.onnx'), {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
      externalData: [{ path: ad + '.agirlik', data: await oku(ad + '.agirlik') }]
    });
  // küçükten büyüğe: küçük modellerin geçici alanı büyük modelin ağırlıklarına kalır
  const coz = await oturum('coz'),
    akis = await oturum('akis'),
    ana = await oturum('ana'),
    model = JSON.parse(new TextDecoder().decode(await oku('model.json'))),
    // çözücünün yalnız kullandığı durumlar taşınır (onnx-ayir.py boş olanları girişten çıkardı)
    cozDurum = Object.entries(model.durum.coz).filter(([k]) => coz.inputNames.includes(k)),
    anaDurum = Object.entries(model.durum.ana),
    no = new Map(model.parcalar.map((p, i) => [p, i]).slice(3)),
    tablo = new Uint16Array((await oku('tablo.f16')).slice().buffer),
    bosDizi = t('float32', new Float32Array(0), [1, 0, 32]),
    bosMetin = t('float32', new Float32Array(0), [1, 0, 1024]),
    s0 = t('float32', new Float32Array([0]), [1, 1]),
    s1 = t('float32', new Float32Array([1]), [1, 1]),
    taban = {};

  // Metin → parça numaraları (modelin 4000 parçalık BPE sözlüğü; sentencepiece ile aynı sonuç)
  function kodla(metin) {
    const L = [...('▁' + metin.normalize('NFKC').trim().replace(/\s+/g, '▁'))];
    for (;;) {
      let en = Infinity,
        y = -1;
      for (let i = 0; i + 1 < L.length; i++) {
        const n = no.get(L[i] + L[i + 1]);
        if (n < en) {
          en = n;
          y = i;
        }
      }
      if (y < 0) break;
      L.splice(y, 2, L[y] + L[y + 1]);
    }
    return L.map(x => no.get(x)).filter(x => x !== undefined);
  }
  function gomu(ids) {
    const d = new Float32Array(ids.length * 1024);
    ids.forEach((id, i) => {
      for (let j = 0; j < 1024; j++) d[i * 1024 + j] = yarim(tablo[id * 1024 + j]);
    });
    return t('float32', d, [1, ids.length, 1024]);
  }
  const cikan = (d, r) => Object.fromEntries(Object.keys(d).map(k => [k, r['out_' + k]]));
  // Sesin kendisi: 5 sn'lik ses gömüsüyle koşullanmış başlangıç durumu. Bir kez hesaplanır, saklanır (≈1,5 MB)
  async function sesDurumu(ad) {
    if (taban[ad]) return taban[ad];
    const boy = model.sesler[ad].boy,
      n = boy[1],
      boyu = x => (x.boy.length === 4 ? [1, n, x.boy[2], x.boy[3]] : x.boy);
    let y = null;
    try {
      const v = sakla && (await sakla.al(ad));
      if (v) y = Object.fromEntries(anaDurum.map(([k, x]) => [k, t(x.tip, new TIP[x.tip](v[k]), boyu(x))]));
    } catch (_) {}
    if (!y) {
      const d = Object.fromEntries(anaDurum.map(([k, x]) => [k, t(x.tip, new TIP[x.tip](carp(boyu(x))), boyu(x))])),
        g = new Float32Array((await oku(ad + '.f32')).slice().buffer);
      y = cikan(
        d,
        await ana.run({
          sequence: bosDizi,
          text_embeddings: t('float32', g, boy),
          ...d
        })
      );
      if (sakla)
        try {
          const ham = x => x.data.buffer.slice(x.data.byteOffset, x.data.byteOffset + x.data.byteLength);
          await sakla.koy(ad, Object.fromEntries(Object.entries(y).map(([k, x]) => [k, ham(x)])));
        } catch (_) {}
    }
    return (taban[ad] = { n, d: y });
  }
  // Durum tensörlerini kap kareye genişletir. Durum yalnız gerektiği kadar yer tutar (en çok 512 kare): her adımda kopyalandığı için
  // kısa sözde hem hız hem bellek kazandırır
  function genislet(d, kap) {
    return Object.fromEntries(
      Object.entries(d).map(([k, x]) => {
        if (x.dims.length !== 4) return [k, t(x.type, x.data.slice(), x.dims)];
        const v = new Uint16Array(kap * x.dims[2] * x.dims[3]),
          o = x.data;
        v.set(new Uint16Array(o.buffer, o.byteOffset, o.byteLength / 2));
        return [k, t('float16', v, [1, kap, x.dims[2], x.dims[3]])];
      })
    );
  }
  /* Bir söz birimini üretir; parça(pcm) ses parçaları geldikçe çağrılır (ilk parça 3 kare = 240 ms, sonrakiler 5, 7, 8 kare).
     ayar: { tohum, isi: gürültü, ilk, sonra }. Dönen: söz doğal biçimde bitti mi (süre sınırına takılmadı) */
  async function uret(metin, ses, ayar, parca, kesildi = () => false) {
    const T = await sesDurumu(ses),
      ids = kodla(metin),
      R = rastgele(ayar.tohum || 42),
      isi = Math.sqrt(ayar.isi || model.isi),
      enCok = Math.min(512 - T.n - ids.length - 1, Math.round(ids.length * 5 + 30));
    if (!ids.length || enCok < 20) throw new Error('metin uzun ya da boş');
    let kap = Math.min(512, Math.ceil((T.n + ids.length * 4 + 14) / 32) * 32),
      dolu = T.n + ids.length,
      d = genislet(T.d, kap);
    d = cikan(d, await ana.run({ sequence: bosDizi, text_embeddings: gomu(ids), ...d }));
    let m = Object.fromEntries(cozDurum.map(([k, x]) => [k, t(x.tip, new TIP[x.tip](carp(x.boy)), x.boy)])),
      son = t('float32', new Float32Array(32).fill(NaN), [1, 1, 32]),
      bekleyen = [],
      parcaNo = 0,
      bitis = -1;
    const cozdur = async () => {
      if (!bekleyen.length) return;
      const v = new Float32Array(bekleyen.length * 32);
      bekleyen.forEach((x, i) => v.set(x, i * 32));
      const r = await coz.run({
        latent: t('float32', v, [1, bekleyen.length, 32]),
        ...m
      });
      bekleyen = [];
      m = cikan(m, r);
      parcaNo++;
      parca(new Float32Array(r.audio_frame.data));
    };
    for (let i = 0; i < enCok; i++) {
      if (i % 2 === 0) await nefes();
      if (kesildi()) throw new Error('kesildi');
      if (dolu + 1 > kap) d = genislet(d, (kap = Math.min(512, kap + 32)));
      const r = await ana.run({
        sequence: son,
        text_embeddings: bosMetin,
        ...d
      });
      dolu++;
      d = cikan(d, r);
      if (i >= 6 && bitis < 0 && r.eos_logit.data[0] > -4) bitis = i;
      if (bitis >= 0 && i >= bitis + 3) {
        await cozdur();
        return true;
      }
      const x = new Float32Array(32);
      for (let j = 0; j < 32; j++) x[j] = Math.sqrt(-2 * Math.log(Math.max(1e-10, R()))) * Math.cos(2 * Math.PI * R()) * isi;
      const o = await akis.run({
          c: r.conditioning,
          s: s0,
          t: s1,
          x: t('float32', x, [1, 32])
        }),
        z = o.flow_dir.data.map((v, j) => v + x[j]);
      bekleyen.push(z);
      son = t('float32', z, [1, 1, 32]);
      if (bekleyen.length >= Math.min(ayar.sonra || 8, (ayar.ilk || 3) + parcaNo * 2)) await cozdur();
    }
    await cozdur();
    return false;
  }
  return { uret, sesDurumu, kodla };
}

/* Süzgeç: bölümler [tip, Hz, dB] – 'kes': altını keser · 'raf': altını kısar · 'tepe': çevresini yükseltir. Konuşmanın anlaşılırlığını
   taşıyan 2–4 kHz öne çıkar, telefon hoparlörünün çalamadığı baslar azalır. Durum parçadan parçaya taşınır */
function bolum([tip, hz, db = 0]) {
  const w = (2 * Math.PI * hz) / 24000,
    c = Math.cos(w),
    s = Math.sin(w) / 2,
    A = 10 ** (db / 40);
  let b, a;
  if (tip === 'kes') {
    const k = s / 0.707;
    b = [(1 + c) / 2, -1 - c, (1 + c) / 2];
    a = [1 + k, -2 * c, 1 - k];
  } else if (tip === 'tepe') {
    const k = s / 0.85;
    b = [1 + k * A, -2 * c, 1 - k * A];
    a = [1 + k / A, -2 * c, 1 - k / A];
  } else {
    const k = 2 * Math.sqrt(A) * s * Math.sqrt((A + 1 / A) * (1 / 0.9 - 1) + 2);
    b = [A * (A + 1 - (A - 1) * c + k), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - k)];
    a = [A + 1 + (A - 1) * c + k, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - k];
  }
  return [b[0] / a[0], b[1] / a[0], b[2] / a[0], a[1] / a[0], a[2] / a[0]];
}
export function suzgec(L) {
  const D = (L || []).map(x => [bolum(x), 0, 0, 0, 0]);
  return x => {
    for (const d of D) {
      const [b0, b1, b2, a1, a2] = d[0];
      let [, x1, x2, y1, y2] = d;
      for (let i = 0; i < x.length; i++) {
        const g = x[i],
          c = b0 * g + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x[i] = c;
        x2 = x1;
        x1 = g;
        y2 = y1;
        y1 = c;
      }
      d.splice(1, 4, x1, x2, y1, y2);
    }
    return x;
  };
}
