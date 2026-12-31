// ===== Mesajlaşma · gönderme: mesaj ve ekli mesaj, gönderilmeyi bekleyenler (çevrimdışı), silme, sabitleme, bildirim =====
// İki yol var:
//  - msjGonder / msjGonderEk: başka alanların çağırdığı doğrudan gönderim. Hemen dener, sonucu (true/false) döndürür;
//    başarısızsa çağıran ne yapacağına kendisi karar verir (ör. yolda bildir kendi kuyruğuna alır).
//  - msjKuyruga: Mesajlar ekranından yazılanlar. Mesaj önce bu telefondaki bekleyenlere girer ve hemen "gönderiliyor"
//    olarak görünür; bağlantı varsa hemen, yoksa bağlantı gelince sırayla gider (aynı kimlikle: iki kez yazılmaz).

// Bildirim metinleri içeriksizdir (R3-04): mesajın kendisi ve gönderenin adı yalnız şifreli satırda durur. Tek ayrık konum
// iletisidir (486, kullanıcının istediği): bildirimde gönderenin adı yazar ("📍 <ad> konumunu gönderdi"), yer yine yalnız şifreli satırda
const MSJ_BILDIRIM = {
  metin: 'Yeni mesaj (Konvoy)',
  ses: 'Yeni sesli mesaj (Konvoy)',
  foto: 'Yeni fotoğraf (Konvoy)',
  ozel: 'Size özel yeni mesaj',
  ozelSes: 'Size özel sesli mesaj',
  ozelFoto: 'Size özel fotoğraf',
  mola: 'Yeni mesaj: konvoyun mola yeri belli oldu',
  molaYok: 'Yeni mesaj: konvoyun mola yeri kaldırıldı'
};

