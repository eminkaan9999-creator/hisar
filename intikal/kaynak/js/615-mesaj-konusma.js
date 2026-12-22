// ===== Mesajlaşma · konuşma (#msjKonusV): balonlar, artımlı çizim, alıntı, sohbette arama, sabitleme, yazma alanı =====
// Konuşma açılınca son 60 mesaj çizilir ("Daha eski mesajlar" ile 100'er artar). Yeni mesaj gelince yalnız yeni balon
// eklenir; silme, sıra değişikliği, arama ya da sabitleme değişince akış baştan kurulur. Bütün içerik esc() ile kaçırılır.

// Çizim durumu: konuşma, çizilen kimlikler ve imzaları, pencerenin ilk mesajı, kaydırma, sohbette arama
const KN = {
  th: undefined,
  ids: [],
  imza: new Map(),
  son: null,
  basId: '',
  n: 60,
  yapi: '',
  altta: true,
  yeni: 0,
  araL: [],
  araI: -1,
  araZ: 0,
  taslakZ: 0
};
// Takvim günü anahtarı (gün ayracı için)
const gunAnahtar = t => new Date(t).toDateString();
// Gün ayracının yazısı: Bugün, Dün, haftanın günü ya da tarih
function gunEtiket(t) {
  const d = new Date(t),
    n = new Date();
  if (d.toDateString() === n.toDateString()) return 'Bugün';
  const dun = new Date(n);
  dun.setDate(n.getDate() - 1);
  if (d.toDateString() === dun.toDateString()) return 'Dün';
  if (n - d < 6 * 864e5) return d.toLocaleDateString('tr-TR', { weekday: 'long' });
  return d.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric'
  });
}
// "Son görülme" zamanı: bugün saat, değilse gün ve saat
function sonGorulme(t) {
  const z = listeZamani(t);
  return z === hm(t) ? z : z + ' ' + hm(t);
}
// İki mesaj aynı gönderenden mi (eski kayıtlarda kod yoksa role bakılır)
const ayniGonderen = (a, b) => ((a.kim && a.kim.c) || 'r:' + a.rol) === ((b.kim && b.kim.c) || 'r:' + b.rol);

// ---- metin: bağlantılar yalnız https: ve tel: (R3b) ----
const MSJ_BAG = /https:\/\/[^\s<>"'`]+|(?:\+90[\s-]?|0)?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)/g;
// Mesaj metnini kaçırır; https adreslerini ve cep telefonu numaralarını bağlantıya çevirir, aranan sözcüğü işaretler
function msjMetinHTML(t) {
  t = String(t || '');
  let out = '',
    i = 0;
  for (const m of t.matchAll(MSJ_BAG)) {
    // başka bir sayının ya da sözcüğün içindeki rakamlar telefon numarası değildir (geriye bakışlı ifade iOS 16.4'ten önce yok)
    if (!m[0].startsWith('https://') && /[\w+]/.test(t.charAt(m.index - 1))) continue;
    out += vurgula(t.slice(i, m.index));
    i = m.index + m[0].length;
    let s = m[0];
    if (s.startsWith('https://')) {
      const kuyruk = (s.match(/[.,;:!?)\]}]+$/) || [''])[0];
      s = s.slice(0, s.length - kuyruk.length);
      let u = null;
      try {
        u = new URL(s);
      } catch (_) {}
      out +=
        (u && u.protocol === 'https:'
          ? '<a href="' + esc(u.href) + '" target="_blank" rel="noopener noreferrer">' + vurgula(s) + '</a>'
          : vurgula(s)) + vurgula(kuyruk);
    } else out += '<a href="tel:' + esc(s.replace(/[\s-]/g, '')) + '">' + vurgula(s) + '</a>';
  }
  return out + vurgula(t.slice(i));
}

