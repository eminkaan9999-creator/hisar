// ---- Kurulum ----
try {
  Object.keys(localStorage).forEach(k => {
    if (/^it_r[0-9]_/.test(k)) localStorage.removeItem(k);
  });
} catch (_) {}
let CFG = store.get('it_cfg');
function telDuzelt(c) {
  if (c && c.n)
    ['kk', 'ak', 'tel'].forEach(k => {
      if (typeof c.n[k] === 'string') c.n[k] = c.n[k].replace(/\+90\s*\(?(\d{3})\)?\s*/g, '0$1 ');
    });
  return c;
}
if (CFG) {
  telDuzelt(CFG);
  store.set('it_cfg', CFG);
}
function kurulumOku(kod) {
  const c = dec(kod);
  if (!c || !Array.isArray(c.p) || c.p.length < 2) throw 0;
  c.p.forEach(p => {
    if (p.length < 6 || isNaN(+p[4]) || isNaN(+p[5])) throw 0;
  });
  return c;
}
let LINKLE = false;
if (location.hash.startsWith('#k=')) {
  const ham = location.hash.slice(3);
  try {
    const c = kurulumOku(ham);
    LINKLE = true;
    if (store.get('it_kodham') !== ham.slice(-80)) {
      CFG = c;
      store.set('it_cfg', CFG);
      store.set('it_kodham', ham.slice(-80));
      setTimeout(() => toast('Kurulum yüklendi'), 300);
    }
  } catch (e) {
    toast('Kurulum linki okunamadı');
  }
}
const KISA = location.hash.startsWith('#a=') ? location.hash.slice(3) : null;
if (KISA) LINKLE = true;
async function kisaLinkYukle(zorla) {
  const KISA_ = zorla || KISA;
  if (!KISA_ || (!zorla && store.get('it_kodham') === KISA_)) return false;
  try {
    const [id, kb] = KISA_.split('.');
    const ub = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), c => c.charCodeAt(0));
    const r = await fetch('k/' + id + '.txt?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw 0;
    const a = ub((await r.text()).trim());
    const key = await crypto.subtle.importKey('raw', ub(kb), 'AES-GCM', false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, key, a.slice(12));
    const c = JSON.parse(new TextDecoder().decode(pt));
    if (!c || !Array.isArray(c.p)) throw 0;
    CFG = telDuzelt(c);
    store.set('it_cfg', CFG);
    store.set('it_kodham', KISA_);
    if (store.get('it_izle') == null) store.set('it_izle', 1);
    toast('Kurulum yüklendi');
    return true;
  } catch (e) {
    toast('Kurulum linki açılamadı; internet bağlantısını kontrol edin');
    return false;
  }
}
$('kurBtn').onclick = async () => {
  const v = $('kurKod').value.trim();
  const m = v.match(/#a=([0-9a-f]{8}\.[A-Za-z0-9_-]{16,})/) || v.match(/^([0-9a-f]{8}\.[A-Za-z0-9_-]{16,})$/);
  if (m) {
    $('kurBtn').textContent = 'Yükleniyor…';
    const ok = await kisaLinkYukle(m[1]);
    $('kurBtn').textContent = 'Kur';
    if (ok) {
      $('kur').classList.remove('open');
      basla();
    }
    return;
  }
  const k = v.match(/#k=(.+)$/);
  try {
    CFG = kurulumOku(k ? k[1] : v);
    store.set('it_cfg', CFG);
    $('kur').classList.remove('open');
    basla();
  } catch (e) {
    toast('Kod geçersiz, tamamını kopyaladığınızdan emin olun');
  }
};
const BAGIMSIZ = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
if (BAGIMSIZ) $('a2hs').style.display = 'none';
if (LINKLE && !BAGIMSIZ && /iPhone|iPad/.test(navigator.userAgent)) {
  $('kurKod').style.display = 'none';
  $('kurBtn').textContent = 'Tamam';
  $('kurBtn').onclick = () => $('kur').classList.remove('open');
  $('kur').querySelector('.hint').innerHTML =
    '<b>Kurulum hazır.</b> Şimdi alttaki Paylaş düğmesine, ardından <b>"Ana Ekrana Ekle"</b>ye dokunun. Uygulamayı bundan sonra ana ekrandaki simgeden açın. Konvoyu izlemek için “Uzaktan İzle”ye basın.';
  $('a2hs').style.display = 'none';
  setTimeout(() => $('kur').classList.add('open'), 400);
}