// Gönderen bilgisi (satıra yazılan): ad, kod, cihaz, açık anahtar
async function msjKimlik(kim) {
  return { ad: kim.ad, c: kim.c, cz: kim.cz, pub: (await anahtarCifti()).pub };
}
// Özel mesajın alıcısı (açık anahtarı bilinen kişi); bilinmiyorsa null. Rehberden ya da araç kaydından tamamlanır.
function msjHedef(c) {
  if (!c) return null;
  const h = kendi(MS.kisi, c);
  if (h && pubNormal(h.pub)) return h;
  const k = kisiBilgi(c);
  if (!k.pub) {
    // kişi listesi henüz okunamadı (çevrimdışı açılış): bu kişiyle çözülebilmiş son özel mesajdaki anahtar kullanılır
    const m = MS.L.filter(x => x.ozel && ((x.kim && x.kim.c === c && x.kim.pub) || (x.to && x.to.c === c && x.to.pub))).pop();
    if (m) k.pub = m.kim.c === c ? m.kim.pub : m.to.pub;
  }
  if (!k.pub) return h || null;
  const y = Object.assign({}, h || {}, { c, ad: (h && h.ad) || k.ad, pub: k.pub, rol: (h && h.rol) || k.rol || '' });
  MS.kisi[c] = y;
  return y;
}
// Bir mesaj kaydını kurar ve yazar: {ok, hata, durum, o} — o, ekranda gösterilecek açık kayıttır
async function msjYolla(x) {
  const hedef = x.kime ? msjHedef(x.kime) : null;
  if (x.kime && (!hedef || !pubNormal(hedef.pub))) return { ok: false, hata: 'alici', hedef };
  const o = Object.assign({ id: x.id, t: x.t, kim: await msjKimlik(x.kim), rol: benimRol() }, x.ek || {});
  if (hedef) {
    o.to = { c: hedef.c, ad: hedef.ad || '', rol: hedef.rol || '', pub: pubNormal(hedef.pub) };
    try {
      o.oz = await ozelSifrele(o.to.pub, x.txt);
    } catch (e) {
      return { ok: false, hata: e && e.name === 'RangeError' ? 'buyuk' : 'sifre' };
    }
  } else o.txt = x.txt;
  const silh = await silOzet(x.id);
  const r = await satirGonder('c' + x.id, o, silh ? { silh } : null);
  if (!r.ok) return r;
  // çok eski sürümler komutanın konvoya yazdığını yalnız "m" satırından okur
  if (!hedef && o.rol === 'k' && x.txt && !x.ek) satirYaz('m', { id: o.t, txt: x.txt, t: o.t, kim: o.kim, yeni: 1 });
  const a = Object.assign({}, o, { txt: x.txt });
  delete a.oz;
  if (hedef) a.ozel = 1;
  return { ok: true, o: a, hedef };
}
// Gönderilen mesajı yerel listeye ekler (sunucudan okunmayı beklemeden "iletildi" görünür)
function msjEkle(a) {
  const S = (MS.sunucuL = (MS.sunucuL || []).filter(m => m.id !== a.id));
  S.push(a);
  S.sort((p, q) => p.t - q.t);
  MS.sunucuBen = kimBilgi().c;
  MS.yeniGiden.set(a.id, Date.now());
  msjGorEkle([a.id]);
  msjListeKur();
  msjEkranGuncelle();
}
// Gönderilen mesaj için içeriksiz bildirim (özel mesaj yalnız alıcıya; form iletisinin bildirimi formIletisi'ndedir)
function msjBildir(a, hedef) {
  if (a.kf) return;
  // konum iletisi (486): bildirimde yalnız gönderen ve "konumunu gönderdi"; yer, MGRS ve koordinat şifreli satırda kalır
  if (konumMesajiMi(a.txt)) {
    pushHedef(konumBildirimMetni(a), hedef ? { kime: [hedef.c] } : null);
    return;
  }
  if (myMi(a.txt) && !hedef) return void pushHedef(/^☕ MOLA YERİ K/.test(a.txt) ? MSJ_BILDIRIM.molaYok : MSJ_BILDIRIM.mola);
  const tur = a.ses ? 'Ses' : a.foto ? 'Foto' : '';
  if (hedef) pushHedef(MSJ_BILDIRIM['ozel' + tur] || MSJ_BILDIRIM.ozel, { kime: [hedef.c] });
  else pushHedef(a.ses ? MSJ_BILDIRIM.ses : a.foto ? MSJ_BILDIRIM.foto : MSJ_BILDIRIM.metin);
}
// Başarısız gönderimin kullanıcıya açıklaması
function msjHataMetni(r) {
  if (r.hata === 'alici') return 'Bu kişiye özel mesaj gönderilemiyor (uygulaması eski ya da hesabı bulunamadı)';
  if (r.hata === 'buyuk') return 'Mesaj çok büyük, gönderilemedi';
  if (r.hata === 'kurulum') return 'Mesaj için önce kuruluma katılın';
  if (r.hata === 'baglanti' || !r.durum) return 'Mesaj gönderilemedi, bağlantıyı kontrol edin';
  return 'Mesaj gönderilemedi: ' + String(r.hata || 'sunucu hatası').slice(0, 80);
}