// ---- balon ----
// Balonun gönderen satırı gösterilsin mi (konvoy konuşmasında, başkasının art arda gelen mesajlarının ilki)
function balonKimVar(m, benC, onceki) {
  if (MS.th !== '' || msjBenim(m, benC)) return false;
  return !onceki || !ayniGonderen(onceki, m) || m.t - onceki.t > 10 * 60000 || gunAnahtar(onceki.t) !== gunAnahtar(m.t);
}
// Balonun yeniden çizilmesini gerektiren durumlar (okundu tikleri ayrıca güncellenir)
function balonImza(m, benC, onceki) {
  const p = pinOf(MS.th);
  return [
    m.bekliyor ? m.hata || 'b' : '',
    p && p.pin === m.id ? 1 : 0,
    gonderenSuphe(m) ? 1 : 0,
    balonKimVar(m, benC, onceki) ? 1 : 0
  ].join('|');
}
// Bir mesajın balonu
function balonHTML(m, benC, onceki) {
  const ben = msjBenim(m, benC),
    suphe = !ben && gonderenSuphe(m),
    p = pinOf(MS.th),
    d = ben ? tikDurum(m) : null;
  let h = '';
  if (balonKimVar(m, benC, onceki) || suphe)
    h +=
      '<b class="balon-kim' +
      (!suphe && gonderenKomutan(m) ? ' komuta' : '') +
      '">' +
      esc(msjKimAd(m, benC)) +
      (suphe ? ' <span class="etiket uyari">Doğrulanmamış gönderen</span>' : '') +
      '</b>';
  if (m.yt && m.yt.id) {
    const r = MS.L.find(x => x.id === m.yt.id),
      oz = r ? onizleMetni(r) : m.yt.oz || '';
    h +=
      '<button type="button" class="balon-alinti" data-git="' +
      esc(m.yt.id) +
      '"><b>' +
      esc(r ? msjKimAd(r, benC) : adDuzelt(m.yt.ad) || 'Mesaj') +
      '</b>' +
      esc(oz.length > 120 ? oz.slice(0, 120) + '…' : oz) +
      '</button>';
  }
  if (m.ses) h += sesBalon(m);
  else if (m.foto)
    h +=
      '<img data-foto="' +
      esc(m.foto) +
      '" width="240" height="180" loading="lazy" decoding="async" alt="' +
      esc(m.txt ? 'Fotoğraf: ' + msjMetin(m.txt, 80) : 'Fotoğraf') +
      '">';
  if (m.kf) h += '<div class="msj-form" data-kf="' + esc(m.kf) + '"><span class="dipnot">Form yükleniyor…</span></div>';
  if (m.txt) h += '<p class="msj-metin">' + msjMetinHTML(m.txt) + '</p>';
  // konum iletisi ve yolda bildirim (koordinatlı): yeri haritada gösteren düğme (486 konumMesajGoster)
  if (m.txt && konumMesajLL(m.txt))
    h += '<button type="button" class="dugme kucuk msj-konum" data-is="konumGoster">' + ik('konum') + 'Haritada göster</button>';
  h +=
    '<span class="balon-alt">' +
    (p && p.pin === m.id ? ik('sabitle') + '<span class="gorunmez">Sabitlendi</span>' : '') +
    '<time>' +
    hm(m.t) +
    '</time>' +
    (m.yz ? '<span class="balon-yz">' + (gunFarki(m.yz, m.t) ? gunEtiket(m.yz) + ' ' : '') + saatEk(m.yz) + ' yazıldı</span>' : '') +
    (ben ? tikHTML(d) : '') +
    (m.bekliyor && m.hata ? '<span class="msj-hata-yazi">Gönderilemedi · dokunun</span>' : '') +
    '</span>';
  return (
    '<div class="balon' +
    (ben ? ' giden' : '') +
    (m.ses ? ' ses' : m.foto ? ' foto' : '') +
    (m.bekliyor ? (m.hata ? ' msj-hatali' : ' msj-bekliyor') : '') +
    '" data-id="' +
    esc(m.id) +
    '"' +
    (m.ses ? ' data-ses="' + esc(m.ses) + '" data-sn="' + +m.sn + '"' : '') +
    (ben ? ' data-tik="' + d + '"' : '') +
    ' tabindex="0">' +
    h +
    '</div>'
  );
}
// Ayraç: gün ya da okunmamış mesajların başı
const ayracHTML = (yazi, sinif) => '<div class="gun-ayrac' + (sinif ? ' ' + sinif : '') + '" role="separator">' + esc(yazi) + '</div>';
// Mesaj ve (gerekirse) önündeki ayraçlar
function balonParcaHTML(m, benC, onceki) {
  let h = '';
  if (!onceki || gunAnahtar(onceki.t) !== gunAnahtar(m.t)) h += ayracHTML(gunEtiket(m.t));
  if (MS.okAyr && MS.okAyr.th === MS.th && MS.okAyr.id === m.id)
    h += ayracHTML(
      MS.okAyr.kirp
        ? MS.okAyr.n + ' okunmamış mesajın son 60 tanesi'
        : MS.okAyr.n === 1
          ? '1 okunmamış mesaj'
          : MS.okAyr.n + ' okunmamış mesaj',
      'msj-okunmamis'
    );
  return h + balonHTML(m, benC, onceki);
}
// Akışın başı: daha eski mesajlar düğmesi, özel konuşma notu ya da boş konuşma
function akisBasHTML(th, bas, toplam) {
  const k = th ? kisiBilgi(th) : null;
  let h = '';
  if (toplam && (bas > 0 || !MS.eskiBitti))
    h += '<button type="button" class="dugme kucuk sessiz msj-eski" data-is="eski">' + ik('yukari') + 'Daha eski mesajlar</button>';
  if (th && !bas)
    h +=
      '<p class="dipnot msj-sifre">' +
      ik('kilit', 'ik-16') +
      ' Bu konuşma uçtan uca şifrelidir; yalnız siz ve ' +
      esc(k.ad) +
      ' okuyabilirsiniz.</p>';
  if (!toplam)
    h +=
      '<div class="bos-durum">' +
      ik(th ? 'kilit' : 'mesaj') +
      '<b>Henüz mesaj yok</b><span>' +
      esc(
        !kimBilgi().hesap
          ? 'Konvoya yazılan mesajlar burada görünür.'
          : th
            ? 'İlk mesajı yazın.'
            : 'Konvoydaki herkes görür. İlk mesajı yazın ya da hızlı yanıtlardan birini seçin.'
      ) +
      '</span></div>';
  return h;
}

