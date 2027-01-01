// ===== Uygulamanın sesi · depo ve indirme =====
// Ses modeli: Pocket TTS Türkçe (WiteTech; Kyutai Pocket TTS'ten türetilmiştir), CC-BY-4.0; hazır sentetik sesler male_1 ve female_2.
// Çalışma zamanı: ONNX Runtime Web (MIT). Lisans ve değişiklikler: ses-modeli/LISANS.txt
//
// · Bütün dosyalar (motor, çalışma zamanı, model) tek adresten iner: SES_TABAN. Ne ineceği 161'deki listededir; her parça kendi
//   sha256'sıyla denetlenir, tutmayan parça kullanılmaz.
// · Tek depo: IndexedDB 'hisar-ses' → 'dosya' (inen parçalar, anahtar sha256), 'soz' (okunmuş sözler; aynı söz yeniden üretilmez).
//   Önbellek adı (caches.open) üretilmez: iPhone açılışta önbelleklerin hepsine bakar.
// · Sıra: seçili sesin "hazır sözler"i (sık geçen uyarı ve yol tarifi sözleri; motor açılmadan çalınır), motor ve model, öbür sesin
//   hazır sözleri (Ses seçimi penceresi açıkken modelden önce: hemen dinlenebilsin).
// · İndirme sessizdir: açılıştan sonra, uygulama öndeyken, parça parça (≈3 MB). Yarıda kalırsa kaldığı parçadan sürer. Telefonda yer
//   yoksa ya da indirilemezse telefonun kendi sesi okur; kullanıcıya soru sorulmaz.
const SES_TABAN = 'https://raw.githubusercontent.com/eminkaan9999-creator/hisar/c3d64a45e3ff1ab9547275172b1a237cee272885/ses-modeli/';
// hazir: motor ve model tam; tam: hazır sözler de (iki ses) tam
const SPK = {
  hazir: false,
  tam: false,
  bakildi: false,
  surer: null,
  inen: 0,
  neden: '',
  deneme: 0,
  z: 0,
  sonra: 0,
  acele: false,
  db: null
};

// Depoyu açar; iPhone'da depo ara sıra hiç yanıt vermez: 4 sn beklenir, sonra yokmuş gibi sürülür
function sesDepoAc() {
  return (
    SPK.db ||
    (SPK.db = new Promise((coz, red) => {
      const r = indexedDB.open('hisar-ses', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('dosya');
        r.result.createObjectStore('soz', { keyPath: 'k' }).createIndex('sira', ['t', 'n']);
      };
      r.onsuccess = () => {
        const d = r.result;
        d.onclose = () => (SPK.db = null);
        d.onversionchange = () => {
          d.close();
          SPK.db = null;
        };
        coz(d);
      };
      r.onerror = () => red(r.error);
      setTimeout(red, 4000, new Error('depo açılmadı'));
    }).catch(e => {
      SPK.db = null;
      throw e;
    }))
  );
}
// Depoda tek işlem; telefon arka planda bağlantıyı düşürdüyse bir kez yeniden açılıp denenir
async function sesDepoIs(ad, kip, f, yeniden) {
  try {
    const d = await sesDepoAc();
    return await new Promise((coz, red) => {
      const t = d.transaction(ad, kip),
        r = f(t.objectStore(ad));
      t.oncomplete = () => coz(r && r.result);
      t.onabort = () => red(t.error || new Error('depo'));
      t.onerror = e => red(e.target.error); /* yer kalmadığı isteğin hatasındadır (iPhone); işlemin kendi hatası o an daha boştur */
    });
  } catch (e) {
    if (yeniden || (e && e.name === 'QuotaExceededError')) throw e;
    SPK.db = null;
    return sesDepoIs(ad, kip, f, true);
  }
}
const onaltilik = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

// Hazır sözler dosyasıysa hangi sesin ('erkek' | 'kadin'), değilse ''. Bir sesin birden çok dosyası olabilir (v263): sonradan eklenen
// sözler ayrı dosyadır, paketin sürümü değişmez, telefon yalnız yeni dosyayı indirir
const sesHazirTur = x =>
  Object.keys(SES_PAKET.hazir || {}).find(t => [].concat(SES_PAKET.hazir[t]).some(i => SES_PAKET.dosya[i] === x)) || '';
