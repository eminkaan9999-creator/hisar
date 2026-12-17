// ===== Rota ve araç planlayıcı (dönüş ve sonraki intikaller) =====
const PL = { L: [], ak: null, ly: null, ekle: false, osrm: null };
const PL_EK = () => MSJ_EK + 'p';
const TIPLER = ['Otobüs', 'Midibüs', 'Minibüs', 'Kamyon', 'Askeri araç', 'Binek', 'Diğer'];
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
const plSay = a => ({ sb: +a.sb || 0, asb: +a.asb || 0, uzm: +a.uzm || 0, er: +a.er || 0 });
function plToplam(p) {
  const t = { sb: 0, asb: 0, uzm: 0, er: 0 };
  (p.a || []).forEach(a => {
    const s = plSay(a);
    t.sb += s.sb;
    t.asb += s.asb;
    t.uzm += s.uzm;
    t.er += s.er;
  });
  t.top = t.sb + t.asb + t.uzm + t.er;
  return t;
}
async function plOku() {
  try {
    const k = await pushKimlik();
    if (!k) return;
    const r = await fetch(SB + '/rest/v1/konum?select=veri,t&kanal=like.' + k.kanal + PL_EK() + '*&order=t.desc&limit=60', {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    const X = await r.json();
    const L_ = [];
    for (const x of X || []) {
      try {
        const o = await coz(x.veri);
        if (o && o.id && Array.isArray(o.n)) {
          /* eski sürümün eski nottan kendiliğinden türettiği araç/komutan bilgileri planla birlikte gelmesin */ if (
            !o.s &&
            Array.isArray(o.a) &&
            o.a[0] &&
            o.a[0]._not
          )
            o.a = [];
          L_.push(o);
        }
      } catch (_) {}
    }
    PL.L = L_.sort((a, b) => b.t - a.t);
  } catch (e) {}
}
async function plKaydet(p) {
  const kim = kimBilgi();
  p.t = Date.now();
  p.s = 2;
  p.kim = { ad: kim.ad || '', c: kim.c };
  const sa = await silAnahtar('p' + p.id),
    silh = sa ? hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sa))) : null;
  const ok = await satirYaz('p' + p.id, p, silh ? { silh } : null);
  if (ok) {
    const i = PL.L.findIndex(x => x.id === p.id);
    if (i >= 0) PL.L[i] = p;
    else PL.L.unshift(p);
  }
  return ok;
}
async function plSil(p) {
  if (!confirm('"' + p.ad + '" planı silinsin mi?')) return;
  let ok = false,
    hm = '';
  if (kurucuMu()) {
    ok = !!(await kurucuSil({ ek: PL_EK() + p.id }));
  } else {
    const a = await silAnahtar('p' + p.id),
      k = await pushKimlik();
    try {
      const r = await fetch(SB + '/functions/v1/konum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, sil: 1, ek: PL_EK() + p.id, anahtar: a })
      });
      const j = await r.json();
      ok = !!j.silindi;
      if (!ok && j.hata) hm = j.hata;
    } catch (_) {}
  }
  if (ok) {
    PL.L = PL.L.filter(x => x.id !== p.id);
    toast('Plan silindi');
    plListe();
  } else toast(hm || 'Plan silinemedi. Bağlantıyı ya da yetkinizi kontrol edin');
}
// bugünkü rotayı ve araçları plana çevir
function plBugunden() {
  const p = plYeni();
  p.ad =
    (PTS[0] ? PTS[0][2] : '') +
    ' → ' +
    (PTS[PTS.length - 1] ? PTS[PTS.length - 1][2] : '') +
    ' (' +
    new Date().toLocaleDateString('tr-TR') +
    ')';
  p.n = PTS.map(x => ({ ad: x[2] || '', ll: [+x[4], +x[5]] }));
  const V = N(),
    araclar = [];
  /* yalnız bu intikal için yazılmış araç / komutan bilgileri plana taşınır; önceki intikalden kalan yazılar taşınmaz */
  if (nbOto(V)) {
    const K_ = nbKomutanlar(V);
    while (K_.length && nbBosMu(K_[K_.length - 1])) K_.pop();
    K_.forEach(a => araclar.push({ plaka: a.plaka, tip: a.tip || 'Otobüs', kom: a.kom, tel: a.tel, sb: '', asb: '', uzm: '', er: '' }));
    const q = nbPer(V);
    if (q.kat) {
      if (!araclar.length) araclar.push({ plaka: '', tip: 'Otobüs', kom: '', tel: '', sb: '', asb: '', uzm: '', er: '' });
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
function plTers(p) {
  const q = JSON.parse(JSON.stringify(p));
  const y = plYeni();
  q.id = y.id;
  q.n.reverse();
  q.ad = p.ad.includes('→')
    ? p.ad
        .split('→')
        .reverse()
        .map(s => s.trim().replace(/\s*\(.*\)$/, ''))
        .join(' → ') + ' (Dönüş)'
    : p.ad + ' (Dönüş)';
  return q;
}