// ---- doğrudan gönderim (başka alanların kullandığı) ----
// Metin mesajı gönderir; kime: '' konvoy, '<kod>' kişiye özel. Gönderildiyse true. id: yeniden denenen iletinin kimliği (yanıtı
// yolda kaybolmuş ileti ikinci kez yazılmaz) · sessiz: uygulamanın kendi haberi, ekrana yazı çıkmaz (gitmezse çağıran yeniden dener)
async function msjGonder(txt, kime, id, sessiz) {
  txt = String(txt || '')
    .trim()
    .slice(0, 2000);
  if (!txt) return false;
  const kim = kimSor();
  if (!kim) {
    if (!sessiz) toast('Mesaj göndermek için hesabınızla giriş yapın');
    return false;
  }
  const kc = kime !== undefined && kime !== null ? kime : ($('msjKime') && $('msjKime').value) || '';
  const r = await msjYolla({ id: id || yeniId(), t: Date.now(), txt, kime: kc, kim });
  if (!r.ok) {
    if (!sessiz) toast(r.hata === 'alici' && !r.hedef ? 'Alıcı bulunamadı; listeyi yenileyip tekrar deneyin' : msjHataMetni(r));
    return false;
  }
  msjEkle(r.o);
  if (!sessiz) toast(r.hedef ? 'Özel mesaj gönderildi: ' + (adDuzelt(r.hedef.ad) || 'alıcı') : 'Mesaj gönderildi');
  msjBildir(r.o, r.hedef);
  if (CS.izle) izleyenBildir();
  return true;
}
// Ekli mesaj gönderir (fotoğraf, sesli mesaj, form, alıntılı yanıt): ek = {foto} | {ses, sn} | {kf} | {yt}
async function msjGonderEk(txt, kime, ek) {
  txt = String(txt || '')
    .trim()
    .slice(0, 2000);
  const kim = kimSor();
  if (!kim) {
    toast('Önce hesabınızla giriş yapın');
    return false;
  }
  const r = await msjYolla({ id: yeniId(), t: Date.now(), txt, kime: kime || '', kim, ek: ek || {} });
  if (!r.ok) {
    toast(msjHataMetni(r));
    return false;
  }
  msjEkle(r.o);
  msjBildir(r.o, r.hedef);
  return true;
}
// Bildirim gönderir (hedef: {kime:[kod]} | {yonetici:1} …); gönderen kendisi hariç. true: sunucu aldı
async function pushHedef(metin, hedef, baslik) {
  const k = await pushKimlik();
  if (!k) return false;
  try {
    const r = await fetch(SB + '/functions/v1/bildir', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify(
        Object.assign({ kanal: k.kanal, jeton: k.jeton, baslik: baslik || 'HİSAR İntikal Takip', metin, haric: kimBilgi().c }, hedef || {})
      )
    });
    return r.ok;
  } catch (_) {
    return false;
  }
}

// ---- gönderilmeyi bekleyenler (Mesajlar ekranından yazılanlar) ----
// Bekleyen kaydın ekranda görünen hâli
function bekleyenMesaj(x) {
  const kim = kimBilgi(),
    m = { id: x.id, t: x.t, kim: { ad: kim.ad, c: x.hc }, rol: benimRol(), txt: x.txt || '', bekliyor: 1 };
  if (x.kime) {
    m.to = { c: x.kime, ad: kisiBilgi(x.kime).ad };
    m.ozel = 1;
  }
  if (x.yt) m.yt = x.yt;
  if (x.kf) m.kf = x.kf;
  if (x.tur === 'foto') m.foto = x.rid;
  if (x.tur === 'ses') {
    m.ses = x.rid;
    m.sn = x.sn;
  }
  if (x.hata) m.hata = x.hata;
  return m;
}
// Bu hesabın bekleyen mesajlarını depodan okuyup listeye katar (açılışta ve hesap değişince)
async function kuyrukYukle() {
  const k = await pushKimlik(),
    kim = kimBilgi();
  if (!k || !kim.hesap) {
    MS.bekleyen = [];
    return;
  }
  const L_ = await kuyrukOku(k.kanal + MSJ_EK);
  MS.bekleyen = L_.filter(x => x.hc === kim.c).map(x => {
    if (x.durl && x.rid && !FOTO.has(x.rid)) fotoOnbellek(x.rid, x.durl);
    return bekleyenMesaj(x);
  });
  msjListeKur();
  msjEkranGuncelle();
}
// Mesajlar ekranından yazılanı bekleyenlere ekler ve göndermeyi başlatır; eklendiyse kimliği, eklenemediyse false
// x: {tur: 'metin'|'foto'|'ses', txt, kime, yt, durl, sn, kf: iliştirilen form, pb: gidince çıkacak bildirim (pushHedef'in girdileri)}
async function msjKuyruga(x) {
  const kim = kimSor();
  if (!kim) {
    toast('Mesaj göndermek için hesabınızla giriş yapın');
    return false;
  }
  const k = await pushKimlik();
  if (!k) {
    toast('Mesaj için önce kuruluma katılın');
    return false;
  }
  if (x.kime) {
    let h = msjHedef(x.kime);
    if (!h || !pubNormal(h.pub)) {
      await kisiYenile();
      h = msjHedef(x.kime);
    }
    if (!h || !pubNormal(h.pub)) {
      toast(msjHataMetni({ hata: 'alici' }));
      return false;
    }
  }
  const o = {
    id: yeniId(),
    kanal: k.kanal + MSJ_EK,
    hc: kim.c,
    sira: Date.now(),
    t: Date.now(),
    tur: x.tur || 'metin',
    txt: String(x.txt || '').slice(0, 2000),
    kime: x.kime || ''
  };
  if (x.yt) o.yt = x.yt;
  if (x.kf) Object.assign(o, { kf: x.kf, pb: x.pb });
  if (o.tur !== 'metin') {
    o.rid = yeniId();
    o.durl = x.durl;
    if (o.tur === 'ses') o.sn = x.sn;
    fotoOnbellek(o.rid, x.durl);
  }
  await kuyrukYaz(o);
  (MS.bekleyen = MS.bekleyen || []).push(bekleyenMesaj(o));
  msjGorEkle([o.id]);
  msjListeKur();
  msjEkranGuncelle();
  kuyrukIsle();
  return o.id;
}
/* Uygulamanın kendi haberi (rota dışı, sürüş süresi, izinsiz hareket, durdurma uyarısı): bekleyen mesajlara girer, çekim yoksa bağlantı gelince
   yazıldığı saatle gider. msjGonder'le gidiyordu; o an çekim yoksa haber kimseye ulaşmadan kayboluyordu (v259). Hesap ya da kurulum yoksa
   sessizce false */
