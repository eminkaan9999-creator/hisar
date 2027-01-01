// ===== Sesli uyarılar: aç/kapa, okuma sırası, hangi sesin okuyacağı =====
// Okuyan ses (it_sesTur): 'kadin' | 'erkek' → uygulamanın kendi doğal sesi, telefonun içinde üretilir (162 depo ve indirme, 163 motor,
// 164 çalıcı); 'telefon' → telefonun kendi Türkçe sesi. Uygulamanın sesi henüz inmediyse, bu telefonda çalışmıyorsa ya da o an
// yetişmiyorsa aynı sözü telefonun sesi okur: uyarı hiçbir zaman sessiz kalmaz.
// Ses modeli: Pocket TTS Türkçe (WiteTech / Kyutai), CC-BY-4.0.
const SES = { acik: store.get('it_ses') !== 0, son: {}, kuyruk: [], suren: null, dongu: 0, artik: null, hazirlik: '', gec: 0, satir: null };
const SES_SINIR = 4500; // uygulamanın sesi en geç bu sürede başlar (ms); başlamazsa telefonun sesi okur

// Tek seferlik göç (v156): o sürümden önce kendiliğinden yazılan ses adı kullanıcı seçimi sayılmaz
if (!store.get('it_sesOto156')) {
  store.del('it_sesAdi');
  store.set('it_sesOto156', 1);
}
// Seçili ses. Seçmeyende kadın sesi: ölçümde serbest cümlelerde erkek sesten belirgin biçimde anlaşılır (harf hatası %1'e karşı %8),
// iPhone'un yedekte okuyan kendi Türkçe sesi de kadındır. Eskiden telefon seslerinden birini seçmiş olan (it_sesAdi) kullanıcıda
// telefonun sesi ve o seçim korunur
function sesTuru() {
  const t = store.get('it_sesTur');
  return t === 'erkek' || t === 'kadin' || t === 'telefon' ? t : store.get('it_sesAdi') ? 'telefon' : 'kadin';
}
// Kayıtlı konuşma hızı (0,7–1,3); yoksa 1
function sesHizi() {
  const t = Number(store.get('it_konusmaHiz'));
  return t >= 0.7 && t <= 1.3 ? t : 1;
}

// Sesli uyarı okur (uyarılar kapalıysa okumaz). anahtar + tekrarDk: aynı uyarı o süre içinde yinelenmez (varsayılan 30 dk)
function soyle(t, anahtar, tekrarDk) {
  if (!SES.acik || ORN.hizli) return; // örnek sürüş ilerletilirken (398) söz yığılmaz
  const ham = t;
  t = konusmaMetni(t);
  if (!t) return;
  if (anahtar) {
    const s = SES.son[anahtar];
    if (s && Date.now() - s < (tekrarDk || 30) * 60000) return;
    SES.son[anahtar] = Date.now();
  }
  SES.dedi = ham; // "tekrar söyle" (774)
  sesSira(t, null, { ozel: /^msj/.test(anahtar || '') }); /* gelen mesajın sesi telefonda saklanmaz */
}
// Metni okuma sırasına koyar; bit: okuma bitince (kesilirse de) bir kez çağrılır.
// op: { tur: bu söz için ses, sabir: uygulamanın sesi en çok kaç ms beklenir, ozel: ses saklanmaz }
function sesSira(t, bit, op) {
  if (SES.kuyruk.length > 3) sesBitir(SES.kuyruk.shift()); /* yığılan uyarılarda en eskisi düşer */
  SES.kuyruk.push({ t, bit, ...op });
  sesYurut();
}
// Sözün bittiğini bir kez bildirir
function sesBitir(o) {
  const f = o.bit;
  o.bit = null;
  if (f) f();
}
// Sıradakileri birer birer okur. dongu: sesKes araya girince (ya da bitiş işlevi yeni söz başlatınca) eski döngü çekilir
async function sesYurut() {
  if (SES.suren) return;
  const no = ++SES.dongu;
  let o;
  while (no === SES.dongu && (o = SES.kuyruk.shift())) {
    SES.suren = o;
    try {
      const tur = o.tur || sesTuru();
      if (tur === 'telefon' || !sesOlur()) await telefonOku(o, o.t);
      else await sesUygulama(o, tur);
    } catch (_) {}
    if (no !== SES.dongu) return;
    SES.suren = null;
    sesBitir(o);
  }
}
/* Sözü birimlere böler: [{ m: motora verilen metin, harf, es: ardından boşluk (sn), ayri }]. Birim ayrı üretilir ve ayrı saklanır:
   yinelenen cümle bir kez üretilir. "Üç yüz metre sonra | sağa dönün | ardından sola dönün" ek yerlerinden de bölünür: parçaları paketle
   hazır gelir (162), her bileşimi beklemeden söylenir. Birim küçük harfle ve virgülle başlatılır: model ilk sözcüğü yoksa yutabiliyor.
   Kısa söz ardındakiyle tek solukta daha anlaşılır okunur: "Dikkat" + cümle ve manevra + yol adı tek birimdir; ayri: ayrılmış hâli
   (birim saklı değilse kullanılır, sozBirim). */
