const $ = id => document.getElementById(id);
const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch (e) {
      return null;
    }
  },
  // depolama dolarsa (iPhone ~5 MB) yol/radar önbelleklerini silip bir kez daha dene; hesap ve kurulum kayıtları kaybolmasın
  set(k, v) {
    const t = JSON.stringify(v);
    try {
      localStorage.setItem(k, t);
    } catch (e) {
      try {
        store.onbellekBosalt(k);
        localStorage.setItem(k, t);
      } catch (_) {}
    }
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  },
  onbellekBosalt(haric) {
    try {
      Object.keys(localStorage)
        .filter(x => x !== haric && /^it_(rb_|osm2_|r[0-9]_)/.test(x))
        .forEach(x => localStorage.removeItem(x));
    } catch (e) {}
  }
};
const YAKIN = 1500;
const hav = (a, b) => {
  const R = 6371000,
    r = Math.PI / 180,
    dLa = (b[0] - a[0]) * r,
    dLo = (b[1] - a[1]) * r,
    s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
const km = m => (m >= 10000 ? Math.round(m / 1000) + ' km' : (m / 1000).toFixed(1) + ' km');
const hm = t => {
  const d = new Date(t);
  return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
};
const AY = ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'];
const dtg = t => {
  const d = new Date(t),
    p = n => String(n).padStart(2, '0');
  return p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + ' C ' + AY[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function toast(t) {
  const e = $('toast');
  e.textContent = t;
  e.style.display = 'block';
  clearTimeout(e._t);
  e._t = setTimeout(() => (e.style.display = 'none'), Math.min(7000, Math.max(2600, String(t).length * 55)));
}
// Açık bir komutla (ör. sesli komut) başlatılan iş için onay sorusunu atlar: await onaysiz(() => isiYap())
let onayAtla = 0;
async function onaysiz(fn) {
  onayAtla++;
  try {
    return await fn();
  } finally {
    onayAtla--;
  }
}
function onay(t, p) {
  if (onayAtla > 0) return Promise.resolve(true);
  return new Promise(res => {
    $('onT').textContent = t;
    $('onP').textContent = p || '';
    $('ovOnay').classList.add('open');
    $('onE').onclick = () => {
      $('ovOnay').classList.remove('open');
      res(true);
    };
    $('onH').onclick = () => {
      $('ovOnay').classList.remove('open');
      res(false);
    };
  });
}
const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const dec = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/\s+/g, '').replace(/^.*#k=/, '')))));