async function haberGonder(txt, kime) {
  if (!kimBilgi().hesap || !(await pushKimlik())) return false;
  try {
    return await msjKuyruga({ txt, kime: kime || '' });
  } catch (_) {
    return msjGonder(txt, kime || '', undefined, true); // telefonun deposu açılamadı
  }
}
// Kuyruğa giren ileti gerçekten gitti mi: gidince true; ms içinde gitmediyse, bağlantı yoksa ya da geri çevrildiyse false ("gönderildi"
// yalnız gidince denir, v259)
async function kuyrukGitti(id, ms) {
  for (const son = Date.now() + ms; ;) {
    const m = (MS.bekleyen || []).find(x => x.id === id);
    if (!m) return true;
    if (m.hata || navigator.onLine === false || Date.now() > son) return false;
    await new Promise(r => setTimeout(r, 200));
  }
}
/* Form ya da başvuru iletisi ve bildirimi (kf: formun kimliği; pb: bildirimin metni, alıcısı, başlığı). Hemen gitmezse bekleyenlerdedir, bağlantı
   gelince gider (v259: onay haberi yolda kaybolunca "gönderene kendiniz bildirin" deniyordu). 1: gitti · 2: bekliyor · 0: olmadı */
async function formIletisi(txt, kf, pb) {
  let id;
  try {
    id = await msjKuyruga({ txt, kf, pb });
  } catch (_) {
    // telefonun deposu açılamadı
    if (!(await msjGonderEk(txt, null, { kf }).catch(() => false))) return 0;
    pushHedef(...pb);
    return 1;
  }
  return !id ? 0 : (await kuyrukGitti(id, 8000)) ? 1 : 2;
}
// Bekleyenleri sırayla gönderir (aynı anda tek iş; bağlantı yoksa sıradakiyle durur, sonra yeniden denenir)
function kuyrukIsle() {
  if (MS.kuyrukP) {
    MS.kuyrukTekrar = 1;
    return MS.kuyrukP;
  }
  MS.kuyrukTekrar = 0;
  MS.kuyrukP = (async () => {
    try {
      const k = await pushKimlik(),
        kim = kimBilgi();
      if (!k || !kim.hesap) return;
      for (let n = 0; n < 100; n++) {
        const L_ = (await kuyrukOku(k.kanal + MSJ_EK)).filter(x => x.hc === kim.c && !x.hata);
        if (!L_.length) break;
        if (!(await kuyrukGonder(L_[0]))) break;
      }
    } catch (_) {
    } finally {
      MS.kuyrukP = null;
      if (MS.kuyrukTekrar) setTimeout(kuyrukIsle, 0);
    }
  })();
  return MS.kuyrukP;
}
// Bekleyen bir mesajı gönderir; sıradakine geçilebilirse true (gitti ya da kalıcı hata), bağlantı yoksa false
async function kuyrukGonder(x) {
  const kim = kimBilgi();
  if (!kim.hesap || kim.c !== x.hc) return false;
  const bitir = async (r, hedef) => {
    if (r.ok) {
      // bildirim satır yazılır yazılmaz gider (yerel kuyruk temizliğini beklemez)
      msjBildir(r.o, hedef);
      if (x.pb) pushHedef(...x.pb);
      await kuyrukSil(x.id);
      MS.bekleyen = (MS.bekleyen || []).filter(m => m.id !== x.id);
      msjEkle(r.o);
      if (CS.izle) izleyenBildir();
      return true;
    }
    const kalici =
      r.hata === 'buyuk' ||
      r.hata === 'alici' ||
      r.hata === 'sifre' ||
      (r.durum >= 400 && r.durum < 500 && r.durum !== 408 && r.durum !== 429);
    if (!kalici) return false;
    x.hata = r.hata === 'buyuk' ? 'buyuk' : r.hata === 'alici' ? 'alici' : 'sunucu';
    await kuyrukYaz(x);
    MS.bekleyen = (MS.bekleyen || []).map(m => (m.id === x.id ? bekleyenMesaj(x) : m));
    msjListeKur();
    msjEkranGuncelle();
    toast(msjHataMetni(r));
    return true;
  };
  let hedef = null;
  if (x.kime) {
    hedef = msjHedef(x.kime);
    if (!hedef || !pubNormal(hedef.pub)) {
      await kisiYenile();
      hedef = msjHedef(x.kime);
    }
    if (!hedef || !pubNormal(hedef.pub)) return bitir({ ok: false, hata: izleyenlerHam.hata ? 'baglanti' : 'alici' });
  }
  const ek = {};
  if (x.tur === 'foto' || x.tur === 'ses') {
    if (!x.yuklendi) {
      const r = await ekGonder(x.durl, hedef, x.tur === 'ses' ? 'ses' : '', x.rid);
      if (!r.ok) return bitir(r);
      x.yuklendi = 1;
      await kuyrukYaz(x);
    }
    if (x.tur === 'foto') ek.foto = x.rid;
    else Object.assign(ek, { ses: x.rid, sn: x.sn });
  }
  if (x.yt) ek.yt = x.yt;
  if (x.kf) ek.kf = x.kf;
  if (Date.now() - x.t > 2 * 60000) ek.yz = x.t; // bağlantı yokken yazılmıştı: "00.53’te yazıldı"
  const r = await msjYolla({ id: x.id, t: Date.now(), txt: x.txt || '', kime: x.kime, kim, ek: Object.keys(ek).length ? ek : null });
  return bitir(r, hedef);
}
// Kalıcı hata almış bekleyen mesajı yeniden dener
async function kuyrukYenidenDene(id) {
  const k = await pushKimlik();
  if (!k) return;
  const x = (await kuyrukOku(k.kanal + MSJ_EK)).find(y => y.id === id);
  if (!x) return;
  delete x.hata;
  x.sira = Date.now();
  await kuyrukYaz(x);
  MS.bekleyen = (MS.bekleyen || []).map(m => (m.id === id ? bekleyenMesaj(x) : m));
  msjListeKur();
  msjEkranGuncelle();
  kuyrukIsle();
}