function sozBol(t) {
  const L = [],
    ekle = (m, es, ayri) => L.push({ m, es, ayri }),
    ek = /^(.*? (?:kilo)?metre sonra|dikkat, (?:radar ileride|ileride .+? (?:başlıyor|var))|koridordaki ortalama hızınız [^,]+),? (.+)$/i,
    manevra = /^(.{0,30}?(?:dönün|devam edin|dönüşü yapın|çıkın|girin|katılın|kalın)), (?!ardından )(.+)$/i,
    ardi = /^(.+?), (ardından .+)$/i;
  for (let c of t.match(/[^.!?:]+[.!?:]*/g) || []) {
    c = c.trim();
    if (!/\p{L}/u.test(c)) continue;
    for (let e; (e = ek.exec(c)); c = e[2]) ekle(e[1] + (/sonra$/i.test(e[1]) ? ',' : '.'), /sonra$/i.test(e[1]) ? 0.1 : 0.18);
    const a = ardi.exec(c);
    if (a) {
      ekle(a[1] + '.', 0.12);
      c = a[2];
    }
    // çok uzun cümle virgülden, yoksa sözcük arasından bölünür (motorun sınırı)
    while (c.length > 130) {
      let i = c.lastIndexOf(', ', 120);
      if (i < 40) i = c.lastIndexOf(' ', 120);
      if (i < 1) break;
      ekle(c.slice(0, i).replace(/,$/, '') + ',', 0.12);
      c = c.slice(i + 1).trim();
    }
    if (!/[.!?:]$/.test(c)) c += '.';
    const es = /:$/.test(c) ? 0.22 : /[!?]$/.test(c) ? 0.36 : 0.32,
      m = manevra.exec(c),
      d = L[L.length - 1];
    if (d && /^dikkat( dikkat)?\.$/i.test(d.m) && c.length < 100) {
      L.pop();
      ekle(d.m.replace('.', ', ') + c.charAt(0).toLocaleLowerCase('tr-TR') + c.slice(1), es, [d, { m: c, es }]);
    } else
      ekle(
        c,
        es,
        m && [
          { m: m[1] + '.', es: 0.18 },
          { m: m[2], es }
        ]
      );
  }
  const birim = x => ({ m: ', ' + x.m.charAt(0).toLocaleLowerCase('tr-TR') + x.m.slice(1), harf: x.m.length, es: x.es });
  return L.map((x, i) => {
    const son = i === L.length - 1 ? { es: 0 } : {};
    return { ...birim(x), ...son, ...(x.ayri && { ayri: [birim(x.ayri[0]), { ...birim(x.ayri[1]), ...son }] }) };
  });
}
// Sözün okunacak birimleri. "Dikkat" + cümle ve manevra + yol adı saklıysa tek parça; değilse ayrı: ilk parça hazırdır, hemen söylenir,
// gerisi o arada üretilir
async function sozBirim(t, tur) {
  const L = [];
  for (const b of sozBol(t)) L.push(...(b.ayri && !(await sozAl(await sozAnahtar(b.m, tur))) ? b.ayri : [b]));
  return L;
}
// Sözü uygulamanın sesiyle okur: saklanan birimler depodan, eksikler motordan gelir ve akarken çalınır
async function sesUygulama(o, tur) {
  const kesildi = () => SES.suren !== o,
    bas = Date.now(),
    B = await sozBirim(o.t, tur);
  if (!B.length || kesildi()) return;
  const A = await Promise.all(B.map(b => sozAnahtar(b.m, tur))),
    H = await Promise.all(A.map(sozAl)),
    eksik = B.map((_, i) => i).filter(i => !H[i]);
  if (kesildi()) return;
  if (eksik.length) {
    const var_ = await sesPaketBak();
    if (kesildi()) return;
    // motor telefonda değil, açılamıyor ya da sözü yetiştiremiyor (yavaş telefon): beklenmeden telefonun sesi okur; yavaş telefonda
    // söz yine de üretilip saklanır, bir dahakine hazır olur
    if (!var_ || SMOT.hata > 1 || (SES.gec > 1 && !o.sabir)) {
      if (!var_) sesIndirBak();
      else if (SMOT.hata < 2 && !o.ozel) sesHazirla(o.t, true).catch(() => {});
      return telefonOku(o, o.t);
    }
  }
  const ac = await sesBaglamCalistir();
  if (kesildi()) {
    if (!SES.suren) sesBaglamUyut(0); /* yeni bir söz aynı bağlamı kullanıyor olabilir */
    return;
  }
  if (!ac) return telefonOku(o, o.t);
  const C = sesCaliciAc(ac, B, sesHizi(), SES_AYAR[tur].kazanc),
    T = {}; /* birimin toplanan sesi (saklanacak) */
  let U = null;
  const acikti = SMOT.acik;
  o.kes = () => {
    C.durdur('kesildi');
    if (U) U.kes();
  };
  H.forEach((p, i) => {
    if (!p) return;
    C.ekle(i, p);
    C.bitti(i);
  });
  if (eksik.length) {
    if (SES.artik) SES.artik.kes(); /* geç kaldığı için arkada tamamlanan eski söz yeni sözü bekletmesin */
    U = SES.artik = sesUret(
      eksik.map(i => B[i].m),
      tur,
      {
        parca(b, pcm) {
          (T[b] = T[b] || []).push(pcm);
          C.ekle(eksik[b], pcm, true);
        },
        bitti(b, tam) {
          C.bitti(eksik[b]);
          if (tam && T[b] && !o.ozel) sozKoy(A[eksik[b]], sesBirlestir(T[b]));
          T[b] = null;
        }
      }
    );
    U.son
      .then(() => store.set('it_sesRtf', Math.round(SCAL.rtf * 100) / 100))
      .catch(() => {})
      .then(C.kapat); /* gelmeyen birim kalmadı: üretilemeyen varsa oradan telefonun sesi sürer */
  }
  const z = setTimeout(() => !C.basladi() && C.durdur('gec'), bas + (o.sabir || SES_SINIR) - Date.now());
  const r = await C.son;
  clearTimeout(z);
  if (kesildi()) return;
  o.kes = null;
  if (r.neden === 'bitti') {
    if (U) SES.gec = 0;
    return sesBaglamUyut(500);
  }
  if (r.neden === 'gec' && acikti) SES.gec++;
  sesBaglamUyut(0);
  if (r.neden === 'baglam') SCAL.bozuk = true;
  // telefonun sesi: hiç başlamadıysa sözün tamamını, yarıda kaldıysa kalan birimleri okur
  const kalan = r.neden === 'baglam' ? 0 : r.b;
  return telefonOku(
    o,
    kalan
      ? B.slice(kalan)
          .map(b => b.m.slice(2))
          .join(' ')
      : o.t
  );
}
// Birazdan söylenecek sözü önceden üretip saklar: zamanı gelince hemen başlar (motor telefonda değilse bir şey yapmaz).
// duz: metin konusmaMetni'nden geçmiş
async function sesHazirla(t, duz) {
  const tur = sesTuru();
  if (!SES.acik || tur === 'telefon' || document.hidden || SMOT.hata > 1 || !sesOlur() || !(await sesPaketBak())) return;
  const B = sozBol(duz ? t : konusmaMetni(t)),
    A = await Promise.all(B.map(b => sozAnahtar(b.m, tur))),
    H = await Promise.all(A.map(sozAl)),
    E = B.map((_, i) => i).filter(i => !H[i]),
    T = {};
  if (!E.length) return;
  sesUret(
    E.map(i => B[i].m),
    tur,
    {
      hazirlik: true,
      parca: (b, pcm) => (T[b] = T[b] || []).push(pcm),
      bastan: b => (T[b] = null),
      bitti(b, tam) {
        if (tam && T[b]) sozKoy(A[E[b]], sesBirlestir(T[b]));
        T[b] = null;
      }
    }
  ).son.catch(() => {});
}

