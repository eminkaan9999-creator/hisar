// ===== Mesajlaşma · sesli mesaj (kayıt, dalga biçimi, oynatma, hız, sarma) ve arama yardımcıları =====

// Aramada büyük/küçük harf ve aksan farkını kaldırır: "ŞİMDİ" ~ "simdi"
const katla = t =>
  String(t || '')
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
// Metni kaçırır; q (katlanmış arama) geçen yerleri <mark> ile işaretler
function vurgula(t, q) {
  t = String(t == null ? '' : t);
  q = q == null ? MS.araQ : q;
  if (!q) return esc(t);
  const k = katla(t);
  // katlama uzunluğu değiştirdiyse (nadir) işaretlemeden düz metin
  if (k.length !== t.length) return esc(t);
  let out = '',
    i = 0,
    j;
  while ((j = k.indexOf(q, i)) >= 0) {
    out += esc(t.slice(i, j)) + '<mark>' + esc(t.slice(j, j + q.length)) + '</mark>';
    i = j + q.length;
  }
  return out + esc(t.slice(i));
}
// Saniyeyi "d:ss" biçiminde yazar (yalnız rakam üretir)
const sesSure = sn => {
  sn = Math.max(0, Math.round(+sn || 0));
  return Math.floor(sn / 60) + ':' + String(sn % 60).padStart(2, '0');
};
// Oynatma hızı (it_sesHiz: 1 / 1,5 / 2)
const sesHiz = () => {
  const h = +store.get('it_sesHiz');
  return h === 1.5 || h === 2 ? h : 1;
};
const sesHizYazi = () => String(sesHiz()).replace('.', ',') + 'x';
// Sesli mesajın dalga çubukları: kimlikten türetilen sabit desen; yükseklik msj-d1…msj-d8 sınıfıyla (satır içi stil yok)
function sesDalgaHTML(id, n) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let o = '';
  for (let i = 0; i < (n || 32); i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    o += '<i class="msj-d' + (1 + ((h >>> 8) % 8)) + '"></i>';
  }
  return o;
}
// Sesli mesaj balonunun içi (balonun kendisi 615'te kurulur; data-ses ve data-sn balonun üstündedir)
function sesBalon(m) {
  return (
    '<button type="button" class="dugme-ik dolgu" data-ses-oynat aria-label="Sesli mesajı oynat">' +
    ik('oynat', 'dolgulu') +
    '</button><span class="dalga" data-ses-dalga aria-hidden="true">' +
    sesDalgaHTML(m.id) +
    '</span><span class="sayi" data-ses-sure>' +
    sesSure(m.sn) +
    '</span><button type="button" class="msj-hiz" data-ses-hiz aria-label="Oynatma hızı">' +
    sesHizYazi() +
    '</button>'
  );
}