// ---- silme ----
// Kurucunun sunucu işlemi (tek satır ya da hepsi); oturum düştüyse giriş penceresini açar. Başarılıysa sunucunun yanıtı.
async function kurucuSil(govde, sessiz) {
  const k = await pushKimlik(),
    h = store.get('it_hesap'),
    o = store.get('it_oturum');
  if (!k || !h) return null;
  if (!o) {
    hesapYenidenGiris('Kurucu işlemi için bir kez yeniden giriş yapın.');
    return null;
  }
  try {
    const r = await msjIstek(SB + '/functions/v1/konum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify(Object.assign({ kanal: k.kanal, jeton: k.jeton, sil: 1, kurucu: 1, c: h.c, oturum: o }, govde))
    });
    const j = await r.json();
    if (j.oturum === 0) {
      store.set('it_oturum', null);
      hesapYenidenGiris(typeof j.hata === 'string' ? j.hata : '');
      return null;
    }
    if (j.hata) {
      if (!sessiz) toast(String(j.hata).slice(0, 120));
      return null;
    }
    return j;
  } catch (_) {
    if (!sessiz) toast('Bağlantı hatası');
    return null;
  }
}
// Mesajı listeden kaldırır (sunucudan silindiyse ya da bu telefonda gizlendiyse)
function msjKaldir(id, gizle_) {
  if (gizle_) {
    const g = msjGizli();
    g.ids.push(id);
    store.set('it_msjGiz', { ids: g.ids.slice(-500), t: g.t });
  }
  MS.sunucuL = (MS.sunucuL || []).filter(x => x.id !== id);
  MS.bekleyen = (MS.bekleyen || []).filter(x => x.id !== id);
  MS.silinen.set(id, Date.now());
  MS.yeniGiden.delete(id);
  pushKimlik().then(k => k && depoSatirSil(k.kanal + MSJ_EK, ['c' + id]));
  msjListeKur();
  msjEkranGuncelle();
}
// Mesajı siler: kendi mesajı ya da kurucuysa herkesten (eki de silinir, R3-20), başkasınınki yalnız bu telefondan
async function msjSil(m) {
  const benC = kimBilgi().c,
    gercek = MSJ_ID.test(m.id || ''),
    ekId = m.foto || m.ses || '';
  if (m.bekliyor) {
    if (
      !(await onay('Bekleyen mesaj silinsin mi?', 'Henüz gönderilmemiş mesaj gönderilmez, bu telefondan silinir.', {
        evet: 'Sil',
        tehlike: true
      }))
    )
      return;
    await kuyrukSil(m.id);
    msjKaldir(m.id, false);
    return;
  }
  if (kurucuMu() && gercek) {
    if (
      !(await onay('Mesaj herkesten silinsin mi?', 'Kurucu olarak bu mesajı bütün telefonlardan silersiniz. Geri alınamaz.', {
        evet: 'Sil',
        tehlike: true
      }))
    )
      return;
    const j = await kurucuSil({ ek: MSJ_EK + 'c' + m.id });
    if (!j) return;
    if (ekId) kurucuSil({ ek: MSJ_EK + 'r' + ekId });
    toast('Mesaj herkesten silindi');
    msjKaldir(m.id, false);
    return;
  }
  if (msjBenim(m, benC) && gercek) {
    if (!(await onay('Mesaj herkesten silinsin mi?', 'Mesaj bütün telefonlardan silinir. Geri alınamaz.', { evet: 'Sil', tehlike: true })))
      return;
    const ok = await satirSil('c' + m.id);
    if (ok) {
      if (ekId) satirSil('r' + ekId);
      toast('Mesaj herkesten silindi');
      msjKaldir(m.id, false);
      return;
    }
    if (
      !(await onay('Sunucudan silinemedi', 'Eski bir mesaj olabilir ya da bağlantı yok. Yalnız bu telefondan kaldırılsın mı?', {
        evet: 'Kaldır',
        tehlike: true
      }))
    )
      return;
  } else if (
    !(await onay('Mesaj sizden gizlensin mi?', 'Başkasının mesajı yalnız bu telefondan kaldırılır; diğerleri görmeye devam eder.', {
      evet: 'Gizle'
    }))
  )
    return;
  msjKaldir(m.id, true);
}
// Bütün mesajları temizler: kurucu herkesten siler; diğerleri kendi mesajlarını herkesten siler, gelenleri gizler
async function msjTemizle() {
  const k = await pushKimlik();
  if (kurucuMu()) {
    if (
      !(await onay(
        'Bütün mesajlar herkesten silinsin mi?',
        'Kurucu olarak kurulumdaki bütün mesajları ve ekleri silersiniz. Geri alınamaz.',
        { evet: 'Hepsini sil', tehlike: true }
      ))
    )
      return;
    const j = await kurucuSil({ hepsi: 1, onek: MSJ_EK });
    if (!j) return;
    store.set('it_msjGiz', { ids: [], t: 0 });
    store.set('it_msjLog', []);
    if (k) depoTemizle(k.kanal + MSJ_EK);
    MS.sunucuL = [];
    msjListeKur();
    msjEkranGuncelle();
    toast('Bütün mesajlar herkesten silindi (' + (+j.silindi || 0) + ')');
    return;
  }
  const benC = kimBilgi().c,
    benim = (MS.sunucuL || []).filter(m => msjBenim(m, benC) && MSJ_ID.test(m.id));
  if (
    !(await onay(
      'Bütün mesajlar temizlensin mi?',
      'Gönderdiğiniz ' + benim.length + ' mesaj herkesten silinir; size gelenler yalnız bu telefondan kaldırılır.',
      { evet: 'Temizle', tehlike: true }
    ))
  )
    return;
  let n = 0;
  for (const m of benim) {
    if (await satirSil('c' + m.id)) {
      n++;
      if (m.foto || m.ses) satirSil('r' + (m.foto || m.ses));
    }
  }
  // sınır, okunan en yeni satırın sunucudaki saatidir: telefonun saati ileriyse sonraki emirler de gizleniyordu (v259)
  store.set('it_msjGiz', { ids: [], t: Math.max(msjGizli().t, ...(MS.sunucuL || []).map(m => m.sz || 0)) || Date.now() });
  store.set('it_msjLog', []);
  if (k) depoTemizle(k.kanal + MSJ_EK);
  MS.sunucuL = [];
  msjListeKur();
  msjEkranGuncelle();
  toast('Temizlendi' + (n ? ' · ' + n + ' mesajınız herkesten silindi' : ''));
}