// ---- telefonun kendi sesi ----
// Telefonda yüklü Türkçe seslerden okuyacak olan. tur 'telefon': kullanıcının eskiden seçtiği (it_sesAdi), yoksa telefonun kendi
// varsayılanı (null); 'erkek' | 'kadin' (uygulamanın sesi yokken yedek): o cinsiyetteki, yoksa varsayılan
function telefonSesi(tur) {
  let V;
  try {
    V = speechSynthesis.getVoices().filter(x => /^tr/i.test(x.lang) && x.localService !== false);
  } catch (_) {
    return null;
  }
  const ad = store.get('it_sesAdi'),
    erkek = x => /cem|erkek|\bmale|kerem|ahmet|mehmet|tolga|emre|onur/i.test(x.name + ' ' + (x.voiceURI || '')),
    kadin = x => /yelda|kad[ıi]n|female|emel|filiz|seda|zeynep|aylin/i.test(x.name + ' ' + (x.voiceURI || ''));
  if (tur === 'telefon') return (ad && V.find(x => x.name === ad)) || null;
  return V.find(tur === 'kadin' ? kadin : x => erkek(x) && !kadin(x)) || null;
}
// Telefonun sesiyle okur; okuma bitince (ya da bitiş olayı gelmezse süre dolunca) sonuçlanır
function telefonOku(o, t) {
  return new Promise(coz => {
    let z = 0,
      kn = 0,
      son = false;
    const bit = () => {
      if (son) return;
      son = true;
      clearTimeout(z);
      o.kes = null;
      coz();
    };
    // bitiş olayı gelmeyen telefonlar için: süre dolduğunda okuma sürüyorsa en çok 24 sn daha beklenir
    const emniyet = () => {
      let surer = false;
      try {
        surer = speechSynthesis.speaking || speechSynthesis.pending;
      } catch (_) {}
      if (surer && ++kn < 80) z = setTimeout(emniyet, 300);
      else bit();
    };
    z = setTimeout(emniyet, 4000 + t.length * 110);
    o.kes = bit;
    tarayiciSoyle(t, bit, o.tur);
  });
}
// Telefonun kendi sesiyle hemen okur: seçili ses ve konuşma hızı uygulanır; bit: okuma bitince
function tarayiciSoyle(t, bit, tur) {
  if (!('speechSynthesis' in window)) {
    if (bit) bit();
    return;
  }
  try {
    const u = new SpeechSynthesisUtterance(t),
      v = telefonSesi(tur || sesTuru());
    u.lang = 'tr-TR';
    u.rate = sesHizi();
    if (v) u.voice = v;
    if (bit) u.onend = u.onerror = () => bit();
    speechSynthesis.speak(u);
  } catch (_) {
    if (bit) bit();
  }
}

