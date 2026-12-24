// ===== Canlı konum paylaşımı (yaya ya da araç, Google canlı konum gibi) =====
const CK = { w: null, ll: null, sp: null, acc: null, son: 0, t: 0, basT: 0, gitT: 0, basliyor: 0 }; // gitT: son başarılı gönderim · basliyor: diğer cihaza bakılıyor
// Paylaşımda görünen kısa ad
function adKisa(ad) {
  ad = adDuzelt(ad || '');
  return ad || 'Personel';
}
/* Kendi canlı konum satırını yazar (ayril: paylaşım bitti); cid aynı hesabın iki cihazını ayırır (R3-24).
   Yazmadan önce satıra bakılır: aynı hesabın başka cihazı paylaşımı bu cihazdan sonra başlattıysa bu telefon bırakır
   (yazdıktan sonra bakılsa her zaman kendi yazdığını görürdü; iki cihaz aynı satıra sırayla yazıp haritada zıplardı) */
async function canliGonder(ayril) {
  if ((!CK.ll && !ayril) || AR.w != null) return; // satır artık aracındır (480)
  CK.son = Date.now();
  if (!ayril && (await canliBaskaCihaz(true))) {
    if (CK.w != null) canliDurdur(true);
    return;
  }
  const k = kimBilgi(),
    an = Date.now(),
    yas = CK.t ? an - CK.t : 0; // GPS kesildiyse son konum yeniymiş gibi yazılmaz
  const ok = await satirYaz('v' + k.c, {
    c: k.c,
    ad: k.ad || '',
    plaka: adKisa(k.ad),
    tip: 'Personel',
    gorev: 'Canlı konum',
    tur: 'kisi',
    varis: '',
    pub: (AK.k && AK.k.pub) || (store.get('it_ecdh') || {}).pub || '',
    kom: k.ad || '',
    tel: '',
    ll: CK.ll || null,
    sp: yas > 30000 ? 0 : CK.sp,
    acc: CK.acc,
    t: yas > 60000 && !ayril ? CK.t : an,
    yt: an,
    ayril: !!ayril,
    cid: cihazKimlik(),
    bas: CK.basT,
    yk: ayril ? undefined : ykOzetGuvenli(),
    ia: await izciKisiAnahtar()
  });
  if (ok) {
    CK.gitT = Date.now();
    CS.vYt = an;
  }
  if (ayril && ok) store.del('it_canliBit');
  if (!ayril && ok && Date.now() - (store.get('it_canliSon') || 0) > 60000) store.set('it_canliSon', Date.now());
}
/* Çekim yokken durdurulan paylaşımın son satırı ("ayrıldı") bağlantı gelince yazılır: öbür telefonlarda kişi "Sinyal yok" diye kalıyordu
   (v259). it_canliBit: durduranın hesabı; paylaşım yeniden açıldıysa ya da araca geçildiyse yazılmaz */
function canliBitGonder() {
  const c = store.get('it_canliBit');
  if (!c || navigator.onLine === false) return;
  if (CK.w != null || AR.w != null || c !== (kimBilgi() || {}).c) return store.del('it_canliBit');
  canliGonder(true);
}
/* Aynı hesabın başka bir cihazı son 2 dakikada canlı konum yazmış mı (R3-24). sonra: yalnız bu cihazdan SONRA başlamış
   paylaşım sayılır (iki cihaz birbirini durdurmasın; son başlatan kazanır) */