// Depodaki anahtarı: sha256. Hazır sözler paket sürümüne bağlıdır (sozAnahtar): paket değişince o dosya aynı kalsa da yeniden açılır
const sesDosyaAnah = x => (sesHazirTur(x) ? x[2] + '|' + SES_PAKET.surum : x[2]);
// Dosyanın iniş sırası: dinlenmek istenen sesin, seçili sesin hazır sözleri; model; öbür sesin hazır sözleri
function sesSiraNo(x) {
  const t = sesHazirTur(x);
  return !t ? 3 : t === SSEC.dinle ? 0 : t === sesTuru() ? 1 : SPK.acele ? 2 : 4;
}
// Eksik dosyalar; SPK'yi günceller
async function sesEksik() {
  const var_ = new Set(await sesDepoIs('dosya', 'readonly', d => d.getAllKeys())),
    L = SES_PAKET.dosya.filter(x => !var_.has(sesDosyaAnah(x)));
  SPK.inen = SES_PAKET.boy - L.reduce((a, x) => a + x[1], 0);
  SPK.hazir = !L.some(x => !sesHazirTur(x));
  SPK.tam = !L.length;
  SPK.bakildi = true;
  return { L, var_ };
}
// Motor ve model telefonda mı (ilk soruda depoya bakılır, sonra bellekten)
async function sesPaketBak() {
  if (!SPK.bakildi)
    try {
      await sesEksik();
    } catch (_) {}
  return SPK.hazir;
}
// Sesin hazırlanma yüzdesi (0–99)
const sesYuzde = () => Math.min(99, Math.floor((100 * SPK.inen) / SES_PAKET.boy));

// Uygulamanın sesi bu telefonda kullanılabilir mi: gereken tarayıcı özellikleri (iPhone'da iOS 16.4+) ve bellek var, son denemelerde
// uygulamayı düşürmemiş (sesMotorNobet, 163)
let sesOlurSonuc = null;
function sesOlur() {
  if (sesOlurSonuc === null)
    try {
      sesOlurSonuc =
        typeof WebAssembly === 'object' &&
        typeof Worker === 'function' &&
        typeof DecompressionStream === 'function' &&
        !!(window.indexedDB && window.crypto && crypto.subtle) &&
        !!(window.AudioContext || window.webkitAudioContext) &&
        !(navigator.deviceMemory < 3) &&
        // WASM SIMD (motor onunla derlenmiştir): iki komutluk deneme modülü
        WebAssembly.validate(
          new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])
        );
    } catch (_) {
      sesOlurSonuc = false;
    }
  return sesOlurSonuc && !(Date.now() < (store.get('it_sesAra') || 0));
}

