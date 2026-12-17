// ---- güzergah eşitleme: konvoy ve komutanlar aynı güzergahı kullanır ----
const GZ_EK = typeof DENEME !== 'undefined' && DENEME ? 'dng' : 'g';
async function gzGonder() {
  try {
    const k = await pushKimlik();
    if (!k) return false;
    const veri = await sifrele({ pv: CFG.pv, pts: PTS, n: CFG.n || null });
    const r = await fetch(SB + '/functions/v1/konum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, veri, ek: GZ_EK })
    });
    return !!(r && r.ok);
  } catch (e) {
    return false;
  }
}
/* 1: sunucuya ulaşıldı (gerekiyorsa güzergâh / not bilgileri alındı) · 0: ulaşılamadı */
async function gzOku() {
  try {
    const k = await pushKimlik();
    if (!k) return 0;
    const r = await fetch(SB + '/rest/v1/konum?select=veri&kanal=eq.' + k.kanal + GZ_EK, {
      headers: { apikey: SBK, Authorization: 'Bearer ' + SBK },
      cache: 'no-store'
    });
    if (!r.ok) return 0;
    const L_ = await r.json();
    if (!L_ || !L_[0]) return 1;
    const o = await coz(L_[0].veri);
    if (o && o.pts) kodDuzelt(o.pts);
    if (!o || !o.pts || !o.pv) return 1;
    const nVar = !!o.n && typeof o.n === 'object',
      benNv = (CFG.n && CFG.n.nv) || 0,
      nAl = () => {
        CFG.n = o.n;
        NB.kirli = false;
        store.del('it_nbKirli');
      };
    if (CFG.pv && o.pv <= CFG.pv) {
      /* güzergâh aynı: notun doldurulan bilgileri başka telefonda yazılmış olabilir */
      if (o.pv === CFG.pv && nVar && (o.n.nv || 0) > benNv && !nbYaziyor()) {
        nAl();
        nbGoc();
        try {
          sbNdenAl();
        } catch (_) {}
        store.set('it_cfg', CFG);
        nbTazele();
      }
      /* sunucudaki kayıt bu telefonda son 24 saatte kurulan / değiştirilen güzergâhtan eski (gönderim yarıda kalmış ya da üzerine yazılmış): günceli yeniden gönder */
      else if (o.pv < CFG.pv && Date.now() - CFG.pv < 24 * 3600e3 && Date.now() - (NB.itT || 0) > 60000) {
        NB.itT = Date.now();
        gzGonder();
      }
      return 1;
    }
    /* yeni intikal mi? başka telefonda plan / hızlı konvoy kuruldu ya da güzergâhın uçları değişti; bu telefon intikali sürdürüyorsa ilerlemesine dokunulmaz */
    let yeni = nVar && !!o.n.iid && o.n.iid !== (CFG.n || {}).iid;
    if (!yeni)
      try {
        const a = PTS[0],
          b = PTS[PTS.length - 1],
          c = o.pts[0],
          d = o.pts[o.pts.length - 1];
        yeni = hav([+a[4], +a[5]], [+c[4], +c[5]]) > 5000 || hav([+b[4], +b[5]], [+d[4], +d[5]]) > 5000;
      } catch (_) {}
    if (watchId != null) yeni = false;
    const ayni =
      !yeni &&
      o.pts.length === PTS.length &&
      o.pts.every(
        (p, i) =>
          [0, 1, 2, 3, 6].every(j => String(p[j] == null ? '' : p[j]) === String(PTS[i][j] == null ? '' : PTS[i][j])) &&
          hav([+p[4], +p[5]], [+PTS[i][4], +PTS[i][5]]) < 30
      );
    if (ayni) {
      /* noktalar aynı, yalnız sürüm ilerlemiş: haritayı baştan çizmeye gerek yok */
      if (nVar && (o.n.nv || 0) >= benNv && !nbYaziyor()) nAl();
      nbPvAta(o.pv);
      nbGoc();
      try {
        sbNdenAl();
      } catch (_) {}
      store.set('it_cfg', CFG);
      nbTazele();
      return 1;
    }
    if (nVar) nAl();
    if (yeni) {
      nbIlerlemeSifirla();
      nbKutuSifirla();
      try {
        nbSbTemizle();
      } catch (_) {}
      if (yon !== 'G') {
        yon = 'G';
        store.set('it_yon', 'G');
      }
    }
    try {
      sbNdenAl();
    } catch (_) {}
    store.set('it_cfg', CFG);
    const P = o.pts.map(p => {
      const q = p.slice();
      if (!yeni) {
        let bj = -1,
          bd = 1e12;
        PTS.forEach((x, j) => {
          const d = hav([+x[4], +x[5]], [+p[4], +p[5]]);
          if (d < bd) {
            bd = d;
            bj = j;
          }
        });
        if (bd < 300) q._id = bj;
      }
      return q;
    });
    await dzKaydet(P, { uzak: o.pv });
    nbGoc();
    store.set('it_cfg', CFG);
    if (yeni)
      try {
        arsivUygula();
      } catch (_) {}
    nbTazele();
    toast(yeni ? 'Yeni intikal güzergâhı yüklendi' : 'Güzergah güncellendi (başka telefondan değiştirildi)');
    return 1;
  } catch (e) {
    return 0;
  }
}
setInterval(() => {
  if (!document.hidden && (watchId != null || CS.izle)) gzOku();
}, 30000);
setTimeout(gzOku, 4000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') gzOku();
});