async function canliBaskaCihaz(sonra) {
  try {
    const k = kimBilgi();
    const o = k && k.c ? await satirOku('v' + k.c) : null;
    if (!(o && !o.ayril && o.ll && o.cid && o.cid !== cihazKimlik() && Date.now() - o.t < 2 * 60000)) return false;
    return !sonra || (o.bas || 0) > CK.basT;
  } catch (_) {
    return false;
  }
}
// Canlı konum paylaşımını başlatır (sessiz: açılışta kendiliğinden sürdürme)
async function canliBasla(sessiz) {
  if (!kimSor(false)) {
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  if (AR.w != null) {
    toast('Zaten araç olarak konumunuz paylaşılıyor');
    return;
  }
  if (CK.w != null) {
    canliSerit();
    return;
  }
  if (CK.basliyor) return; // yavaş hatta ikinci dokunuş ikinci (durdurulamayan) paylaşım açmasın
  CK.basliyor = 1;
  try {
    if (await canliBaskaCihaz()) {
      if (sessiz) return;
      if (
        !(await onay(
          'Canlı konum diğer cihazınızda açık',
          'Paylaşım bu telefona alınsın mı? Diğer cihaz paylaşımı kendiliğinden bırakır.',
          {
            evet: 'Bu telefona al'
          }
        ))
      )
        return;
    }
  } finally {
    CK.basliyor = 0;
  }
  if (CK.w != null || AR.w != null) return;
  try {
    CK.w = konumIzle(
      p => {
        if (!fixIyiMi(FS_CK, p, FS_CK)) return;
        CK.ll = [p.coords.latitude, p.coords.longitude];
        CK.sp = p.coords.speed > 0.7 ? p.coords.speed : 0;
        CK.acc = p.coords.accuracy;
        CK.t = Date.now();
        yolKaydiEkle(CK.ll, p.timestamp || Date.now(), p.coords.accuracy, p.coords.speed);
        if (Date.now() - CK.son > (CK.sp > 1.5 ? 12000 : 25000)) canliGonder();
        canliSerit();
      },
      e => {
        /* izin yok: paylaşım "açık" görünüp konum göndermeden kalmasın; durur ve nasıl açılacağı yazılır (302) */
        if (e && e.code === 1 && CK.w != null) {
          canliDurdur();
          konumIzinYok();
        }
      },
      1
    );
  } catch (_) {
    toast('Konum alınamadı');
    return;
  }
  CK.basT = Date.now();
  // süre, paylaşımı kullanıcı açtığında baştan sayılır: ilk konum gitmeden kapanan uygulama yeniden açılınca paylaşım sürsün
  if (!sessiz) store.set('it_canliSon', CK.basT);
  store.del('it_canliBit');
  store.set('it_canli', 1);
  ekranAcikTut();
  canliSerit();
  if (!sessiz) toast('Canlı konumunuz paylaşılıyor');
}
// Araca katılınca (480 aracBasla) canlı konum paylaşımı sessizce kapanır: aynı satıra araç yazar, "ayrıldı" yazılmaz
function canliAracaGec() {
  try {
    konumBirak(CK.w);
  } catch (_) {}
  CK.w = null;
  store.del('it_canli');
  canliSerit();
}
// Canlı konum paylaşımını durdurur (baskasi: paylaşım hesabın başka cihazına geçti)
function canliDurdur(baskasi) {
  try {
    konumBirak(CK.w);
  } catch (_) {}
  CK.w = null;
  ekranAcikTut();
  store.del('it_canli');
  if (!baskasi) {
    store.set('it_canliBit', (kimBilgi() || {}).c || '');
    canliGonder(true);
  }
  canliSerit();
  kbBak(); // "Konum paylaşımı bitti" iletisi beklemeden (486)
  toast(baskasi ? 'Canlı konum paylaşımı diğer cihazınıza geçti; bu telefonda durdu' : 'Canlı konum paylaşımı durdu');
}
// Paylaşılan konumun durumu: alt yaprakta "Canlı konum açık"ın altında yazar (560 anaGuzYaz). "Gidiyor" yalnız gerçekten gidiyorken (v259)
function canliYazi() {
  if (konumKapaliMi()) return 'Konum kapalı';
  if (!CK.ll) return 'Konum alınıyor…';
  const an = Date.now(),
    yas = CK.t ? Math.round((an - CK.t) / 1000) : 0;
  if (navigator.onLine === false || (an - CK.basT > 60000 && an - CK.gitT > 60000))
    return 'Bağlantı yok' + (CK.gitT ? ' · son gönderim ' + saatGun(CK.gitT) : '');
  return (
    (yas < 30 ? 'Konumunuz gidiyor' : 'Konum ' + (yas < 90 ? yas + ' sn' : sureYaz(yas * 1000)) + ' önce') +
    (CK.acc ? ' · ±' + Math.round(CK.acc) + ' m' : '')
  );
}
// Menü durumu, ana düğme ("Durdur") ve yaprakta izleme linkini gönderme satırı (#canliSerit; v257'ye dek haritanın üstünde şeritti)
function canliSerit() {
  const on = CK.w != null;
  menuDurum('bCanli', on);
  anaYolYaz(); // ana düğme paylaşım sürerken "Durdur" olur, yanında paylaşımın durumu yazar (560)
  let el = $('canliSerit');
  if (!on) {
    if (el) el.remove();
    return;
  }
  if (el) return;
  el = document.createElement('button');
  el.type = 'button';
  el.id = 'canliSerit';
  el.className = 'satir izle-canli';
  el.innerHTML =
    '<span class="satir-ik">' +
    ik('baglanti') +
    '</span><span class="satir-govde"><span class="satir-ad">İzleme linkini gönder</span><span class="satir-alt">Linki açan sizi haritada görür</span></span>' +
    ik('ileri', 'satir-ok');
  el.onclick = () => {
    const k = kimBilgi();
    izlemeLinkiPaylas(k.c, adKisa(k.ad), '');
  };
  ($('anaYuvaPanel') || document.body).prepend(el);
}
$('bCanli').onclick = () => {
  try {
    cekmeceKapat();
  } catch (_) {}
  if (CK.w != null) canliDurdur();
  else canliBasla();
};
setInterval(() => {
  if (CK.w == null) return canliBitGonder();
  if (Date.now() - CK.son > 25000) canliGonder();
  canliSerit();
}, 10000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && CK.w != null) canliGonder();
});
// Açılışta süren paylaşım sürdürülür; 12 saattir konum gitmediyse sürdürülmez: günler sonra uygulamayı açanın yeri kendiliğinden paylaşılmasın (v259)
setTimeout(() => {
  if (!store.get('it_canli') || AR.w != null) return;
  const son = store.get('it_canliSon');
  if (son && Date.now() - son > 12 * 3600e3) {
    store.set('it_canliBit', (kimBilgi() || {}).c || '');
    return store.del('it_canli');
  }
  canliBasla(true);
}, 3000);