// Bir parçayı indirir, denetler, depoya yazar. 30 sn hiç veri gelmezse vazgeçilir (asılı bağlantı beklemesin)
async function sesParcaIndir(x) {
  const [ad, boy, oz] = x,
    tur = sesHazirTur(x),
    ac = new AbortController();
  let z = 0;
  const kur = () => {
    clearTimeout(z);
    z = setTimeout(() => ac.abort(), 30000);
  };
  kur();
  const bas = SPK.inen;
  try {
    const r = await fetch(SES_TABAN + ad, { mode: 'cors', credentials: 'omit', cache: 'no-store', priority: 'low', signal: ac.signal });
    if (!r.ok) throw Object.assign(new Error('sunucu ' + r.status), { durum: r.status });
    const b = new Uint8Array(boy),
      o = r.body.getReader();
    let n = 0;
    for (;;) {
      const { done, value } = await o.read();
      if (done) break;
      if (n + value.length > boy) throw new Error('boy tutmadı');
      b.set(value, n);
      n += value.length;
      SPK.inen = bas + n;
      kur();
      sesSecYenile();
    }
    if (n !== boy || onaltilik(await crypto.subtle.digest('SHA-256', b)) !== oz) throw new Error('parça bozuk indi');
    if (tur) await sesHazirAc(tur, b);
    await sesDepoIs('dosya', 'readwrite', d =>
      d.put(tur ? new ArrayBuffer(0) : b.buffer, sesDosyaAnah(x))
    ); /* hazır sözler 'soz'de durur */
  } catch (e) {
    SPK.inen = bas;
    throw e;
  } finally {
    clearTimeout(z);
  }
}
// Veri tasarrufu açık ya da hat çok yavaş mı (iPhone bildirmez)
function sesTasarruf() {
  const c = navigator.connection;
  return !!c && (!!c.saveData || /2g/.test(c.effectiveType || ''));
}
// Şu an indirilmeli mi: uygulama önde, bağlantı var, uygulamanın sesi seçili, veri tasarrufu kapalı. acele: kullanıcı istedi (dinle)
function sesInsinMi(acele) {
  if (!sesOlur() || (!acele && (!SES.acik || sesTuru() === 'telefon'))) return false;
  if (KAPALI || document.hidden || navigator.onLine === false) return false;
  return acele || !sesTasarruf();
}
// Eksik parçaları sırayla indirir. acele: kullanıcı Ses seçimi penceresinde bekliyor (veri tasarrufunda ya da telefonun sesi
// seçiliyken yalnız hazır sözler iner: örnek dinlenir, model inmez). Sonuç: hazır mı
function sesIndir(acele) {
  if (SPK.surer) return SPK.surer;
  clearTimeout(SPK.z);
  SPK.surer = (async () => {
    let sonraki = 0;
    try {
      SPK.neden = '';
      const { L, var_ } = await sesEksik();
      if (!L.length) return true;
      if ((await otoBosYer()) < L.reduce((a, x) => a + x[1], 0) + 60e6) {
        /* 460: telefonda kalan yer */
        SPK.neden = 'yer';
        sonraki = 6 * 3600e3;
        return SPK.hazir;
      }
      while (L.length) {
        const x = L.sort((a, b) => sesSiraNo(a) - sesSiraNo(b)).shift();
        const model = !sesHazirTur(x);
        if (!sesInsinMi(acele || SPK.acele) || (model && (sesTasarruf() || sesTuru() === 'telefon'))) return SPK.hazir; /* sonra sürer */
        const t0 = performance.now();
        await sesParcaIndir(x);
        SPK.deneme = 0;
        SPK.hazir = SPK.hazir || !L.some(y => !sesHazirTur(y));
        // intikal ya da yol tarifi sürerken hat boş bırakılır: konum ve mesajlar beklemesin (parça kadar ara, en çok 20 sn)
        if ((watchId != null || YT.nav) && !SPK.acele) await new Promise(r => setTimeout(r, Math.min(20000, performance.now() - t0)));
        await otoBos();
      }
      SPK.tam = true;
      // eski paketin artıkları silinir
      const kalan = new Set(SES_PAKET.dosya.map(sesDosyaAnah));
      for (const k of var_)
        if (!kalan.has(k) && !String(k).endsWith('|' + SES_PAKET.surum)) await sesDepoIs('dosya', 'readwrite', d => d.delete(k));
      await sozArtikSil();
      return true;
    } catch (e) {
      if (e && e.name === 'QuotaExceededError') {
        SPK.neden = 'yer';
        sonraki = 6 * 3600e3;
      } else {
        SPK.neden = navigator.onLine === false ? 'ag' : 'hata';
        // ağ kesintisi: 20 sn'den 20 dakikaya uzayan aralıkla; dosya sunucuda yoksa bu açılışta yeniden istenmez
        sonraki = e && (e.durum === 404 || e.durum === 403) ? 864e5 : Math.min(20 * 60000, 20000 * 2 ** SPK.deneme++);
      }
      return SPK.hazir;
    } finally {
      SPK.surer = null;
      SPK.sonra = sonraki ? Date.now() + sonraki - 100 : 0;
      if (sonraki) SPK.z = setTimeout(sesIndirBak, sonraki);
      sesSecYenile();
    }
  })();
  return SPK.surer;
}
// Koşullar uygunsa (açılıştan sonra, öne gelince, söz okunurken, bağlantı dönünce) indirmeyi başlatır ya da sürdürür; hata sonrası
// bekleme süresi dolmadan yeniden denenmez (hemen: bağlantı yeni geldi)
function sesIndirBak(hemen) {
  if (SPK.tam || SPK.surer || (hemen !== true && Date.now() < SPK.sonra) || !sesInsinMi(false)) return;
  sesIndir(false).catch(() => {});
}
// Bir kez: önceki doğal sesin (Piper) dosyaları telefondan silinir (≈60 MB)
async function sesEskiSil() {
  if (store.get('it_sesEski')) return;
  try {
    const k = await navigator.storage.getDirectory();
    await k.removeEntry('piper', { recursive: true });
  } catch (e) {
    if (e && e.name !== 'NotFoundError' && e.name !== 'TypeError' && e.name !== 'SecurityError') return; /* sonra yeniden denenir */
  }
  try {
    if (window.caches) await caches.delete('hisar-kitaplik-v1');
  } catch (_) {}
  ['it_psHazir', 'it_psYok', 'it_psAra', 'it_psKapali', 'it_sesTon', 'it_sesOto222'].forEach(store.del);
  store.set('it_sesEski', 1);
}

