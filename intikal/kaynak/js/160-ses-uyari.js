// ===== Sesli uyarılar: aç/kapa, okuma sırası, doğal erkek sesi (Piper), telefonun sesi =====
const SES = { acik: store.get('it_ses') !== 0, son: {} };

// ===== Doğal erkek sesi (cihaz üzerinde, Piper TTS – internet yalnız ilk indirmede) =====
// kuyruk öğesi: { t: okunacak metin, bit: okuma bitince çağrılır }; nesil: kesilen okumanın sesi sonradan çalınmasın
const PS = { hazir: false, yuk: false, hata: false, tts: null, ses: null, kuyruk: [], caliyor: false, oge: null, nesil: 0 };
const PS_ADRES = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/+esm';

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
// Doğal erkek sesini ilk gerektiğinde arka planda yükler (açılışı yavaşlatmaz; çevrimdışıyken denemez)
async function psYukle() {
  if (PS.hazir || PS.yuk || PS.hata || store.get('it_psKapali') || navigator.onLine === false) return;
  PS.yuk = true;
  sesSecYenile();
  try {
    const t = await import(PS_ADRES);
    PS.tts = t;
    let V = {};
    try {
      V = await t.voices();
    } catch (_) {}
    const aday = ['tr_TR-fahrettin-medium', 'tr_TR-fettah-medium', 'tr_TR-dfki-medium'];
    PS.ses = aday.find(v => V[v] || (Array.isArray(V) && V.some(x => x.key === v))) || 'tr_TR-dfki-medium';
    const ilk = !store.get('it_psHazir');
    if (ilk) toast('Erkek sesi indiriliyor (bir kez, yaklaşık 60 MB)…');
    await t.download(PS.ses, () => {});
    PS.hazir = true;
    store.set('it_psHazir', 1);
    if (ilk) {
      toast('Erkek sesi hazır');
      soyle('Sesli yön tarifi hazır.');
    }
  } catch (_) {
    PS.hata = true; // bu oturumda yeniden denenmez; telefonun sesi kullanılır
  }
  PS.yuk = false;
  sesSecYenile();
}
// Sıradaki metni doğal sesle okur; okunamazsa telefonun sesine düşer
async function psCal() {
  if (PS.caliyor) return;
  const o = PS.kuyruk.shift();
  if (!o) return;
  PS.caliyor = true;
  const nesil = PS.nesil;
  try {
    const w = await PS.tts.predict({ text: o.t, voiceId: PS.ses });
    if (nesil === PS.nesil) {
      const a = psEl(),
        adres = URL.createObjectURL(w);
      a.src = adres;
      a.playbackRate = sesHizi();
      await new Promise(r => {
        a.onended = r;
        a.onerror = r;
        a.play().catch(r);
        setTimeout(r, 8000 + o.t.length * 90);
      });
      a.onended = a.onerror = null;
      URL.revokeObjectURL(adres);
    }
    if (o.bit) o.bit();
  } catch (_) {
    if (nesil === PS.nesil) tarayiciSoyle(o.t, o.bit);
    else if (o.bit) o.bit();
  }
  PS.caliyor = false;
  psCal();
}
// Sesli okuma için metni düzeltir: rütbe kısaltmaları, YKN/YBN, km/sa, BÜYÜK HARF soyadlar, emoji
function konusmaMetni(t) {
  t = String(t == null ? '' : t);
  const B = '(?<![\\p{L}\\p{N}])',
    R = [
      ['Uzm\\.\\s*Çvş\\.', 'Uzman Çavuş'],
      ['Tnk\\.\\s*', 'Tank '],
      ['Ütğm\\.', 'Üsteğmen'],
      ['Tğm\\.', 'Teğmen'],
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
    t = t.replace(new RegExp(B + r, 'giu'), v);
  });
  t = t.replace(/(\d)\s*km(?!\p{L})/gu, '$1 kilometre').replace(/(\d)\s*m(?!\p{L})/gu, '$1 metre');
  t = t.replace(/(?<!\p{L})(\p{Lu}{3,})(?!\p{L})/gu, w => w.charAt(0) + w.slice(1).toLocaleLowerCase('tr-TR'));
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
// Metni okuma sırasına koyar: doğal ses hazırsa onunla, değilse telefonun sesiyle (doğal ses arka planda yüklenir)
function sesSira(t, bit) {
  const elle = !!store.get('it_sesAdi'); /* Ses seçimi penceresinden telefon sesi seçildiyse o kullanılır */
  if (PS.hazir && !elle) {
    if (PS.kuyruk.length > 3) PS.kuyruk.shift();
    PS.kuyruk.push({ t, bit });
    psCal();
    return;
  }
  if (!elle && !PS.yuk && !PS.hata) setTimeout(psYukle, 1500);
  tarayiciSoyle(t, bit);
}
// Telefonun kendi sesiyle okur: seçili ses, ses tonu ve okuma hızı uygulanır; bit: okuma bitince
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
    u.pitch = ton != null ? ton : v ? 0.95 : 0.8;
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
  let son = false;
  const bitir = () => {
    if (son) return;
    son = true;
    clearTimeout(z);
    if (bit) bit();
  };
  const z = setTimeout(bitir, 4000 + m.length * 110); // bitiş olayı gelmeyen telefonlar için emniyet
  if (!m) return bitir();
  if (PS.hazir && !store.get('it_sesAdi')) {
    PS.kuyruk.push({ t: m, bit: bitir });
    psCal();
  } else tarayiciSoyle(m, bitir);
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