// Gönderilen notu yapıştır → maddeler aynen alınır
function notEsitle(metin) {
  const oz = (metin.split(/OLAY ÖZETİ;?/i)[1] || '').split(/\n\s*Konvoy Beyanı/i)[0];
  if (!oz.trim()) return 0;
  const M = [];
  oz.replace(/(?:^|\n)\s*(\d+)\.\s*([\s\S]*?)(?=\n\s*\d+\.\s|$)/g, (a, n, t) => {
    M.push({ n: +n, t: t.replace(/\s+/g, ' ').trim() });
  });
  if (!M.length) return 0;
  const bugun = new Date(),
    saat = t => {
      const m = /saat\s+(\d\d)[.:](\d\d)/i.exec(t) || /(\d\d)\.(\d\d)/.exec(t);
      if (!m) return null;
      const d = new Date(bugun);
      d.setHours(+m[1], +m[2], 0, 0);
      return d.getTime();
    };
  const yeniIT = [],
    sil = new Set(SIL);
  let son = dtgZaman(yon === 'G' ? N().tG : N().tD) || Date.now() - 12 * 3600e3;
  M.filter(m => m.n >= 2).forEach((m, j) => {
    let ts = saat(m.t);
    if (ts == null || ts < son) ts = son + 60000;
    son = ts;
    let key = '';
    ORD.forEach((pi, k) => {
      if (k === 0) return;
      const kd = kod(k);
      if (new RegExp(kd.replace('-', '\\-') + '(?![0-9])').test(m.t) && /geçilmiştir|giriş yapılmış/.test(m.t)) {
        for (let x = 0; x <= k; x++) gecilen.add(x);
        EV = EV.filter(e => !(e.k === k && e.t === 'gec'));
        EV.push({ k, t: 'gec', ts });
        sil.add(k + 'gec');
        key = '';
      }
    });
    yeniIT.push({ id: 'y' + j + '_' + ts, ts, txt: m.t, key: '', el: 1 });
  });
  EV.forEach(e => {
    if (e.t === 'mx') {
      e.notta = 1;
    }
  });
  IT = yeniIT;
  SIL = [...sil];
  prog = Math.max(prog, WPD[Math.max(...[...gecilen])] || 0);
  saveProg();
  render(false);
  notYaz();
  mCiz && mCiz();
  return yeniIT.length;
}