// ---- oynatma: aynı anda tek ses; ilerleme timeupdate olayıyla (zamanlayıcı yok) ----
const SMC = { a: null, b: null, sar: null };
// Balonun oynat düğmesini ve ilerlemesini çizer
function sesBalonDurum(b, calar) {
  if (!b) return;
  const d = b.querySelector('[data-ses-oynat]');
  if (d && d.dataset.durum !== (calar ? '1' : '')) {
    d.dataset.durum = calar ? '1' : '';
    d.innerHTML = ik(calar ? 'duraklat' : 'oynat', 'dolgulu');
    d.setAttribute('aria-label', calar ? 'Duraklat' : 'Sesli mesajı oynat');
  }
}
// Çalınan kısmı dalgada işaretler, süreyi yazar
function sesIlerleme(b, a) {
  if (!b || !a) return;
  const tum = +b.dataset.sn || 0,
    d = a.duration && isFinite(a.duration) ? a.duration : tum || 1,
    p = Math.min(1, a.currentTime / d),
    I = b.querySelectorAll('[data-ses-dalga] > i');
  I.forEach((x, i) => sinifYaz(x, 'on', i / I.length < p));
  yaz(b.querySelector('[data-ses-sure]'), sesSure(a.currentTime));
}
// Akış yeniden çizildiyse çalan sesin balonunu yenisiyle değiştirir
function sesBalonBagla(kok) {
  if (!SMC.b || SMC.b.isConnected || !kok) return;
  const y = kok.querySelector('.balon[data-id="' + CSS.escape(SMC.b.dataset.id || '') + '"]');
  if (!y) return;
  SMC.b = y;
  sesBalonDurum(y, !!(SMC.a && !SMC.a.paused));
  if (SMC.a) sesIlerleme(y, SMC.a);
}
// Çalan sesi durdurur ve balonu başa döndürür
function sesDurdur() {
  const a = SMC.a,
    b = SMC.b;
  SMC.a = SMC.b = SMC.sar = null;
  if (a)
    try {
      a.pause();
    } catch (_) {}
  if (b) {
    sesBalonDurum(b, false);
    b.querySelectorAll('[data-ses-dalga] > i.on').forEach(x => x.classList.remove('on'));
    yaz(b.querySelector('[data-ses-sure]'), sesSure(b.dataset.sn));
  }
}
// Balondaki sesli mesajı oynatır / duraklatır (f verilirse o orandan başlatır)
async function sesOynat(b, f) {
  if (!b) return;
  if (SMC.b === b && SMC.a) {
    if (f != null) sesAtla(f);
    else if (SMC.a.paused) SMC.a.play().catch(() => toast('Ses çalınamadı'));
    else SMC.a.pause();
    return;
  }
  sesDurdur();
  b.classList.add('msj-yukleniyor');
  const src = veriURL(await fotoAl(b.dataset.ses), 'audio');
  b.classList.remove('msj-yukleniyor');
  if (!src) {
    toast('Sesli mesaj açılamadı');
    return;
  }
  // indirme sürerken akış yeniden çizildiyse aynı mesajın yeni balonu çalar; balon artık yoksa (konuşma kapandı) çalınmaz
  if (!b.isConnected) b = document.querySelector('#msjAkis .balon[data-id="' + CSS.escape(b.dataset.id || '') + '"]');
  if (!b) return;
  const a = new Audio(src);
  SMC.a = a;
  SMC.b = b;
  SMC.sar = f != null ? f : null;
  a.playbackRate = sesHiz();
  a.addEventListener('loadedmetadata', () => {
    if (SMC.a === a && SMC.sar != null) sesAtla(SMC.sar);
  });
  // balon yeniden çizilirse SMC.b yenisini gösterir (615); olaylar her zaman güncel balona yazar
  a.addEventListener('timeupdate', () => SMC.a === a && sesIlerleme(SMC.b, a));
  a.addEventListener('play', () => {
    a.playbackRate = sesHiz();
    if (SMC.a === a) sesBalonDurum(SMC.b, true);
  });
  a.addEventListener('pause', () => SMC.a === a && sesBalonDurum(SMC.b, false));
  a.addEventListener('ended', () => SMC.a === a && sesDurdur());
  try {
    await a.play();
  } catch (_) {
    if (SMC.a === a) {
      sesDurdur();
      toast('Ses çalınamadı');
    }
  }
}
// Çalan sesi verilen orana sarar (süre henüz bilinmiyorsa yüklenince)
function sesAtla(f) {
  const a = SMC.a;
  if (!a) return;
  const du = a.duration && isFinite(a.duration) ? a.duration : +(SMC.b && SMC.b.dataset.sn) || 0;
  if (!du || a.readyState < 1) {
    SMC.sar = f;
    return;
  }
  SMC.sar = null;
  a.currentTime = f * du;
  if (a.paused) a.play().catch(() => {});
}
// Oynatma hızını 1x → 1,5x → 2x arasında değiştirir
function sesHizDegis() {
  const y = sesHiz() === 1 ? 1.5 : sesHiz() === 1.5 ? 2 : 1;
  store.set('it_sesHiz', y);
  document.querySelectorAll('[data-ses-hiz]').forEach(x => yaz(x, sesHizYazi()));
  if (SMC.a) SMC.a.playbackRate = y;
}
// sesli mesaj balonlarındaki düğmeler (tek dinleyici; balonlar yeniden çizilse de çalışır)
document.addEventListener(
  'click',
  e => {
    const t = e.target;
    if (!t || !t.closest) return;
    const hz = t.closest('[data-ses-hiz]');
    if (hz) {
      e.stopPropagation();
      sesHizDegis();
      return;
    }
    const oy = t.closest('[data-ses-oynat]');
    if (oy) {
      e.stopPropagation();
      sesOynat(oy.closest('[data-ses]'));
      return;
    }
    const d = t.closest('[data-ses-dalga]');
    if (d) {
      e.stopPropagation();
      const r = d.getBoundingClientRect();
      sesOynat(d.closest('[data-ses]'), Math.max(0, Math.min(1, (e.clientX - r.left) / (r.width || 1))));
    }
  },
  true
);

