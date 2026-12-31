// ===== Rota ve araç planlayıcı: veri (planlar sunucuda kanalın 'p<id>' satırlarında, şifreli) =====
// Plan biçimi (v220 ile aynı): { id, ad, n: [{ ad, ll: [enlem, boylam] }], a: [{ plaka, tip, kom, tel, sb, asb, uzm, er, _not? }],
//   t, s: 2, kim: { ad, c }, olay?, hz?, km? }
// (oto: 1 kendiliğinden kaydedildi: biten intikal, hızlı konvoyun yerine geçtiği güzergah; bir ay sonra kalkar, elle kaydedilince 0)
// PL.L: kayıtlı planlar · dolu: satır sınırına gelindi, daha eskileri de olabilir · siliyor: süren silme · ak: düzenlenen plan · ly: önizleme katmanı · ekle: haritaya dokunarak nokta ekleme kipi ·
// osrm/osrmZ: süren önizleme isteği ve bekletmesi · durum: '' | 'yukleniyor' | 'hata' (liste okuması) · kirli: düzenlenen planda
// kaydedilmemiş değişiklik · taslaklar: kaydedilmemiş planlar (en yenisi önce) · taban: düzenlenen planın açıldığı andaki hâli · bantMetin, km:
// üst bant yazısı ve önizleme süresi
const PL = {
  L: [],
  okundu: false, // liste bu açılışta en az bir kez okundu mu
  dolu: false,
  siliyor: null,
  ak: null,
  ly: null,
  ekle: false,
  osrm: null,
  osrmZ: 0,
  durum: '',
  kirli: false,
  taslaklar: plTaslakOku(),
  taban: null,
  bantMetin: '',
  km: ''
};
const PL_EK = () => MSJ_EK + 'p';
// Araç tipi kısa listesi (bilgi notu, Planlar ve araçlar); ayrıntılı aramalı liste 620 ARAC_TIPLER. Eski kayıtlardaki değerler korunur.
const TIPLER = [
  'Otobüs',
  'Midibüs',
  'Minibüs',
  'Transit',
  'Panelvan',
  'Kamyonet',
  'Pikap',
  'Kamyon',
  'Askeri araç',
  'Arazi aracı',
  'Ambulans',
  'Binek',
  'Diğer'
];
// Kaydedilmemiş planlar: en yenisi eski sürümlerin de okuduğu it_plTaslak'ta, öncekiler it_plTaslaklar'da (v259: ikinci "Yeni plan" birincinin
// üstüne sormadan yazılıyordu)
function plTaslakOku() {
  const ilk = store.get('it_plTaslak'),
    ob = store.get('it_plTaslaklar');
  return [ilk].concat(Array.isArray(ob) ? ob : []).filter(p => p && typeof p === 'object' && Array.isArray(p.n));
}
function plTaslakYaz(L_) {
  PL.taslaklar = L_.slice(0, 6);
  if (L_.length) store.set('it_plTaslak', L_[0]);
  else store.del('it_plTaslak');
  if (L_.length > 1) store.set('it_plTaslaklar', PL.taslaklar.slice(1));
  else store.del('it_plTaslaklar');
}
// Boş plan (kimlik: zaman + rastgele iki harf)
function plYeni() {
  return {
    id:
      Date.now().toString(36).padStart(8, '0').slice(-8) +
      Array.from(crypto.getRandomValues(new Uint8Array(2)), b => '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36]).join(''),
    ad: 'Yeni plan',
    n: [],
    a: [],
    t: Date.now()
  };
}
// Planın adı, "⚡" işareti ve sonundaki tarih olmadan: başlatılan intikalde planın kaydedildiği gün yazmasın (v259)
function plAdKisa(ad) {
  return String(ad || 'Konvoy')
    .replace(/^⚡\s*/, '')
    .replace(/\s*\(\d{1,2}\.\d{1,2}\.\d{4}\)\s*$/, '');
}
// Aracın personel sayıları (boş = 0)
const plSay = a => ({ sb: +a.sb || 0, asb: +a.asb || 0, uzm: +a.uzm || 0, er: +a.er || 0 });
// Planın personel toplamı (bozuk araç listesi sıfır sayılır)
function plToplam(p) {
  const t = { sb: 0, asb: 0, uzm: 0, er: 0 };
  (Array.isArray(p && p.a) ? p.a : []).forEach(a => {
    const s = plSay(a || {});
    t.sb += s.sb;
    t.asb += s.asb;
    t.uzm += s.uzm;
    t.er += s.er;
  });
  t.top = t.sb + t.asb + t.uzm + t.er;
  return t;
}
// Plan noktası { ad, ll, ac?: açıklama, m?: mola işareti (1 mola, 2 konaklama) }; olmayan alan yazılmaz (eski sürümlerin biçimi)
function plNokta(ad, lat, lng, ac, m) {
  const x = { ad, ll: [lat, lng] };
  if (ac) x.ac = ac;
  if (m) x.m = m;
  return x;
}
// Güzergahın noktaları (PTS) plan biçiminde
const plNoktalar = P => P.map(x => plNokta(x[2] || '', +x[4], +x[5], x[3], +x[6] || 0));
// Planın noktaları güzergah biçiminde (PTS): [kod, kod, ad, açıklama, enlem, boylam, mola]
function plPts(n) {
  return n.map(x => ['YKN', 'YKN', String(x.ad || '').slice(0, 160), String(x.ac || ''), +x.ll[0], +x.ll[1], +x.m || 0]);
}
/* Aynı planı iki kişi düzenlemişse (v259: son kaydeden öbürünün eklediği araçları ve personeli siliyordu): B açıldığı andaki hâli, M bu telefondaki,
   T sunucudaki. Bir tarafta değişen alan o taraftan; ikisinde de değişende bu telefondaki kazanır, ikisinin de ekledikleri kalır */
function plBirlestir(B, M, T) {
  const o = Object.assign({}, T, M);
  ['ad', 'olay', 'yol'].forEach(k => {
    if (nbJ(M[k]) === nbJ(B[k])) o[k] = T[k];
  });
  if (nbJ(M.n) === nbJ(B.n)) o.n = T.n;
  else if (nbJ(T.n) !== nbJ(B.n)) {
    const b = plPts(B.n),
      E = b.map(gzYerler),
      L_ = gzBirlestir(b, gzEsle(plPts(M.n), E, b), gzEsle(plPts(T.n), E, b));
    if (L_) o.n = L_.map(p => plNokta(p[2], p[4], p[5], p[3], p[6]));
  }
  // araçlar plakasıyla, plakasızlar sırasıyla eşlenir
  const anah = (a, i, L_) => nbPk(a.plaka) || 'sira' + L_.slice(0, i).filter(x => !nbPk(x.plaka)).length,
    dizi = L_ => new Map((Array.isArray(L_) ? L_ : []).map((a, i, D) => [anah(a, i, D), a])),
    b = dizi(B.a),
    m = dizi(M.a),
    t = dizi(T.a),
    A = [];
  t.forEach((a, k) => {
    if (!m.has(k)) return b.has(k) ? 0 : A.push(a); // burada çıkarılmış ya da orada eklenmiş
    const x = Object.assign({}, a, m.get(k)),
      b0 = b.get(k) || {};
    Object.keys(x).forEach(f => {
      if (nbJ(m.get(k)[f]) === nbJ(b0[f]) && f in a) x[f] = a[f];
    });
    A.push(x);
  });
  m.forEach((a, k) => {
    if (!t.has(k) && (!b.has(k) || nbJ(a) !== nbJ(b.get(k)))) A.push(a);
  });
  o.a = A;
  return o;
}
// Sunucudan gelen planı denetler ve uygulamanın beklediği türlere çevirir (bozuksa null). Bilinmeyen alanlar korunur
// (başka sürümün yazdığı bilgi kaydederken kaybolmasın); nesne kalıbını bozabilecek anahtarlar alınmaz.
function plTemiz(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.id !== 'string' || !/^[0-9a-z]{4,24}$/i.test(o.id) || !Array.isArray(o.n))
    return null;
  const yasak = new Set(['__proto__', 'constructor', 'prototype']),
    kopya = x => {
      const y = {};
      Object.keys(x).forEach(k => {
        if (!yasak.has(k)) y[k] = x[k];
      });
      return y;
    },
    yazi = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, n) : ''),
    // personel sayısı: boş, sayı ya da rakam yazısı (v220 ikisini de yazar; tür korunur)
    sayi = v => {
      if (v === '' || v == null || !Number.isFinite(+v)) return '';
      const n = Math.max(0, Math.min(9999, Math.round(+v)));
      return typeof v === 'number' ? n : String(n);
    };
  const p = kopya(o);
  p.ad = yazi(o.ad, 160) || 'Plan';
  p.n = o.n
    .filter(x => x && typeof x === 'object' && Array.isArray(x.ll) && gzSayi(x.ll[0], 90) && gzSayi(x.ll[1], 180))
    .slice(0, 300)
    .map(x => plNokta(yazi(x.ad, 160), +x.ll[0], +x.ll[1], yazi(x.ac, 300), +x.m || 0));
  p.a = (Array.isArray(o.a) ? o.a : [])
    .filter(x => x && typeof x === 'object' && !Array.isArray(x))
    .slice(0, 60)
    .map(x => {
      const y = kopya(x);
      ['plaka', 'tip', 'kom', 'tel'].forEach(k => (y[k] = yazi(x[k], k === 'kom' ? 160 : 40)));
      ['sb', 'asb', 'uzm', 'er'].forEach(k => (y[k] = sayi(x[k])));
      if (x._not != null) y._not = yazi(x._not, 200);
      return y;
    });
  p.t = Number.isFinite(+o.t) ? +o.t : 0;
  if (o.kim != null) p.kim = o.kim && typeof o.kim === 'object' ? { ad: yazi(o.kim.ad, 120), c: yazi(o.kim.c, 60) } : { ad: '', c: '' };
  if (o.olay != null) p.olay = yazi(o.olay, 200);
  if (o.km != null) p.km = Number.isFinite(+o.km) ? +o.km : 0;
  return p;
}
// Kanalın planlarını okur (en yeni 60). true: okundu · false: ulaşılamadı (eldeki liste korunur) · null: kanal yok
async function plOku() {
  try {
    const k = await pushKimlik();
    if (!k) return null;
    const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=like.' + k.kanal + PL_EK() + '*&order=t.desc&limit=60', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    if (!r.ok) return false;
    const X = await r.json();
    if (!Array.isArray(X)) return false;
    const L_ = [],
      S = new Map(plSilL().map(x => [x.id, x])),
      kalkan = []; // silinmiş ama satırı duran ve süresi dolan planlar
    for (const x of X) {
      try {
        const o = plTemiz(await coz(x.veri));
        if (!o) continue;
        const s = S.get(o.id);
        if (s && !(o.t > s.t) && !(s.oto && !plOtoMu(o))) {
          if (s.b) kalkan.push(o.id);
          continue;
        }
        if (s) plSilUnut(o.id); // silindikten sonra başka telefonda yeniden kaydedilmiş ya da elle kaydedilmiş
        if (o.oto === 1 && Date.now() - o.t > PL_OTO_GUN * 864e5) {
          if (plBenim(o)) kalkan.push(o.id);
          continue;
        }
        /* eski sürümün eski nottan kendiliğinden türettiği araç/komutan bilgileri planla birlikte gelmesin */
        if (!o.s && o.a[0] && o.a[0]._not) o.a = [];
        L_.push(o);
      } catch (_) {}
    }
    PL.L = L_.sort((a, b) => b.t - a.t);
    PL.okundu = true;
    PL.dolu = X.length >= 60;
    plSilTazele(X.length >= 60 ? null : kalkan);
    if (kalkan.length) plSilGonder(kalkan, true);
    return true;
  } catch (e) {
    return false;
  }
}
// Planı kaydeder (kaydedenin adı ve silme anahtarının özetiyle); true: yazıldı. taban: düzenlemeye başlandığı andaki hâli; plan bu arada başka
// telefonda da değiştiyse iki değişiklik birleştirilir (p yerinde değişir, p._bir: 1)
async function plKaydet(p, taban) {
  const kim = kimBilgi();
  delete p._bir;
  if (taban) {
    const u = plTemiz(await satirOku('p' + p.id));
    if (u && nbJ([u.n, u.a, u.ad, u.olay]) !== nbJ([taban.n, taban.a, taban.ad, taban.olay])) {
      Object.assign(p, plBirlestir(taban, p, u));
      p._bir = 1;
    }
  }
  p.t = Date.now();
  p.s = 2;
  p.kim = { ad: kim.ad || '', c: kim.c };
  const sa = await silAnahtar('p' + p.id),
    silh = sa ? hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sa))) : null;
  const bir = p._bir;
  delete p._bir;
  const ok = await satirYaz('p' + p.id, p, silh ? { silh } : null);
  if (bir) p._bir = 1;
  if (ok) {
    const i = PL.L.findIndex(x => x.id === p.id);
    if (i >= 0) PL.L[i] = p;
    else PL.L.unshift(p);
  }
  return ok;
}
// ---- Silme (v266) ----
/* Silinen planlar (it_plSil): { id, t: silindiği an, n: noktalarının yeri, b: 1 sunucudan daha silinemedi, oto: 1 yalnız hâlâ kendiliğinden
   kaydedilmişse (155) }. Plan listeden hemen kalkar; çekim yoksa satırı bağlantı gelince silinir. Aynı noktalardan geçen güzergah Planlar'a
   kendiliğinden yeniden kaydedilmez (370, 310): silinen biten intikal beş dakika sonra geri geliyordu. Kendiliğinden kaydedilen (oto: 1) bir ay
   sonra kalkar */