// ---- çizim ----
// Açık konuşmayı çizer: ilk kez ya da yapı değiştiyse baştan, değilse yalnız yeni balonlar eklenir ve değişenler yenilenir
function konusmaCiz(zorla) {
  const akis = $('msjAkis'),
    th = MS.th;
  if (th == null || !akis) return;
  const benC = kimBilgi().c,
    L_ = thMesajlari(th);
  let i0 = KN.th === th && KN.basId ? L_.findIndex(m => m.id === KN.basId) : -1;
  // gün de yapıdandır: gece yarısından sonra "Bugün" ayracı iki kez çıkmasın
  const yapi = [th, MS.araQ, MS.okAyr ? MS.okAyr.id : '', (pinOf(th) || {}).pin || '', MS.eskiBitti ? 1 : 0, gunAnahtar(Date.now())].join(
    '|'
  );
  let tam = zorla || KN.th !== th || KN.yapi !== yapi || i0 < 0;
  if (!tam) {
    const G = L_.slice(i0);
    if (G.length < KN.ids.length || KN.ids.some((id, j) => G[j].id !== id)) tam = true;
  }
  if (tam) {
    const bas = Math.max(0, L_.length - KN.n),
      G = L_.slice(bas);
    KN.th = th;
    KN.yapi = yapi;
    KN.basId = G.length ? G[0].id : '';
    KN.ids = G.map(m => m.id);
    KN.imza.clear();
    let h = akisBasHTML(th, bas, L_.length),
      onceki = bas ? L_[bas - 1] : null;
    for (const m of G) {
      h += balonParcaHTML(m, benC, onceki);
      KN.imza.set(m.id, balonImza(m, benC, onceki));
      onceki = m;
    }
    KN.son = onceki;
    akis.innerHTML = h;
    kfKartlari(akis);
    fotoGozle(akis);
    sesBalonBagla(akis);
    if (KN.altta) akis.scrollTop = akis.scrollHeight;
    pinCiz();
    return;
  }
  // artımlı: değişen balonlar yerinde yenilenir, yeniler sona eklenir
  const G = L_.slice(i0);
  let onceki = i0 ? L_[i0 - 1] : null,
    eklenen = '',
    yeniBen = false,
    yeniSay = 0;
  G.forEach((m, j) => {
    const im = balonImza(m, benC, onceki);
    if (j < KN.ids.length) {
      if (KN.imza.get(m.id) !== im) {
        const b = akis.querySelector('.balon[data-id="' + CSS.escape(m.id) + '"]');
        if (b) {
          b.outerHTML = balonHTML(m, benC, onceki);
          const y = akis.querySelector('.balon[data-id="' + CSS.escape(m.id) + '"]');
          if (y) {
            kfKartlari(y);
            fotoGozle(akis);
            sesBalonBagla(akis);
          }
        }
        KN.imza.set(m.id, im);
      }
    } else {
      eklenen += balonParcaHTML(m, benC, onceki);
      KN.ids.push(m.id);
      KN.imza.set(m.id, im);
      if (msjBenim(m, benC)) yeniBen = true;
      else yeniSay++;
    }
    onceki = m;
  });
  KN.son = onceki;
  if (eklenen) {
    const bos = akis.querySelector(':scope > .bos-durum');
    if (bos) bos.remove();
    const altta = KN.altta,
      n0 = akis.children.length;
    akis.insertAdjacentHTML('beforeend', eklenen);
    for (let j = n0; j < akis.children.length; j++) kfKartlari(akis.children[j]);
    fotoGozle(akis);
    if (altta || yeniBen) {
      akis.scrollTop = akis.scrollHeight;
      KN.altta = true;
    } else if (yeniSay) {
      KN.yeni += yeniSay;
      asagiDugme();
    }
  }
  tikGuncelle();
  pinCiz();
}
// Kendi mesajlarımın okundu tiklerini yerinde günceller (balon yeniden çizilmez)
function tikGuncelle() {
  const akis = $('msjAkis');
  if (MS.th == null || !akis) return;
  const benC = kimBilgi().c,
    M = new Map(MS.L.map(m => [m.id, m]));
  akis.querySelectorAll('.balon.giden[data-id]').forEach(b => {
    const m = M.get(b.dataset.id);
    if (!m || !msjBenim(m, benC)) return;
    const d = String(tikDurum(m));
    if (b.dataset.tik === d) return;
    b.dataset.tik = d;
    const alt = b.querySelector(':scope > .balon-alt');
    if (!alt) return;
    alt.querySelectorAll('.msj-tik').forEach(x => x.remove());
    const hy = alt.querySelector('.msj-hata-yazi');
    if (hy) hy.insertAdjacentHTML('beforebegin', tikHTML(+d));
    else alt.insertAdjacentHTML('beforeend', tikHTML(+d));
  });
}
// "Yeni mesajlar" düğmesi: kullanıcı yukarıdayken gelen mesaj sayısı
function asagiDugme() {
  const b = $('msjAsagi');
  gizle(b, KN.altta);
  rozetYaz(b, KN.altta ? 0 : KN.yeni);
}
// Akışın sonuna gider
function asagiKaydir() {
  const a = $('msjAkis');
  a.scrollTop = a.scrollHeight;
  KN.altta = true;
  KN.yeni = 0;
  asagiDugme();
}
// Bu telefondaki daha eski mesajları (L_[bas..i0)) akışın başına ekler; çizili balonlara dokunulmaz (yüzlerce balon
// yeniden çizilmez). Akış beklenen durumda değilse false döner (çağıran baştan çizer).
function eskiOneEkle(L_, bas, i0) {
  const a = $('msjAkis'),
    dugme = a.querySelector(':scope > .msj-eski'),
    benC = kimBilgi().c,
    G = L_.slice(bas, i0);
  if (KN.th !== MS.th || !dugme || !G.length || !a.querySelector('.balon[data-id="' + CSS.escape(KN.basId) + '"]')) return false;
  let h = akisBasHTML(MS.th, bas, L_.length),
    onceki = bas ? L_[bas - 1] : null;
  for (const m of G) {
    h += balonParcaHTML(m, benC, onceki);
    KN.imza.set(m.id, balonImza(m, benC, onceki));
    onceki = m;
  }
  dugme.remove();
  a.insertAdjacentHTML('afterbegin', h);
  KN.basId = G[0].id;
  KN.ids = G.map(m => m.id).concat(KN.ids);
  kfKartlari(a);
  fotoGozle(a);
  sesBalonBagla(a);
  return true;
}
// Daha eski mesajları gösterir: önce bu telefondakiler (100'er, başa eklenir), bitince sunucudan bir sayfa
async function eskiGoster(b) {
  const a = $('msjAkis'),
    th = MS.th,
    L_ = thMesajlari(th),
    i0 = Math.max(
      0,
      L_.findIndex(m => m.id === KN.basId)
    ),
    once = a.scrollHeight - a.scrollTop;
  if (i0 > 0) {
    const bas = Math.max(0, i0 - 100);
    KN.n = L_.length - bas;
    KN.altta = false;
    if (!eskiOneEkle(L_, bas, i0)) konusmaCiz(true);
    a.scrollTop = a.scrollHeight - once;
    return;
  }
  // telefondakiler bitti: sunucudan bir sayfa daha (yapı değişebilir: baştan çizilir)
  if (b) b.classList.add('yukleniyor');
  const n0 = L_.length,
    geldi = await msjEskiYukle(th);
  if (MS.th !== th) return;
  const L2 = thMesajlari(th);
  if (L2.length === n0)
    toast(
      !geldi
        ? 'Daha eski mesajlar alınamadı, bağlantıyı kontrol edin'
        : MS.eskiBitti
          ? 'Bu konuşmada daha eski mesaj yok'
          : 'Buraya kadar bu konuşmanın eski mesajı yok; daha geriye bakmak için yeniden dokunun'
    );
  KN.n = L2.length - L2.findIndex(m => m.id === KN.basId) + 100;
  KN.altta = false;
  konusmaCiz(true);
  a.scrollTop = a.scrollHeight - once;
}