// ---- okunmuş sözler: son 200 söz, en çok 15 MB; en eski kullanılan silinir ----
// Ses 8 bitlik µ-yasası ile saklanır (24 kHz; 1 sn = 24 KB). Söz açık yazılmaz, anahtarı özetidir. Paketle gelen hazır sözler
// (t ≥ SOZ_KALICI) bu sınıra girmez, silinmez.
const SOZ_EN = 200,
  SOZ_MB = 15e6,
  SOZ_KALICI = 9e15;
const muKodla = f => {
  const y = new Uint8Array(f.length);
  for (let i = 0; i < f.length; i++) {
    const s = f[i] < 0 ? 0x80 : 0,
      v = Math.min(1, Math.abs(f[i]));
    y[i] = s | Math.round((127 * Math.log1p(255 * v)) / Math.log(256));
  }
  return y;
};
const MU = new Float32Array(256).map((_, i) => ((i & 0x80 ? -1 : 1) * (Math.pow(256, (i & 127) / 127) - 1)) / 255);
const muCoz = b => {
  const y = new Float32Array(b.length);
  for (let i = 0; i < b.length; i++) y[i] = MU[b[i]];
  return y;
};
const sozAnahtar = async (metin, ses) =>
  onaltilik(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SES_PAKET.surum + '|' + ses + '|' + metin))).slice(0, 32);
// Saklanan söz (24 kHz ses) ya da null
async function sozAl(k) {
  try {
    const o = await sesDepoIs('soz', 'readonly', s => s.get(k));
    if (!o) return null;
    if (Date.now() - o.t > 6 * 3600e3)
      sesDepoIs('soz', 'readwrite', s => s.put({ ...o, t: Date.now() })).catch(() => {}); /* son kullanım günde birkaç kez yenilenir */
    return muCoz(o.v);
  } catch (_) {
    return null;
  }
}
// Sözü saklar (sondaki sessizliğin 50 ms'si kalır: ek yerleri açılmasın); sınır aşılırsa en eski kullanılanlar silinir
async function sozKoy(k, pcm) {
  let u = pcm.length;
  while (u > 0 && Math.abs(pcm[u - 1]) < 0.006) u--;
  pcm = pcm.subarray(0, u + 1200);
  try {
    await sesDepoIs('soz', 'readwrite', s => s.put({ k, t: Date.now(), n: pcm.length, v: muKodla(pcm) }));
    await sesDepoIs('soz', 'readwrite', s => {
      let n = 0,
        b = 0;
      const r = s.index('sira').openKeyCursor(IDBKeyRange.upperBound([SOZ_KALICI]), 'prev');
      r.onsuccess = () => {
        const c = r.result;
        if (!c) return;
        b += c.key[1];
        if (++n > SOZ_EN || b > SOZ_MB) s.delete(c.primaryKey);
        c.continue();
      };
      return null;
    });
  } catch (_) {}
}
/* Hazır sözler dosyasını açar (gzip): [başlık boyu, 4 bayt][başlık: [[motora verilen metin, örnek sayısı], …]][µ-yasası ses, art arda] */
async function sesHazirAc(tur, b) {
  b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(b.buffer, b.byteOffset, 4).getUint32(0, true),
    L = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))),
    A = await Promise.all(L.map(x => sozAnahtar(x[0], tur)));
  let y = 4 + n;
  await sesDepoIs('soz', 'readwrite', s => {
    let r = null;
    L.forEach(([, boy], i) => {
      r = s.put({ k: A[i], t: SOZ_KALICI, n: boy, s: SES_PAKET.surum, v: b.slice(y, y + boy) });
      y += boy;
    });
    return r;
  });
}
// Önceki paketin hazır sözlerini siler
function sozArtikSil() {
  return sesDepoIs('soz', 'readwrite', s => {
    const r = s.index('sira').openCursor(IDBKeyRange.lowerBound([SOZ_KALICI]));
    r.onsuccess = () => {
      const c = r.result;
      if (!c) return;
      if (c.value.s !== SES_PAKET.surum) c.delete();
      c.continue();
    };
    return null;
  });
}
// Söz bütünüyle saklı mı (motor olmadan çalınabilir)
async function sozVar(t, tur) {
  for (const b of await sozBirim(konusmaMetni(t), tur)) if (!(await sozAl(await sozAnahtar(b.m, tur)))) return false;
  return true;
}
