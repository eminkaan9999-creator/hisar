// ===== Hesap girişi (ad + şifre) =====
const hesapVar = () => {
  const h = store.get('it_hesap');
  return !!(h && h.c && h.onay !== 'bekliyor' && h.onay !== 'red' && h.kural !== false);
};
function hesapAc() {
  setTimeout(() => {
    try {
      hesapDurumGoster();
    } catch (_) {}
  }, 0);
  $('ovMenu').classList.remove('open');
  if (!hesapVar())
    document.querySelectorAll('.ov.open').forEach(x => {
      if (x.id !== 'ovHesap' && x.id !== 'kur') x.classList.remove('open');
    });
  $('hsKapat').hidden = !hesapVar();
  $('ovHesap').classList.add('open');
  $('hsDur').textContent = '';
  setTimeout(() => {
    try {
      $($('hsAd').value ? 'hsSifre' : 'hsAd').focus();
    } catch (_) {}
  }, 300);
}
const VARS_KANAL = '0fbc7731e253308b5dcd3bd8';
let KB = null;
async function hesapTuret(ad, sifre) {
  const k = (await pushKimlik()) || { kanal: VARS_KANAL, jeton: null };
  const base = k.kanal + '|' + ad.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(sifre), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
  const tz = t => new TextEncoder().encode(t + base);
  const dog = hex(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: tz('hisar-auth|'), iterations: 150000 }, km, 256)
  );
  const sar = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: tz('hisar-wrap|'), iterations: 150000 },
    km,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  return { k, dog, sar };
}
async function hesapIslem(islem, yenidenAd) {
  let ad = $('hsAd').value.trim().replace(/\s+/g, ' '),
    sifre = $('hsSifre').value,
    profil = null,
    girisAd = '';
  if (islem === 'kayit') {
    profil = profilOku('hs');
    const e_ = profilHata(profil);
    if (e_) {
      $('hsDur').textContent = e_;
      return;
    }
    girisAd = trBas(profil.adi) + ' ' + trBas(profil.soyadi);
    ad = gorAd(profil);
  } else {
    if (yenidenAd) ad = yenidenAd;
    if (!ad) {
      $('hsDur').textContent = 'Adınızı ve soyadınızı yazın';
      return;
    }
  }
  if (!sifre) {
    $('hsDur').textContent = 'Şifre yazın';
    return;
  }
  if (islem === 'kayit') {
    if (sifre.length < 4) {
      $('hsDur').textContent = 'Şifre en az 4 karakter olmalı';
      return;
    }
    if (sifre !== $('hsSifre2').value) {
      $('hsDur').textContent = 'Şifreler aynı değil, tekrar yazın';
      return;
    }
  }
  $('hsDur').textContent = islem === 'kayit' ? 'Hesap oluşturuluyor…' : 'Giriş yapılıyor…';
  $('hsGiris').disabled = $('hsKayit').disabled = true;
  try {
    const { k, dog, sar } = await hesapTuret(girisAd || ad, sifre);
    const govde = { islem, kanal: k.kanal, jeton: k.jeton, ad, dogrula: dog };
    if (profil) {
      govde.profil = profil;
      govde.giris = girisAd;
    }
    let yeniAn = null;
    if (islem === 'kayit') {
      const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
      const priv = await crypto.subtle.exportKey('jwk', kp.privateKey),
        pb = await crypto.subtle.exportKey('jwk', kp.publicKey);
      const pub = { kty: 'EC', crv: 'P-256', x: pb.x, y: pb.y },
        iv = crypto.getRandomValues(new Uint8Array(12)),
        ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sar, new TextEncoder().encode(JSON.stringify(priv)));
      const a = new Uint8Array(12 + ct.byteLength);
      a.set(iv);
      a.set(new Uint8Array(ct), 12);
      govde.pub = pub;
      govde.gizli = b64(a);
      yeniAn = { priv, pub };
    }
    if (!CFG) {
      /* kurulum kodu yok: hesapla giriş yapılınca kurulum sunucudan gelir */
      const r2 = await fetch(SB + '/functions/v1/kur', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ islem, ad, dogrula: dog, profil: govde.profil, giris: govde.giris, pub: govde.pub, gizli: govde.gizli })
      });
      const j2 = await r2.json().catch(() => ({}));
      if (j2.bekliyor) {
        KB = { ad: girisAd || ad, dog, sifre };
        kurBekleGoster();
        return;
      }
      if (!j2.kod) {
        $('hsDur').textContent = j2.hata || 'İşlem yapılamadı';
        return;
      }
      $('hsDur').textContent = 'Kurulum yükleniyor…';
      if (!(await kisaLinkYukle(j2.kod))) {
        $('hsDur').textContent = 'Kurulum yüklenemedi, internet bağlantısını kontrol edin';
        return;
      }
      $('kur').classList.remove('open');
      try {
        basla();
      } catch (_) {}
      KB = null;
      if (islem === 'kayit') {
        $('hsGiris').disabled = $('hsKayit').disabled = false;
        hsModAyarla('giris');
        $('hsAd').value = girisAd || ad;
        return hesapIslem('giris');
      }
      const k2 = await pushKimlik();
      govde.kanal = k2.kanal;
      govde.jeton = k2.jeton;
    }
    const r = await fetch(SB + '/functions/v1/hesap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify(govde)
    });
    const j = await r.json();
    if (j && j.yeniden && islem === 'giris' && !yenidenAd) {
      $('hsGiris').disabled = $('hsKayit').disabled = false;
      return hesapIslem('giris', j.yeniden);
    }
    if (!r.ok || !j.c) {
      $('hsDur').textContent = j.hata || 'İşlem yapılamadı';
      return;
    }
    if (islem === 'giris') {
      if (j.gizli && j.pub) {
        const a = ub64(j.gizli);
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, sar, a.slice(12));
        yeniAn = { priv: JSON.parse(new TextDecoder().decode(pt)), pub: j.pub };
      }
    }
    if (yeniAn) store.set('it_ecdh', yeniAn);
    AK.k = null;
    for (const x in OZ) delete OZ[x];
    store.set('it_hesap', {
      ad: j.ad || ad,
      c: j.c,
      kurucu: !!j.kurucu,
      yetkili: !!j.yetkili,
      onay: j.onay || 'onayli',
      kural: j.kural !== false,
      profil: j.profil || profil || null
    });
    setTimeout(() => {
      try {
        yetkiUygula();
        hesapDurumKontrol(true);
      } catch (_) {}
    }, 300);
    if (j.oturum) store.set('it_oturum', j.oturum);
    $('hsSifre').value = '';
    $('hsSifre2').value = '';
    if (!hesapVar()) {
      hesapAc();
      hesapDurumGoster();
      return;
    }
    $('ovHesap').classList.remove('open');
    toast((islem === 'kayit' ? 'Hesap oluşturuldu. ' : '') + 'Hoş geldiniz, ' + (j.ad || ad));
    MS.L = [];
    msjSerit();
    izleyenBildir();
    msjOku();
    if ($('ovMsj').classList.contains('open')) kisiYenile();
    try {
      if (store.get('it_izle') && !CS.izle && watchId == null) izlemeBaslat(true);
      if (aracRol() && store.get('it_aracAktif')) aracBasla();
    } catch (_) {}
  } catch (e) {
    $('hsDur').textContent = 'Bağlantı hatası, tekrar deneyin';
  } finally {
    $('hsGiris').disabled = $('hsKayit').disabled = false;
  }
}
function kurBekleGoster() {
  $('hsDur').textContent = '';
  $('hsForm').hidden = true;
  $('hsBekle').hidden = false;
  $('hsBekleMetin').innerHTML =
    '<b>Başvurunuz alındı.</b> Birliğinizin komutanı onaylayınca uygulama kendiliğinden açılacak; bu ekranı kapatmanıza gerek yok.';
  $('hsDurumB').onclick = kurYokla;
  $('hsCikB').onclick = () => {
    KB = null;
    $('hsBekle').hidden = true;
    $('hsForm').hidden = false;
  };
  clearInterval(kurBekleGoster.iv);
  kurBekleGoster.iv = setInterval(kurYokla, 15000);
}
async function kurYokla() {
  if (!KB || CFG) {
    clearInterval(kurBekleGoster.iv);
    return;
  }
  try {
    const r = await fetch(SB + '/functions/v1/kur', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ islem: 'giris', ad: KB.ad, dogrula: KB.dog })
    });
    const j = await r.json();
    if (j.kod && (await kisaLinkYukle(j.kod))) {
      clearInterval(kurBekleGoster.iv);
      const kb = KB;
      KB = null;
      $('kur').classList.remove('open');
      try {
        basla();
      } catch (_) {}
      $('hsBekle').hidden = true;
      $('hsForm').hidden = false;
      hsModAyarla('giris');
      $('hsAd').value = kb.ad;
      $('hsSifre').value = kb.sifre;
      hesapIslem('giris');
    } else if (j.hata && !j.bekliyor) $('hsBekleMetin').textContent = j.hata;
  } catch (_) {}
}
function hesapCikis() {
  const h = store.get('it_hesap');
  if (!h) return hesapAc();
  if (!confirm(h.ad + ' hesabından çıkılsın mı?')) return;
  store.set('it_hesap', null);
  store.set('it_ecdh', null);
  store.set('it_oturum', null);
  AK.k = null;
  for (const x in OZ) delete OZ[x];
  MS.L = [];
  store.set('it_msjGor', null);
  msjSerit();
  $('ovIzl').classList.remove('open');
  $('hsAd').value = '';
  hesapAc();
}
const kimYaz = k =>
  k && k.ad ? k.ad + ' (' + (k.cz || 'cihaz') + ' · ' + String(k.c || '').toUpperCase() + ')' : 'Adı bilinmiyor (eski sürüm)';
