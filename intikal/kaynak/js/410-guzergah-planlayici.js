// ===== Rota ve araç planlayıcı: veri (planlar sunucuda kanalın 'p<id>' satırlarında, şifreli) =====
// Plan biçimi (v220 ile aynı): { id, ad, n: [{ ad, ll: [enlem, boylam] }], a: [{ plaka, tip, kom, tel, sb, asb, uzm, er, _not? }],
//   t, s: 2, kim: { ad, c }, olay?, hz?, km? }
// PL.L: kayıtlı planlar · ak: düzenlenen plan · ly: önizleme katmanı · ekle: haritaya dokunarak nokta ekleme kipi ·
// osrm/osrmZ: süren önizleme isteği ve bekletmesi · durum: '' | 'yukleniyor' | 'hata' (liste okuması) · kirli: düzenlenen planda
// kaydedilmemiş değişiklik · taslaklar: kaydedilmemiş planlar (en yenisi önce) · taban: düzenlenen planın açıldığı andaki hâli · bantMetin, km:
// üst bant yazısı ve önizleme süresi
const PL = {
  L: [],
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
// Planın noktaları güzergah biçiminde (PTS): [kod, kod, ad, açıklama, enlem, boylam, mola]
function plPts(n) {
  return n.map(x => ['YKN', 'YKN', String(x.ad || '').slice(0, 160), String(x.ac || ''), +x.ll[0], +x.ll[1], +x.m || 0]);
}
/* Aynı planı iki kişi düzenlemişse (v259: son kaydeden öbürünün eklediği araçları ve personeli siliyordu): B açıldığı andaki hâli, M bu telefondaki,
   T sunucudaki. Bir tarafta değişen alan o taraftan; ikisinde de değişende bu telefondaki kazanır, ikisinin de ekledikleri kalır */
function plBirlestir(B, M, T) {
  const o = Object.assign({}, T, M);
  ['ad', 'olay'].forEach(k => {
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
    const L_ = [];
    for (const x of X) {
      try {
        const o = plTemiz(await coz(x.veri));
        if (!o) continue;
        /* eski sürümün eski nottan kendiliğinden türettiği araç/komutan bilgileri planla birlikte gelmesin */
        if (!o.s && o.a[0] && o.a[0]._not) o.a = [];
        L_.push(o);
      } catch (_) {}
    }
    PL.L = L_.sort((a, b) => b.t - a.t);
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
// Planı onayla siler (kurucu her planı, diğerleri kendi kaydettiğini silebilir); true: silindi
async function plSil(p) {
  if (
    !(await onay('Plan silinsin mi?', '"' + p.ad + '" planı bütün hesaplardan silinir. Bu geri alınamaz.', {
      evet: 'Planı sil',
      tehlike: true
    }))
  )
    return false;
  let ok = false,
    hm = '';
  if (kurucuMu()) {
    ok = !!(await kurucuSil({ ek: PL_EK() + p.id }));
  } else {
    try {
      const a = await silAnahtar('p' + p.id),
        k = await pushKimlik();
      const r = await fetch(SB + '/functions/v1/konum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, sil: 1, ek: PL_EK() + p.id, anahtar: a })
      });
      const j = await r.json();
      ok = !!j.silindi;
      if (!ok && typeof j.hata === 'string') hm = j.hata.slice(0, 160);
    } catch (_) {}
  }
  if (ok) {
    PL.L = PL.L.filter(x => x.id !== p.id);
    toast('Plan silindi');
  } else toast(hm || 'Plan silinemedi. Bağlantıyı ya da yetkinizi kontrol edin');
  return ok;
}
// Bugünkü güzergahı ve (bu intikal için yazılmış) araç bilgilerini plana çevirir
function plBugunden() {
  const p = plYeni();
  p.ad = noktaAdi(PTS[0]) + ' → ' + noktaAdi(PTS[PTS.length - 1]) + ' (' + new Date().toLocaleDateString('tr-TR') + ')';
  p.n = PTS.map(x => plNokta(x[2] || '', +x[4], +x[5], x[3], +x[6] || 0));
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
