// ===== Sesli uyarılar: aç/kapa, okuma sırası, doğal erkek sesi (Piper), telefonun sesi =====
const SES = { acik: store.get('it_ses') !== 0, son: {} };

// ===== Doğal erkek sesi (cihaz üzerinde, Piper – internet yalnız ilk indirmede; v223) =====
// · Tek ses: bir telefonda bütün konuşmalar (sesli uyarılar + asistan) aynı sesle okunur. Erkek sesi hazırsa o; değilse telefonun
//   kendi Türkçe sesi, doğal tonuyla (eskiden kadın sesi kalınlaştırılıp erkek sesine benzetiliyordu; kaldırıldı).
// · Ses dosyası (~60 MB) telefona bir kez iner (tarayıcının kalıcı dosya alanı, "piper" klasörü); sonraki açılışlarda yeniden inmez.
// · Sesi üreten kısım ayrı bir işçide (worker) çalışır: konuşma hazırlanırken harita takılmaz; işçi birkaç konuşmada bir kapatılıp
//   belleği geri verilir. İşçi bu telefonda açılamazsa ana iş parçacığında üretilir (eski yol).
// · Ses dosyasını saklayamayan telefonlarda (eski iOS) erkek sesi hiç kullanılmaz: telefonun kendi sesi kullanılır.
// kuyruk öğesi: { t: okunacak metin, z: sıraya giriş anı, bit: okuma bitince çağrılır }; nesil: kesilen okumanın sesi sonradan çalınmasın
const PS_ADRES = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/+esm',
  PS_SESLER = ['tr_TR-fahrettin-medium', 'tr_TR-fettah-medium', 'tr_TR-dfki-medium'],
  PS_S = 2; // it_psHazir değeri: ses bu sürümün denemesinden geçti
const PS = {
  hazir: false,
  yuk: false,
  hata: false,
  tts: null,
  ses: PS_SESLER[0],
  kuyruk: [],
  caliyor: false,
  oge: null,
  nesil: 0,
  isci: null,
  isciN: 0,
  bek: {},
  no: 0,
  mod: 'isci',
  yukP: null,
  hataN: 0,
  kapT: 0,
  ok: 0
};
// Eski "ses tonu" ayarı bir kez sıfırlanır: sesler doğal tonuyla başlar (v223'teki geçişle aynı anahtar)
try {
  if (!localStorage.getItem('it_sesOto222')) {
    localStorage.removeItem('it_sesTon');
    localStorage.setItem('it_sesOto222', '1');
  }
} catch (_) {}