// ---- açma / kapama ----
// Konuşmayı açar: '' konvoy, '<kod>' kişiye özel. Taslak geri gelir, okunmamışlar varsa ilkine gidilir.
function konusmaAc(th) {
  th = typeof th === 'string' && (th === '' || MSJ_C.test(th)) ? th : '';
  if (!pencereAcikMi('ovMsj')) pencereAc('ovMsj');
  const g = $('msjGir');
  if (MS.th != null && MS.th !== th) taslakYaz(MS.th, g.value);
  if (KY.r) sesKayitBitir(false);
  sesDurdur();
  thAraKapat(true);
  pencereKapat('msjMenu');
  MS.th = th;
  kimeSec(th);
  const benC = kimBilgi().c,
    gor = new Set(msjGorulen() || []),
    L_ = thMesajlari(th),
    O = L_.filter(m => msjOkunmamis(m, gor, benC));
  // ilk okunmamış en çok 150 mesaj gerideyse ondan başlanır; daha gerideyse (uzun süre bakılmamış) son 60 çizilir ve
  // ayraç onların başına konur ("Daha eski mesajlar" ile geri gidilir): yüzlerce balon birden çizilmez
  const geri = O.length ? L_.length - L_.indexOf(O[0]) : 0,
    kirp = geri > 150;
  MS.okAyr = O.length ? { th, id: (kirp ? L_[L_.length - 60] : O[0]).id, n: O.length, kirp } : null;
  KN.th = undefined;
  KN.n = O.length && !kirp ? Math.max(60, geri + 10) : 60;
  KN.altta = true;
  KN.yeni = 0;
  gizle($('msjListeV'), true);
  gizle($('msjKonusV'), false);
  $('msjKok').setAttribute('aria-labelledby', 'msjKonusBas');
  konusmaBasYaz();
  g.value = taslaklar()[th] || '';
  g.placeholder = th ? 'Özel mesaj' : 'Konvoya mesaj';
  yanitKapat();
  geriEkle('msj:konusma', () => konusmaKapat());
  msjEkranGuncelle();
  const a = $('msjAkis'),
    ayr = MS.okAyr && a.querySelector('.msj-okunmamis');
  if (ayr) {
    a.scrollTop += ayr.getBoundingClientRect().top - a.getBoundingClientRect().top - 60;
    KN.altta = a.scrollHeight - a.scrollTop - a.clientHeight < 40;
  } else asagiKaydir();
  asagiDugme();
  ogYenile();
  if (th && !kendi(MS.kisi, th)) kisiYenile();
}
// Konuşmadan sohbet listesine döner (taslak saklanır; kayıt, oynatma ve arama kapanır)
function konusmaKapat(kapaniyor) {
  if (MS.th == null) return;
  taslakYaz(MS.th, $('msjGir').value);
  if (KY.r) sesKayitBitir(false);
  sesDurdur();
  thAraKapat(true);
  yanitKapat();
  MS.th = null;
  MS.okAyr = null;
  KN.th = undefined;
  KN.ids = [];
  KN.imza.clear();
  $('msjAkis').textContent = '';
  $('msjGir').value = '';
  gizle($('msjAsagi'), true);
  geriSil('msj:konusma');
  gizle($('msjKonusV'), true);
  gizle($('msjListeV'), false);
  $('msjKok').setAttribute('aria-labelledby', 'msjListeBas');
  kimeSec('');
  if (!kapaniyor) sohbetCiz();
}
// Konuşma başlığı: simge, ad, alt satır (çevrimiçi / son görülme / araç), aracın konumu düğmesi
function konusmaBasYaz() {
  const th = MS.th,
    av = $('msjAv'),
    // bağlantı yokken alt satır bunu söyler: yazılanlar gönderilmeyi bekler (saat simgesi)
    cevrimdisi = navigator.onLine === false && ik('wifi-yok', 'ik-16') + ' Bağlantı yok';
  if (th == null) return;
  if (th === '') {
    av.className = 'avatar kucuk vurgu';
    htmlYaz(av, ik('kullanicilar'));
    yaz($('msjBaslik'), 'Konvoy – herkes');
    htmlYaz($('msjAlt'), cevrimdisi || 'Konvoydaki herkes görür');
    gizle($('msjKonumB'), true);
    return;
  }
  const k = kisiBilgi(th),
    pl = k.arac ? msjMetin(k.arac.plaka, 20) : '';
  av.className = 'avatar kucuk' + (k.arac ? ' bilgi' : subayMi(k.ad) ? ' komuta' : '');
  htmlYaz(av, k.arac ? ik('kamyon') : esc(basHarf(k.ad)));
  yaz($('msjBaslik'), k.ad);
  htmlYaz(
    $('msjAlt'),
    cevrimdisi ||
      ik('kilit', 'ik-16') +
        ' ' +
        esc((pl ? pl + ' · ' : '') + (k.cev ? 'Çevrimiçi' : k.st ? 'Son görülme ' + sonGorulme(k.st) : 'Özel konuşma'))
  );
  gizle($('msjKonumB'), !(k.arac && k.arac.ll));
}
addEventListener('online', konusmaBasYaz);
addEventListener('offline', konusmaBasYaz);
// Pencere açıkken Esc önce konuşmayı kapatır (005'teki Esc pencereyi kapatır)
document.addEventListener(
  'keydown',
  e => {
    if (e.key !== 'Escape' || MS.th == null || pencereUst() !== $('ovMsj')) return;
    e.stopImmediatePropagation();
    if (!$('thAra').hidden) thAraKapat();
    else konusmaKapat();
  },
  true
);
$('msjGeri').addEventListener('click', () => konusmaKapat());
$('msjKonumB').addEventListener('click', () => {
  const k = MS.th ? kisiBilgi(MS.th) : null;
  if (!k || !k.arac) return;
  pencereKapat('ovMsj');
  aracDetay(k.arac);
});
// uygulamaya dönünce açık konuşmanın okundu bilgisi tazelenir
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && MS.th != null && pencereAcikMi('ovMsj'))
    setTimeout(() => {
      if (MS.th != null) {
        msjEkranGuncelle();
        ogYenile();
      }
    }, 1500);
});

