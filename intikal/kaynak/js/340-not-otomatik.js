// ===== Bilgi notu: biten intikalde rotaya göre hazırlanan düzeltilebilir metin; boş yerleri doldurma formu; eşitleme =====
// Not penceresindeki düğmelerin işlevleri (kimliğe göre; tek dinleyici 404-not-dugmeler.js içinde)
const NOT_DUGME = {};
// Yazılıp gönderilmemiş not taslakları: pencere kapansa da uygulama yenilense de kaybolmaz
function notTaslak() {
  const d = store.get('it_notTaslak');
  return d && typeof d === 'object' ? d : {};
}
// Taslağın bir bölümünü yazar (boş değer bölümü siler)
function notTaslakYaz(alan, v) {
  const d = notTaslak();
  if (v == null || v === '') delete d[alan];
  else d[alan] = v;
  if (Object.keys(d).length) store.set('it_notTaslak', d);
  else store.del('it_notTaslak');
}
// Biten intikalin düzeltilmiş metin taslağı hangi intikale ait (yön, güzergâh sürümü, hareket saati)
function notOtoAnah() {
  let st0 = null;
  try {
    st0 = EV.find(e => e.k === 0 && e.t === 'gec');
  } catch (_) {}
  return yon + ':' + ((CFG && CFG.pv) || '') + ':' + (st0 ? st0.ts : '');
}
// Biten intikal ekranındaki düzeltilebilir metni rotaya göre doldurur (elle düzeltildiyse dokunmaz; zorla: baştan oluşturur)
function notOtoDoldur(zorla) {
  const t = $('nyOtoMetin');
  if (!t) return;
  if (!zorla && t.dataset.elle !== '1') {
    const d = notTaslak().oto;
    if (d && d.a === notOtoAnah() && d.m) {
      t.value = d.m;
      t.dataset.elle = '1';
    } else if (d) notTaslakYaz('oto', null);
  }
  if (!zorla && t.dataset.elle === '1') return;
  let m;
  try {
    m = notMetni();
  } catch (e) {
    m = '';
  }
  if (!m) {
    t.value = '';
    return;
  }
  m = m
    .replace(/^Komutanım,\s*/, 'Komutanım Müsaadenizle;\n\n')
    .replace(/\n(OLAY(?: YERİ| ÖZETİ| TARİHİ)?);/g, '\n$1:')
    .replace(/\n\n\n+/g, '\n\n');
  if (!/OLAY TARİHİ/.test(m)) {
    const yazili = nbS(yon === 'G' ? N().tG : N().tD); // "Bilgi notu biçimi"nde elle yazıldıysa o
    let ts = Date.now();
    try {
      const st0 = hareketK();
      if (st0) ts = st0.ts;
    } catch (_) {}
    m = m.replace(/\n\nOLAY ÖZETİ:/, '\n\nOLAY TARİHİ:\n' + (yazili || dtgNot(ts)) + '\n\nOLAY ÖZETİ:');
  }
  m = m.replace(/\n\nHava Durumu; *\nYağış: *\nGörüş Mesafesi: *\nYol durumu: *(?=\n|$)/, '');
  m = m.replace(/^(?!Komutanım)((?:\d+['’][a-zçğıöşü]+ )?[A-Za-zÇĞİÖŞÜçğıöşü .]{3,40});(?=\s)/gm, '$1:');
  if (document.body.classList.contains('arsiv')) m = m.replace(/intikale devam edilmektedir\./g, 'intikal tamamlanmıştır.');
  t.value = m;
  t.dataset.elle = '';
  if (zorla) notTaslakYaz('oto', null);
}
// Ağ işi süren düğmeyi kilitler (çift dokunuş gitmesin), iş bitince açar
async function dugmeKilit(b, is) {
  if (b && b.disabled) return;
  if (b) {
    b.disabled = true;
    b.classList.add('yukleniyor');
  }
  try {
    return await is();
  } finally {
    if (b) {
      b.disabled = false;
      b.classList.remove('yukleniyor');
    }
  }
}
// Metni paylaşır; paylaşım yoksa kopyalar. Paylaşıldıysa (ya da kopyalandıysa) true
async function notMetinPaylas(t) {
  if (navigator.share) {
    try {
      await navigator.share({ text: t });
      return true;
    } catch (e) {
      return false;
    }
  }
  try {
    await navigator.clipboard.writeText(t);
    toast('Kopyalandı');
    return true;
  } catch (_) {
    toast('Kopyalanamadı; metni basılı tutup kopyalayın');
    return false;
  }
}
Object.assign(NOT_DUGME, {
  nyRota: async () => {
    if (
      $('nyOtoMetin').dataset.elle === '1' &&
      !(await onay('Düzeltmeler silinsin mi?', 'Metin rotaya göre baştan hazırlanır; elle yaptığınız düzeltmeler kaybolur.', {
        evet: 'Baştan hazırla',
        tehlike: true
      }))
    )
      return;
    notOtoDoldur(true);
    toast('Rotaya göre yeniden hazırlandı');
  },
  nyOtoKopya: async () => {
    try {
      await navigator.clipboard.writeText($('nyOtoMetin').value);
      toast('Kopyalandı');
    } catch (_) {
      $('nyOtoMetin').select();
      toast('Metin seçildi, kopyalayın');
    }
  },
  nyOtoPaylas: async () => {
    if ((await notMetinPaylas($('nyOtoMetin').value)) && navigator.share && !$('nyGorsel').hidden) {
      toast('Şimdi görseli gönderin');
      $('nyOtoGorsel').scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  },
  nyOtoGorsel: () => sadeceGorsel(),
  nyOtoKonvoy: b =>
    dugmeKilit(b, async () => {
      // uzun not bölünerek gider (365); v258'de 2000. harften sonrası gitmiyordu
      toast(notGittiYazi(await notKonvoyaGonder($('nyOtoMetin').value, 'i')) || 'Gönderilemedi');
    })
});
$('nyOtoMetin').addEventListener('input', () => {
  const t = $('nyOtoMetin');
  t.dataset.elle = '1';
  clearTimeout(t._tz);
  t._tz = setTimeout(() => notTaslakYaz('oto', { a: notOtoAnah(), m: t.value }), 500);
});

/* ===== Bilgi notundaki boşlukları doldurma: personel, komutan adı / telefonu / plakası (her yeni intikalde boş gelir) =====
   Eşitleme (R3-15): yazılanlar hemen kaydedilir ve gönderilir. Göndermeden önce sunucudaki not okunur; iki telefon aynı anda
   farklı alanları doldurduysa ikisi de korunur (alan alan birleştirme; taban: yazmaya başlamadan önceki ortak hâl). */
const NB = {
  acik: false,
  kirli: !!store.get('it_nbKirli'),
  zO: 0,
  zG: 0,
  zD: 0,
  yeni: null,
  bekleyen: false,
  zorla: false,
  taban: null,
  yerel: null,
  F: null,
  A: null,
  p: null,
  gonderiyor: false
};
// Değeri derin kopyalar
function nbKopya(x) {
  return x === undefined ? undefined : JSON.parse(JSON.stringify(x));
}
// Anahtar sırasından bağımsız karşılaştırma metni
function nbJ(x) {
  return JSON.stringify(x === undefined ? null : x, (k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.keys(v)
          .sort()
          .reduce((o, a) => ((o[a] = v[a]), o), {})
      : v
  );
}
{
  const k = store.get('it_nbKirli');
  NB.bekleyen = !!k;
  NB.zorla = !!k && typeof k !== 'object';
  NB.taban = k && typeof k === 'object' ? k.taban || null : null;
  NB.yerel = (CFG && CFG.n) || null;
  if (!k && NB.yerel) NB.taban = nbKopya(NB.yerel);
}
// Kullanıcı şu an formda yazıyor mu (form o sırada yeniden çizilmez, uzaktaki not üzerine yazılmaz)
function nbYaziyor() {
  try {
    const a = document.activeElement;
    return !!(a && $('nbKart').contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName));
  } catch (_) {
    return false;
  }
}
// Doldurma kartı görünsün mü (otomatik not, saklı kayıt değil, güzergâh var)
function nbGorunur() {
  try {
    const V = nbV();
    return nbOto(V) && !V.kayit && PTS.length > 1;
  } catch (_) {
    return false;
  }
}
// Nottaki boş yer sayısı
function nbEksik() {
  const n = N();
  let c = nbPer(n).toplam == null ? 1 : 0;
  nbKomutanlar(n).forEach(a => {
    ['kom', 'tel', 'plaka'].forEach(k => {
      if (!a[k]) c++;
    });
  });
  return c;
}
// Not önizlemesi; boş yerler işaretlenir, dokununca doldurma formu açılır
function nbOnizle(t) {
  const on = $('notOn');
  if (!on) return;
  htmlYaz(on, nbGorunur() ? esc(t).replace(/\.{6,}/g, m => '<mark class="not-bos">' + m + '</mark>') : esc(t));
}
// Doldurma kartının başlığı (boş yer sayısı) ve açık/kapalı hâli
function nbOzet() {
  const el = $('nbKart');
  if (!el) return;
  if (!nbGorunur()) {
    gizle(el, true);
    return;
  }
  gizle(el, false);
  const c = nbEksik();
  sinifYaz(el, 'uyari', !!c);
  sinifYaz(el, 'olumlu', !c);
  yaz($('nbOz'), c ? 'Notta ' + c + ' boş yer var' : 'Notun bilgileri tam');
  yaz($('nbOk'), NB.acik ? 'Kapat' : c ? 'Doldur' : 'Düzenle');
  $('nbBas').setAttribute('aria-expanded', NB.acik ? 'true' : 'false');
  gizle($('nbIc'), !NB.acik);
}
// Uzaktaki not bu telefondakinin yerine alındıysa (gzOku) gönderilmemiş yerel değişiklikler alan alan geri eklenir
function nbUzakGeldi() {
  const n = CFG && CFG.n,
    y = NB.yerel;
  if (!n || n === y) return;
  NB.yerel = n;
  if (!y || !NB.bekleyen || NB.zorla || (y.iid || 0) !== (n.iid || 0)) {
    NB.bekleyen = NB.kirli;
    NB.zorla = NB.kirli && NB.zorla;
    NB.taban = nbKopya(n);
    return;
  }
  const m = nbBirlestir(NB.taban, y, n);
  NB.taban = nbKopya(n);
  if (nbJ(m) === nbJ(n)) {
    NB.bekleyen = NB.kirli;
    return;
  }
  m.nv = Math.max(Date.now(), (n.nv || 0) + 1);
  nbYerinde(y, m);
  CFG.n = y;
  NB.yerel = y;
  try {
    nbTuret(y);
    sbNdenAl();
  } catch (_) {}
  store.set('it_cfg', CFG);
  NB.kirli = true;
  NB.bekleyen = true;
  store.set('it_nbKirli', { taban: NB.taban });
  nbGonderPlanla(1800);
}
// Not bilgileri değişti (başka telefondan geldi ya da yenilendi): kartı, formu ve önizlemeyi tazeler
function nbTazele() {
  try {
    nbUzakGeldi();
    nbOzet();
    if (NB.acik && !nbYaziyor()) nbForm();
    if (pencereAcikMi('ovNot')) notYaz();
  } catch (_) {}
}
// Not bilgisi bütünüyle değişti (yeni intikal, boşaltma, biçim kaydı): sunucudakinin yerine yazılmak üzere işaretler
function nbKirli() {
  NB.kirli = true;
  NB.bekleyen = true;
  NB.zorla = true;
  NB.yerel = (CFG && CFG.n) || NB.yerel;
  store.set('it_nbKirli', 1);
  nbGonderPlanla(1800);
}
// Formda yazılan bilgi: hemen kaydet, notu yenile, diğer telefonlara gönder
function nbDegisti() {
  const n = CFG.n;
  n.nv = Math.max(Date.now(), (n.nv || 0) + 1);
  nbTuret(n);
  store.set('it_cfg', CFG);
  NB.yerel = n;
  NB.kirli = true;
  NB.bekleyen = true;
  store.set('it_nbKirli', NB.zorla ? 1 : { taban: NB.taban });
  clearTimeout(NB.zO);
  NB.zO = setTimeout(() => {
    try {
      notYaz();
    } catch (_) {}
  }, 200);
  nbGonderPlanla(1800);
}
// Gönderimi planlar (tek zamanlayıcı)
function nbGonderPlanla(ms) {
  clearTimeout(NB.zG);
  NB.zG = setTimeout(nbGonder, ms);
}
// Sunucuya ulaşılamadıysa 45 sn sonra yeniden dener (yalnız gönderilecek bir şey varken; sürekli zamanlayıcı yok)
function nbYenidenDene() {
  if (NB.kirli) nbGonderPlanla(45000);
}
// Sunucudaki güzergâh + not satırını okur: { pv, n } · null: satır yok · 0: ulaşılamadı
async function nbUzakOku() {
  try {
    const k = await pushKimlik();
    if (!k) return 0;
    const r = await fetch(SB + '/rest/v1/konum?select=veri&kanal=eq.' + k.kanal + GZ_EK, {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    if (!r.ok) return 0;
    const L = await r.json();
    if (!L || !L[0]) return null;
    const o = await coz(L[0].veri);
    return o && o.pv ? { pv: o.pv, n: o.n && typeof o.n === 'object' ? o.n : null } : null;
  } catch (_) {
    return 0;
  }
}
// İki araç satırında ikisi de dolu ama farklı bir alan var mı: iki ayrı araçtır
const nbCakisir = (a, b) => ['plaka', 'kom', 'tel'].some(k => nbS(a[k]) && nbS(b[k]) && nbPk(a[k]) !== nbPk(b[k]));
// Üç yönlü birleştirme: yalnız bir tarafta değişen alan o taraftan; iki tarafta değişen alanda yerelde yazılan kazanır
function nbBirlestir(t, y, u) {
  const nesne = x => !!x && typeof x === 'object' && !Array.isArray(x),
    dolu = x => x != null && x !== '' && !(Array.isArray(x) && !x.length);
  const bir = (t, y, u, b) => {
    if (nbJ(y) === nbJ(u)) return y;
    if (b && nbJ(y) === nbJ(t)) return u;
    if (b && nbJ(u) === nbJ(t)) return y;
    if (nesne(y) && nesne(u)) {
      const o = {},
        tb = b && nesne(t);
      new Set([...Object.keys(u), ...Object.keys(y)]).forEach(k => {
        if (k === 'nv') return;
        const v = bir(tb ? t[k] : undefined, y[k], u[k], tb);
        if (v !== undefined) o[k] = v;
      });
      return o;
    }
    if (Array.isArray(y) && Array.isArray(u)) {
      const ta = b && Array.isArray(t),
        sinir = ta ? t.length : Math.min(y.length, u.length),
        o = [],
        ek = [];
      for (let i = 0; i < sinir; i++) {
        // boş satıra iki telefon ayrı araç yazdı: alan alan karışmaz (birinin plakası, öbürünün komutanı), karşıdaki sona eklenir (v259)
        const iki =
          ta && nesne(t[i]) && nbBosMu(t[i]) && nesne(y[i]) && nesne(u[i]) && !nbBosMu(y[i]) && !nbBosMu(u[i]) && nbCakisir(y[i], u[i]);
        const v = iki ? y[i] : bir(ta ? t[i] : undefined, y[i], u[i], ta);
        if (iki) ek.push(u[i]);
        if (v !== undefined) o.push(v);
      }
      y.slice(sinir)
        .concat(u.slice(sinir), ek)
        .forEach(v => {
          if (v !== undefined && !o.some(x => nbJ(x) === nbJ(v))) o.push(v);
        });
      return o;
    }
    return dolu(y) ? y : u;
  };
  const o = nbKopya(bir(t, y, u, t != null)) || {};
  o.nv = Math.max((y && y.nv) || 0, (u && u.nv) || 0);
  return o;
}
// Birleştirilmiş notu yerindeki nesnelere yazar (form açıkken bağlı olduğu nesneler değişmesin)
function nbYerinde(h, k) {
  Object.keys(h).forEach(x => {
    if (!(x in k)) delete h[x];
  });
  Object.keys(k).forEach(x => {
    const a = h[x],
      b = k[x];
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
      if (!Array.isArray(a)) nbYerinde(a, b);
      else {
        a.length = Math.min(a.length, b.length);
        b.forEach((v, i) => {
          if (a[i] && v && typeof a[i] === 'object' && typeof v === 'object' && !Array.isArray(v)) nbYerinde(a[i], v);
          else a[i] = nbKopya(v);
        });
      }
    } else h[x] = nbKopya(b);
  });
}
// Birleştirme sonucunu uygular: kaydeder, türetilen yazıları yeniler, ekranı tazeler
function nbUygula(m) {
  nbYerinde(CFG.n, m);
  try {
    nbTuret(CFG.n);
    sbNdenAl();
  } catch (_) {}
  store.set('it_cfg', CFG);
  NB.yerel = CFG.n;
  nbTazele();
  setTimeout(syBicimGeldi, 0); // aracın gittiği yolun biçimi değiştiyse (393)
}
// Bekleyen not bilgisini sunucudaki güzergâh satırına yazar: önce uzaktakini okuyup birleştirir, yazdıktan sonra doğrular
async function nbGonder() {
  if (NB.gonderiyor || !NB.kirli || !(CFG && CFG.c) || !CFG.n) return;
  NB.gonderiyor = true;
  const bitti = giden => {
    NB.taban = nbKopya(giden);
    if (nbJ(CFG.n) !== nbJ(giden)) return nbGonderPlanla(1800);
    NB.kirli = NB.bekleyen = NB.zorla = false;
    store.del('it_nbKirli');
  };
  try {
    // sunucuda sonradan kurulan intikal bekliyor (150): süren intikalin notu onun üstüne yazılmaz, satırına eklenir
    if (GZ.bekleyen) {
      const giden = nbKopya(CFG.n);
      return (await gzOncGonder()) === false ? nbYenidenDene() : bitti(giden);
    }
    let u = await nbUzakOku();
    const yeniUzak = () => !!(u && u.pv && (!CFG.pv || u.pv > CFG.pv || (gzIid() && gzIid(u.n || {}) > gzIid())));
    if (yeniUzak()) {
      /* sunucudaki güzergâh bu telefondakinden yeni (ya da bu telefon henüz hiç almadı): önce o alınır, yerel değişiklikler
         nbUzakGeldi ile korunur; alınamadıysa sunucudaki kayıt eskisiyle ezilmez, sonra yeniden denenir */
      await gzOku();
      nbUzakGeldi();
      u = await nbUzakOku();
      if (yeniUzak()) return nbYenidenDene();
    }
    if (u === 0) return nbYenidenDene();
    if (!NB.kirli) return;
    if (u && u.n && u.pv < CFG.pv && gzBekliyor()) gzNotKat(u.n); // güzergahın değişikliği de buradan gidecek (150)
    let taban = NB.taban;
    if (u && u.n && u.pv === CFG.pv) {
      if (!NB.zorla && nbJ(u.n) !== nbJ(CFG.n)) nbUygula(nbBirlestir(NB.taban, CFG.n, u.n));
      CFG.n.nv = Math.max(CFG.n.nv || 0, (u.n.nv || 0) + 1);
      taban = u.n;
    }
    if (!CFG.pv) nbPvAta(1);
    store.set('it_cfg', CFG);
    const giden = nbKopya(CFG.n);
    if (!(await gzGonder())) return nbYenidenDene();
    bitti(giden);
    clearTimeout(NB.zD);
    NB.zD = setTimeout(() => nbDogrula(taban, giden), 3000);
  } catch (_) {
    nbYenidenDene();
  } finally {
    NB.gonderiyor = false;
  }
}
// Yazdıktan sonra doğrulama okuması: arada başka telefon (eski sürüm de olabilir) yazdıysa iki taraf birleştirilip yeniden gönderilir
async function nbDogrula(taban, giden, son) {
  if (NB.gonderiyor || !CFG.n) return;
  const u = await nbUzakOku();
  if (!u || !u.n || u.pv !== CFG.pv) return;
  if (nbJ(u.n) === nbJ(giden)) {
    /* yavaş ağda öbür telefonun aynı anda başlayan yazımı daha geç düşebilir: bir kez daha bakılır */
    if (!son) NB.zD = setTimeout(() => nbDogrula(taban, giden, true), 20000);
    return;
  }
  /* Sunucudaki bu telefonun yazdığından sonra yazıldı. Bu telefonun değiştirdiği yer orada eski hâlindeyse (görmeden üzerine
     yazılmış) bu telefonunki geri konur; orada başka bir değer varsa (sonradan düzeltilmiş) sunucudaki kalır. Yazdıktan sonra
     burada yeni bir şey yazılmadıysa bu telefonun payı gönderdiğinin kendisidir: arada sunucudaki birleştirilmeden alınmış
     olsa bile (güzergâh okuması) yazdığı böylece kaybolmaz. */
  const m = nbBirlestir(taban, u.n, NB.kirli ? CFG.n : giden);
  NB.taban = nbKopya(u.n);
  if (nbJ(m) === nbJ(u.n)) {
    nbUygula(u.n);
    return;
  }
  /* önce bekleyen işaretlenir: açık doldurma formu yeniden çizilirken tabanı birleşik hâle çekmesin */
  NB.kirli = true;
  NB.bekleyen = true;
  nbUygula(m);
  CFG.n.nv = Math.max(Date.now(), (u.n.nv || 0) + 1);
  store.set('it_cfg', CFG);
  store.set('it_nbKirli', { taban: NB.taban });
  nbGonderPlanla(500);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && NB.kirli) nbGonderPlanla(1500);
});
window.addEventListener('online', () => {
  if (NB.kirli) nbGonderPlanla(1500);
});
// Doldurma formunu çizer: personel sayısı, konvoy ve araç komutanları (katılan araçlar dahil), olay adı
function nbForm() {
  const n = CFG.n,
    ic = $('nbIc');
  if (!n || !ic) return;
  if (!NB.bekleyen) NB.taban = nbKopya(n);
  NB.yerel = n;
  n.arac = Array.isArray(n.arac) ? n.arac : [];
  while (n.arac.length < 2) n.arac.push(nbBosArac());
  const A = n.arac,
    p = (n.per = n.per && typeof n.per === 'object' ? n.per : nbBosVeri().per),
    pp = nbPer(n);
  /* F: formdaki satırlar = yazılanlar + konvoya katılan (henüz elle dokunulmamış) araçlar; katılan araca yazı yazılırsa kalıcı satıra dönüşür */
  const EF = nbKomutanlar(N()),
    etk = (a, i) => {
      if (i < 1) return {};
      const p_ = nbPk(a.plaka);
      return (p_ && EF.find((x, j) => j > 0 && nbPk(x.plaka) === p_)) || {};
    };
  const K_ = EF.filter(a => a.katilan),
    dolu = A.slice(1).filter(a => !nbBosMu(a) || a === NB.yeni),
    F = [A[0]].concat(
      dolu.length || K_.length ? dolu : [A[1]],
      K_.map(a => ({ plaka: a.plaka, tip: a.tip, kom: a.kom, tel: a.tel, _k: 1 }))
    );
  NB.F = F;
  NB.A = A;
  NB.p = p;
  const tipOpt = v =>
    '<option value="">Seçilmedi</option>' +
    TIPLER.map(x => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('') +
    (v && !TIPLER.includes(v) ? '<option selected>' + esc(v) + '</option>' : '');
  let olayPh = '';
  try {
    olayPh = rotaAdi();
  } catch (_) {}
  let kisiler = '';
  try {
    kisiler = personelAdlari()
      .map(x => '<option value="' + esc(x) + '">')
      .join('');
  } catch (_) {}
  const per = [
    ['sb', 'Sb.'],
    ['asb', 'Asb.'],
    ['uzm', 'Uzm.Çvş.'],
    ['er', 'Söz.Er'],
    ['top', 'Toplam']
  ];
  const kom = (a, i) => {
    const e_ = etk(a, i),
      bas = i === 0 ? 'Konvoy komutanı' : (F.length > 2 ? sirali(i) + ' a' : 'A') + 'raç komutanı';
    return (
      '<div class="kart not-kom" data-i="' +
      i +
      '"' +
      (a === NB.yeni ? ' data-yeni="1"' : '') +
      '><div class="kart-bas"><span class="kart-ad">' +
      esc(bas) +
      (a._k ? '<small>Konvoya katılan araç</small>' : '') +
      '</span>' +
      (i > 0 && F.length > 2 && !a._k
        ? '<button type="button" class="dugme sessiz tehlike kucuk" data-is="nb-sil">' + ik('cop') + 'Kaldır</button>'
        : '') +
      '</div><div class="yigin"><div class="alan"><label class="alan-ad" for="nbKom' +
      i +
      '">Rütbe, ad SOYAD</label><div class="girdi-kap"><input class="girdi" id="nbKom' +
      i +
      '" data-f="kom" list="nbKisi" autocapitalize="words" autocomplete="off" enterkeyhint="next" placeholder="' +
      esc(e_.kom || '') +
      '" value="' +
      esc(a.kom || '') +
      '"><button type="button" class="dugme kucuk" data-is="nb-ben">Adımı yaz</button></div></div><div class="alan"><label class="alan-ad" for="nbTel' +
      i +
      '">Telefon</label><input class="girdi" id="nbTel' +
      i +
      '" data-f="tel" type="tel" inputmode="tel" autocomplete="off" enterkeyhint="next" placeholder="' +
      esc(e_.tel || '') +
      '" value="' +
      esc(a.tel || '') +
      '"></div><div class="izgara-2"><div class="alan"><label class="alan-ad" for="nbPl' +
      i +
      '">Araç plakası</label><input class="girdi" id="nbPl' +
      i +
      '" data-f="plaka" autocapitalize="characters" autocomplete="off" enterkeyhint="next" value="' +
      esc(a.plaka || '') +
      '"></div><div class="alan"><label class="alan-ad" for="nbTip' +
      i +
      '">Araç tipi</label><select class="girdi" id="nbTip' +
      i +
      '" data-f="tip">' +
      tipOpt(nbS(a.tip)) +
      '</select></div></div></div></div>'
    );
  };
  htmlYaz(
    ic,
    '<div class="yigin dar"><span class="ustyazi">Personel sayısı</span><div class="izgara-3 not-per">' +
      per
        .map(
          ([k, l]) =>
            '<div class="alan"><label class="alan-ad" for="nbP_' +
            k +
            '">' +
            l +
            '</label><input class="girdi" id="nbP_' +
            k +
            '" inputmode="numeric" pattern="[0-9]*" maxlength="' +
            (k === 'top' ? 5 : 4) +
            '" autocomplete="off" enterkeyhint="next" data-p="' +
            k +
            '" value="' +
            esc(k === 'top' ? (pp.toplam == null ? '' : pp.toplam) : nbS(p[k])) +
            '"' +
            (k === 'top' && pp.kat ? ' readonly' : '') +
            '></div>'
        )
        .join('') +
      '</div></div>' +
      F.map(kom).join('') +
      '<button type="button" class="dugme tam" id="nbEkle" data-is="nb-ekle">' +
      ik('arti') +
      'Araç komutanı ekle</button><div class="alan"><label class="alan-ad" for="nbKonu">Olay <small>(isterseniz değiştirin)</small></label><input class="girdi" id="nbKonu" data-konu="1" autocomplete="off" enterkeyhint="done" placeholder="' +
      esc(olayPh) +
      '" value="' +
      esc(nbKonu(n)) +
      '"></div><datalist id="nbKisi">' +
      kisiler +
      '</datalist><p class="alan-not">Yazdıklarınız nota hemen işlenir ve konvoydaki diğer telefonlara da gider. Boş bıraktığınız yer notta noktalı kalır.</p>'
  );
}
// Formdaki satırın aracı; konvoya katılan araca yazılınca kalıcı satıra dönüşür
function nbSatirArac(el, kalici) {
  const kt = el.closest('.not-kom'),
    a = kt && NB.F && NB.F[+kt.dataset.i];
  if (a && kalici && a._k) {
    delete a._k;
    NB.A.push(a);
  }
  return a;
}
// Formdaki bir kutuya yazıldı
function nbGirdi(e_) {
  const n = CFG.n;
  if (!n || !NB.F) return;
  if (e_.dataset.p) {
    const k = e_.dataset.p,
      p = NB.p;
    e_.value = e_.value.replace(/\D/g, '');
    p[k] = e_.value;
    const q = nbPer(n),
      tp = $('nbIc').querySelector('[data-p="top"]');
    if (q.kat) {
      p.top = '';
      tp.readOnly = true;
      tp.value = q.toplam;
    } else if (k !== 'top') {
      tp.readOnly = false;
      tp.value = nbS(p.top);
    }
    nbDegisti();
  } else if (e_.dataset.f) {
    const a = nbSatirArac(e_, true),
      f = e_.dataset.f;
    if (!a) return;
    a[f] = f === 'plaka' ? e_.value.toLocaleUpperCase('tr') : e_.value;
    nbDegisti();
  } else if (e_.dataset.konu) {
    n.konu = e_.value;
    nbDegisti();
  }
}
// "Adımı yaz": telefondaki hesabın adını (her telefonda kendi sahibinin adı) komutan kutusuna yazar
function nbBen(b) {
  let ad_ = '';
  try {
    ad_ = nbS(adDuzelt(kimBilgi().ad || ''));
  } catch (_) {}
  if (!ad_) {
    toast('Önce hesabınızla giriş yapın');
    return;
  }
  const a = nbSatirArac(b, true);
  if (!a) return;
  a.kom = ad_;
  b.closest('.not-kom').querySelector('[data-f="kom"]').value = ad_;
  nbDegisti();
}
// Araç komutanı satırını kaldırır (yazılmış bilgi varsa onay ister)
async function nbAracSil(b) {
  const a = nbSatirArac(b, false),
    x = NB.A.indexOf(a);
  if (x < 1) return;
  if (
    !nbBosMu(a) &&
    !(await onay('Araç komutanı kaldırılsın mı?', [a.kom, a.plaka].filter(Boolean).join(' · '), { evet: 'Kaldır', tehlike: true }))
  )
    return;
  NB.A.splice(x, 1);
  nbDegisti();
  nbForm();
}
// Yeni araç komutanı satırı ekler ve ilk kutusuna odaklanır
function nbAracEkle() {
  const A = NB.A,
    F = NB.F;
  let x = A.slice(1).find(a => nbBosMu(a) && !F.includes(a));
  if (!x) {
    x = nbBosArac();
    A.push(x);
  }
  NB.yeni = x;
  nbForm();
  const y = $('nbIc').querySelector('.not-kom[data-yeni]');
  if (y) {
    y.scrollIntoView({ block: 'center' });
    y.querySelector('input').focus({ preventScroll: true });
  }
}
// Doldurma formunu açar; odak: ilk boş kutuya gider
function nbAc(odak) {
  if (!nbGorunur()) return;
  NB.acik = true;
  nbOzet();
  nbForm();
  if (odak) {
    $('nbKart').scrollIntoView({ block: 'start', behavior: 'smooth' });
    const bos = [...$('nbIc').querySelectorAll('input:not([readonly]):not([data-konu])')].find(x => !x.value);
    if (bos) bos.focus({ preventScroll: true });
  }
}
NOT_DUGME.nbBas = () => {
  if (NB.acik) {
    NB.acik = false;
    nbOzet();
  } else nbAc(false);
};
$('nbIc').addEventListener('input', e => nbGirdi(e.target));
$('nbIc').addEventListener('change', e => {
  if (e.target.tagName === 'SELECT') nbGirdi(e.target);
});
$('nbIc').addEventListener('click', e => {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  if (b.dataset.is === 'nb-ben') nbBen(b);
  else if (b.dataset.is === 'nb-sil') nbAracSil(b);
  else if (b.dataset.is === 'nb-ekle') nbAracEkle();
});
$('notOn').addEventListener('click', e => {
  if (e.target.closest('mark.not-bos')) nbAc(true);
});
