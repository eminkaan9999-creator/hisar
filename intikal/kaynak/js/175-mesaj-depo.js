// ===== Mesajlaşma · yerel depo: mesaj geçmişi ve gönderilmeyi bekleyen mesajlar (IndexedDB 'hisar-mesaj') =====
// 'satir'  : sunucudan okunan şifreli mesaj satırının aynısı + sunucu zamanı (anahtar kanal|ek). Sunucu her okumada yalnız
//            son 80 satırı verdiği için daha eski mesajlar buradan gelir; bağlantı yokken de geçmiş görünür (R3-08).
// 'kuyruk' : yazılıp henüz gönderilemeyen mesajlar (metin, fotoğraf, ses); bağlantı gelince sırayla gider.
// Depo açılamazsa (gizli sekme, eski tarayıcı) mesajlaşma yalnız son 80 satırla çalışır; bekleyen mesajlar bellekte tutulur.
const DEPO = { db: null, acP: null, yok: false, bellek: [] },
  DEPO_SINIR = 1500; // kanal başına saklanan en çok satır
// Depoyu açar (bir kez); açılamazsa null
function depoAc() {
  if (DEPO.db) return Promise.resolve(DEPO.db);
  if (DEPO.yok || typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!DEPO.acP)
    DEPO.acP = new Promise(ok => {
      let r;
      try {
        r = indexedDB.open('hisar-mesaj', 1);
      } catch (_) {
        DEPO.yok = true;
        return ok(null);
      }
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('satir')) db.createObjectStore('satir', { keyPath: 'a' });
        if (!db.objectStoreNames.contains('kuyruk')) db.createObjectStore('kuyruk', { keyPath: 'id' });
      };
      r.onsuccess = () => {
        DEPO.db = r.result;
        DEPO.db.onclose = () => (DEPO.db = DEPO.acP = null); // iPhone arka planda bağlantıyı düşürebilir
        DEPO.db.onversionchange = () => {
          try {
            DEPO.db.close();
          } catch (_) {}
          DEPO.db = DEPO.acP = null;
        };
        ok(DEPO.db);
      };
      r.onerror = r.onblocked = () => {
        DEPO.yok = true;
        ok(null);
      };
    });
  return DEPO.acP;
}
// Depoda tek işlem: fn(objectStore) bir istek döndürürse sonucu, işlem bitince döner (hata → null)
async function depoIs(ad, kip, fn) {
  let r = await depoIsBir(ad, kip, fn);
  if (r === undefined) {
    // bağlantı düşmüş: bir kez yeniden açılıp denenir
    DEPO.db = DEPO.acP = null;
    r = await depoIsBir(ad, kip, fn);
  }
  return r === undefined ? null : r;
}
async function depoIsBir(ad, kip, fn) {
  const db = await depoAc();
  if (!db) return null;
  return new Promise(ok => {
    let sonuc = null;
    try {
      const tx = db.transaction(ad, kip),
        r = fn(tx.objectStore(ad));
      if (r) r.onsuccess = () => (sonuc = r.result === undefined ? null : r.result); // undefined: yalnız "işlem yapılamadı"
      tx.oncomplete = () => ok(sonuc);
      tx.onerror = tx.onabort = () => ok(undefined);
    } catch (_) {
      ok(undefined);
    }
  });
}
const depoAralik = kanal => IDBKeyRange.bound(kanal + '|', kanal + '|\uffff');
// Kanalın saklanan satırları: [{ek, veri, t, ham}] (ham: sunucunun yazdığı zaman metni, geriye sayfalamada kullanılır)
async function depoSatirlar(kanal) {
  return (await depoIs('satir', 'readonly', s => s.getAll(depoAralik(kanal)))) || [];
}
/* Satırları ekler/günceller; sınır aşılırsa en eskileri atar. Dönüş: '' yazıldı · null yazılamadı (yer yok, depo yanıt vermiyor) · kalanların en
   eskisinin zaman metni: eskiler atıldı */
async function depoSatirYaz(kanal, L_) {
  if (!L_.length) return '';
  const y = await depoIs('satir', 'readwrite', s => {
    let r;
    for (const x of L_) r = s.put({ a: kanal + '|' + x.ek, kanal, ek: x.ek, veri: x.veri, t: x.t, ham: x.ham || '' });
    return r;
  });
  if (y == null) return DEPO.yok ? '' : null;
  const n = await depoIs('satir', 'readonly', s => s.count(depoAralik(kanal)));
  if (n > DEPO_SINIR + 100) {
    const H = (await depoSatirlar(kanal)).sort((a, b) => a.t - b.t),
      ilk = H[H.length - DEPO_SINIR];
    await depoSatirSil(
      kanal,
      H.slice(0, H.length - DEPO_SINIR).map(x => x.ek)
    );
    // atılanlar istenirse sunucudan yeniden gelsin: "daha eski mesajlar" kalanların en eskisinden başlar (190 msjGordu)
    const G = store.get('it_msjSayfa'),
      a = ilk.ham || new Date(ilk.t).toISOString();
    if (G && String(G.k).startsWith(kanal + '|')) {
      delete G.son;
      store.set('it_msjSayfa', Object.assign(G, { a }));
    }
    return a;
  }
  return '';
}
// Verilen eklere ait satırları siler
async function depoSatirSil(kanal, ekler) {
  if (!ekler.length) return;
  await depoIs('satir', 'readwrite', s => {
    for (const e of ekler) s.delete(kanal + '|' + e);
  });
}
// Kanalın bütün geçmişini siler (temizle, kurucunun "hepsini sil"i)
async function depoTemizle(kanal) {
  await depoIs('satir', 'readwrite', s => s.delete(depoAralik(kanal)));
}
// Gönderilmeyi bekleyen mesajlar (bu kanalın, eklenme sırasıyla)
async function kuyrukOku(kanal) {
  const D = DEPO.yok || !(await depoAc()) ? [] : (await depoIs('kuyruk', 'readonly', s => s.getAll())) || [],
    L_ = D.filter(x => x && !DEPO.bellek.some(b => b.id === x.id)).concat(DEPO.bellek);
  return L_.filter(x => x && x.kanal === kanal).sort((a, b) => a.sira - b.sira);
}
// Bekleyen mesajı ekler ya da günceller
async function kuyrukYaz(o) {
  if (DEPO.yok || !(await depoAc())) {
    DEPO.bellek = DEPO.bellek.filter(x => x.id !== o.id).concat([o]);
    return;
  }
  // yazılamadıysa (yer yok, depo yanıt vermiyor) bellekte bekler: mesaj sessizce kaybolmasın
  if ((await depoIs('kuyruk', 'readwrite', s => s.put(o))) == null) DEPO.bellek = DEPO.bellek.filter(x => x.id !== o.id).concat([o]);
}
// Bekleyen mesajı kaldırır (gitti ya da kullanıcı sildi)
async function kuyrukSil(id) {
  DEPO.bellek = DEPO.bellek.filter(x => x.id !== id);
  await depoIs('kuyruk', 'readwrite', s => s.delete(id));
}