const PL_OTO_GUN = 30;
function plSilL() {
  const a = store.get('it_plSil');
  return Array.isArray(a) ? a.filter(x => x && typeof x === 'object' && typeof x.id === 'string') : [];
}
const plSilYaz = L_ => (L_.length ? store.set('it_plSil', L_.slice(-100)) : store.del('it_plSil'));
const plSilUnut = id => plSilYaz(plSilL().filter(x => x.id !== id));
// Üç aydan eski kayıtlar ve sunucuda artık bulunmayan bekleyen silmeler. kalkan: satırı duranlar (bilinmiyorsa null)
function plSilTazele(kalkan) {
  const L_ = plSilL(),
    y = L_.filter(x => Date.now() - x.t < 90 * 864e5).map(x => (x.b && kalkan && !kalkan.includes(x.id) ? { ...x, b: 0 } : x));
  if (JSON.stringify(y) !== JSON.stringify(L_)) plSilYaz(y);
}
// Aynı plan: bütün noktaları aynı yerde, 300 m (v259: uçları ve sayısı aynı, durakları başka plan da sayılıyordu)
const plAyni = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => hav(x.ll, b[i].ll) < 300);
// Bu noktalardan geçen plan silinmiş mi
const plSilinmis = n =>
  plSilL().some(x =>
    plAyni(
      String(x.n || '')
        .split(';')
        .map(y => ({ ll: y.split(',').map(Number) })),
      n
    )
  );
