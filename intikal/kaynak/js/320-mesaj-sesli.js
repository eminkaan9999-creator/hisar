// ===== Sesli mesaj ve mesaj araması =====
const katla = t =>
  String(t || '')
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i');
function vurgula(t, q) {
  q = q == null ? MS.araQ : q;
  const e = esc(t);
  if (!q) return e;
  const k = katla(t);
  let out = '',
    i = 0,
    j;
  while ((j = k.indexOf(q, i)) >= 0) {
    out += esc(t.slice(i, j)) + '<mark>' + esc(t.slice(j, j + q.length)) + '</mark>';
    i = j + q.length;
  }
  return i ? out + esc(t.slice(i)) : e;
}
const sesSure = sn => {
  sn = Math.max(0, Math.round(sn || 0));
  return Math.floor(sn / 60) + ':' + String(sn % 60).padStart(2, '0');
};
function sesDalgaHTML(id, n) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let o = '';
  for (let i = 0; i < (n || 32); i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    const v = 22 + ((h >>> 8) % 78);
    o += '<i style="height:' + v + '%"></i>';
  }
  return o;
}
function sesBalon(m) {
  return (
    '<div class="sesB" data-ses="' +
    esc(m.ses) +
    '" data-sn="' +
    (m.sn || 0) +
    '"><button class="sesOyn" aria-label="Oynat"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button><span class="sesDalga">' +
    sesDalgaHTML(m.id) +
    '</span><em>' +
    sesSure(m.sn) +
    '</em></div>'
  );
}
const SMC = { a: null, b: null };
document.addEventListener(
  'click',
  async e => {
    const btn = e.target.closest('.sesOyn');
    if (!btn) return;
    e.stopPropagation();
    const kut = btn.closest('.sesB');
    if (SMC.b === kut && SMC.a && !SMC.a.paused) {
      SMC.a.pause();
      return;
    }
    if (SMC.a) {
      SMC.a.pause();
      if (SMC.b) SMC.b.classList.remove('caliyor');
    }
    kut.classList.add('yukleniyor');
    const src = await fotoAl(kut.dataset.ses);
    kut.classList.remove('yukleniyor');
    if (!src) {
      toast('Sesli mesaj açılamadı');
      return;
    }
    if (SMC.b !== kut || !SMC.a) {
      SMC.a = new Audio(src);
      SMC.b = kut;
      const bar = [...kut.querySelectorAll('.sesDalga i')],
        em = kut.querySelector('em'),
        tum = +kut.dataset.sn || 0;
      SMC.a.ontimeupdate = () => {
        const d = SMC.a.duration && isFinite(SMC.a.duration) ? SMC.a.duration : tum || 1,
          p = SMC.a.currentTime / d;
        bar.forEach((x, i) => x.classList.toggle('on', i / bar.length < p));
        em.textContent = sesSure(SMC.a.currentTime);
      };
      SMC.a.onplay = () => {
        kut.classList.add('caliyor');
        btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
      };
      SMC.a.onpause = () => {
        kut.classList.remove('caliyor');
        btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
      };
      SMC.a.onended = () => {
        bar.forEach(x => x.classList.remove('on'));
        em.textContent = sesSure(tum);
        SMC.a = null;
      };
    }
    try {
      await SMC.a.play();
    } catch (_) {
      toast('Ses çalınamadı');
    }
  },
  true
);
// yazarken mikrofon ↔ gönder
const mikGuncel = () => {
  const dolu = !!$('msjGir').value.trim();
  $('msjGonder').hidden = !dolu;
  $('msjMik').hidden = dolu;
};
$('msjGir').addEventListener('input', mikGuncel);
setInterval(() => {
  if (document.activeElement !== $('msjGir')) mikGuncel();
}, 800);
const KY = { r: null, akis: null, parca: [], t0: 0, int: null, mime: '', ac: null, an: null };
async function sesKayitBasla() {
  if (KY.r) return;
  if (!kimSor(false)) {
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
    toast('Bu telefon ses kaydını desteklemiyor');
    return;
  }
  if (MS.th) {
    const h = MS.kisi && MS.kisi[MS.th];
    if (!h || !h.pub) {
      toast('Bu kişiye özel sesli mesaj gönderilemiyor');
      return;
    }
  }
  try {
    KY.akis = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
  } catch (_) {
    toast('Mikrofon izni verilmedi. Ayarlar → Safari → Mikrofon');
    return;
  }
  KY.mime =
    ['audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm'].find(
      x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)
    ) || '';
  try {
    KY.r = new MediaRecorder(KY.akis, Object.assign({ audioBitsPerSecond: 32000 }, KY.mime ? { mimeType: KY.mime } : {}));
  } catch (_) {
    KY.r = new MediaRecorder(KY.akis);
  }
  KY.parca = [];
  KY.r.ondataavailable = e => {
    if (e.data && e.data.size) KY.parca.push(e.data);
  };
  KY.r.start(500);
  KY.t0 = Date.now();
  $('sesKayit').hidden = false;
  $('msjKok').classList.add('kayitta');
  $('skSure').textContent = '0:00';
  $('skDalga').innerHTML = '';
  try {
    KY.ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = KY.ac.createMediaStreamSource(KY.akis);
    KY.an = KY.ac.createAnalyser();
    KY.an.fftSize = 256;
    src.connect(KY.an);
  } catch (_) {
    KY.an = null;
  }
  const buf = new Uint8Array(128);
  try {
    navigator.vibrate && navigator.vibrate(20);
  } catch (_) {}
  KY.int = setInterval(() => {
    const sn = (Date.now() - KY.t0) / 1000;
    $('skSure').textContent = sesSure(sn);
    let v = 0.25;
    if (KY.an) {
      KY.an.getByteTimeDomainData(buf);
      let mx = 0;
      for (const x of buf) mx = Math.max(mx, Math.abs(x - 128));
      v = Math.min(1, 0.12 + mx / 60);
    }
    const d = $('skDalga');
    d.insertAdjacentHTML('beforeend', '<i style="height:' + Math.round(v * 100) + '%"></i>');
    while (d.children.length > 40) d.firstChild.remove();
    if (sn >= 90) {
      toast('En fazla 90 saniye');
      sesKayitBitir(true);
    }
  }, 120);
}
function sesKayitTemizle() {
  clearInterval(KY.int);
  KY.bitiyor = 0;
  try {
    KY.akis && KY.akis.getTracks().forEach(t => t.stop());
  } catch (_) {}
  try {
    KY.ac && KY.ac.close();
  } catch (_) {}
  KY.r = null;
  KY.akis = null;
  KY.ac = null;
  KY.an = null;
  $('sesKayit').hidden = true;
  $('msjKok').classList.remove('kayitta');
}
function sesKayitBitir(gonder) {
  const r = KY.r;
  if (!r || KY.bitiyor) return;
  KY.bitiyor = 1;
  clearInterval(KY.int);
  const sn = Math.min(90, Math.round((Date.now() - KY.t0) / 1000));
  r.onstop = async () => {
    const parca = KY.parca,
      mime = (r.mimeType || KY.mime || 'audio/mp4').split(';')[0];
    sesKayitTemizle();
    if (!gonder) return;
    if (sn < 1) {
      toast('Kayıt çok kısa');
      return;
    }
    const blob = new Blob(parca, { type: mime });
    const durl = await new Promise(ok => {
      const f = new FileReader();
      f.onload = () => ok(f.result);
      f.readAsDataURL(blob);
    });
    if (durl.length > 640000) {
      toast('Kayıt çok büyük, daha kısa kaydedin');
      return;
    }
    toast('🎤 Sesli mesaj gönderiliyor…');
    try {
      const hedef = MS.th ? MS.kisi && MS.kisi[MS.th] : null;
      const rid = await fotoYukle(durl, hedef, 'ses');
      if (await msjGonderEk('', MS.th || '', { ses: rid, sn })) toast('🎤 Sesli mesaj gönderildi');
    } catch (e) {
      toast(e.message && /yüklenemedi/.test(e.message) ? 'Sesli mesaj gönderilemedi (bağlantı)' : 'Sesli mesaj gönderilemedi');
    }
  };
  try {
    r.stop();
  } catch (_) {
    sesKayitTemizle();
  }
}
$('msjMik').onclick = sesKayitBasla;
$('skIptal').onclick = () => {
  sesKayitBitir(false);
  toast('Kayıt silindi');
};
$('skGonder').onclick = () => sesKayitBitir(true);
// sohbet içinde arama
function thAraAc(q, mid) {
  $('thAra').hidden = false;
  $('thAraIn').value = q || '';
  thAraUygula(mid);
  if (!q) setTimeout(() => $('thAraIn').focus(), 60);
}
function thAraUygula(mid) {
  const q = katla($('thAraIn').value.trim());
  MS.araQ = q;
  MS.araI = -1;
  $('msjAkis').dataset.ilk = '1';
  msjCiz();
  const L_ = [...$('msjAkis').querySelectorAll('.bal.araEsles')];
  MS.araL = L_;
  if (!L_.length) {
    $('thAraSay').textContent = q ? '0/0' : '';
    return;
  }
  let i = L_.length - 1;
  if (mid) {
    const k = L_.findIndex(b => b.dataset.id === mid);
    if (k >= 0) i = k;
  }
  thAraGit(i);
}
function thAraGit(i) {
  const L_ = MS.araL || [];
  if (!L_.length) return;
  i = (i + L_.length) % L_.length;
  MS.araI = i;
  L_.forEach(b => b.classList.remove('araSecili'));
  const b = L_[i];
  b.classList.add('araSecili');
  b.scrollIntoView({ block: 'center', behavior: 'smooth' });
  $('thAraSay').textContent = i + 1 + '/' + L_.length;
}
function thAraKapat() {
  $('thAra').hidden = true;
  $('thAraIn').value = '';
  if (MS.araQ) {
    MS.araQ = '';
    msjCiz();
  }
}
let thAraT = null;
$('thAraIn').addEventListener('input', () => {
  clearTimeout(thAraT);
  thAraT = setTimeout(() => thAraUygula(), 180);
});
$('thAraIn').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    thAraGit(MS.araI - 1);
  }
});
$('msjAraB').onclick = () => {
  if ($('thAra').hidden) thAraAc('');
  else thAraKapat();
};
$('thAraY').onclick = () => thAraGit(MS.araI - 1);
$('thAraA').onclick = () => thAraGit(MS.araI + 1);
$('thAraX').onclick = thAraKapat;
{
  const eskiGeri = $('msjGeri').onclick;
  $('msjGeri').addEventListener(
    'click',
    () => {
      thAraKapat();
      if (KY.r) sesKayitBitir(false);
      try {
        if (SMC.a) {
          SMC.a.pause();
          SMC.a = null;
        }
      } catch (_) {}
    },
    true
  );
}