// ---- sabitleme: konuşmanın üstünde görünen mesaj (eski sürümler metinsiz kaydı görmezden gelir) ----
// Konuşmanın sabitleme kayıtları (zamana göre)
function pinSatirlari(th) {
  const benC = kimBilgi().c;
  return (MS.pinL || []).filter(o =>
    th === '' ? !o.to : !!o.to && ((o.kim && o.kim.c === benC && o.to.c === th) || (o.kim && o.kim.c === th && o.to.c === benC))
  );
}
// Konuşmada şu an sabitlenmiş kayıt (yoksa null)
function pinOf(th) {
  const L_ = pinSatirlari(th),
    s = L_[L_.length - 1];
  return s && s.pin && s.pin !== '-' ? s : null;
}
// Mesajı sabitler (mid) ya da sabitlemeyi kaldırır ('')
async function pinYaz(th, mid) {
  const kim = kimSor();
  if (!kim) return;
  const id = yeniId(),
    o = { id, t: Date.now(), kim: { ad: kim.ad, c: kim.c }, rol: benimRol(), pin: mid || '-' };
  if (th) o.to = { c: th, ad: kisiBilgi(th).ad || '' };
  const silh = await silOzet(id);
  if (!(await satirYaz('c' + id, o, silh ? { silh } : null))) {
    toast('Kaydedilemedi, bağlantıyı kontrol edin');
    return;
  }
  MS.pinL = (MS.pinL || []).concat([o]);
  msjEkranGuncelle();
  toast(mid ? 'Mesaj sabitlendi' : 'Sabitleme kaldırıldı');
}