// Bu hesap planı bütün telefonlardan silebilir mi (kurucu her planı, öbürleri kendi kaydettiğini)
const plBenim = p => kurucuMu() || (!!p.kim && !!p.kim.c && p.kim.c === (store.get('it_hesap') || {}).c);
/* Kendiliğinden kaydedilmiş güzergah mı. v266'dan öncekilerde işaret (oto) yoktur: adında kaydedildiği günü taşıyan, araçsız ve konusuz plan
   öyledir */
const plOtoMu = p =>
  p.oto === 1 || (p.oto == null && !p.a.length && !p.olay && /^(Önceki güzergah|.+ → .+) \(\d{1,2}\.\d{1,2}\.\d{4}\)$/.test(String(p.ad)));
/* Planın satırını sunucudan siler. 1: silindi · 0: sunucuya ulaşılamadı (kurucunun oturumu düşmüşse giriş penceresi de açılır) · -1: bu hesabın
   izni yok (yalnız kaydeden telefon ve kurucu silebilir) */
async function plSatirSil(id) {
  const ek = PL_EK() + id;
  if (kurucuMu()) return (await kurucuSil({ ek }, true)) ? 1 : 0;
  try {
    const anahtar = await silAnahtar('p' + id);
    if (!anahtar) return -1; // silme anahtarı olmayan telefon planı kaydetmiş olamaz
    const k = await pushKimlik(),
      r = await msjIstek(SB + '/functions/v1/konum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, sil: 1, ek, anahtar })
      }),
      j = await r.json();
    return j.silindi ? 1 : r.status === 403 ? -1 : 0;
  } catch (_) {
    return 0;
  }
}
/* Planların satırlarını dördü birden siler, silinenlerin bekleme işaretini kaldırır; ilk ulaşılamayanda durur, kalanlar sonraki okumada denenir.
   sessiz: kendiliğinden (oturumu düşen kurucuya giriş penceresi açılmaz). Dönüş: { ok, izin, kalan } sayıları */
