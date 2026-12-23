/* HİSAR 360 · kayıtlar. Her şey bu cihazın IndexedDB alanında durur; sunucu yoktur. */
const AD = 'hisar360-spor', SURUM = 1;
let vt = null;

function ac() {
  vt ??= new Promise((tamam, hata) => {
    const i = indexedDB.open(AD, SURUM);
    i.onupgradeneeded = () => {
      const d = i.result;
      d.createObjectStore('kisiler', { keyPath: 'id' });
      d.createObjectStore('sonuclar', { keyPath: 'id' });
      d.createObjectStore('belgeler', { keyPath: 'id' });
      d.createObjectStore('dosyalar', { keyPath: 'id' }); // PDF baytları ayrı: liste açılırken belleğe alınmaz
    };
    i.onsuccess = () => { i.result.onversionchange = () => { i.result.close(); vt = null; }; tamam(i.result); };
    i.onerror = () => { vt = null; hata(i.error); };
  });
  return vt;
}
/** Tek işlemde birden çok yazma: ya hepsi olur ya hiçbiri. */
async function yaz(depolar, is) {
  const d = await ac();
  return new Promise((tamam, hata) => {
    const t = d.transaction(depolar, 'readwrite');
    t.oncomplete = () => tamam(); t.onerror = t.onabort = () => hata(t.error || Error('Kayıt yapılamadı.'));
    is((ad) => t.objectStore(ad));
  });
}
async function oku(depo, islem, ...a) {
  const d = await ac();
  return new Promise((tamam, hata) => { const i = d.transaction(depo).objectStore(depo)[islem](...a); i.onsuccess = () => tamam(i.result); i.onerror = () => hata(i.error); });
}

export const kimlik = () => crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
export const hepsi = async () => ({ kisiler: await oku('kisiler', 'getAll'), sonuclar: await oku('sonuclar', 'getAll'), belgeler: await oku('belgeler', 'getAll') });
export const kisiYaz = (k) => yaz(['kisiler'], (d) => d('kisiler').put(k));
export const kisiSil = (id, sonucIdleri) => yaz(['kisiler', 'sonuclar'], (d) => { d('kisiler').delete(id); for (const s of sonucIdleri) d('sonuclar').delete(s); });
export const sonucYaz = (s) => yaz(['sonuclar'], (d) => d('sonuclar').put(s));
export const sonucSil = (id) => yaz(['sonuclar'], (d) => d('sonuclar').delete(id));
export const topluYaz = (kisiler, sonuclar) => yaz(['kisiler', 'sonuclar'], (d) => { for (const k of kisiler) d('kisiler').put(k); for (const s of sonuclar) d('sonuclar').put(s); });
export const kayitlariSil = () => yaz(['kisiler', 'sonuclar'], (d) => { d('kisiler').clear(); d('sonuclar').clear(); });
export const belgeEkle = (b, veri) => yaz(['belgeler', 'dosyalar'], (d) => { d('belgeler').put(b); d('dosyalar').put({ id: b.id, veri }); });
export const belgeYaz = (b) => yaz(['belgeler'], (d) => d('belgeler').put(b));
export const belgeSil = (id) => yaz(['belgeler', 'dosyalar'], (d) => { d('belgeler').delete(id); d('dosyalar').delete(id); });
export const dosya = async (id) => (await oku('dosyalar', 'get', id))?.veri;
/** Tarayıcıdan kayıtların kendiliğinden silinmemesini ister (kurulu uygulamada soru sormadan verilir). */
export const kalici = async () => { try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; } };
