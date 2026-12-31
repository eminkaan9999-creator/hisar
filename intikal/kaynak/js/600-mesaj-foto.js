// ===== Mesajlaşma · fotoğraf ve ekler: küçültme, şifreli yükleme, okuma, büyük görüntüleme (#fotoBak) =====
// Ek satırı (r<id>): {img, ad, kim:{c}} ya da özel {oz, to:{c,pub}, kim:{c,pub}, ad} — v220 ile aynı. Yeni sürüm ek satırını
// silme anahtarı özetiyle yazar; mesaj silinince eki de silinir (R3-20). Gelen ek yalnız bu uygulamanın ürettiği biçimde bir
// veri adresiyse (data:image/…, data:audio/…) kullanılır; uzak adres asla yüklenmez (R3b-11).

const FOTO = new Map(), // ek kimliği → Promise<veri adresi | null> (en çok 40 kayıt; en eski atılır)
  FOTO_YOK = new Map(); // açılamayan ek → zaman (bir dakika yeniden istenmez)
// Eki önbelleğe koyar (gönderilen / bekleyen ek yeniden indirilmesin)
function fotoOnbellek(id, durl) {
  FOTO.delete(id);
  FOTO.set(id, Promise.resolve(durl));
  FOTO_YOK.delete(id);
  while (FOTO.size > 40) FOTO.delete(FOTO.keys().next().value);
}
// Bu tarayıcıda şifreleme yardımcısının (b64) kaldırabildiği en büyük veri; ekler buna göre küçültülür (R3-01)
const EK_SINIR = { n: 0 };
// Ek için izin verilen en büyük veri adresi uzunluğu: {genis, foto, ses}; özel ek iki kez şifrelendiği için daha küçüktür
function ekButce(ozel) {
  if (!EK_SINIR.n) {
    EK_SINIR.n = 16000;
    for (const n of [1200000, 600000, 300000, 150000, 100000, 64000, 32000])
      try {
        b64(new Uint8Array(n));
        EK_SINIR.n = n;
        break;
      } catch (_) {}
  }
  const n = EK_SINIR.n;
  if (n >= 1200000) return { genis: true, foto: ozel ? 480000 : 520000, ses: ozel ? 480000 : 640000 };
  const s = Math.floor(ozel ? n * 0.7 : n * 0.95 - 400);
  return { genis: false, foto: s, ses: s };
}
// Seçilen resmi küçültür ve JPEG veri adresine çevirir; sinir verilmezse bu telefonda gönderilebilecek en büyük boyuta sığdırır
async function fotoKucult(dosya, maks, kal, sinir) {
  maks = maks || 1024;
  kal = kal || 0.6;
  sinir = sinir || ekButce(false).foto;
  const url = URL.createObjectURL(dosya);
  try {
    const img = await new Promise((ok, hata) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => hata(new Error('Resim açılamadı'));
      i.src = url;
    });
    let o = Math.min(1, maks / Math.max(img.naturalWidth, img.naturalHeight)),
      d = '';
    const c = document.createElement('canvas');
    for (let i = 0; i < 7; i++) {
      c.width = Math.max(1, Math.round(img.naturalWidth * o));
      c.height = Math.max(1, Math.round(img.naturalHeight * o));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      d = c.toDataURL('image/jpeg', kal);
      if (d.length > 520000 && kal > 0.42) d = c.toDataURL('image/jpeg', 0.42);
      if (d.length <= sinir) return d;
      o *= 0.75;
      kal = Math.min(kal, 0.5);
    }
    return d;
  } finally {
    URL.revokeObjectURL(url);
  }
}
// Eki (fotoğraf ya da ses veri adresi) şifreleyip yazar: {ok, hata, durum, id}. Özel konuşmada alıcının anahtarıyla da şifrelenir.
async function ekGonder(durl, hedef, ad_, id) {
  id = id || yeniId();
  let o;
  try {
    const p = hedef && pubNormal(hedef.pub);
    if (p)
      o = {
        oz: await ozelSifrele(p, durl),
        to: { c: hedef.c, pub: p },
        kim: { c: kimBilgi().c, pub: (await anahtarCifti()).pub },
        ad: ad_ || ''
      };
    else o = { img: durl, ad: ad_ || '', kim: { c: kimBilgi().c } };
  } catch (e) {
    return { ok: false, hata: e && e.name === 'RangeError' ? 'buyuk' : 'sifre', id };
  }
  const silh = await silOzet(id);
  const r = await satirGonder('r' + id, o, silh ? { silh } : null);
  if (r.ok) fotoOnbellek(id, durl);
  return Object.assign(r, { id });
}
// Eki yükler ve kimliğini döndürür; yüklenemezse hata fırlatır (form alanlarının kullandığı biçim)
async function fotoYukle(dataURL, hedef, ad_, id) {
  const r = await ekGonder(dataURL, hedef, ad_, id);
  if (!r.ok) throw new Error(r.hata === 'buyuk' ? 'Fotoğraf çok büyük, yüklenemedi' : 'Fotoğraf yüklenemedi (bağlantı)');
  return r.id;
}
// Eki sunucudan okuyup çözer (önbellekli): doğrulanmış veri adresi ya da null
function fotoAl(id) {
  if (typeof id !== 'string' || !MSJ_ID.test(id)) return Promise.resolve(null);
  let p = FOTO.get(id);
  if (p) {
    FOTO.delete(id);
    FOTO.set(id, p);
    return p;
  }
  if (Date.now() - (FOTO_YOK.get(id) || 0) < 60000) return Promise.resolve(null);
  p = (async () => {
    const o = await satirOku('r' + id);
    if (!o || typeof o !== 'object') return null;
    if (typeof o.img === 'string') return veriURL(o.img);
    if (o.oz && typeof o.oz === 'object' && typeof o.oz.iv === 'string' && typeof o.oz.ct === 'string') {
      const benC = kimBilgi().c,
        karsi = pubNormal(o.kim && o.kim.c === benC ? o.to && o.to.pub : o.kim && o.kim.pub);
      if (!karsi) return null;
      try {
        return veriURL(await ozelCoz(karsi, o.oz));
      } catch (_) {
        return null;
      }
    }
    return null;
  })().catch(() => null);
  FOTO.set(id, p);
  while (FOTO.size > 40) FOTO.delete(FOTO.keys().next().value);
  p.then(v => {
    if (v) return;
    FOTO_YOK.set(id, Date.now());
    if (FOTO.get(id) === p) FOTO.delete(id);
  });
  return p;
}
// Tek bir <img data-foto> öğesini doldurur (yalnız doğrulanmış resim veri adresi)
function fotoYerlestir(im) {
  if (!im || im.getAttribute('src') || im.dataset.yuk) return;
  im.dataset.yuk = '1';
  fotoAl(im.dataset.foto).then(s => {
    delete im.dataset.yuk;
    const src = veriURL(s, 'image');
    if (src) {
      im.src = src;
      delete im.dataset.yok;
    } else {
      im.alt = 'Fotoğraf açılamadı';
      im.dataset.yok = '1';
      // sohbet balonunda kırık resim yerine yer tutucu (form kartlarındaki resimler kendi alanlarında kalır)
      const y = im.nextElementSibling;
      if (im.closest('.balon') && !(y && y.classList.contains('msj-foto-yok'))) {
        im.hidden = true;
        im.insertAdjacentHTML('afterend', '<span class="msj-foto-yok">' + ik('fotograf') + 'Fotoğraf açılamadı</span>');
      }
    }
  });
}
// Verilen kökteki bütün <img data-foto> öğelerini hemen doldurur (form kartları, başvurular)
function fotolariYukleDOM(kok) {
  (kok || document).querySelectorAll('img[data-foto]:not([src])').forEach(fotoYerlestir);
}
// Sohbetteki fotoğrafları görünür alana yaklaşınca yükler (uzun konuşmada yalnız bakılanlar indirilir)
function fotoGozle(kok) {
  const L_ = kok.querySelectorAll('img[data-foto]:not([src]):not([data-gozde])');
  if (!L_.length) return;
  if (typeof IntersectionObserver !== 'function') return L_.forEach(fotoYerlestir);
  if (!fotoGozle.g || fotoGozle.kok !== kok) {
    if (fotoGozle.g) fotoGozle.g.disconnect();
    fotoGozle.kok = kok;
    fotoGozle.g = new IntersectionObserver(
      K =>
        K.forEach(k => {
          if (!k.isIntersecting) return;
          fotoGozle.g.unobserve(k.target);
          fotoYerlestir(k.target);
        }),
      { root: kok, rootMargin: '600px 0px' }
    );
  }
  L_.forEach(im => {
    im.dataset.gozde = '1';
    fotoGozle.g.observe(im);
  });
}