// Doğal ses için tek ses öğesi (iPhone'da satır içi çalsın)
function psEl() {
  if (!PS.oge) {
    PS.oge = new Audio();
    PS.oge.setAttribute('playsinline', '');
  }
  return PS.oge;
}
// iPhone: ilk dokunuşta ses öğesinin kilidi açılır; sonraki okumalar dokunuş beklemeden çalabilir
document.addEventListener(
  'touchend',
  () => {
    try {
      const a = psEl();
      a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
      a.play().catch(() => {});
    } catch (_) {}
  },
  { passive: true, once: true }
);
// Bu telefonda erkek sesi kullanılabilir mi: ses dosyası kalıcı saklanabilmeli; üç kez üst üste hazırlanamadıysa 7 gün denenmez
function psOlur() {
  try {
    return (
      !store.get('it_psKapali') &&
      typeof WebAssembly === 'object' &&
      !!(navigator.storage && navigator.storage.getDirectory) &&
      typeof FileSystemFileHandle !== 'undefined' &&
      'createWritable' in FileSystemFileHandle.prototype &&
      !(Date.now() < (store.get('it_psAra') || 0))
    );
  } catch (_) {
    return false;
  }
}
// Ses dosyası (model ve ayar dosyası) telefonda tam mı
async function psDosya(ad) {
  try {
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('piper'),
      f = await (await d.getFileHandle(ad + '.onnx')).getFile(),
      j = await (await d.getFileHandle(ad + '.onnx.json')).getFile();
    return f.size > 2e7 && j.size > 200;
  } catch (_) {
    return false;
  }
}
// Telefonda inmiş ilk ses ('' : hiçbiri)
async function psHangi() {
  for (const ad of PS_SESLER) if (await psDosya(ad)) return ad;
  return '';
}
// İşçi: kitaplığı kendi içinde yükler; "indir" ve "soyle" işlerini yapar
function psIsciAc() {
  if (PS.isci) return PS.isci;
  const kod =
    'import * as t from "' +
    PS_ADRES +
    '";self.onmessage=async e=>{const d=e.data;try{if(d.is==="indir"){await t.download(d.ses,p=>{try{self.postMessage({id:d.id,p:p&&p.total?p.loaded/p.total:0})}catch(_){}});self.postMessage({id:d.id,ok:1})}else{const w=await t.predict({text:d.metin,voiceId:d.ses});self.postMessage({id:d.id,ok:1,wav:w})}}catch(x){self.postMessage({id:d.id,ok:0,hata:String(x&&x.message||x)})}};';
  const w = new Worker(URL.createObjectURL(new Blob([kod], { type: 'text/javascript' })), { type: 'module' });
  w.onmessage = e => {
    const d = e.data || {},
      b = PS.bek[d.id];
    if (!b) return;
    if (d.ok == null) {
      if (d.p != null && b.ilerle) b.ilerle(d.p);
      return;
    }
    delete PS.bek[d.id];
    clearTimeout(b.zt);
    if (d.ok) b.coz(d);
    else b.red(new Error(d.hata || 'ses'));
  };
  w.onerror = e => {
    try {
      if (e.preventDefault) e.preventDefault();
    } catch (_) {}
    if (PS.isci === w) psIsciKapat(new Error('işçi açılamadı'));
  };
  PS.isci = w;
  PS.isciN = 0;
  return w;
}
// İşçiyi kapatır (belleği geri verir); bekleyen işler hatayla biter
function psIsciKapat(h) {
  clearTimeout(PS.kapT);
  const w = PS.isci,
    B = PS.bek;
  PS.isci = null;
  PS.bek = {};
  try {
    if (w) w.terminate();
  } catch (_) {}
  Object.keys(B).forEach(k => {
    clearTimeout(B[k].zt);
    try {
      B[k].red(h || new Error('kapandı'));
    } catch (_) {}
  });
}
// İşçiye iş verir; ms içinde bitmezse işçi kapatılır
function psIste(is, ek, ms, ilerle) {
  return new Promise((coz, red) => {
    let w;
    try {
      w = psIsciAc();
    } catch (e) {
      red(e);
      return;
    }
    const id = ++PS.no;
    PS.bek[id] = {
      coz,
      red,
      ilerle,
      zt: setTimeout(() => {
        if (PS.bek[id]) psIsciKapat(new Error('zaman aşımı'));
      }, ms)
    };
    try {
      w.postMessage(Object.assign({ id, is, ses: PS.ses }, ek || {}));
    } catch (e) {
      psIsciKapat(e);
    }
  });
}
// Metinden ses üretir: önce işçide; işçi bu telefonda çalışmıyorsa ana iş parçacığında
async function psUret(metin) {
  if (PS.mod === 'isci') {
    try {
      const d = await psIste('soyle', { metin }, PS.ok ? 30000 : 90000);
      PS.isciN++;
      PS.ok = 1;
      return d.wav;
    } catch (_) {
      psIsciKapat();
      PS.mod = 'ana';
    }
  }
  try {
    if (!PS.tts) PS.tts = await import(PS_ADRES);
    const w = await PS.tts.predict({ text: metin, voiceId: PS.ses });
    PS.ok = 1;
    return w;
  } catch (e) {
    PS.mod = 'isci';
    throw e;
  }
}
// Hazırlık: ses dosyası telefonda mı (yoksa sessizce bir kez iner: ekrandaki uyarıların önüne geçmesin), bu telefonda çalışıyor mu
// (ilk kurulumda bir kez denenir). Aynı anda tek hazırlık; sonuç: hazır mı
function psYukle() {
  if (PS.hazir) return Promise.resolve(true);
  if (PS.hata || store.get('it_sesAdi') || !psOlur()) return Promise.resolve(false);
  if (PS.yukP) return PS.yukP;
  PS.yuk = true;
  sesSecYenile();
  PS.yukP = (async () => {
    let ilk = false;
    try {
      const inmis = await psHangi();
      if (inmis) PS.ses = inmis;
      else {
        if (!navigator.onLine) throw new Error('çevrimdışı');
        ilk = true;
        try {
          await psIste('indir', {}, 15 * 60000);
        } catch (_) {
          psIsciKapat();
          PS.mod = 'ana';
          if (!PS.tts) PS.tts = await import(PS_ADRES);
          await PS.tts.download(PS.ses, () => {});
        }
        let ok = false; // kitaplık dosyayı arkadan yazar: yazılması beklenir
        for (let k = 0; k < 90 && !ok; k++) {
          ok = await psDosya(PS.ses);
          if (!ok) await new Promise(r => setTimeout(r, 1000));
        }
        if (PS.mod === 'isci') psIsciKapat();
        if (!ok) throw new Error('ses dosyası saklanamadı');
      }
      if (ilk || store.get('it_psHazir') !== PS_S) {
        await psUret('Hazır.');
        store.set('it_psHazir', PS_S);
      }
      PS.hazir = true;
      store.del('it_psYok');
    } catch (_) {
      PS.hata = true; // bu oturumda yeniden denenmez; telefonun sesi kullanılır
      try {
        if (navigator.onLine) {
          const y = (store.get('it_psYok') || 0) + 1;
          if (y >= 3) {
            store.set('it_psAra', Date.now() + 7 * 864e5);
            store.del('it_psYok');
          } else store.set('it_psYok', y);
        }
      } catch (__) {}
    }
    PS.yuk = false;
    PS.yukP = null;
    sesSecYenile();
    try {
      psBosalt();
    } catch (_) {}
    return PS.hazir;
  })();
  return PS.yukP;
}
// Sıradaki metni doğal sesle okur; okunamazsa telefonun sesine düşer (iki kez üst üste üretilemezse bu oturumda telefonun sesi)
async function psCal() {
  if (PS.caliyor) return;
  const o = PS.kuyruk.shift();
  if (!o) return;
  PS.caliyor = true;
  clearTimeout(PS.kapT);
  const nesil = PS.nesil;
  let bitti = false;
  const bit = () => {
    if (bitti) return;
    bitti = true;
    if (o.bit) o.bit();
  };
  try {
    const w = await psUret(o.t);
    PS.hataN = 0;
    if (nesil !== PS.nesil) bit();
    else {
      const a = psEl(),
        adres = URL.createObjectURL(w);
      let devir = false; // çalınamadı: telefonun sesi okuyor, bitişi o bildirir
      a.src = adres;
      a.playbackRate = sesHizi();
      await new Promise(r => {
        let b = 0;
        const son = () => {
          if (b) return;
          b = 1;
          clearTimeout(zt);
          a.onended = a.onerror = null;
          try {
            URL.revokeObjectURL(adres);
          } catch (_) {}
          r();
        };
        const zt = setTimeout(son, Math.max(30000, 8000 + o.t.length * 90));
        a.onended = son;
        a.onerror = son;
        const dus = () => {
          son();
          if (nesil === PS.nesil) {
            devir = true;
            tarayiciSoyle(o.t, bit);
          }
        };
        try {
          const pr = a.play();
          if (pr && pr.catch) pr.catch(dus);
        } catch (_) {
          dus();
        }
      });
      if (!devir) bit();
    }
  } catch (_) {
    if (nesil === PS.nesil) tarayiciSoyle(o.t, bit);
    else bit();
    if (++PS.hataN >= 2) {
      PS.hata = true;
      PS.hazir = false;
      PS.kuyruk.splice(0).forEach(x => tarayiciSoyle(x.t, x.bit));
    }
  }
  PS.caliyor = false;
  if (PS.kuyruk.length && PS.hazir) psCal();
  else if (PS.isci) {
    if (PS.isciN >= 3) psIsciKapat();
    else
      PS.kapT = setTimeout(() => {
        if (!PS.caliyor && !PS.yuk) psIsciKapat();
      }, 30000);
  }
}
// Hazır olmayı bekleyen okumalar: 3 sn içinde hazır olmadıysa (ya da hazırlık olmadıysa) telefonun sesiyle okunur
function psBosalt() {
  if (PS.hazir) {
    psCal();
    return;
  }
  const an = Date.now();
  while (PS.kuyruk.length && (PS.hata || !PS.yuk || an - PS.kuyruk[0].z >= 3000)) {
    const x = PS.kuyruk.shift();
    tarayiciSoyle(x.t, x.bit);
  }
}
// Sesli okuma için metni düzeltir: rütbe kısaltmaları, YKN/YBN, km/sa, BÜYÜK HARF soyadlar, emoji
function konusmaMetni(t) {
  t = String(t == null ? '' : t);
  // sözcük başı: önceki karakter yakalanır ve geri yazılır (geriye bakışlı ifadeyi iOS 16.4'ten eski iPhone okuyamaz: uygulama açılmaz)
  const B = '(^|[^\\p{L}\\p{N}])',
    R = [
      ['Uzm\\.\\s*Çvş\\.', 'Uzman Çavuş'],
      ['Tnk\\.\\s*', 'Tank '],
      // sınıf kısaltması yalnız ardından rütbe gelirse okunur ("P.Ütğm." → "Piyade Üsteğmen")
      ...[
        ['P', 'Piyade'],
        ['Top', 'Topçu'],
        ['Mu', 'Muhabere'],
        ['İs', 'İstihkam'],
        ['Ulş', 'Ulaştırma'],
        ['Ord', 'Ordonat'],
        ['Lv', 'Levazım'],
        ['Hrt', 'Harita'],
        ['Tbp', 'Tabip'],
        ['Mly', 'Maliye'],
        ['Hv\\.Svn', 'Hava Savunma']
      ].map(([k, v]) => [k + '\\.\\s*(?=(?:Asteğm|Tğm|Ütğm|Yzb|Bnb|Yb|Alb|Tuğg|Tümg|Korg|Org|Astsb|Uzm)\\.)', v + ' ']),
      ['Asteğm\\.', 'Asteğmen'],
      ['Ütğm\\.', 'Üsteğmen'],
      ['Tğm\\.', 'Teğmen'],
      ['Tuğg\\.', 'Tuğgeneral'],
      ['Tümg\\.', 'Tümgeneral'],
      ['Korg\\.', 'Korgeneral'],
      ['Org\\.', 'Orgeneral'],
      ['Yzb\\.', 'Yüzbaşı'],
      ['Bnb\\.', 'Binbaşı'],
      ['Yb\\.', 'Yarbay'],
      ['Alb\\.', 'Albay'],
      ['Çvş\\.', 'Çavuş'],
      ['Onb\\.', 'Onbaşı'],
      ['Astsb\\.\\s*', 'Astsubay '],
      ['K\\.\\s*K\\.\\s*', 'Kara Kuvvetleri '],
      ['Zh\\.\\s*', 'Zırhlı '],
      ['Tug\\.', 'Tugay'],
      ['K\\.lığı', 'Komutanlığı'],
      ['km\\s*\\/\\s*sa(?!\\p{L})', 'kilometre'],
      ['YKN(?!\\p{L})', 'Ye Ka Ne '],
      ['YBN(?!\\p{L})', 'Ye Be Ne '],
      ['YÇN(?!\\p{L})', 'Ye Çe Ne '],
      ['GPS(?!\\p{L})', 'Ce Pe Se'],
      ['AÜB(?!\\p{L})', 'A Ü Be']
    ];
  t = t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ');
  R.forEach(([r, v]) => {
    t = t.replace(new RegExp(B + r, 'giu'), '$1' + v);
  });
  t = t.replace(/(\d)\s*km(?!\p{L})/gu, '$1 kilometre').replace(/(\d)\s*m(?!\p{L})/gu, '$1 metre');
  t = t.replace(/(^|[^\p{L}])(\p{Lu}{3,})(?!\p{L})/gu, (m, a, w) => a + w.charAt(0) + w.slice(1).toLocaleLowerCase('tr-TR'));
  t = t
    .replace(/ +-(?=\d)| *- *(?=\d)/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return t;
}
// Sesli uyarı okur (uyarılar kapalıysa okumaz). anahtar + tekrarDk: aynı uyarı o süre içinde yinelenmez (varsayılan 30 dk)
function soyle(t, anahtar, tekrarDk) {
  if (!SES.acik) return;
  t = konusmaMetni(t);
  if (!t) return;
  if (anahtar) {
    const s = SES.son[anahtar];
    if (s && Date.now() - s < (tekrarDk || 30) * 60000) return;
    SES.son[anahtar] = Date.now();
  }
  sesSira(t);
}
// Metni okuma sırasına koyar: doğal ses hazırsa onunla; ses dosyası telefondaysa hazır olması en çok 3 sn beklenir (aynı sesle
// okunsun); değilse telefonun sesiyle okunur (doğal ses arka planda hazırlanır). Ses seçimi penceresinden telefon sesi seçildiyse o
function sesSira(t, bit) {
  if (!store.get('it_sesAdi') && !PS.hata && psOlur()) {
    if (PS.hazir) {
      if (PS.kuyruk.length > 3) {
        const x = PS.kuyruk.shift();
        if (x.bit) x.bit();
      }
      PS.kuyruk.push({ t, z: Date.now(), bit });
      psCal();
      return;
    }
    const telefonda = !!store.get('it_psHazir');
    psYukle();
    if (telefonda) {
      PS.kuyruk.push({ t, z: Date.now(), bit });
      setTimeout(psBosalt, 3100);
      return;
    }
  }
  tarayiciSoyle(t, bit);
}
// Telefonun kendi sesiyle okur: seçili ses, ses tonu (verilmediyse doğal ton) ve okuma hızı uygulanır; bit: okuma bitince
function tarayiciSoyle(t, bit) {
  if (!('speechSynthesis' in window)) {
    if (bit) bit();
    return;
  }
  try {
    const u = new SpeechSynthesisUtterance(t),
      v = erkekSes(),
      ton = sesTonu();
    u.lang = 'tr-TR';
    u.rate = sesHizi();
    if (v) u.voice = v;
    u.pitch = ton != null ? ton : 1; // doğal ton (eskiden kalınlaştırılıyordu)
    if (bit) u.onend = u.onerror = () => bit();
    speechSynthesis.speak(u);
  } catch (_) {
    if (bit) bit();
  }
}
// Asistan cevabı ve "Sesi dene" için: sırayı beklemeden hemen okur (sesli uyarılar kapalı olsa da); bit: okuma bitince
function sesOku(t, bit) {
  sesKes();
  const m = konusmaMetni(t);
  let son = false,
    kn = 0,
    z = 0;
  const bitir = () => {
    if (son) return;
    son = true;
    clearTimeout(z);
    if (bit) bit();
  };
  // bitiş olayı gelmeyen telefonlar için emniyet; süre dolduğunda okuma hâlâ sürüyorsa bitmesi beklenir (en çok 24 sn daha):
  // asistan, cevap bitmeden dinlemeye geçip kendi sesini duymasın
  const emniyet = () => {
    if (son) return;
    if (sesSuruyor() && ++kn < 80) z = setTimeout(emniyet, 300);
    else bitir();
  };
  z = setTimeout(emniyet, 4000 + m.length * 110);
  if (!m) return bitir();
  sesSira(m, bitir);
}
// Bir okuma sürüyor ya da sırada mı (asistan dinlemeye geçmeden önce bakar)
function sesSuruyor() {
  try {
    return PS.caliyor || PS.kuyruk.length > 0 || ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending));
  } catch (_) {
    return false;
  }
}
// Okunmakta olanı ve sıradakileri keser
function sesKes() {
  PS.nesil++;
  const L = PS.kuyruk.splice(0);
  try {
    const a = PS.oge;
    if (a) {
      a.pause();
      if (a.onended) a.onended();
    }
  } catch (_) {}
  try {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  } catch (_) {}
  L.forEach(o => o.bit && o.bit());
}
// Kayıtlı ses tonu (0,5–1,5); kayıt yoksa ya da geçersizse null (değer yalnız sayı olarak kullanılır)
function sesTonu() {
  const v = store.get('it_sesTon'),
    t = Number(v);
  return v != null && v !== '' && t >= 0.5 && t <= 1.5 ? t : null;
}
// Kayıtlı okuma hızı (0,7–1,3); yoksa 1
function sesHizi() {
  const t = Number(store.get('it_konusmaHiz'));
  return t >= 0.7 && t <= 1.3 ? t : 1;
}
// iPhone: kullanıcı dokunuşu sırasında boş bir okuma yaparak konuşma sesinin kilidini açar
function sesAc() {
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch (_) {}
}
// Her konumda çağrılır (çekirdek): sıradaki kontrol noktasına 5 km ve 1 km kala bir kez sesli uyarır
function sesKontrol() {
  if (watchId == null || yolMola()) return;
  const n = (() => {
    for (let k = 1; k < ORD.length; k++) if (!gecilen.has(k)) return k;
    return -1;
  })();
  if (n < 0) return;
  const m = WPD[n] - prog;
  if (m < 5200 && m > 4000) soyle(ad(n) + ' kontrol noktasına 5 kilometre kaldı', 'y5' + n, 120);
  else if (m < 1200 && m > 300) soyle(ad(n) + ' kontrol noktasına 1 kilometre kaldı', 'y1' + n, 120);
}
// Menüdeki ve Ses seçimi penceresindeki aç/kapa durumunu yazar
function sesDurumYaz() {
  menuDurum('bSes', SES.acik);
  menuDurum('bYonT', SES.acik ? null : 'Ses kapalı', 'uyari');
  const a = $('ssAcik');
  if (a && a.checked !== SES.acik) a.checked = SES.acik;
}
// Sesli uyarıları açar ya da kapatır (acik verilmezse tersine çevirir)
function sesAcKapat(acik) {
  SES.acik = acik == null ? !SES.acik : !!acik;
  store.set('it_ses', SES.acik ? 1 : 0);
  sesDurumYaz();
  if (SES.acik) {
    sesAc();
    soyle('Sesli uyarılar açık');
    toast('Sesli uyarılar açıldı');
  } else {
    sesKes();
    toast('Sesli uyarılar kapatıldı');
  }
}
$('bSes').addEventListener('click', () => sesAcKapat());
sesDurumYaz();
// Ses dosyası telefondaysa açılıştan az sonra hazırlanır: ilk okuma da aynı sesle olsun
setTimeout(() => {
  try {
    if (store.get('it_psHazir') && !store.get('it_sesAdi')) psYukle();
  } catch (_) {}
}, 7000);