async function plSilGonder(K, sessiz) {
  const s = { ok: 0, izin: 0, kalan: 0 };
  if (sessiz && (PL.siliyor || (kurucuMu() && !store.get('it_oturum')))) return s;
  while (PL.siliyor) await PL.siliyor;
  const sira = K.slice();
  const isci = async () => {
    while (sira.length) {
      const id = sira.shift(),
        y = await plSatirSil(id);
      if (!y) {
        s.kalan += 1 + sira.length;
        sira.length = 0;
        return;
      }
      s[y > 0 ? 'ok' : 'izin']++;
      plSilYaz(plSilL().map(x => (x.id === id ? { ...x, b: 0 } : x)));
    }
  };
  PL.siliyor = Promise.all([isci(), isci(), isci(), isci()]);
  try {
    await PL.siliyor;
  } catch (_) {
  } finally {
    PL.siliyor = null;
  }
  return s;
}
// Planları (id ve noktaları) listeden kaldırır, sunucudan da siler
function plKaldir(P, sessiz) {
  const an = Date.now(),
    K = P.map(p => p.id);
  plSilYaz(
    plSilL()
      .filter(x => !K.includes(x.id))
      .concat(
        P.map(p => ({
          id: p.id,
          t: Math.max(an, +p.t || 0), // kaydeden telefonun saati ileriyse silinen plan geri geliyordu
          n: (p.n || []).map(x => (+x.ll[0]).toFixed(3) + ',' + (+x.ll[1]).toFixed(3)).join(';'),
          b: 1,
          ...(p.kesinDegil ? { oto: 1 } : {})
        }))
      )
  );
  PL.L = PL.L.filter(x => !K.includes(x.id));
  // "Planlar'a kaydedildi" yazan biten intikalin planı silindi (370)
  if (PTS.length > 1 && store.get('it_bitenPlan') === arsivAnah() && P.some(p => plAyni(p.n, plBugunden().n))) {
    store.del('it_bitenPlan');
    arsivUygula();
  }
  return plSilGonder(K, sessiz);
}
// Silme sonucunun bildirimi (n: silinen plan sayısı, s: plSilGonder'in dönüşü)
function plSilSoz(n, s) {
  const ne = n > 1 ? n + ' güzergah ' : 'Plan ';
  toast(
    s.kalan
      ? ne +
          'silindi · ' +
          (kurucuMu() && !store.get('it_oturum') ? 'giriş yapınca' : 'bağlantı gelince') +
          ' öbür telefonlardan da kalkacak'
      : s.izin
        ? (s.izin < n ? ne + 'silindi; ' + s.izin + ' tanesi' : ne + 'bu telefondan kaldırıldı;') +
          ' öbür telefonlardan yalnız kaydeden ya da kurucu silebilir'
        : ne + 'silindi'
  );
}
/* Silinen güzergahın Planlar'a kendiliğinden konan kopyaları da silinir (155); elle kaydedilen, sonradan elle değiştirilen plan kalır. Kopya,
   noktaların bugünkü yerleriyle ya da seçilen yoldaki yerleriyle (394 scAsil) durabilir. E: ikisi, güzergah silinmeden önce (plEsler); benim:
   yalnız bu telefonun koyduğu (id: 370 it_bitenPlanId) */
