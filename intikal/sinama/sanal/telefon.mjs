// Tarayıcısız telefon: uygulamanın bütün betiği (kaynak/js) sahte bir sayfada, node:vm içinde çalışır. Saat, depo, konum ve ağ sınamanın elindedir:
// bir saatlik sürüş bir iki saniyede biter, birden çok telefon aynı saatle yürür (sanal/dunya.mjs).
//
// Ekranı yoktur: öğeler her çağrıyı kabul eden boş nesnelerdir, harita (L) hiçbir şey çizmez. Burada yalnız kararlar sınanır (güzergah, ilerleme,
// kayıt, yayın); görünüş ve düğmeler sinama/akis altındaki gerçek tarayıcıyladır. İçerideki değere t.e('<js>') ile bakılır.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DIS_ADRES } from '../dis-adresler.mjs';

// KAYNAK: başka bir sürümün kaynak/js klasörü (yeni denemenin eski kodda gerçekten kaldığını görmek için)
const JS = process.env.KAYNAK || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../kaynak/js');
const PARCA = fs
  .readdirSync(JS)
  .filter(f => f.endsWith('.js'))
  .sort();
const KOD = PARCA.map(f => '\n/*' + f + '*/\n' + fs.readFileSync(path.join(JS, f), 'utf8'))
  .join('\n')
  .replace(/\b__SURUM__\b/, '1');

const sonraki = setImmediate, // sahte saat bunu durdurmaz
  IS = { n: 0 }; // süren şifreleme ve sunucu işleri
/** Bekleyen söz (promise) zincirleri ilerler; saat yürümez */
export const nefes = async (n = 3) => {
  for (let i = 0; i < n || IS.n > 0; i++) await new Promise(r => sonraki(r));
  await new Promise(r => sonraki(r));
};
const say = async p => {
  IS.n++;
  try {
    return await p;
  } finally {
    IS.n--;
  }
};
const subtle = new Proxy(webcrypto.subtle, { get: (t, k) => (typeof t[k] === 'function' ? (...a) => say(t[k](...a)) : t[k]) });
const kripto = { subtle, getRandomValues: a => webcrypto.getRandomValues(a), randomUUID: () => webcrypto.randomUUID() };
class Yanit {
  constructor(durum, govde, tur) {
    this.status = durum;
    this.ok = durum >= 200 && durum < 300;
    this.g = govde == null ? '' : typeof govde === 'string' ? govde : JSON.stringify(govde);
    this.tur = tur || 'application/json';
    this.headers = { get: k => (/content-type/i.test(k) ? this.tur : null) };
  }
  async text() {
    return this.g;
  }
  async json() {
    return JSON.parse(this.g);
  }
  async arrayBuffer() {
    return new TextEncoder().encode(this.g).buffer;
  }
  async blob() {
    return new Blob([this.g]);
  }
  clone() {
    return new Yanit(this.status, this.g, this.tur);
  }
}

// Her şeye razı nesne: çağrılır, kurulur, alanı okunur; yazılan alan durur
function razi(ad = '', ilk = {}) {
  const D = Object.assign(Object.create(null), ilk);
  const f = function () {};
  const p = new Proxy(f, {
    get(_, k) {
      if (k in D) return D[k];
      if (k === Symbol.toPrimitive) return h => (h === 'string' || h === 'default' ? '' : 0);
      if (k === Symbol.iterator) return function* () {};
      if (typeof k === 'symbol') return undefined;
      if (k === 'then' || k === 'toJSON') return undefined;
      if (k === 'length' || k === 'size') return 0;
      if (k === 'toString' || k === 'valueOf') return () => '';
      return (D[k] = razi(ad + '.' + k));
    },
    set(_, k, v) {
      D[k] = v;
      return true;
    },
    has: () => true,
    deleteProperty(_, k) {
      delete D[k];
      return true;
    },
    apply: () => razi(ad + '()'),
    construct: () => razi('new ' + ad)
  });
  return p;
}

