// ===== Sesli uyarılar =====
const SES = { acik: store.get('it_ses') !== 0, son: {} };

// ===== Doğal erkek sesi (cihaz üzerinde, Piper TTS – internet yalnız ilk indirmede) =====
const PS = { hazir: false, yuk: false, hata: false, tts: null, ses: null, kuyruk: [], caliyor: false, ses_el: null };
function psEl() {
  if (!PS.ses_el) {
    PS.ses_el = new Audio();
    PS.ses_el.setAttribute('playsinline', '');
  }
  return PS.ses_el;
}
// iOS: ilk dokunuşta ses öğesinin kilidini aç
document.addEventListener(
  'touchend',
  function psKilit() {
    try {
      const a = psEl();
      a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
      a.play().catch(() => {});
    } catch (_) {}
    document.removeEventListener('touchend', psKilit);
  },
  { passive: true }
);
async function psYukle() {
  if (PS.hazir || PS.yuk || store.get('it_psKapali')) return;
  PS.yuk = true;
  try {
    const t = await import('https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/+esm');
    PS.tts = t;
    let V = {};
    try {
      V = await t.voices();
    } catch (_) {}
    const aday = ['tr_TR-fahrettin-medium', 'tr_TR-fettah-medium', 'tr_TR-dfki-medium'];
    PS.ses = aday.find(v => V[v] || (Array.isArray(V) && V.some(x => x.key === v))) || 'tr_TR-dfki-medium';
    let ilk = !store.get('it_psHazir');
    if (ilk) toast('Erkek sesi indiriliyor (bir kez, ~60 MB)…');
    await t.download(PS.ses, () => {});
    {
      PS.hazir = true;
      store.set('it_psHazir', 1);
      if (ilk) {
        toast('✅ Erkek sesi hazır');
        soyle('Sesli yön tarifi hazır.');
      }
    }
  } catch (e) {
    PS.hata = true;
    console.log('ps', e);
  }
  PS.yuk = false;
}
async function psCal() {
  if (PS.caliyor) return;
  const t = PS.kuyruk.shift();
  if (!t) return;
  PS.caliyor = true;
  try {
    const w = await PS.tts.predict({ text: t, voiceId: PS.ses });
    const a = psEl();
    a.src = URL.createObjectURL(w);
    a.playbackRate = 1;
    await new Promise(r => {
      a.onended = r;
      a.onerror = r;
      a.play().catch(r);
      setTimeout(r, 20000);
    });
  } catch (e) {
    try {
      tarayiciSoyle(t);
    } catch (_) {}
  }
  PS.caliyor = false;
  psCal();
}
// sesli okuma için metni düzelt: rütbe kısaltmaları, YKN/YBN, km/sa, BÜYÜK HARF soyadlar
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
// ses modeli açılışta değil, ilk sesli uyarıda arka planda yüklenir (açılışı yavaşlatmasın)
function soyle(t, anahtar, tekrarDk) {
  if (!SES.acik) return;
  t = konusmaMetni(t);
  if (!t) return;
  if (anahtar) {
    const s = SES.son[anahtar];
    if (s && Date.now() - s < (tekrarDk || 30) * 60000) return;
    SES.son[anahtar] = Date.now();
  }
  const elle = !!store.get('it_sesAdi'); /* kullanıcı Ses seçimi ekranından telefon sesi seçtiyse o kullanılır */
  if (PS.hazir && !elle) {
    if (PS.kuyruk.length > 3) PS.kuyruk.shift();
    PS.kuyruk.push(t);
    psCal();
    return;
  }
  if (!elle && !PS.yuk && !PS.hata) setTimeout(psYukle, 1500);
  tarayiciSoyle(t);
}
function tarayiciSoyle(t) {
  if (!('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'tr-TR';
    u.rate = 1;
    const ek = typeof erkekSes === 'function' ? erkekSes() : null;
    const v = ek;
    if (v) u.voice = v;
    {
      const pt = store.get('it_sesTon');
      u.pitch = pt != null ? pt : ek ? 0.95 : 0.8;
    }
    speechSynthesis.speak(u);
  } catch (e) {}
}
function sesAc() {
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch (e) {}
}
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
function sesDugme() {
  $('bSes').lastChild.textContent = 'Sesli uyarı: ' + (SES.acik ? 'Açık' : 'Kapalı');
}
$('bSes').onclick = () => {
  SES.acik = !SES.acik;
  store.set('it_ses', SES.acik ? 1 : 0);
  sesDugme();
  if (SES.acik) {
    sesAc();
    soyle('Sesli uyarılar açık');
  } else {
    sesSustur();
    toast('Sesli uyarılar kapatıldı');
  }
};
// sesi kapatınca kuyrukta ve çalmakta olan okumaları da durdur
function sesSustur() {
  try {
    PS.kuyruk.length = 0;
    const a = PS.ses_el;
    if (a) {
      a.pause();
      if (a.onended) a.onended();
    }
  } catch (_) {}
  try {
    speechSynthesis.cancel();
  } catch (_) {}
}
sesDugme();