const plEsler = P => [plNoktalar(P), plNoktalar(scAsil(P))];
const plKopyalar = E => PL.L.filter(p => plOtoMu(p) && E.some(n => plAyni(p.n, n)));
const plKopyaId = () => (store.get('it_bitenPlan') === arsivAnah() && store.get('it_bitenPlanId')) || '';
const plKopyaVar = P => !!plKopyalar(plEsler(P)).length || (!PL.okundu && (arsivMi() || !!plKopyaId()));
async function plKopyaSil(E, id, benim) {
  try {
    store.del('it_bitenPlanId');
    const okundu = await plOku(),
      K = plKopyalar(E).filter(p => !benim || p.id === id);
    // liste okunamadı (çekim yok): kopya bağlantı gelince, o zaman da kendiliğinden kaydedilmişse silinir
    if (id && !okundu && !PL.L.some(p => p.id === id)) K.push({ id, n: E[1], kesinDegil: 1 });
    if (K.length) await plKaldir(K, true); // oturumu düşmüş kurucuya giriş penceresi açılmaz: satır sonra silinir
  } catch (_) {}
}
/* Planı onayla siler; true: silindi. Kurucu her planı, öbürleri kendi kaydettiğini bütün telefonlardan siler; başkasınınki yalnız bu telefonun
   listesinden kalkar. ciz: liste sunucu beklenmeden yeniden çizilir */