async function izleyenBildir() {
  if (!(CFG && CFG.c) || !store.get('it_hesap')) return;
  const k = kimBilgi();
  let pub = null;
  try {
    pub = (await anahtarCifti()).pub;
  } catch (_) {}
  const pf_ = (store.get('it_hesap') || {}).profil || {};
  await satirYaz('w' + k.c, {
    ad: k.ad || '',
    c: k.c,
    cz: k.cz,
    rol: CS.izle ? 'k' : 'v',
    pub,
    t: Date.now(),
    bl: pf_.bl || undefined,
    tk: pf_.tk || undefined,
    gr: pf_.gorev || undefined,
    og: typeof ogBenim === 'function' ? ogBenim() : undefined
  });
}
setInterval(() => {
  if (CFG && CFG.c && !document.hidden) izleyenBildir();
}, 60000);
setTimeout(() => {
  if (CFG && CFG.c) izleyenBildir();
}, 3000);
async function izleyenler() {
  return (await izleyenlerHam()).filter(o => gercekAd(o.ad));
}
async function izleyenlerHam() {
  try {
    const k = await pushKimlik();
    if (!k) return [];
    const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=like.' + k.kanal + MSJ_EK + 'w*', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const L_ = await r.json();
    const out = [];
    for (const x of L_ || []) {
      try {
        const o = await coz(x.veri);
        if (o && o.c) out.push(Object.assign(o, { st: new Date(x.t).getTime() }));
      } catch (_) {}
    }
    return out.sort((a, b) => b.st - a.st);
  } catch (e) {
    return [];
  }
}
async function izlAc() {
  setTimeout(sahteIzleyenTemizle, 500);
  $('ovMenu').classList.remove('open');
  $('ovIzl').classList.add('open');
  hesapListesi();
  {
    const h = store.get('it_hesap');
    const kd = $('kimDegis');
    kd.classList.add('hesapBtn');
    kd.innerHTML = h
      ? '<span class="hbAv">' +
        esc(basHarf(adDuzelt(h.ad))) +
        '</span><span class="hbM"><b>' +
        esc(adDuzelt(h.ad)) +
        '</b><small>' +
        (h.kurucu ? 'Kurucu hesap' : h.yetkili ? 'Onay yetkilisi' : 'Hesap') +
        '</small></span><span class="hbC">Çıkış yap</span>'
      : 'Hesap girişi yap';
  }
  $('izlListe').textContent = 'Yükleniyor…';
  const L_ = await izleyenler(),
    now = Date.now();
  {
    const gr = [
        ['Şu an çevrimiçi', o => now - o.st < 3 * 60000],
        ['Son 24 saat', o => now - o.st < 864e5],
        ['Daha önce', () => true]
      ],
      kul = new Set();
    let h_ = '';
    for (const [bas, f] of gr) {
      const G = L_.filter(o => !kul.has(o) && f(o));
      G.forEach(o => kul.add(o));
      if (!G.length) continue;
      h_ +=
        '<p class="izB">' +
        bas +
        ' · ' +
        G.length +
        '</p>' +
        G.map(o => {
          const on = now - o.st < 3 * 60000,
            ad = adDuzelt(o.ad) || 'Adsız',
            et = kisiEtiket(o.ad);
          return (
            '<div class="izS' +
            (on ? ' on' : '') +
            '"><span class="izAv">' +
            esc(basHarf(ad)) +
            '<i></i></span><span class="izM"><b>' +
            esc(ad) +
            '</b><small><em class="izR' +
            (et === 'Komutan' ? ' k' : '') +
            '">' +
            esc(et) +
            '</em>' +
            (/android/i.test(o.cz || '') ? 'Android' : /iphone|ios/i.test(o.cz || '') ? 'iPhone' : esc(o.cz || 'Cihaz')) +
            '</small></span><span class="izZ">' +
            (on ? 'çevrimiçi' : onceYaz(o.st)) +
            '</span></div>'
          );
        }).join('');
    }
    $('izlListe').innerHTML = L_.length
      ? h_
      : '<div class="msjBos">Henüz izleyen hesap yok. Uygulamayı kurulum linkiyle açan herkes burada görünür.</div>';
  }
  const M = store.get('it_msjLog') || [];
  $('msjListe').innerHTML = M.length
    ? M.slice()
        .reverse()
        .map(
          m =>
            '<div style="padding:6px 0;border-bottom:1px solid #ffffff14"><b>' +
            hm(m.t) +
            ' · ' +
            esc(kimYaz(m.kim)) +
            '</b><br>' +
            esc(m.txt) +
            (m.cvp ? '<br><span style="color:#5fbf86">Cevap: ' + esc(m.cvp) + '</span>' : '') +
            '</div>'
        )
        .join('')
    : 'Bu telefona gelen mesaj yok.';
}