// ---- bildirim aboneliği hesaba bağlanır (kişiye özel bildirim için) ----
// Telefonun bildirim aboneliğini hesap koduna bağlar (değişmediyse istek gitmez)
async function aboneBagla() {
  try {
    const h = store.get('it_hesap');
    if (!h || !h.c || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !reg.pushManager) return;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    const k = await pushKimlik();
    if (!k) return;
    const j = sub.toJSON();
    if (store.get('it_aboneC') === h.c + '|' + j.endpoint.slice(-24)) return;
    const r = await fetch(SB + '/functions/v1/bildir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, abone: 1, endpoint: j.endpoint, c: h.c })
    });
    const o = await r.json();
    if (o.bagli) store.set('it_aboneC', h.c + '|' + j.endpoint.slice(-24));
  } catch (_) {}
}
// abonelik açılıştan 7 sn sonra, sonra uygulama görünürken 10 dakikada bir tazelenir (sunucu sözleşmesi, v220 ile aynı)
setTimeout(() => {
  if (CFG && CFG.c) aboneBagla();
}, 7000);
setInterval(() => {
  if (!document.hidden && CFG && CFG.c) aboneBagla();
}, 10 * 60000);
// açılışta bekleyen mesajlar listeye katılır (gönderim ilk başarılı okumadan sonra başlar)
setTimeout(() => {
  if (CFG && CFG.c) kuyrukYukle();
}, 1500);