async function plSil(p, ciz) {
  if (
    !(await onay(
      'Plan silinsin mi?',
      '"' +
        p.ad +
        '" planı ' +
        (plBenim(p)
          ? 'bütün telefonlardan silinir. Bu geri alınamaz.'
          : 'bu telefonun listesinden kalkar. Bütün telefonlardan yalnız kaydeden' +
            (p.kim && p.kim.ad ? ' (' + p.kim.ad + ')' : '') +
            ' ya da kurucu silebilir.'),
      { evet: 'Planı sil', tehlike: true }
    ))
  )
    return false;
  const is = plKaldir([p]);
  ciz();
  plSilSoz(1, await is);
  return true;
}
// "Hepsini sil" (eski güzergahlar): sorar, siler. ciz: liste her adımda yeniden çizilir
async function plEskiSil(ciz) {
  const A = PL.L.filter(plOtoMu);
  if (!A.length) return;
  if (
    !(await onay(
      A.length === 1 ? 'Eski güzergah silinsin mi?' : A.length + ' eski güzergah silinsin mi?',
      A.slice(0, 5)
        .map(p => p.ad)
        .join('\n') +
        (A.length > 5 ? '\nve ' + (A.length - 5) + ' tane daha' : '') +
        '\n' +
        (A.every(plBenim)
          ? 'Bütün telefonlardan silinir; geri alınamaz.'
          : 'Başkasının kaydettikleri yalnız bu telefonun listesinden kalkar.'),
      { evet: 'Hepsini sil', tehlike: true }
    ))
  )
    return;
  const T = { ok: 0, izin: 0, kalan: 0 };
  // liste en yeni 60 satırı okur: daha eskileri de varsa okunup silinir
  for (let tur = 0, P = A; P.length && tur < 10; tur++) {
    const is = plKaldir(P);
    ciz();
    const s = await is;
    Object.keys(T).forEach(k => (T[k] += s[k]));
    if (s.kalan || !PL.dolu || !(await plOku())) break;
    P = PL.L.filter(plOtoMu);
  }
  ciz();
  plSilSoz(T.ok + T.izin + T.kalan, T);
}
// Çekim yokken silinen planlar bağlantı gelince (oturumu düşen kurucu yeniden girince) sunucudan da kalkar
agIsi(() => (plSilL().some(x => x.b) && (!kurucuMu() || store.get('it_oturum')) ? 120000 : 0), plOku);
// Bugünkü güzergahı ve (bu intikal için yazılmış) araç bilgilerini plana çevirir
function plBugunden() {
  const p = plYeni();
  p.ad = noktaAdi(PTS[0]) + ' → ' + noktaAdi(PTS[PTS.length - 1]) + ' (' + new Date().toLocaleDateString('tr-TR') + ')';
  p.n = plNoktalar(scAsil(PTS)); // küçük bir sapmanın kaydırdığı nokta seçilen yoldaki yerinde (394)
  if (scYol() || scKaydi()) p.yol = CFG.n.gy.S; // yola çıkarken seçilen yol
  const V = N(),
    araclar = [];
  /* yalnız bu intikal için yazılmış araç / komutan bilgileri plana taşınır; önceki intikalden kalan yazılar taşınmaz */
  if (nbOto(V)) {
    const K_ = nbKomutanlar(V);
    while (K_.length && nbBosMu(K_[K_.length - 1])) K_.pop();
    K_.forEach(a => araclar.push({ plaka: a.plaka, tip: a.tip || '', kom: a.kom, tel: a.tel, sb: '', asb: '', uzm: '', er: '' }));
    const q = nbPer(V);
    if (q.kat) {
      if (!araclar.length) araclar.push({ plaka: '', tip: '', kom: '', tel: '', sb: '', asb: '', uzm: '', er: '' });
      const a0 = araclar[0];
      a0.sb = +q.sb || 0;
      a0.asb = +q.asb || 0;
      a0.uzm = +q.uzm || 0;
      a0.er = +q.er || 0;
      if (araclar.length > 1) a0._not = 'Bugünkü beyanın toplamı bu araca yazıldı; araçlara göre dağıtabilirsiniz.';
    }
  }
  p.a = araclar;
  return p;
}
// Planın dönüşü: noktalar ters sırada, yeni kimlikle; ad "B → A (Dönüş)"
function plTers(p) {
  const q = JSON.parse(JSON.stringify(p));
  q.id = plYeni().id;
  q.n.reverse();
  if (q.yol) q.yol = scTers(q.yol);
  delete q.km;
  q.ad = String(p.ad).includes('→')
    ? String(p.ad)
        .split('→')
        .reverse()
        .map(s => s.trim().replace(/\s*\(.*\)$/, ''))
        .join(' → ') + ' (Dönüş)'
    : p.ad + ' (Dönüş)';
  return q;
}