class SinifL {
  constructor() {
    this.S = new Set();
  }
  add(...a) {
    a.forEach(x => this.S.add(x));
  }
  remove(...a) {
    a.forEach(x => this.S.delete(x));
  }
  contains(x) {
    return this.S.has(x);
  }
  toggle(x, z) {
    const v = z === undefined ? !this.S.has(x) : !!z;
    v ? this.S.add(x) : this.S.delete(x);
    return v;
  }
  replace(a, b) {
    this.S.delete(a);
    this.S.add(b);
  }
  forEach(f) {
    this.S.forEach(f);
  }
  get length() {
    return this.S.size;
  }
  [Symbol.iterator]() {
    return this.S[Symbol.iterator]();
  }
}

/** Telefonu açar: { e(js): içeride çalıştırır, konumVer(ll, {sp, acc, yon}), oku(anahtar), S: { hata, istek, yol, Z: zamanlayıcılar } } */
export function telefon({
  saat = { t: 1.8e12 },
  kap = null,
  depo = {},
  osrm = null,
  guv = false,
  ad = 'A',
  cevrim = () => true,
  dis = null,
  kok = 'http://yerel.invalid/intikal/',
  izin = true,
  ua = '',
  kayma = 0 // telefonun saati bu kadar ms ileri (eksi: geri) kurulmuş
} = {}) {
  const S = {
    Z: [],
    no: 1,
    hata: [],
    istek: [],
    yol: [],
    toast: [],
    bas: saat.t,
    get t() {
      return saat.t;
    },
    set t(v) {
      saat.t = v;
    }
  };
  kap =
    kap ||
    new Map(
      Object.entries(depo)
        .filter(([, v]) => v != null)
        .map(([k, v]) => [k, JSON.stringify(v)])
    );

  const oge = (id = '') => {
    const ola = {};
    const e = {
      id,
      nodeType: 1,
      tagName: 'DIV',
      nodeName: 'DIV',
      classList: new SinifL(),
      dataset: {},
      style: new Proxy(
        { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' },
        { get: (t, k) => (k in t ? t[k] : ''), set: (t, k, v) => ((t[k] = v), true) }
      ),
      children: [],
      childNodes: [],
      childElementCount: 0,
      textContent: '',
      innerHTML: '',
      innerText: '',
      value: '',
      checked: false,
      disabled: false,
      hidden: false,
      open: false,
      offsetHeight: 0,
      offsetWidth: 0,
      clientHeight: 600,
      clientWidth: 360,
      scrollTop: 0,
      scrollHeight: 0,
      isConnected: true,
      options: [],
      files: [],
      attributes: [],
      addEventListener(a, f) {
        (ola[a] = ola[a] || []).push(f);
      },
      removeEventListener() {},
      dispatchEvent(x) {
        (ola[x.type] || []).forEach(f => f.call(e, x));
        return true;
      },
      setAttribute(k, v) {
        e['@' + k] = String(v);
      },
      getAttribute: k => ('@' + k in e ? e['@' + k] : null),
      removeAttribute(k) {
        delete e['@' + k];
      },
      hasAttribute: k => '@' + k in e,
      toggleAttribute(k, v) {
        v ? (e['@' + k] = '') : delete e['@' + k];
      },
      appendChild: x => x,
      append() {},
      prepend() {},
      before() {},
      after() {},
      insertBefore: x => x,
      insertAdjacentHTML() {},
      insertAdjacentElement: (_, x) => x,
      removeChild: x => x,
      replaceChildren() {},
      replaceWith() {},
      remove() {},
      cloneNode: () => oge(),
      contains: () => false,
      matches: () => false,
      closest: () => null,
      querySelector: s => altOge(e, s),
      querySelectorAll: () => [],
      getElementsByTagName: () => [],
      getBoundingClientRect: () => ({ top: 0, left: 0, right: 360, bottom: 600, width: 360, height: 600, x: 0, y: 0 }),
      focus() {},
      blur() {},
      click() {
        if (typeof e.onclick === 'function') e.onclick({ type: 'click', target: e, preventDefault() {}, stopPropagation() {} });
        (ola.click || []).forEach(f => f.call(e, { type: 'click', target: e, preventDefault() {}, stopPropagation() {} }));
      },
      scrollIntoView() {},
      scrollTo() {},
      animate: () => razi('anim'),
      setPointerCapture() {},
      releasePointerCapture() {},
      getContext: () => razi('ctx', { measureText: () => ({ width: 10 }) }),
      toDataURL: () => 'data:,',
      play: async () => {},
      pause() {},
      showModal() {},
      close() {}
    };
    e.sheet = {
      cssRules: new Proxy([], { get: (t, k) => (k === 'length' ? 0 : { style: razi('kural') }) }),
      insertRule() {},
      deleteRule() {}
    };
    e.firstChild = null;
    e.content = e;
    for (const a of [
      'firstElementChild',
      'lastElementChild',
      'nextElementSibling',
      'previousElementSibling',
      'parentElement',
      'parentNode'
    ]) {
      let v = null;
      Object.defineProperty(e, a, { configurable: true, enumerable: false, get: () => (v = v || oge()), set: x => void (v = x) });
    }
    return e;
  };
  const ALT = new WeakMap();
  const altOge = (e, s) => {
    let M = ALT.get(e);
    if (!M) ALT.set(e, (M = new Map()));
    if (!M.has(s)) M.set(s, oge());
    return M.get(s);
  };
  const KIM = new Map();
  const kimlik = id => {
    if (!KIM.has(id)) KIM.set(id, oge(id));
    return KIM.get(id);
  };
  const dinle = {};
  const document = {
    hidden: false,
    visibilityState: 'visible',
    readyState: 'complete',
    documentElement: oge('html'),
    body: oge('body'),
    head: oge('head'),
    title: '',
    cookie: '',
    activeElement: null,
    fonts: { ready: Promise.resolve(), load: async () => [], add() {} },
    getElementById: kimlik,
    querySelector: s =>
      /\.open|\.acik|:checked|\.on\b|\.secili/.test(s) ? null : /^#([\w-]+)$/.test(s) ? kimlik(s.slice(1)) : altOge(document.body, s),
    querySelectorAll: () => [],
    getElementsByClassName: () => [],
    getElementsByTagName: () => [],
    createElement: () => oge(),
    createElementNS: () => oge(),
    createTextNode: () => oge(),
    createDocumentFragment: () => oge(),
    createRange: () => razi('range'),
    addEventListener(a, f, s) {
      (dinle[a] = dinle[a] || []).push(s && s.once ? x => f && [f, (f = null)][0](x) : f);
    },
    removeEventListener() {},
    dispatchEvent(x) {
      (dinle[x.type] || []).forEach(f => f(x));
      return true;
    },
    execCommand: () => false,
    elementFromPoint: () => null,
    hasFocus: () => true
  };
  document.activeElement = document.body;
  const zaman = (f, ms, a, ara) => {
    const no = S.no++;
    S.Z.push({ no, t: S.t + Math.max(0, +ms || 0), f, a, ara: ara ? Math.max(1, +ms || 0) : 0 });
    return no;
  };
  const sil = no => {
    S.Z = S.Z.filter(z => z.no !== no);
  };
  class SDate extends Date {
    constructor(...a) {
      if (a.length) super(...a);
      else super(S.t + kayma);
    }
    static now() {
      return S.t + kayma;
    }
  }
  const L = razi('L');
  if (!kap.has('it_ekranSoz')) kap.set('it_ekranSoz', '3'); // yola çıkınca yazan "Telefonu kilitlemeyin" (391) sürüşlerin sözlerine karışmasın
  const localStorage = {
    getItem: k => (kap.has(k) ? kap.get(k) : null),
    setItem: (k, v) => void kap.set(k, String(v)),
    removeItem: k => void kap.delete(k),
    key: i => [...kap.keys()][i] ?? null,
    clear: () => kap.clear(),
    get length() {
      return kap.size;
    }
  };
  const konum = { f: new Map(), n: 1, tek: [] };
  const navigator = {
    get onLine() {
      return cevrim();
    },
    userAgent: ua || 'Mozilla/5.0 (Linux; Android 14) Chrome/140',
    platform: 'Linux',
    language: 'tr-TR',
    languages: ['tr-TR'],
    maxTouchPoints: 5,
    geolocation: {
      watchPosition(ok, no) {
        const i = konum.n++;
        konum.f.set(i, ok);
        return i;
      },
      clearWatch: i => konum.f.delete(i),
      getCurrentPosition(ok, no) {
        if (konum.son) zaman(() => ok(konum.son), 50);
        else zaman(() => no && no({ code: 2 }), 100);
      }
    },
    permissions: { query: async () => ({ state: izin ? 'granted' : 'prompt', addEventListener() {} }) },
    storage: { estimate: async () => ({ usage: 0, quota: 1e9 }), persist: async () => true, persisted: async () => true },
    vibrate: () => true,
    share: undefined,
    clipboard: { writeText: async () => {} },
    sendBeacon: () => true,
    serviceWorker: {
      controller: null,
      register: async () => ({ addEventListener() {}, update: async () => {}, active: null, waiting: null, installing: null }),
      addEventListener() {},
      getRegistration: async () => undefined,
      getRegistrations: async () => [],
      ready: new Promise(() => {})
    },
    hardwareConcurrency: 4,
    connection: undefined,
    wakeLock: { request: async () => ({ release: async () => {}, addEventListener() {} }) }
  };
  const yanit = (durum, govde, tur) => new Yanit(durum, govde, tur);
  const fetch_ = async (u, o = {}) => {
    const url = new URL(typeof u === 'string' ? u : u.url || String(u), kok);
    if (!cevrim()) throw new TypeError('Failed to fetch');
    if (/router\.project-osrm\.org/.test(url.host)) {
      if (!osrm) throw new TypeError('osrm yok');
      const y = osrm(url);
      S.yol.push(decodeURIComponent(url.pathname.split('/').pop()) + (url.searchParams.get('bearings') ? ' yön' : ''));
      if (!y || y === 'kes') throw new TypeError('osrm sustu');
      return yanit(y.durum, y.govde, y.tur);
    }
    if (dis) {
      const y = await say(dis(url, o, S));
      if (y && y.kes) throw new TypeError('kesildi');
      if (y) return yanit(y.durum, y.govde, y.tur);
    }
    S.istek.push(url.pathname.slice(0, 80));
    throw new TypeError('ağ yok: ' + url.host);
  };
  const G = {
    document,
    navigator,
    localStorage,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: {
      href: kok,
      pathname: '/intikal/',
      search: '',
      hash: '',
      origin: 'http://yerel.invalid',
      host: 'yerel.invalid',
      hostname: 'yerel.invalid',
      protocol: 'http:',
      replace(u) {
        S.yenile = u;
      },
      reload() {
        S.yenile = 1;
      },
      assign() {}
    },
    history: { pushState() {}, replaceState() {}, back() {}, go() {}, state: null, length: 1 },
    addEventListener(a, f) {
      (dinle['w:' + a] = dinle['w:' + a] || []).push(f);
    },
    removeEventListener() {},
    dispatchEvent: () => true,
    setTimeout: (f, ms, ...a) => zaman(f, ms, a),
    clearTimeout: sil,
    setInterval: (f, ms, ...a) => zaman(f, ms, a, 1),
    clearInterval: sil,
    requestAnimationFrame: f => zaman(f, 16, [S.t + 16]),
    cancelAnimationFrame: sil,
    requestIdleCallback: f => zaman(f, 50, [{ timeRemaining: () => 10, didTimeout: false }]),
    cancelIdleCallback: sil,
    queueMicrotask,
    fetch: fetch_,
    Date: SDate,
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    performance: { now: () => S.t - S.bas, mark() {}, measure() {}, getEntriesByType: () => [], timeOrigin: S.bas },
    crypto: kripto,
    TextEncoder,
    TextDecoder,
    URL,
    URLSearchParams,
    AbortController,
    AbortSignal,
    Blob,
    Response,
    Request,
    Headers,
    FormData,
    atob,
    btoa,
    structuredClone,
    Intl,
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {}, removeEventListener() {} }),
    getComputedStyle: () => new Proxy({ getPropertyValue: () => '' }, { get: (t, k) => (k in t ? t[k] : '') }),
    innerHeight: 800,
    innerWidth: 360,
    devicePixelRatio: 2,
    screen: { width: 360, height: 800, orientation: { type: 'portrait-primary', angle: 0, addEventListener() {}, lock: async () => {} } },
    visualViewport: { height: 800, width: 360, offsetTop: 0, offsetLeft: 0, pageTop: 0, scale: 1, addEventListener() {} },
    scrollTo() {},
    open: () => null,
    alert() {},
    confirm: () => true,
    prompt: () => null,
    indexedDB: {
      open: () => {
        const r = {};
        zaman(() => r.onerror && r.onerror({ target: { error: new Error('depo yok') } }), 1);
        return r;
      },
      deleteDatabase: () => ({})
    },
    caches: {
      open: async () => ({
        match: async () => undefined,
        put: async () => {},
        keys: async () => [],
        delete: async () => true,
        addAll: async () => {}
      }),
      keys: async () => [],
      match: async () => undefined,
      delete: async () => true,
      has: async () => false
    },
    Worker: class {
      constructor() {
        throw new Error('işçi yok');
      }
    },
    WebSocket: class {
      constructor() {
        this.readyState = 3;
      }
      close() {}
      send() {}
      addEventListener() {}
    },
    EventSource: class {
      constructor() {
        this.readyState = 2;
      }
      close() {}
      addEventListener() {}
    },
    Audio: class {
      play() {
        return Promise.resolve();
      }
      pause() {}
      addEventListener() {}
    },
    Image: class {
      set src(v) {}
      addEventListener() {}
    },
    AudioContext: undefined,
    speechSynthesis: undefined,
    SpeechSynthesisUtterance: class {},
    Notification: undefined,
    MutationObserver: class {
      observe() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
    IntersectionObserver: class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
    PerformanceObserver: undefined,
    CustomEvent: class {
      constructor(t, o) {
        this.type = t;
        Object.assign(this, o);
      }
    },
    Event: class {
      constructor(t, o) {
        this.type = t;
        Object.assign(this, o);
      }
    },
    PointerEvent: class {
      constructor(t, o) {
        this.type = t;
        Object.assign(this, o);
      }
    },
    Element: class {},
    HTMLElement: class {},
    Node: class {},
    DOMParser: class {
      parseFromString() {
        return document;
      }
    },
    XMLSerializer: class {
      serializeToString() {
        return '';
      }
    },
    CSS: { escape: s => s, supports: () => true },
    L,
    maplibregl: undefined,
    GUV: guv,
    __DIS: DIS_ADRES,
    isSecureContext: true,
    crossOriginIsolated: false,
    ontouchstart: null,
    DecompressionStream: globalThis.DecompressionStream,
    CompressionStream: globalThis.CompressionStream,
    ReadableStream: globalThis.ReadableStream,
    WritableStream: globalThis.WritableStream,
    WebAssembly
  };
  G.window = G;
  G.self = G;
  G.globalThis = G;
  G.top = G;
  G.parent = G;
  G.document.defaultView = G;
  const ctx = vm.createContext(G);
  const betik = new vm.Script('{\n' + KOD + '\n;window.__e = s => eval(s);\n}', { filename: 'uygulama.js' });
  betik.runInContext(ctx);
  const e = s => G.__e(s);
  const kos = async z => {
    try {
      const r = typeof z.f === 'function' ? z.f(...(z.a || [])) : null;
      if (r && r.catch) r.catch(x => S.hata.push(String((x && x.stack) || x)));
    } catch (x) {
      S.hata.push(String((x && x.stack) || x));
    }
  };
  /** Telefonun konumu */
  const konumVer = (ll, { sp = 0, acc = 8, yon = null } = {}) => {
    konum.son = {
      coords: { latitude: ll[0], longitude: ll[1], accuracy: acc, speed: sp, heading: yon, altitude: null },
      timestamp: S.t + kayma
    };
    for (const f of [...konum.f.values()]) f(konum.son);
  };
  return {
    S,
    e,
    G,
    kap,
    kos,
    konumVer,
    konum,
    dinle,
    KIM,
    oku: k => {
      const v = kap.get(k);
      try {
        return v == null ? null : JSON.parse(v);
      } catch {
        return v;
      }
    }
  };
}