// ---- akıştaki dokunuşlar: uzun basış menü, sağa kaydırma yanıt, alıntıya dokunma mesaja gider ----
const BS = { b: null, id: '', x0: 0, y0: 0, z: 0, kay: 0, mod: '', uzun: false };
// Basılı balonun kaydırmasını bırakır (yeterince kaydırıldıysa yanıtlanır)
function balonBirak() {
  clearTimeout(BS.z);
  const b = BS.b;
  if (b && BS.mod === 'kay') {
    b.classList.remove('msj-kayiyor');
    b.style.removeProperty('--kay');
    const m = BS.kay > 58 && MS.L.find(x => x.id === BS.id);
    if (m && MSJ_ID.test(m.id) && !m.bekliyor) yanitla(m);
  }
  BS.b = null;
  BS.mod = '';
  BS.kay = 0;
}
// Balona ait mesaj (yoksa null)
const balonMesaj = b => (b ? MS.L.find(x => x.id === b.dataset.id) || null : null);
$('msjAkis').addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const b = e.target.closest('.balon[data-id]');
  if (!b || e.target.closest('[data-ses-oynat],[data-ses-hiz],[data-ses-dalga]')) return;
  BS.b = b;
  BS.id = b.dataset.id;
  BS.x0 = e.clientX;
  BS.y0 = e.clientY;
  BS.mod = '';
  BS.kay = 0;
  clearTimeout(BS.z);
  BS.z = setTimeout(() => {
    if (BS.b !== b || BS.mod) return;
    BS.mod = 'uzun';
    BS.uzun = true;
    MS.uzunT = Date.now();
    try {
      titret(15);
    } catch (_) {}
    const m = balonMesaj(b);
    if (m) msjMenu(m);
  }, 500);
});
$('msjAkis').addEventListener('pointermove', e => {
  if (!BS.b) return;
  const dx = e.clientX - BS.x0,
    dy = e.clientY - BS.y0;
  if (!BS.mod && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
    clearTimeout(BS.z);
    if (dx > 8 && Math.abs(dx) > Math.abs(dy) * 1.6 && MSJ_ID.test(BS.id)) {
      BS.mod = 'kay';
      BS.b.classList.add('msj-kayiyor');
    } else {
      BS.b = null;
      return;
    }
  }
  if (BS.mod === 'kay') {
    BS.kay = Math.max(0, Math.min(90, dx));
    BS.b.style.setProperty('--kay', BS.kay + 'px');
  }
});
$('msjAkis').addEventListener('pointerup', balonBirak);
$('msjAkis').addEventListener('pointercancel', balonBirak);
$('msjAkis').addEventListener('contextmenu', e => {
  const b = e.target.closest('.balon[data-id]');
  if (!b) return;
  e.preventDefault();
  if (Date.now() - (MS.uzunT || 0) < 800) return;
  clearTimeout(BS.z);
  const m = balonMesaj(b);
  if (m) msjMenu(m);
});
$('msjAkis').addEventListener('keydown', e => {
  const b = e.target.classList && e.target.classList.contains('balon') ? e.target : null;
  if (!b || (e.key !== 'Enter' && e.key !== 'ContextMenu')) return;
  e.preventDefault();
  const m = balonMesaj(b);
  if (m) msjMenu(m);
});
$('msjAkis').addEventListener('click', e => {
  const t = e.target;
  const a = t.closest('[data-git]');
  if (a) {
    mesajaGit(a.dataset.git);
    return;
  }
  const es = t.closest('[data-is="eski"]');
  if (es) {
    eskiGoster(es);
    return;
  }
  if (t.closest('[data-is="konumGoster"]')) {
    const m = balonMesaj(t.closest('.balon'));
    if (m) konumMesajGoster(m);
    return;
  }
  const b = t.closest('.balon.msj-hatali');
  if (b && !t.closest('a,button,img')) {
    const m = balonMesaj(b);
    if (m) msjMenu(m);
  }
});
// Uzun basış menüyü açtıktan sonra parmak kalkınca bazı tarayıcıların ürettiği dokunma, parmağın altına gelen menü satırını
// (ya da oynat, fotoğraf, bağlantı) seçmesin: basış sürerken gelen dokunmalar ve bırakıştan hemen sonraki ilk dokunma yutulur
const uzunBirak = () => {
  if (!BS.uzun) return;
  BS.uzun = false;
  MS.uzunBirak = Date.now();
};
addEventListener('pointerup', uzunBirak, true);
addEventListener('pointercancel', uzunBirak, true);
addEventListener(
  'click',
  e => {
    const t = e.target,
      s = Date.now(),
      hayalet = s - (MS.uzunBirak || 0) < 400;
    if (hayalet) MS.uzunBirak = 0;
    if (hayalet || (BS.uzun && s - (MS.uzunT || 0) < 3000) || (s - (MS.uzunT || 0) < 700 && t && t.closest && t.closest('#msjAkis'))) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true
);
$('msjAkis').addEventListener(
  'scroll',
  () => {
    const a = $('msjAkis');
    KN.altta = a.scrollHeight - a.scrollTop - a.clientHeight < 40;
    if (KN.altta && KN.yeni) KN.yeni = 0;
    asagiDugme();
  },
  { passive: true }
);
// klavye açılıp akış kısalınca (ya da yazma alanı büyüyünce) sondaysa sonda kalır
if (typeof ResizeObserver === 'function')
  new ResizeObserver(() => {
    const a = $('msjAkis');
    if (MS.th != null && KN.altta) a.scrollTop = a.scrollHeight;
  }).observe($('msjAkis'));
$('msjAsagi').addEventListener('click', asagiKaydir);

// ---- alıntı ve yanıt ----
// Mesaja gider (gerekirse daha eskileri de çizer) ve kısa süre vurgular
function mesajaGit(id) {
  const L_ = thMesajlari(MS.th),
    i = L_.findIndex(m => m.id === id);
  if (i < 0) {
    toast('Alıntılanan mesaj bu telefonda yok');
    return;
  }
  const i0 = L_.findIndex(m => m.id === KN.basId);
  if (i0 < 0 || i < i0) {
    KN.n = L_.length - i + 20;
    konusmaCiz(true);
  }
  const a = $('msjAkis'),
    b = a.querySelector('.balon[data-id="' + CSS.escape(id) + '"]');
  if (!b) return;
  a.scrollTop += b.getBoundingClientRect().top - a.getBoundingClientRect().top - a.clientHeight / 3;
  b.classList.remove('msj-parla');
  void b.offsetWidth;
  b.classList.add('msj-parla');
  setTimeout(() => b.classList.remove('msj-parla'), 1600);
}
// Mesajı yanıtlamaya başlar (yazma alanının üstünde alıntı görünür)
function yanitla(m) {
  if (!m || !MSJ_ID.test(m.id) || m.bekliyor) return;
  const benC = kimBilgi().c,
    oz = onizleMetni(m);
  MS.yt = { id: m.id, ad: msjBenim(m, benC) ? kimBilgi().ad || '' : (m.kim && m.kim.ad) || '' };
  if (MS.th === '') MS.yt.oz = oz.slice(0, 90);
  yaz($('msjYtAd'), msjKimAd(m, benC));
  yaz($('msjYtOz'), oz.length > 120 ? oz.slice(0, 120) + '…' : oz);
  gizle($('msjYt'), false);
  yazmaGuncelle();
  $('msjGir').focus();
}
// Yanıtlamayı bırakır
function yanitKapat() {
  MS.yt = null;
  gizle($('msjYt'), true);
  yazmaGuncelle();
}
$('msjYtX').addEventListener('click', yanitKapat);

// ---- sabitlenmiş mesaj şeridi ----
// Konuşmanın sabitlenmiş mesajını başlığın altında gösterir
function pinCiz() {
  const el = $('msjPin'),
    p = MS.th != null ? pinOf(MS.th) : null;
  if (!p) {
    gizle(el, true);
    sabitSeritGuncelle();
    return;
  }
  const m = MS.L.find(x => x.id === p.pin),
    oz = m ? onizleMetni(m) : 'Eski bir mesaj';
  htmlYaz(
    el,
    '<button type="button" class="msj-pin-git" data-git="' +
      esc(p.pin) +
      '">' +
      ik('sabitle') +
      '<span class="satir-govde"><span class="satir-ad">Sabitlenmiş mesaj</span><span class="satir-alt kes">' +
      esc(oz.slice(0, 140)) +
      '</span></span></button><button type="button" class="dugme-ik" data-is="pin-kaldir" aria-label="Sabitlemeyi kaldır">' +
      ik('kapat') +
      '</button>'
  );
  gizle(el, false);
  sabitSeritGuncelle();
}
// Arama ve sabitleme şeridinin kabı ikisi de gizliyse yer kaplamasın
function sabitSeritGuncelle() {
  gizle($('msjKonusSabit'), $('msjPin').hidden && $('thAra').hidden);
}
$('msjPin').addEventListener('click', async e => {
  const g = e.target.closest('[data-git]');
  if (g) return mesajaGit(g.dataset.git);
  if (e.target.closest('[data-is="pin-kaldir"]') && MS.th != null) {
    const th = MS.th;
    if (await onay('Sabitleme kaldırılsın mı?', 'Mesaj silinmez; yalnız konuşmanın üstünden kalkar.', { evet: 'Kaldır' })) pinYaz(th, '');
  }
});

// ---- sohbette arama ----
// Sohbette aramayı açar (q verilirse onu arar; mid verilirse o mesaja gider)
function thAraAc(q, mid) {
  gizle($('thAra'), false);
  sabitSeritGuncelle();
  $('thAraIn').value = q || '';
  thAraBul(mid);
  if (!mid) $('thAraIn').focus();
}
// Aranan sözcüğü konuşmada bulur; mid ya da en yeni eşleşmeye gider
function thAraBul(mid) {
  const q = katla(($('thAraIn').value || '').trim());
  MS.araQ = q;
  KN.araL = q ? thMesajlari(MS.th).filter(m => m.txt && katla(m.txt).includes(q)) : [];
  KN.araI = KN.araL.length
    ? mid
      ? Math.max(
          0,
          KN.araL.findIndex(m => m.id === mid)
        )
      : KN.araL.length - 1
    : -1;
  konusmaCiz();
  thAraGit();
}
// Sıradaki eşleşmeye gider ve sayacı yazar
function thAraGit() {
  yaz($('thAraSay'), KN.araL.length ? KN.araI + 1 + '/' + KN.araL.length : '0/0');
  $('thAraY').disabled = KN.araI <= 0;
  $('thAraA').disabled = KN.araI < 0 || KN.araI >= KN.araL.length - 1;
  if (KN.araI >= 0) mesajaGit(KN.araL[KN.araI].id);
}
// Sohbette aramayı kapatır (sessiz: yeniden çizmeden)
function thAraKapat(sessiz) {
  const acik = !$('thAra').hidden || MS.araQ;
  gizle($('thAra'), true);
  sabitSeritGuncelle();
  $('thAraIn').value = '';
  KN.araL = [];
  KN.araI = -1;
  if (!MS.araQ) return;
  MS.araQ = '';
  if (acik && !sessiz) konusmaCiz();
}
$('msjAraB').addEventListener('click', () => ($('thAra').hidden ? thAraAc('') : thAraKapat()));
$('thAraIn').addEventListener('input', () => {
  clearTimeout(KN.araZ);
  KN.araZ = setTimeout(() => thAraBul(), 200);
});
$('thAraIn').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (KN.araI > 0) {
    KN.araI--;
    thAraGit();
  }
});
$('thAraY').addEventListener('click', () => {
  if (KN.araI > 0) {
    KN.araI--;
    thAraGit();
  }
});
$('thAraA').addEventListener('click', () => {
  if (KN.araI < KN.araL.length - 1) {
    KN.araI++;
    thAraGit();
  }
});
$('thAraX').addEventListener('click', () => thAraKapat());