// ---- büyük görüntüleme: iki dokunuşla yakınlaştır, yakınken kaydır, aşağı çekip kapat, kaydet/paylaş ----
const FB = { z: 1, px: 0, py: 0, son: 0, y0: null, x0: 0, dy: 0, sur: false, src: '' },
  fbAd = tur => 'hisar-foto.' + (/png/.test(tur) ? 'png' : 'jpg'); // rapor sayfası PNG'dir (200)
// Görüntüleyicinin konumunu CSS değişkenlerine yazar
function fbUygula() {
  const im = $('fbImg');
  im.style.setProperty('--olcek', String(FB.z));
  im.style.setProperty('--px', FB.px + 'px');
  im.style.setProperty('--py', FB.py + FB.dy + 'px');
}
// Fotoğrafı tam ekranda açar (kaynak yalnız resim veri adresi ya da bu sayfanın blob: adresi)
function fotoBak(src, alt, baslik) {
  const s = veriURL(src, 'image') || (typeof src === 'string' && src.startsWith('blob:' + location.origin + '/') ? src : null);
  if (!s) return;
  FB.src = s;
  FB.z = 1;
  FB.px = FB.py = FB.dy = 0;
  const im = $('fbImg');
  im.alt = typeof alt === 'string' && alt ? alt : 'Fotoğraf';
  im.src = s;
  $('fbBaslik').firstChild.data = baslik || 'Fotoğraf'; // rapor sayfası da burada büyür (200)
  fbUygula();
  pencereAc('fotoBak');
}
// Görüntüdeki fotoğrafı paylaşır ya da indirir
async function fbKaydet() {
  try {
    const bl = await (await fetch(FB.src)).blob(),
      f = new File([bl], fbAd(bl.type), { type: bl.type || 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
    else {
      const a = document.createElement('a');
      a.href = FB.src;
      a.download = f.name;
      a.click();
    }
  } catch (_) {}
}
$('fbKaydet').addEventListener('click', fbKaydet);
$('fotoBak').addEventListener('pencere:kapandi', e => {
  if (e.target !== $('fotoBak')) return;
  $('fbImg').removeAttribute('src');
  FB.src = '';
});
$('fbImg').addEventListener('click', e => {
  const n = Date.now(),
    im = e.currentTarget;
  if (n - FB.son < 320) {
    if (FB.z === 1) {
      const r = im.getBoundingClientRect();
      im.style.setProperty('--ox', ((e.clientX - r.left) / r.width) * 100 + '%');
      im.style.setProperty('--oy', ((e.clientY - r.top) / r.height) * 100 + '%');
      FB.z = 2.4;
    } else FB.z = 1;
    FB.px = FB.py = 0;
    fbUygula();
    FB.son = 0;
  } else FB.son = n;
});
$('fbGovde').addEventListener('pointerdown', e => {
  FB.y0 = e.clientY;
  FB.x0 = e.clientX;
  FB.dy = 0;
  FB.sur = false;
  FB.bx = FB.px;
  FB.by = FB.py;
});
$('fbGovde').addEventListener('pointermove', e => {
  if (FB.y0 == null) return;
  const dx = e.clientX - FB.x0,
    dy = e.clientY - FB.y0;
  if (!FB.sur && Math.hypot(dx, dy) < 8) return;
  if (!FB.sur) {
    FB.sur = true;
    $('fbImg').classList.add('msj-sur');
  }
  if (FB.z > 1) {
    FB.px = FB.bx + dx;
    FB.py = FB.by + dy;
  } else FB.dy = Math.max(0, dy);
  fbUygula();
});
// sürükleme bitti: aşağı çekildiyse kapanır, değilse yerine döner
const fbBirak = () => {
  if (FB.y0 == null) return;
  FB.y0 = null;
  $('fbImg').classList.remove('msj-sur');
  if (FB.z === 1 && FB.dy > 110) pencereKapat('fotoBak');
  FB.dy = 0;
  fbUygula();
};
$('fbGovde').addEventListener('pointerup', fbBirak);
$('fbGovde').addEventListener('pointercancel', fbBirak);
// yüklenmiş her ek fotoğrafa dokununca büyük görüntülenir (sohbet, form kartı, başvuru)
document.addEventListener(
  'click',
  e => {
    const im = e.target && e.target.closest ? e.target.closest('img[data-foto][src]') : null;
    if (!im || im.id === 'fbImg') return;
    e.stopPropagation();
    e.preventDefault();
    fotoBak(im.getAttribute('src'), im.alt, im.dataset.baslik);
  },
  true
);