// Asistan cevabı ve ses penceresinin "dinle"si için: sırayı beklemeden hemen okur (sesli uyarılar kapalı olsa da); bit: okuma bitince
function sesOku(t, bit, op) {
  sesKes();
  const m = konusmaMetni(t);
  if (m) sesSira(m, bit, { sabir: 7000, ...op });
  else if (bit) bit();
}
// Bir okuma sürüyor ya da sırada mı (asistan dinlemeye geçmeden önce bakar)
function sesSuruyor() {
  try {
    return !!SES.suren || SES.kuyruk.length > 0 || ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending));
  } catch (_) {
    return false;
  }
}
// Okunmakta olanı ve sıradakileri keser; ses donanımı hemen bırakılır (ardından mikrofon açılabilir)
function sesKes() {
  SES.dongu++;
  const o = SES.suren,
    L = SES.kuyruk.splice(0);
  SES.suren = null;
  if (o && o.kes) o.kes();
  try {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  } catch (_) {}
  sesBaglamUyut(0);
  if (o) sesBitir(o);
  L.forEach(sesBitir);
}
// iPhone: kullanıcı dokunuşu sırasında konuşma sesinin kilidini açar; birazdan konuşulacağı için motor da hazırlanır
function sesAc() {
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch (_) {}
  sesKilidiAc();
  sesMotorIsit();
}
// Yeni intikalde ve yön değişince nokta sözleri yeniden söylenir. Tekrar anahtarları 2-10 saat geçerlidir: aynı gün dönüşte hiçbir nokta
// okunmuyordu (v259)
function sesNoktaSil() {
  for (const a in SES.son) if (/^(y5|y1|gec)\d/.test(a)) delete SES.son[a];
  SES.hazirlik = '';
  CS.yakinK = -1; // "… noktasına 2 km kaldı" da (100)
}
// Her konumda çağrılır (çekirdek): sıradaki kontrol noktasına 5 km ve 1 km kala bir kez sesli uyarır. Uyarının sesi 2 km önceden
// hazırlanır (yaklaşırken "geçildi" sözü de). Dönüşün sözü (512) önce gelir: bu, dönüşten ya da o sözden sonra söylenir; geç kaldıysa söylenmez
// (v261'de 440 m kala "Varışa bir kilometre kaldı" deniyordu)
function sesKontrol() {
  if (watchId == null || yolMola() || ygYakin() || Date.now() - YG.sozT < 6000) return;
  const n = (() => {
    for (let k = 1; k < ORD.length; k++) if (!gecilen.has(k)) return k;
    return -1;
  })();
  if (n < 0) return;
  const m = WPD[n] - prog,
    soz = km => (n === last() ? 'Varışa ' : ad(n) + ' kontrol noktasına ') + km + ' kilometre kaldı';
  if (m < 5200 && m > 4000) soyle(soz(m > 4500 ? 5 : 4), 'y5' + n, 120);
  else if (m < 1200 && m > 750) soyle(soz(1), 'y1' + n, 120);
  else if ((m < 7200 && m > 5200) || (m < 3200 && m > 1200)) {
    const km = m > 5200 ? 5 : 1;
    if (SES.hazirlik !== km + '|' + n) {
      SES.hazirlik = km + '|' + n;
      sesHazirla(soz(km))
        .then(() => km === 1 && sesHazirla(ad(n) + ' kontrol noktası geçildi'))
        .catch(() => {});
    }
  }
}
// Menüdeki ve Ses seçimi penceresindeki aç/kapa durumunu yazar
function sesDurumYaz() {
  menuDurum('bSes', SES.acik);
  menuDurum('bYonT', SES.acik ? null : 'Ses kapalı', 'uyari');
  if (SES.satir) SES.satir(); /* menüdeki Ses satırı (660) */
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
    sesIndirBak();
  } else {
    sesKes();
    toast('Sesli uyarılar kapatıldı');
  }
}
$('bSes').addEventListener('click', () => sesAcKapat());
sesDurumYaz();
/* Uygulamanın sesi açılışı yavaşlatmasın: 25 sn sonra, telefon boştayken bakılır; eksik parçalar sessizce iner. Öne gelince ve
   bağlantı dönünce kaldığı yerden sürer. */
setTimeout(async () => {
  await otoBos();
  sesEskiSil();
  sesIndirBak();
}, 25000);
addEventListener('online', () => setTimeout(sesIndirBak, 5000, SPK.neden === 'ag'));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(() => sesIndirBak(), 8000);
});
