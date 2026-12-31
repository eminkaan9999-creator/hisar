// ===== Mesajlaşma · okuma: yoklama, yerel geçmişle birleştirme, görülen/okunmamış, kişiler, okundu bilgisi =====
// Yoklama aralıkları sunucu sözleşmesidir (v220 ile aynı): uygulama görünürken 12 sn'de bir, Mesajlar açıkken ayrıca 5 sn'de
// bir (610), açılıştan 4 sn sonra ilk okuma, uygulamaya dönünce 1 sn sonra. Sunucu her okumada son 80 satırı verir; daha
// eskileri bu telefonun yerel deposundan gelir (R3-08). Okuma başına istek sayısı v220 ile aynıdır (mesajlar + eski m/a).

// Bu telefonun rolü: 'a' konvoya katılmış araç, 'k' uzaktan izleyen (komutan), 'v' intikali yürüten/boşta
const benimRol = () => (aracRol() ? 'a' : CS.izle ? 'k' : 'v');
// Mesaj bu telefonun hesabından mı (eski kayıtlarda kod yoksa role bakılır)
const msjBenim = (m, benC) => (m.kim && m.kim.c ? m.kim.c === benC : m.rol === benimRol());
// Nesnede (prototipten değil) kendi anahtarı varsa değeri, yoksa null
const kendi = (o, k) => (o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
// Görülen mesaj kimlikleri (it_msjGor; ilk okumadan önce null)
function msjGorulen() {
  const g = store.get('it_msjGor');
  return Array.isArray(g) ? g : null;
}
// Kimlikleri görüldü olarak ekler (en yeni 1500 kimlik saklanır; v220 aynı diziyi okur)
function msjGorEkle(idler) {
  const g = new Set(msjGorulen() || []);
  const n = g.size;
  for (const id of idler) g.add(id);
  if (g.size !== n) store.set('it_msjGor', [...g].slice(-DEPO_SINIR));
}
// Bu telefonda gizlenen mesajlar: {ids, t} (t'den eski mesajlar "temizle" ile gizlendi)
const msjGizli = () => {
  const g = store.get('it_msjGiz');
  return { ids: Array.isArray(g && g.ids) ? g.ids : [], t: (g && +g.t) || 0 };
};
// Okunmamış sayılır mı: görülmemiş, başkasının ve 30 günden yeni (çok eski geçmiş rozeti şişirmesin)
const msjOkunmamis = (m, gor, benC) => !m.bekliyor && !gor.has(m.id) && !msjBenim(m, benC) && Date.now() - m.t < 30 * 864e5;

// ---- okuma ----
// Sunucudan son mesajları okur, yerel geçmişle birleştirir ve ekranı günceller. Okuma sürerken gelen çağrı aynı sözü bekler.
function msjOku() {
  if (MS.yuk) return MS.yukP;
  MS.yuk = true;
  MS.yukP = msjOkuIc()
    .catch(() => {})
    .finally(() => {
      MS.yuk = false;
    });
  return MS.yukP;
}
// Sunucudan bir sayfa mesaj satırı (en yeniden geriye 80 satır; alt verilirse o zamandan eskiler); bağlantı yoksa null
async function msjSayfa(dk, alt) {
  try {
    const r = await msjIstek(
      SB +
        '/rest/v1/konum?select=kanal,veri,t&kanal=like.' +
        dk +
        'c*' +
        (alt ? '&t=lt.' + encodeURIComponent(alt) : '') +
        '&order=t.desc&limit=80',
      { headers: { apikey: SBK, Authorization: 'Bearer ' + SBK }, cache: 'no-store' },
      15000
    );
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j) ? j : null;
  } catch (_) {
    return null;
  }
}
// Sunucudaki mesaj satırlarının yalnız adları (en yeni 1000; ≈40 KB): {ad: Set, alt: bu zamandan yenisi eksiksiz}; okunamazsa null
async function msjAdlar(dk) {
  try {
    const r = await msjIstek(SB + '/rest/v1/konum?select=kanal,t&kanal=like.' + dk + 'c*&order=t.desc&limit=1000', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const J = r.ok ? await r.json() : null;
    if (!Array.isArray(J)) return null;
    return {
      ad: new Set(J.map(x => String(x.kanal).slice(dk.length))),
      alt: J.length < 1000 ? -Infinity : Math.min(...J.map(x => Date.parse(x.t) || 0))
    };
  } catch (_) {
    return null;
  }
}
// Sunucu satırlarını {ek, veri, t, ham} biçimine çevirip haritaya ekler
function msjSatirlariAl(dk, X, H) {
  for (const x of X || []) {
    const ek = x && typeof x.kanal === 'string' && x.kanal.startsWith(dk) ? x.kanal.slice(dk.length) : '';
    if (/^c[0-9a-z]{10}$/.test(ek) && typeof x.veri === 'string' && typeof x.t === 'string')
      H.set(ek, { ek, veri: x.veri, t: Date.parse(x.t) || 0, ham: x.t });
  }
  return H;
}
/* Mesajın saati (v259). Yazanın telefon saati yanlışsa (2 dakikadan çok) sunucuya yazıldığı an geçerlidir; yoksa saati ileri telefondan yazılan
   mesaj saatlerce en altta duruyor, ondan sonra yazılan emir okunmadan "okundu" sayılıyordu. sz: sunucu zamanı · ot: okundu bilgisinde
   kullanılan, bütün telefonlarda aynı olan zaman · t: bu telefonun saatiyle (saatinin sapması yeni ölçülmüşse bir kez düzeltilir) */
function msjSaat(m, sz) {
  if (!(sz > 0)) return;
  const uzak = (a, b) => Math.abs(a - b) > 2 * 60000;
  if (!m.sz) m.ot = uzak(sz, m.t) ? sz : m.t;
  m.sz = sz;
  if (!CS.saatFarkT || Math.abs(Date.now() - CS.saatFarkT) > 90000 || m.st) return;
  m.st = 1;
  if (uzak(sz - CS.saatFark, m.t)) m.t = sz - CS.saatFark;
}
const MSJ_COZ = new Map(); // ek → {veri, ben, s}: aynı satırı her yoklamada yeniden çözmemek için
// Bir mesaj satırını çözer ve doğrular: {m} mesaj, {pin} sabitleme, null (başkasına özel, bozuk ya da gösterilmeyen)
async function msjSatirCoz(x, benC) {
  const on = MSJ_COZ.get(x.ek);
  if (on && on.veri === x.veri && on.ben === benC) return on.s;
  let s = null;
  try {
    const o = msjNormal(await coz(x.veri));
    if (o && 'c' + o.id === x.ek) s = await msjAyikla(o, benC);
  } catch (_) {}
  MSJ_COZ.set(x.ek, { veri: x.veri, ben: benC, s });
  return s;
}
// Doğrulanmış kaydı sınıflar; özel mesajın metnini çözer
async function msjAyikla(o, benC) {
  if (o.to) {
    const ben = !!(o.kim && o.kim.c === benC),
      bana = o.to.c === benC;
    if (!ben && !bana) return null; // başkalarının özel yazışması
    if (o.oz) {
      const karsi = ben ? o.to.pub : o.kim && o.kim.pub;
      if (!karsi) return null;
      try {
        o.txt = (await ozelCoz(karsi, o.oz)).slice(0, 4000);
      } catch (_) {
        return null;
      }
      delete o.oz;
    }
    if (o.pin == null) o.ozel = 1;
  }
  if (o.pin != null) return { pin: o };
  if (o.txt && /^⚠️ HIZ SINIRI AŞIMI/.test(o.txt)) return null; // hız ihlali iletileri kendi ekranında
  return o.txt || o.foto || o.ses || o.kf ? { m: o } : null;
}
// Okumanın asıl işi
async function msjOkuIc() {
  const k = await pushKimlik();
  if (!k) return;
  const benC = kimBilgi().c,
    dk = k.kanal + MSJ_EK; // yerel depoda bu kurulumun anahtarı
  if (MS.kuyrukBen !== benC) {
    MS.kuyrukBen = benC;
    kuyrukYukle();
  }
  if (MS.temizP) {
    await MS.temizP; // hesap değişti: önceki hesabın geçmişi siliniyor (180 hesapYerelSil)
    MS.temizP = null;
  }
  const bas = Date.now(); // bundan önce yazıldığı kesinleşen mesaj, sunucuda duruyorsa bu okumada gelir
  const X = await msjSayfa(dk, null);
  MS.cevrimdisi = !X;
  if (!X && MS.t && MS.sunucuBen === benC) return msjEkranGuncelle(); // bağlantı yok: eldeki liste kalır
  const sunucu = msjSatirlariAl(dk, X, new Map());
  // yerel geçmiş: sunucunun 80'lik penceresinden eski satırlar buradan gelir; pencere içinde olup sunucuda olmayan silinmiştir
  const D = await depoSatirlar(dk),
    ara = new Map(), // önceki okumalardan kalan boşluğun satırları
    G = X && msjGordu(dk, benC, D);
  let eski = D;
  if (X) {
    const dolu = X.length >= 80;
    // telefon uzun süre kapalı kaldıysa aradaki satırlar geriye doğru sayfalanır (yalnız boşluk varsa; bir okumada en çok 25 sayfa)
    let kal = 25,
      en = msjSonSatir(X),
      hepsi = !dolu; // sunucudaki ilk satıra dek okundu
    while (!hepsi && G.u && en.t > G.u && kal-- > 0) {
      const Y = await msjSayfa(dk, en.ham);
      if (!Y) break;
      msjSatirlariAl(dk, Y, sunucu);
      if (Y.length) en = msjSonSatir(Y);
      hepsi = Y.length < 80;
    }
    if (hepsi) {
      G.son = 1;
      delete G.b;
    } else if (G.u && en.t > G.u) G.b = { ust: en.ham, alt: (G.b && G.b.alt) || G.u }; // yetişilemedi: kalanı sonraki okumalarda
    while (G.b && en.t <= G.u && kal-- > 0) {
      const Y = await msjSayfa(dk, G.b.ust);
      if (!Y) break;
      msjSatirlariAl(dk, Y, ara);
      const y = Y.length < 80 ? null : msjSonSatir(Y);
      if (!y || y.t <= G.b.alt) delete G.b;
      else G.b.ust = y.ham;
    }
    if (!G.a && en) G.a = en.ham;
    G.u = Math.max(G.u || 0, ...[...sunucu.values()].map(x => x.t));
    const pMin = dolu ? Math.min(...[...sunucu.values()].map(x => x.t)) : -Infinity;
    const silinen = D.filter(d => d.t > pMin && !sunucu.has(d.ek)).map(d => d.ek);
    // herkesten silinen eski mesaj: 80'lik pencerenin gerisindeki yerel satırlar oturumda bir kez sunucudaki adlarla karşılaştırılır
    if (dolu && !MS.adBakildi) {
      const A = await msjAdlar(dk);
      if (A) {
        MS.adBakildi = 1;
        silinen.push(...D.filter(d => d.t <= pMin && d.t > A.alt && !A.ad.has(d.ek)).map(d => d.ek));
      }
    }
    const gitti = new Set(silinen);
    eski = D.filter(d => d.t <= pMin && !sunucu.has(d.ek) && !gitti.has(d.ek));
    if (silinen.length) {
      depoSatirSil(dk, silinen);
      silinen.forEach(e => MSJ_COZ.delete(e));
    }
    eski = eski.filter(d => !ara.has(d.ek));
  }
  // çöz, sınıfla; yalnız bu telefonu ilgilendiren satırlar saklanır (başkalarının özel yazışması depoya girmez)
  const L_ = [],
    PN = [],
    saklanacak = [],
    dV = new Map(D.map(d => [d.ek, d.veri]));
  for (const x of [...sunucu.values(), ...ara.values(), ...eski]) {
    const s = await msjSatirCoz(x, benC);
    if (!s) continue;
    msjSaat(s.pin || s.m, x.t);
    if (s.pin) {
      const o = s.pin;
      if (!o.to || o.to.c === benC || (o.kim && o.kim.c === benC)) PN.push(o);
    } else L_.push(s.m);
    if ((sunucu.has(x.ek) || ara.has(x.ek)) && dV.get(x.ek) !== x.veri) saklanacak.push(x);
  }
  /* Nereye dek okunduğu ancak satırlar depoya yazıldıktan sonra kaydedilir (v259): önce yazılıyordu, bu sırada uygulama kapanınca ya da yeni
     sürüme geçince aradaki mesajlar bir daha hiç gelmiyordu */
  if (kimBilgi().c !== benC) return; // bu arada hesap değişti
  const kes = await depoSatirYaz(dk, saklanacak);
  if (G) {
    if (kes) {
      G.a = kes;
      delete G.son;
    }
    if (kes != null) msjGorduYaz(G);
    MS.eskiBitti = !!G.son;
  }
  if (MSJ_COZ.size > sunucu.size + ara.size + eski.length + 200) {
    const gecerli = new Set([...sunucu.keys(), ...ara.keys(), ...eski.map(d => d.ek)]);
    for (const e of [...MSJ_COZ.keys()]) if (!gecerli.has(e)) MSJ_COZ.delete(e);
  }
  // çok eski sürümlerden kalan tek komutan mesajı ve cevabı da akışta görünsün (10 dakikada bir okunur: her yoklamada iki istek daha
  // gidiyordu, v248)
  if (X && Date.now() - (MS.eskiSatirT || 0) > 10 * 60000) {
    MS.eskiSatirT = Date.now();
    const E = [];
    try {
      const m = await satirOku('m');
      if (m && m.id && !m.yeni && typeof m.txt === 'string' && m.txt && isFinite(+m.t))
        E.push({ id: 'L' + String(m.id).slice(0, 20), txt: m.txt.slice(0, 4000), t: +m.t, kim: kisiNormal(m.kim), rol: 'k' });
      const a = await satirOku('a');
      if (a && a.id && typeof a.cvp === 'string' && a.cvp && isFinite(+a.t))
        E.push({ id: 'A' + String(a.id).slice(0, 20) + '_' + +a.t, txt: a.cvp.slice(0, 400), t: +a.t, kim: null, rol: 'v' });
    } catch (_) {}
    MS.eskiSatir = E;
  }
  L_.push(...(MS.eskiSatir || []));
  // okuma sürerken gönderilen ya da silinen mesajlar bu sonuçla kaybolmasın / geri gelmesin. Okuma başlamadan önce yazılmış
  // olup sunucudan gelmeyen mesaj korunmaz: başkası (ör. kurucu) silmiştir, ekranda kalmamalı.
  const simdi = Date.now(),
    idler = new Set(L_.map(m => m.id));
  for (const [id, t] of MS.yeniGiden) {
    if (simdi - t > 60000 || idler.has(id) || (X && t < bas)) MS.yeniGiden.delete(id);
    else {
      const a = (MS.sunucuL || []).find(m => m.id === id);
      if (a) L_.push(a);
    }
  }
  for (const [id, t] of MS.silinen) if (simdi - t > 60000) MS.silinen.delete(id);
  const g = msjGizli();
  const T = L_.filter(m => (m.sz || m.t) > g.t && !g.ids.includes(m.id) && !MS.silinen.has(m.id)).sort((a, b) => a.t - b.t);
  MS.sunucuL = T;
  MS.sunucuBen = benC;
  MS.pinL = PN.sort((a, b) => a.t - b.t);
  MS.t = Date.now();
  msjListeKur();
  // ilk kez: hesabın okundu bilgisi bilinen konuşmada ona göre, bilinmeyende yarım saatten eski mesajlar görülmüş sayılır
  let gor = msjGorulen();
  if (!gor) {
    if (MS.girisP) await MS.girisP;
    MS.girisP = null;
    if (kimBilgi().c !== benC) return;
    const og = ogBenim();
    gor = T.filter(m => {
      const son = +og[msjTh(m, benC)] || 0;
      return son ? (m.ot || m.t) <= son : Date.now() - m.t > 30 * 60000;
    }).map(m => m.id);
    store.set('it_msjGor', gor);
  }
  const gS = new Set(gor);
  const yeni = MS.L.filter(m => msjOkunmamis(m, gS, benC));
  try {
    yeni.forEach(m => {
      if (Date.now() - m.t < 30 * 60000 && !(CS.durGor || (CS.durGor = new Set())).has(m.id)) {
        CS.durGor.add(m.id);
        if (!gonderenSuphe(m)) komutanDurUyar(m);
      }
    });
  } catch (_) {}
  msjEkranGuncelle();
  if (!pencereAcikMi('ovMsj')) {
    // komutanın emri, aynı okumada ardından gelen yanıtların altında kalmasın: henüz gösterilmemiş emir önce duyurulur
    const G = CS.kutuGor || (CS.kutuGor = new Set()),
      son = yeni.filter(m => !G.has(m.id) && kutuUygun(m)).pop() || yeni[yeni.length - 1];
    if (son && CS.msjGoster !== son.id && msjTaze(son, 6 * 3600e3)) {
      G.add(son.id);
      msjAcil(son);
    }
  }
  if (X) kuyrukIsle();
}
// Sunucudan okunanlarla gönderilmeyi bekleyenleri birleştirip MS.L'yi kurar (bekleyenler sonda)
function msjListeKur() {
  const benC = kimBilgi().c,
    S = MS.sunucuBen === benC ? MS.sunucuL || [] : [],
    idler = new Set(S.map(m => m.id));
  const B = (MS.bekleyen || []).filter(m => !idler.has(m.id) && m.kim && m.kim.c === benC);
  MS.L = B.length ? S.concat(B) : S.slice();
  isrBildOku(); // yolda bildirilenler haritada (110)
  myOku(); // konvoyun mola yeri (455)
}
/* Sunucudan hangi satırlar okundu (it_msjSayfa; kanal ve hesap başına, v259): u: en yeni okunan (ms) · a: geriye doğru en son okunan (sunucunun
   zaman metni) · b: {ust, alt} aradaki okunmamış boşluk · son: 1 = başına dek okundu. Yalnız bu telefonu ilgilendiren satırlar saklandığı için
   saklananlara bakmak yetmiyordu: başkalarının özel yazışması 80 satırı doldurunca "Daha eski mesajlar" hep aynı sayfayı istiyor, telefon günlerce
   kapalı kalınca aradaki emirler hiç gelmiyordu */
function msjGordu(dk, benC, D) {
  const k = dk + '|' + benC,
    s = store.get('it_msjSayfa');
  if (s && s.k === k) return Object.assign({}, s);
  // ilk kez (eski sürümün geçmişi): en yeni saklanandan; geriye doğru en baştan okunur, eski sürümde arada kaybolanlar da gelsin
  return { k, u: D.reduce((a, d) => Math.max(a, d.t), 0), a: '' };
}
function msjGorduYaz(G) {
  if (JSON.stringify(G) !== JSON.stringify(store.get('it_msjSayfa'))) store.set('it_msjSayfa', G);
}
// Sayfanın (en yeniden geriye sıralı) son satırının zamanı
function msjSonSatir(Y) {
  const ham = Y.length ? String(Y[Y.length - 1].t || '') : '';
  return { ham, t: Date.parse(ham) || 0 };
}
/* th konuşmasının daha eski satırlarını sunucudan ister (kullanıcı "daha eski mesajlar" deyince). Bu konuşmadan mesaj çıkmayan sayfalar
   geçilir (bir dokunuşta en çok 8 sayfa). Sunucuya ulaşılamadıysa false */
async function msjEskiYukle(th) {
  const k = await pushKimlik();
  if (!k || MS.eskiBitti) return true;
  if (MS.yuk) await MS.yukP;
  const dk = k.kanal + MSJ_EK,
    benC = kimBilgi().c,
    D = await depoSatirlar(dk),
    var_ = new Set(D.map(d => d.ek)),
    G = msjGordu(dk, benC, D),
    sak = [];
  let bulundu = false,
    oldu = true;
  for (let s = 0; s < 8 && G.a && !bulundu && !G.son; s++) {
    const Y = await msjSayfa(dk, G.a);
    if (!Y) {
      oldu = false;
      break;
    }
    for (const x of msjSatirlariAl(dk, Y, new Map()).values()) {
      const m = await msjSatirCoz(x, benC);
      if (!m || var_.has(x.ek)) continue;
      sak.push(x);
      if (m.m && msjTh(m.m, benC) === th) bulundu = true;
    }
    if (Y.length) G.a = msjSonSatir(Y).ham;
    if (Y.length < 80) G.son = 1;
  }
  if (kimBilgi().c !== benC) return true; // bu arada hesap değişti
  if (sak.length) await depoSatirYaz(dk, sak);
  const S = msjGordu(dk, benC, []); // bu arada yoklama yazmış olabilir: yalnız geriye doğru okunan yer değişir
  msjGorduYaz(Object.assign(S.u ? S : G, { a: G.a }, G.son ? { son: 1 } : {}));
  MS.eskiBitti = !!G.son;
  if (sak.length || G.son) await msjOku();
  return oldu;
}

// ---- konuşmalar ----
// Mesajın ait olduğu konuşma: '' konvoy (herkes), '<kod>' özel konuşmanın karşı tarafı
function msjTh(m, benC) {
  if (!(m.ozel || m.to)) return '';
  return msjBenim(m, benC) ? (m.to && m.to.c) || null : (m.kim && m.kim.c) || null;
}
// Bir konuşmanın mesajları (zamana göre; bekleyenler sonda)
function thMesajlari(th) {
  const benC = kimBilgi().c;
  return MS.L.filter(m => msjTh(m, benC) === th);
}
// Kişinin bilinen bilgisi: ad, açık anahtar, rol, araç kaydı, çevrimiçi mi
function kisiBilgi(c) {
  const k = kendi(MS.kisi, c) || kendi(MS.rhHam, c) || {};
  const v = (AR.L || []).find(o => o && o.c === c);
  let ad_ = typeof k.ad === 'string' ? k.ad : '';
  if (!ad_ && v && typeof v.ad === 'string') ad_ = v.ad;
  if (!ad_) {
    const m = MS.L.find(x => x.kim && x.kim.c === c && x.kim.ad);
    const m2 = m ? null : MS.L.find(x => x.to && x.to.c === c && x.to.ad);
    ad_ = m ? m.kim.ad : m2 ? m2.to.ad : '';
  }
  const st = +k.st || (v ? +v.t || 0 : 0);
  return {
    c,
    ad: adDuzelt(msjMetin(ad_, 80)) || 'Hesap ' + String(c).toUpperCase(),
    pub: pubNormal(k.pub) || pubNormal(v && v.pub) || null,
    rol: typeof k.rol === 'string' ? k.rol : '',
    arac: v || null,
    cev: !!(st && Date.now() - st < 3 * 60000),
    st
  };
}
// Gönderen doğrulanamıyor mu: iletideki açık anahtar, kişinin yayımladığı anahtarla aynı değil (R3-12)
function gonderenSuphe(m) {
  if (!m || !m.kim || !m.kim.c || !m.kim.pub) return false;
  const k = kendi(MS.kisi, m.kim.c) || kendi(MS.rhHam, m.kim.c);
  const p = k && pubNormal(k.pub);
  if (!p) return false;
  if (p.x === m.kim.pub.x && p.y === m.kim.pub.y) return false;
  // anahtar yeni değişmiş olabilir: kişi listesi en çok 2 dakikada bir tazelenir
  if (Date.now() - (MS.kisiT || 0) > 120000) kisiYenile();
  return true;
}
// Gönderen komutan mı (rehberdeki ad önce; yoksa iletideki ad ve rol)
function gonderenKomutan(m) {
  if (!m) return false;
  const k = m.kim && m.kim.c ? kendi(MS.kisi, m.kim.c) || kendi(MS.rhHam, m.kim.c) : null;
  const ad_ = (k && typeof k.ad === 'string' && k.ad) || (m.kim && m.kim.ad) || '';
  return subayMi(ad_) || (!ad_ && m.rol === 'k');
}
// Sohbet listesinin verisi: konvoy + mesajlaşılan kişiler + konvoydaki araçlar + favoriler
function sohbetler() {
  const benC = kimBilgi().c,
    gor = new Set(msjGorulen() || []);
  const cler = new Set(),
    S_th = new Map();
  for (const m of MS.L) {
    const th = msjTh(m, benC);
    if (th == null) continue;
    if (!S_th.has(th)) S_th.set(th, []);
    S_th.get(th).push(m);
    if (th) cler.add(th);
  }
  Object.keys(MS.kisi).forEach(c => c !== benC && cler.add(c));
  (AR.L || []).forEach(o => o && typeof o.c === 'string' && MSJ_C.test(o.c) && o.c !== benC && cler.add(o.c));
  const fav = new Set(store.get('it_fav') || []);
  const sat = th => {
    const L_ = S_th.get(th) || [];
    return { th, son: L_[L_.length - 1] || null, n: L_.length, okunmamis: L_.filter(m => msjOkunmamis(m, gor, benC)).length };
  };
  const S = [Object.assign(sat(''), { ad: 'Konvoy – herkes', alt: 'Kuruluma bağlı bütün hesaplar', grup: 1 })];
  cler.forEach(c => {
    const k = kisiBilgi(c),
      s = sat(c);
    if (!s.n && !k.arac && !fav.has(c)) return;
    if (!gercekAd(k.ad) && !s.n) return;
    const pl = k.arac ? msjMetin(k.arac.plaka, 20) : '';
    S.push(
      Object.assign(s, {
        ad: k.ad,
        alt: k.arac ? (pl || 'Araç') + (k.arac.gorev ? ' · ' + msjMetin(k.arac.gorev, 40) : '') : kisiEtiket(k.ad),
        cev: k.cev,
        arac: k.arac,
        sub: subayMi(k.ad)
      })
    );
  });
  return S.sort(
    (a, b) =>
      (b.grup ? 1 : 0) - (a.grup ? 1 : 0) ||
      (b.okunmamis > 0) - (a.okunmamis > 0) ||
      (b.son ? b.son.t : 0) - (a.son ? a.son.t : 0) ||
      a.ad.localeCompare(b.ad, 'tr')
  );
}
// Mesajın kısa önizleme metni (liste, şerit, önizleme balonu, mesaj menüsü)
function onizleMetni(m) {
  if (!m) return '';
  if (m.ses && !m.txt) return 'Sesli mesaj (' + sesSure(m.sn) + ')';
  if (m.txt && konumMesajLL(m.txt)) return konumMesajKisa(m.txt); // konum iletisi: MGRS ve koordinat önizlemede yazmaz (486)
  return m.txt || (m.foto ? 'Fotoğraf' : m.kf ? 'Kontrol formu' : m.ses ? 'Sesli mesaj' : '');
}

// ---- kişiler ----
// Mesaj yazılabilen kişileri (izleyen kayıtları) tazeler: son 60 günde görülenler, açık konuşma ve rehberden seçilenler
function kisiYenile() {
  if (MS.kisiP) return MS.kisiP;
  MS.kisiP = (async () => {
    try {
      const L_ = await izleyenler(),
        benC = kimBilgi().c,
        y = Object.create(null);
      if (izleyenlerHam.hata && Object.keys(MS.kisi).length) return; // bağlantı yok: eldeki liste kalır
      L_.filter(o => o.c !== benC && (Date.now() - o.st < 60 * 864e5 || o.c === MS.th || (MS.rehberSec && MS.rehberSec.has(o.c)))).forEach(
        o => (y[o.c] = o)
      );
      // rehberden seçilen ama izleyen kaydı eski olan kişi kaybolmasın
      for (const c of Object.keys(MS.kisi)) if (!y[c] && (c === MS.th || (MS.rehberSec && MS.rehberSec.has(c)))) y[c] = MS.kisi[c];
      MS.kisi = y;
      MS.kisiT = Date.now();
      kimeListesi();
    } catch (_) {
    } finally {
      MS.kisiP = null;
    }
  })();
  return MS.kisiP;
}

// ---- okundu bilgisi: her hesap kendi izleyen satırına ("w") konuşma başına son okuduğu mesajın zamanını yazar ----
// Bu telefonun okundu haritası (it_og): konuşma → son okunan mesaj zamanı
function ogBenim() {
  const o = store.get('it_og');
  return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
}
// Konuşmayı okundu olarak işaretler; değiştiyse izleyen kaydını kısa gecikmeyle yazar
function ogIsaretle(th) {
  if (th == null) return;
  const benC = kimBilgi().c,
    L_ = thMesajlari(th).filter(m => !m.bekliyor && !msjBenim(m, benC));
  if (!L_.length) return;
  const t = Math.max(...L_.slice(-20).map(m => m.ot || m.t)),
    o = ogBenim();
  if ((+o[th] || 0) >= t) return;
  o[th] = t;
  const y = {};
  Object.keys(o)
    .sort((a, b) => o[b] - o[a])
    .slice(0, 30)
    .forEach(k => (y[k] = o[k]));
  store.set('it_og', y);
  clearTimeout(MS.ogZ);
  MS.ogZ = setTimeout(() => {
    try {
      izleyenBildir();
    } catch (_) {}
  }, 1200);
}
// Başkalarının okundu bilgisini okur (konuşma açıkken 10 sn'de bir, 610)
async function ogYenile() {
  try {
    const L_ = await izleyenlerHam();
    if (izleyenlerHam.hata) return;
    const y = Object.create(null);
    L_.forEach(o => {
      y[o.c] = { og: o.og && typeof o.og === 'object' && !Array.isArray(o.og) ? o.og : null, st: +o.st || 0, ad: msjMetin(o.ad, 80) };
    });
    MS.og = y;
    tikGuncelle();
  } catch (_) {}
}
// Okundu bilgisi gönderen (son 7 günde görülen, gerçek adlı) diğer üyeler
function ogUyeler() {
  const benC = kimBilgi().c;
  return Object.entries(MS.og).filter(([c, x]) => c !== benC && x.og && Date.now() - x.st < 7 * 864e5 && gercekAd(x.ad));
}
// Kendi mesajımın durumu: 1 iletildi, 2 karşıya ulaştı, 3 okundu (0: gönderilmeyi bekliyor, -1: gönderilemedi)
function tikDurum(m) {
  if (m.bekliyor) return m.hata ? -1 : 0;
  const benC = kimBilgi().c;
  if (!MSJ_ID.test(m.id || '')) return 1;
  const t = m.ot || m.t;
  if (m.to && m.to.c) {
    const x = kendi(MS.og, m.to.c);
    if (!x) return 1;
    if (x.og && (+x.og[benC] || 0) >= t) return 3;
    return x.st > t + 2000 ? 2 : 1;
  }
  const U = ogUyeler();
  if (!U.length) return 1;
  const ok = U.filter(([c, x]) => (+x.og[''] || 0) >= t).length;
  if (ok === U.length) return 3;
  return U.some(([c, x]) => x.st > t + 2000) || ok ? 2 : 1;
}

// ---- yoklama (arka planda da: yeni mesaj sesli okunur, rozet ve önizleme güncellenir) ----
MS.yeniGiden = new Map(); // id → gönderim zamanı (okuma sürerken gönderilenler)
MS.silinen = new Map(); // id → silinme zamanı (okuma sürerken silinenler)
agIsi(agAra(15000, 45000), () => CFG && CFG.c && msjOku());
setTimeout(() => {
  if (CFG && CFG.c) msjOku();
}, 4000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && CFG && CFG.c) setTimeout(msjOku, 1000);
});
// bağlantı geri gelince beklemeden okunur; ardından bekleyen mesajlar gönderilir
addEventListener('online', () => {
  if (CFG && CFG.c) msjOku();
});