// ---- kayıt ----
// Kayıt durumu: kaydedici, mikrofon akışı, parçalar, başlangıç, düzey ölçer, üst sınır
const KY = {
  r: null,
  akis: null,
  parca: [],
  boy: 0,
  t0: 0,
  mime: '',
  ac: null,
  an: null,
  kare: 0,
  son: 0,
  sinir: 0,
  bitirZ: 0,
  bitiyor: 0
};
// Sesli mesaj kaydını başlatır (açık konuşmaya gider; konuşma yoksa konvoya)
async function sesKayitBasla() {
  if (KY.r) return;
  if (!kimSor()) {
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
    toast('Bu telefon ses kaydını desteklemiyor');
    return;
  }
  if (MS.th) {
    const h = msjHedef(MS.th);
    if (!h || !pubNormal(h.pub)) {
      toast('Bu kişiye özel sesli mesaj gönderilemiyor');
      return;
    }
  }
  const th = MS.th;
  let akis;
  try {
    akis = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (_) {
    toast('Mikrofon izni verilmedi. Telefonun ayarlarından bu uygulamaya mikrofon izni verin.');
    return;
  }
  // mikrofon açılırken konuşmadan çıkıldıysa kayıt başlamaz: özel sesli mesaj görünmeden sürüp 90 sn sonra bütün konvoya gidiyordu (v259)
  if (KY.r || MS.th !== th || !pencereAcikMi('ovMsj')) {
    akis.getTracks().forEach(t => t.stop());
    return;
  }
  KY.th = th || '';
  const B = ekButce(!!MS.th),
    hiz = B.genis ? 32000 : 16000;
  KY.mime =
    ['audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm'].find(
      x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)
    ) || '';
  try {
    KY.r = new MediaRecorder(akis, Object.assign({ audioBitsPerSecond: hiz }, KY.mime ? { mimeType: KY.mime } : {}));
  } catch (_) {
    KY.r = new MediaRecorder(akis);
  }
  KY.akis = akis;
  KY.parca = [];
  KY.boy = 0;
  KY.bitiyor = 0;
  // en uzun kayıt: 90 sn ya da gönderilebilecek boyuta sığan süre (veri adresi ≈ bayt × 4/3)
  KY.sinir = Math.max(5, Math.min(90, Math.floor((B.ses * 0.72) / (hiz / 8))));
  KY.r.ondataavailable = e => {
    if (e.data && e.data.size) {
      KY.parca.push(e.data);
      KY.boy += e.data.size;
      if (KY.boy * 1.37 > B.ses * 0.97 && !KY.bitiyor) {
        toast('En uzun kayıt süresine ulaşıldı');
        sesKayitBitir(true);
      }
    }
  };
  KY.r.start(500);
  KY.t0 = Date.now();
  KY.son = 0;
  gizle($('msjYaz'), true);
  gizle($('msjHizli'), true);
  gizle($('sesKayit'), false);
  yaz($('skSure'), '0:00');
  yaz($('skSinir'), 'en çok ' + sesSure(KY.sinir));
  htmlYaz($('skDalga'), '');
  try {
    KY.ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = KY.ac.createMediaStreamSource(akis);
    KY.an = KY.ac.createAnalyser();
    KY.an.fftSize = 256;
    src.connect(KY.an);
  } catch (_) {
    KY.an = null;
  }
  try {
    titret(20);
  } catch (_) {}
  clearTimeout(KY.bitirZ);
  KY.bitirZ = setTimeout(() => {
    if (KY.r && !KY.bitiyor) {
      toast('En uzun kayıt süresine ulaşıldı');
      sesKayitBitir(true);
    }
  }, KY.sinir * 1000);
  const buf = new Uint8Array(128);
  // düzey ölçer: ekran çizimiyle eş (sayfa görünmezken durur), 120 ms'de bir çubuk
  const kare = z => {
    if (!KY.r) return;
    KY.kare = requestAnimationFrame(kare);
    if (z - KY.son < 120) return;
    KY.son = z;
    yaz($('skSure'), sesSure((Date.now() - KY.t0) / 1000));
    let v = 0.25;
    if (KY.an) {
      KY.an.getByteTimeDomainData(buf);
      let mx = 0;
      for (const x of buf) mx = Math.max(mx, Math.abs(x - 128));
      v = Math.min(1, 0.12 + mx / 60);
    }
    const d = $('skDalga');
    d.insertAdjacentHTML('beforeend', '<i class="on msj-d' + Math.max(1, Math.min(8, Math.round(v * 8))) + '"></i>');
    while (d.children.length > 40) d.firstChild.remove();
  };
  KY.kare = requestAnimationFrame(kare);
}
// Kaydı bırakır: mikrofon kapanır, kayıt çubuğu gizlenir, yazma alanı geri gelir
function sesKayitTemizle() {
  cancelAnimationFrame(KY.kare);
  clearTimeout(KY.bitirZ);
  try {
    KY.akis && KY.akis.getTracks().forEach(t => t.stop());
  } catch (_) {}
  try {
    KY.ac && KY.ac.close();
  } catch (_) {}
  KY.r = KY.akis = KY.ac = KY.an = null;
  KY.bitiyor = 0;
  gizle($('sesKayit'), true);
  gizle($('msjYaz'), false);
  yazmaGuncelle();
}
// Kaydı bitirir; gonder ise sesli mesaj bekleyenlere eklenir (bağlantı yoksa gelince gider)
function sesKayitBitir(gonder) {
  const r = KY.r;
  if (!r || KY.bitiyor) return;
  KY.bitiyor = 1;
  cancelAnimationFrame(KY.kare);
  clearTimeout(KY.bitirZ);
  const sn = Math.min(90, Math.round((Date.now() - KY.t0) / 1000)),
    th = KY.th; // kaydın başladığı konuşma
  r.onstop = async () => {
    const parca = KY.parca,
      mime = (r.mimeType || KY.mime || 'audio/mp4').split(';')[0];
    sesKayitTemizle();
    if (!gonder) return;
    if (sn < 1) {
      toast('Kayıt çok kısa');
      return;
    }
    const durl = await new Promise(ok => {
      const f = new FileReader();
      f.onload = () => ok(f.result);
      f.onerror = () => ok('');
      f.readAsDataURL(new Blob(parca, { type: mime }));
    });
    if (!veriURL(durl, 'audio')) {
      toast('Kayıt okunamadı');
      return;
    }
    if (durl.length > ekButce(!!th).ses) {
      toast('Kayıt çok büyük, daha kısa kaydedin');
      return;
    }
    await msjKuyruga({ tur: 'ses', durl, sn, kime: th });
  };
  try {
    r.stop();
  } catch (_) {
    sesKayitTemizle();
  }
}