// ---- yazma alanı ----
// Gönder / mikrofon düğmesini, hızlı yanıtları ve hesapsız durumu yazma alanına göre gösterir
function yazmaGuncelle() {
  const g = $('msjGir'),
    v = !!(g.value || '').trim(),
    hesap = !!kimBilgi().hesap,
    kayit = !!KY.r;
  gizle($('msjGonder'), !v);
  gizle($('msjMik'), v);
  gizle($('msjYaz'), !hesap || kayit);
  gizle($('msjGirissiz'), hesap);
  gizle($('msjHizli'), !hesap || kayit || v || !!MS.yt || document.activeElement === g);
}
// Yazılanı (ya da hızlı yanıtı) gönderir; bağlantı yoksa bekleyenlere girer, gelince gider. kime: verilmezse açık konuşma
async function thGonder(metin, kime) {
  const g = $('msjGir'),
    hizli = typeof metin === 'string',
    t = String(hizli ? metin : g.value)
      .trim()
      .slice(0, 2000),
    th = kime === undefined ? MS.th : kime;
  if (!t || th == null) return false;
  if (MS.th !== th) return !!(await msjKuyruga({ tur: 'metin', txt: t, kime: th })); // konuşmadan çıkılmış: ekrana dokunulmaz
  const yt = MS.yt ? Object.assign({}, MS.yt) : null;
  if (!hizli) g.value = '';
  yanitKapat();
  const ok = !!(await msjKuyruga({ tur: 'metin', txt: t, kime: th, yt }));
  if (!ok) {
    if (!hizli && MS.th === th && !g.value) g.value = t;
    if (yt && MS.th === th) MS.yt = yt;
  } else {
    if (!hizli) taslakYaz(th, '');
    if (MS.okAyr) {
      MS.okAyr = null;
      konusmaCiz();
    }
    asagiKaydir();
  }
  yazmaGuncelle();
  return ok;
}
// Seçilen fotoğrafı küçültüp gönderir (yazma alanındaki metin açıklama olur)
async function thFoto(dosya) {
  if (!dosya || MS.th == null) return;
  if (!/^image\//.test(dosya.type || '')) {
    toast('Yalnız resim gönderilebilir');
    return;
  }
  if (!kimSor()) return;
  const th = MS.th,
    sinir = ekButce(!!th).foto;
  toast('Fotoğraf hazırlanıyor…');
  let durl;
  try {
    durl = await fotoKucult(dosya, 1280, 0.6, sinir);
  } catch (_) {
    toast('Resim açılamadı');
    return;
  }
  if (!veriURL(durl, 'image') || durl.length > sinir) {
    toast('Fotoğraf çok büyük, gönderilemedi');
    return;
  }
  // hazırlanırken konuşmadan çıkıldıysa seçildiği konuşmaya yine gider (önceden sessizce atılıyordu)
  if (MS.th !== th) {
    if (await msjKuyruga({ tur: 'foto', durl, txt: '', kime: th }))
      toast('Fotoğraf gönderiliyor: ' + (th ? kisiBilgi(th).ad : 'Konvoy – herkes'));
    return;
  }
  const g = $('msjGir'),
    txt = g.value.trim().slice(0, 2000),
    yt = MS.yt ? Object.assign({}, MS.yt) : null;
  if (await msjKuyruga({ tur: 'foto', durl, txt, kime: th, yt })) {
    g.value = '';
    taslakYaz(th, '');
    yanitKapat();
    asagiKaydir();
  }
  yazmaGuncelle();
}
$('msjYaz').addEventListener('submit', e => {
  e.preventDefault();
  thGonder();
});
$('msjGir').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    thGonder();
  }
});
$('msjGir').addEventListener('input', () => {
  yazmaGuncelle();
  clearTimeout(KN.taslakZ);
  const th = MS.th;
  KN.taslakZ = setTimeout(() => {
    if (MS.th === th) taslakYaz(th, $('msjGir').value);
  }, 400);
});
$('msjGir').addEventListener('focus', () => {
  yazmaGuncelle();
  // klavye açılırken akış sonda kalsın
  if (KN.altta) setTimeout(() => KN.altta && asagiKaydir(), 300);
});
$('msjGir').addEventListener('blur', () => setTimeout(yazmaGuncelle, 150));
$('msjHizli').addEventListener('click', e => {
  const b = e.target.closest('[data-h]');
  if (b) thGonder(b.dataset.h);
});
$('msjFotoB').addEventListener('click', () => kimSor() && $('msjFotoIn').click());
$('msjFotoIn').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  thFoto(f);
});
$('msjMik').addEventListener('click', () => sesKayitBasla());
$('skIptal').addEventListener('click', () => {
  if (!KY.r) return;
  sesKayitBitir(false);
  toast('Kayıt silindi');
});
$('skGonder').addEventListener('click', () => sesKayitBitir(true));
$('msjGirissizB').addEventListener('click', () => hesapAc());
